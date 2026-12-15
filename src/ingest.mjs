import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { BRAND } from "../brand.config.mjs";

export function probeVideo(filePath) {
  const raw = execFileSync(
    "ffprobe",
    [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      filePath
    ],
    { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 }
  );
  const info = JSON.parse(raw);
  const videoStream = (info.streams || []).find((s) => s.codec_type === "video");
  const audioStream = (info.streams || []).find((s) => s.codec_type === "audio");
  if (!videoStream) {
    throw new Error(`Video akışı bulunamadı: ${filePath}`);
  }

  const rotationData = (videoStream.side_data_list || []).find(
    (sd) => typeof sd.rotation === "number"
  );
  const rotation = rotationData ? rotationData.rotation : 0;
  const swapped = Math.abs(rotation) === 90 || Math.abs(rotation) === 270;

  const width = Number(videoStream.width);
  const height = Number(videoStream.height);
  const displayWidth = swapped ? height : width;
  const displayHeight = swapped ? width : height;
  const duration = Number(info.format?.duration || videoStream.duration || 0);

  let fps = 30;
  if (videoStream.r_frame_rate && videoStream.r_frame_rate.includes("/")) {
    const [num, den] = videoStream.r_frame_rate.split("/").map(Number);
    if (den > 0) fps = Math.round((num / den) * 100) / 100;
  }

  return {
    width,
    height,
    displayWidth,
    displayHeight,
    orientation: displayHeight > displayWidth ? "portrait" : "landscape",
    duration,
    fps,
    codec: videoStream.codec_name,
    rotation,
    hasAudio: Boolean(audioStream)
  };
}

export function normalizeVideo(inputPath, outputPath, { targetFps = 30 } = {}) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const args = [
    "-y",
    "-i",
    inputPath,
    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(targetFps),
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    outputPath
  ];

  const res = spawnSync("ffmpeg", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (res.status !== 0) {
    throw new Error(`FFmpeg normalize hatası:\n${res.stderr || res.stdout}`);
  }
  return probeVideo(outputPath);
}

/**
 * Render edilmiş videonun son mixini iki geçişli EBU R128 loudnorm ile hedef LUFS'a getirir.
 * Görüntü yeniden kodlanmaz (-c:v copy); yalnızca ses yeniden kodlanır.
 * Ölçüm sessizlik/çok kısa ses yüzünden başarısız olursa dosyaya dokunmaz ve null döner.
 */
export function masterLoudness(
  videoPath,
  { targetLufs = BRAND.audio.targetLufs ?? -14, truePeakDb = BRAND.audio.targetTruePeakDb ?? -1.5, lra = 11 } = {}
) {
  const filterBase = `loudnorm=I=${targetLufs}:TP=${truePeakDb}:LRA=${lra}`;
  const measure = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", videoPath, "-vn", "-af", `${filterBase}:print_format=json`, "-f", "null", "-"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 25 * 1024 * 1024 }
  );
  const jsonMatch = (measure.stderr || "").match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (measure.status !== 0 || !jsonMatch) return null;
  const m = JSON.parse(jsonMatch[0]);
  const inputI = Number(m.input_i);
  if (!Number.isFinite(inputI) || inputI < -70) return null;

  const tmpPath = videoPath.replace(/(\.[^.]+)?$/, ".loudnorm-tmp$1");
  const filter =
    `${filterBase}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
    `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  const res = spawnSync(
    "ffmpeg",
    [
      "-y", "-hide_banner", "-i", videoPath,
      "-map", "0:v:0", "-map", "0:a:0",
      "-c:v", "copy",
      "-af", filter,
      "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
      "-movflags", "+faststart",
      tmpPath
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 25 * 1024 * 1024 }
  );
  if (res.status !== 0 || !fs.existsSync(tmpPath)) {
    fs.rmSync(tmpPath, { force: true });
    throw new Error(`FFmpeg loudnorm hatası:\n${(res.stderr || "").slice(-800)}`);
  }
  fs.renameSync(tmpPath, videoPath);
  return { inputLufs: inputI, inputTruePeakDb: Number(m.input_tp), targetLufs, truePeakDb };
}

export function detectSilences(
  filePath,
  {
    noiseDb = BRAND.audio.silenceNoiseDb,
    minDuration = BRAND.audio.minSilenceDurationSec
  } = {}
) {
  const args = [
    "-hide_banner",
    "-i",
    filePath,
    "-af",
    `silencedetect=noise=${noiseDb}dB:d=${minDuration}`,
    "-f",
    "null",
    "-"
  ];
  const res = spawnSync("ffmpeg", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const stderr = res.stderr || "";

  const silences = [];
  let currentStart = null;
  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) {
      currentStart = parseFloat(startMatch[1]);
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.]+)/);
    if (endMatch && currentStart !== null) {
      const end = parseFloat(endMatch[1]);
      silences.push({ start: currentStart, end, duration: Math.max(0, end - currentStart) });
      currentStart = null;
    }
  }
  if (currentStart !== null) {
    silences.push({ start: currentStart, end: null, duration: null });
  }
  return silences;
}

export function computeKeepSegments(
  totalDuration,
  silences,
  {
    paddingSec = BRAND.audio.keepPaddingSec,
    trimStart = 0,
    trimEnd = null,
    dropClaps = true
  } = {}
) {
  const effectiveStart = Math.max(0, Number(trimStart || 0));
  const effectiveEnd =
    trimEnd !== null && trimEnd !== undefined
      ? Math.min(totalDuration, Number(trimEnd))
      : totalDuration;

  if (!silences.length) {
    return {
      keepSegments: [{ start: Number(effectiveStart.toFixed(3)), end: Number(effectiveEnd.toFixed(3)) }],
      droppedClaps: [],
      totalRemovedSec: Number(Math.max(0, totalDuration - (effectiveEnd - effectiveStart)).toFixed(3)),
      outputDuration: Number(Math.max(0, effectiveEnd - effectiveStart).toFixed(3))
    };
  }

  const normalizedSilences = silences
    .map((s) => ({
      start: Math.max(effectiveStart, s.start),
      end: s.end === null ? effectiveEnd : Math.min(effectiveEnd, s.end)
    }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start)
    // Elle verilen --trim-start / --trim-end kesin sınırdır: sınıra yapışık sessizlik
    // (ör. sessiz bir giriş hareketi) kesilmez, video tam o noktadan başlar / orada biter.
    .filter((s) => !(trimStart > 0 && s.start <= effectiveStart + 0.01))
    .filter((s) => !(trimEnd !== null && trimEnd !== undefined && s.end >= effectiveEnd - 0.01));

  // Build active sound bursts between silences first so we can detect isolated clap/slate spikes
  const rawBursts = [];
  let cursor = effectiveStart;
  for (let i = 0; i < normalizedSilences.length; i++) {
    const s = normalizedSilences[i];
    if (s.start - cursor > 0.05) {
      // İlk patlama klibin başında: öncesinde ses yok, sessizlik gibi say
      // (videonun başındaki senkron alkışı elenebilsin).
      const prevSilenceDur =
        i === 0
          ? Number.POSITIVE_INFINITY
          : normalizedSilences[i - 1].end - normalizedSilences[i - 1].start;
      const nextSilenceDur = s.end - s.start;
      rawBursts.push({
        start: cursor,
        end: s.start,
        prevSilenceDur,
        nextSilenceDur
      });
    }
    cursor = s.end;
  }
  if (effectiveEnd - cursor > 0.05) {
    const prevSilenceDur = normalizedSilences.length
      ? normalizedSilences[normalizedSilences.length - 1].end -
        normalizedSilences[normalizedSilences.length - 1].start
      : 0;
    rawBursts.push({
      start: cursor,
      end: effectiveEnd,
      prevSilenceDur,
      nextSilenceDur: 0
    });
  }

  const droppedClaps = [];
  const filteredBursts = rawBursts.filter((b) => {
    const burstDur = b.end - b.start;
    const isIsolatedSpike =
      dropClaps &&
      burstDur <= (BRAND.audio.clapMaxDurationSec ?? 0.48) &&
      b.prevSilenceDur >= (BRAND.audio.clapMinSurroundingSilenceSec ?? 0.5) &&
      b.nextSilenceDur >= (BRAND.audio.clapMinSurroundingSilenceSec ?? 0.5);
    if (isIsolatedSpike) {
      droppedClaps.push({
        start: Number(b.start.toFixed(3)),
        end: Number(b.end.toFixed(3)),
        duration: Number(burstDur.toFixed(3))
      });
      return false;
    }
    return true;
  });

  const rawKeep = filteredBursts.map((b) => ({
    start: Math.max(effectiveStart, b.start - paddingSec),
    end: Math.min(effectiveEnd, b.end + paddingSec)
  }));

  // Merge overlapping or nearly touching keep segments (< 0.18s gap)
  const merged = [];
  for (const seg of rawKeep) {
    const prev = merged[merged.length - 1];
    if (prev && seg.start <= prev.end + 0.18) {
      prev.end = Math.max(prev.end, seg.end);
    } else {
      merged.push({ ...seg });
    }
  }

  if (!merged.length) {
    return {
      keepSegments: [{ start: Number(effectiveStart.toFixed(3)), end: Number(effectiveEnd.toFixed(3)) }],
      droppedClaps,
      totalRemovedSec: 0,
      outputDuration: Number((effectiveEnd - effectiveStart).toFixed(3))
    };
  }

  const outputDuration = merged.reduce((acc, s) => acc + (s.end - s.start), 0);
  return {
    keepSegments: merged.map((s) => ({
      start: Number(s.start.toFixed(3)),
      end: Number(s.end.toFixed(3))
    })),
    droppedClaps,
    totalRemovedSec: Number(Math.max(0, totalDuration - outputDuration).toFixed(3)),
    outputDuration: Number(outputDuration.toFixed(3))
  };
}

export function applySilenceCuts(inputPath, outputPath, keepSegments, { targetFps = 30 } = {}) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  if (keepSegments.length <= 1) {
    const seg = keepSegments[0];
    if (!seg) {
      fs.copyFileSync(inputPath, outputPath);
      return probeVideo(outputPath);
    }
    const args = [
      "-y",
      "-i",
      inputPath,
      "-ss",
      String(seg.start),
      "-to",
      String(seg.end),
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "18",
      "-pix_fmt",
      "yuv420p",
      "-r",
      String(targetFps),
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "48000",
      "-movflags",
      "+faststart",
      outputPath
    ];
    const res = spawnSync("ffmpeg", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    if (res.status !== 0) {
      throw new Error(`FFmpeg trim hatası:\n${res.stderr || res.stdout}`);
    }
    return probeVideo(outputPath);
  }

  const filters = [];
  const concatInputs = [];
  // Kesim noktalarında "çıt" sesi olmasın diye her ses parçasına 10ms fade in/out.
  const fadeSec = 0.01;
  keepSegments.forEach((seg, idx) => {
    const segDur = Math.max(0, seg.end - seg.start);
    filters.push(
      `[0:v]trim=start=${seg.start}:end=${seg.end},setpts=PTS-STARTPTS[v${idx}]`
    );
    const fades =
      segDur > fadeSec * 4
        ? `,afade=t=in:st=0:d=${fadeSec},afade=t=out:st=${(segDur - fadeSec).toFixed(3)}:d=${fadeSec}`
        : "";
    filters.push(
      `[0:a]atrim=start=${seg.start}:end=${seg.end},asetpts=PTS-STARTPTS${fades}[a${idx}]`
    );
    concatInputs.push(`[v${idx}][a${idx}]`);
  });
  filters.push(`${concatInputs.join("")}concat=n=${keepSegments.length}:v=1:a=1[outv][outa]`);

  const args = [
    "-y",
    "-i",
    inputPath,
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[outv]",
    "-map",
    "[outa]",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(targetFps),
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-movflags",
    "+faststart",
    outputPath
  ];

  const res = spawnSync("ffmpeg", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (res.status !== 0) {
    throw new Error(`FFmpeg silence-cut hatası:\n${res.stderr || res.stdout}`);
  }
  return probeVideo(outputPath);
}
