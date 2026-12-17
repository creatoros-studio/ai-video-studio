import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { BRAND } from "../brand.config.mjs";
import { probeVideo } from "./ingest.mjs";
import { auditSpeechCuts, loadCutJoins } from "./audio-audit.mjs";
import { reviewCutsWithGemini, DEFAULT_GEMINI_MODEL } from "./gemini-review.mjs";

function runFfmpegStderr(args) {
  const res = spawnSync("ffmpeg", args, {
    encoding: "utf8",
    maxBuffer: 25 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"]
  });
  if (res.error) throw res.error;
  return { status: res.status, stdout: res.stdout || "", stderr: res.stderr || "" };
}

/**
 * Generate a 4x3 (12-frame) contact sheet spanning the full video duration.
 */
export function generateContactStrip(videoPath, outImagePath, { frames = 12, thumbWidth = 360 } = {}) {
  const meta = probeVideo(videoPath);
  const dur = Math.max(0.5, Number(meta.duration) || 1);
  // Sample slightly inside start/end so first & last frames aren't blank transitions
  const sampleFps = frames / dur;
  fs.mkdirSync(path.dirname(outImagePath), { recursive: true });

  const vf = [
    `fps=${sampleFps.toFixed(6)}`,
    `scale=${thumbWidth}:-1`,
    `tile=4x3:padding=8:margin=8:color=0x0B0F17`
  ].join(",");

  const res = runFfmpegStderr([
    "-y",
    "-i",
    videoPath,
    "-vf",
    vf,
    "-frames:v",
    "1",
    "-q:v",
    "2",
    outImagePath
  ]);

  if (res.status !== 0 || !fs.existsSync(outImagePath)) {
    throw new Error(`12-kare şerit üretilemedi:\n${res.stderr.slice(-600)}`);
  }
  return { path: outImagePath, duration: dur, frames };
}

/**
 * Detect accidental frozen/static segments using FFmpeg freezedetect.
 */
export function detectFrozenSegments(videoPath, { noiseDb = -60, minDurationSec = 2.5 } = {}) {
  const res = runFfmpegStderr([
    "-i",
    videoPath,
    "-vf",
    `freezedetect=n=${noiseDb}dB:d=${minDurationSec}`,
    "-f",
    "null",
    "-"
  ]);

  const frozen = [];
  let curStart = null;
  for (const line of res.stderr.split(/\r?\n/)) {
    const mStart = line.match(/freeze_start:\s*([0-9.]+)/);
    if (mStart) {
      curStart = Number(parseFloat(mStart[1]).toFixed(3));
      continue;
    }
    const mEnd = line.match(/freeze_end:\s*([0-9.]+).*freeze_duration:\s*([0-9.]+)/);
    if (mEnd) {
      frozen.push({
        start: curStart ?? 0,
        end: Number(parseFloat(mEnd[1]).toFixed(3)),
        duration: Number(parseFloat(mEnd[2]).toFixed(3))
      });
      curStart = null;
    }
  }
  // freezedetect, donukluk video sonuna kadar sürerse freeze_end yazmaz: sondaki takılı kareyi de say
  if (curStart !== null) {
    const dur = Number(probeVideo(videoPath).duration) || curStart;
    if (dur - curStart >= minDurationSec) {
      frozen.push({
        start: curStart,
        end: Number(dur.toFixed(3)),
        duration: Number((dur - curStart).toFixed(3)),
        atEnd: true
      });
    }
  }
  return frozen;
}

/**
 * Measure integrated LUFS, true peak, mean & max volume via FFmpeg ebur128 + volumedetect.
 */
export function measureAudioLevels(videoPath) {
  const volRes = runFfmpegStderr([
    "-i",
    videoPath,
    "-af",
    "volumedetect",
    "-vn",
    "-f",
    "null",
    "-"
  ]);
  const meanMatch = volRes.stderr.match(/mean_volume:\s*(-?[0-9.]+)\s*dB/);
  const maxMatch = volRes.stderr.match(/max_volume:\s*(-?[0-9.]+)\s*dB/);

  const lufsRes = runFfmpegStderr([
    "-i",
    videoPath,
    "-af",
    "ebur128=peak=true",
    "-vn",
    "-f",
    "null",
    "-"
  ]);
  // Parse the Summary block at the end of ebur128 output
  const summaryIdx = lufsRes.stderr.lastIndexOf("Summary:");
  const summaryText = summaryIdx !== -1 ? lufsRes.stderr.slice(summaryIdx) : lufsRes.stderr;
  const iMatch = summaryText.match(/I:\s*(-?[0-9.]+)\s*LUFS/);
  const tpMatch = summaryText.match(/Peak:\s*(-?[0-9.]+)\s*dBFS/);

  const meanVolumeDb = meanMatch ? Number(parseFloat(meanMatch[1]).toFixed(2)) : null;
  const maxVolumeDb = maxMatch ? Number(parseFloat(maxMatch[1]).toFixed(2)) : null;
  const integratedLufs = iMatch ? Number(parseFloat(iMatch[1]).toFixed(2)) : null;
  const truePeakDb = tpMatch ? Number(parseFloat(tpMatch[1]).toFixed(2)) : null;

  const warnings = [];
  if (truePeakDb !== null && truePeakDb > -0.2) {
    warnings.push(`Ses tepe seviyesi çok yüksek / clipping riski (True Peak: ${truePeakDb} dBFS, önerilen <= -1.0)`);
  } else if (maxVolumeDb !== null && maxVolumeDb > -0.2) {
    warnings.push(`Max ses seviyesi 0 dB'ye çok yakın (${maxVolumeDb} dB)`);
  }
  if (integratedLufs !== null && integratedLufs < -24) {
    warnings.push(`Ses genel olarak kısık (${integratedLufs} LUFS, sosyal medya hedefi -16..-14 LUFS)`);
  }
  if (integratedLufs !== null && integratedLufs > -10) {
    warnings.push(`Ses genel olarak fazla yüksek (${integratedLufs} LUFS, hedef -16..-14 LUFS)`);
  }

  return { meanVolumeDb, maxVolumeDb, integratedLufs, truePeakDb, warnings };
}

/**
 * Gemini'nin sıkışık/kesik bulduğu kesimler için work/nefes.json önerisi üretir.
 * Kesimden önceki kelime, footage zaman çizgisindeki transkriptten bulunur; "at" kaynak videodaki
 * saniyedir (kesimden bağımsız, yeniden işlemede de aynı yeri gösterir). Önerilen pay, şu anki payın
 * ~150 ms fazlasıdır ve asıl duraklamayı geçmez.
 */
export function suggestBreathHolds(review, joins, transcriptPath) {
  const kinds = new Set(["tokezleme", "nefes_kesik", "hece_kesik"]);
  let words = [];
  try {
    words = JSON.parse(fs.readFileSync(transcriptPath, "utf8")).words || [];
  } catch {
    return [];
  }
  const out = [];
  for (const item of review.items || []) {
    if (!item.issue || !kinds.has(item.type) || !joins.length) continue;
    const join = joins.reduce((b, j) => (Math.abs(j - item.time) < Math.abs(b - item.time) ? j : b), joins[0]);
    if (Math.abs(join - item.time) > 0.8) continue;
    let idx = -1;
    for (let i = 0; i < words.length - 1; i++) {
      if (words[i].end <= join + 0.05 && words[i + 1].start >= join - 0.05) idx = i;
    }
    if (idx < 0) continue;
    const prev = words[idx];
    const next = words[idx + 1];
    const current = next.start - prev.end;
    const original =
      Number.isFinite(next.sourceStart) && Number.isFinite(prev.sourceEnd) ? next.sourceStart - prev.sourceEnd : current;
    const sec = Number(Math.min(original, current + 0.15).toFixed(2));
    if (sec <= current + 0.02) continue; // kaynakta daha fazla sessizlik yok
    out.push({
      after: prev.text,
      at: Number((prev.sourceEnd ?? prev.end).toFixed(2)),
      sec,
      current: Number(current.toFixed(2)),
      original: Number(original.toFixed(2)),
      reason: item.note
    });
  }
  return out;
}

/**
 * Run full visual & audio QA on a rendered slug output/<slug>/<slug>.mp4.
 */
export function runVideoQa(slug, { freezeMinSec = 2.5, gemini = false, geminiModel = DEFAULT_GEMINI_MODEL } = {}) {
  const outRoot = path.join(BRAND.root, "output", slug);
  const workDir = path.join(outRoot, "work");
  const mp4Path = path.join(outRoot, `${slug}.mp4`);
  if (!fs.existsSync(mp4Path)) {
    throw new Error(`Render edilmiş video bulunamadı: ${mp4Path}`);
  }
  fs.mkdirSync(workDir, { recursive: true });

  const meta = probeVideo(mp4Path);
  const stripPath = path.join(workDir, "qa-strip-12.jpg");
  const strip = generateContactStrip(mp4Path, stripPath);
  const frozenSegments = detectFrozenSegments(mp4Path, { minDurationSec: freezeMinSec });
  const audio = meta.hasAudio ? measureAudioLevels(mp4Path) : { warnings: ["Videoda ses akışı yok."] };

  // Konuşma kesimi denetimi: efekt/müzik eklenmemiş kesilmiş konuşma üzerinde yapılır (render'daki SFX
  // kesik izlerini maskeleyebilir). Kameralı akışta bu project/assets/footage.mp4'tür.
  let speechAudit = null;
  let geminiReview = null;
  const footagePath = path.join(outRoot, "project", "assets", "footage.mp4");
  if (fs.existsSync(footagePath) && probeVideo(footagePath).hasAudio) {
    const joins = loadCutJoins(workDir, probeVideo(footagePath).duration);
    speechAudit = auditSpeechCuts(footagePath, { joins, clipDir: path.join(workDir, "dinle") });
    if (gemini) {
      // Bağımsız kulak: bütün kesim noktaları + yerel denetimin adayları (bosluk hariç)
      const points = [
        ...joins.map((t) => ({ time: t, source: "kesim" })),
        ...speechAudit.candidates.filter((c) => c.type !== "bosluk").map((c) => ({ time: c.time, source: c.type }))
      ];
      geminiReview = reviewCutsWithGemini({
        audioPath: footagePath,
        points,
        outDir: path.join(workDir, "gemini-inceleme"),
        model: geminiModel
      });
      geminiReview.breathSuggestions = suggestBreathHolds(geminiReview, joins, path.join(outRoot, "project", "assets", "transcript.json"));
      if (geminiReview.breathSuggestions.length) {
        fs.writeFileSync(
          path.join(workDir, "nefes-onerileri.json"),
          JSON.stringify(geminiReview.breathSuggestions.map(({ after, at, sec }) => ({ after, at, sec })), null, 2),
          "utf8"
        );
      }
    }
  } else if (gemini) {
    geminiReview = { skipped: "kesilmiş konuşma kaydı (project/assets/footage.mp4) yok", items: [] };
  }

  const warnings = [...(audio.warnings || [])];
  if (frozenSegments.length) {
    warnings.push(`${frozenSegments.length} adet uzun donuk bölüm tespit edildi (>= ${freezeMinSec}s).`);
  }
  const listenCount = speechAudit ? speechAudit.candidates.filter((c) => c.type !== "bosluk").length : 0;
  if (listenCount) {
    warnings.push(`Konuşma kesiminde dinlenecek ${listenCount} yer var (klipler: work/dinle/).`);
  }
  if (geminiReview && geminiReview.audioProcessed === false) {
    warnings.push("Gemini sesi işleyemediğini bildirdi; kulak denetimi geçersiz.");
  }
  const geminiIssues = (geminiReview?.items || []).filter((i) => i.issue);
  if (geminiIssues.length) {
    warnings.push(`Gemini ${geminiIssues.length} kesimde duyulur kusur bildirdi (klipler: work/gemini-inceleme/).`);
  }

  const report = {
    slug,
    videoPath: mp4Path,
    stripPath: strip.path,
    ok: warnings.length === 0,
    video: {
      width: meta.displayWidth,
      height: meta.displayHeight,
      duration: Number(meta.duration.toFixed(2)),
      codec: meta.codec,
      hasAudio: meta.hasAudio
    },
    frozenSegments,
    audio,
    speechAudit,
    geminiReview,
    warnings
  };

  const reportPath = path.join(workDir, "qa-report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");
  return { ...report, reportPath };
}
