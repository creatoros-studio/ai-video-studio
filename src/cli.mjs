#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { BRAND } from "../brand.config.mjs";
import { getHyperframesVersion, runHyperframes, HYPERFRAMES_VERSION } from "./hyperframes.mjs";
import {
  probeVideo,
  normalizeVideo,
  detectSilences,
  computeKeepSegments,
  applySilenceCuts,
  masterLoudness
} from "./ingest.mjs";
import { transcribeVideo, buildCaptionGroups, cleanWords } from "./transcribe.mjs";
import {
  computeTranscriptCutPlan,
  retimeWords,
  mergeRanges,
  invertRanges,
  findMistakeCandidates,
  renderCandidatesMarkdown
} from "./edit-plan.mjs";
import { sha256File, verifyRender } from "./verify.mjs";
import { buildHyperframesProject } from "./compose.mjs";
import { pullBrandAssets, pushVideoToDrive } from "./drive-sync.mjs";
import { generateSfxPack, getSfxDir, SFX_CATALOG } from "./sfx-generator.mjs";
import { generateKitPlan, formatKitCatalogText } from "./kit/planner.mjs";
import { runVideoQa } from "./qa.mjs";
import { refineTranscriptWithGemini } from "./gemini-transcript.mjs";

// Türkçe harfler toLowerCase()'ten ÖNCE çevrilmeli: "İ".toLowerCase() → "i" + U+0307
// (birleşik nokta) üretir ve bu da slug'da fazladan "-" olarak kalır.
function slugify(name) {
  return String(name)
    .replace(/[çÇ]/g, "c")
    .replace(/[ğĞ]/g, "g")
    .replace(/[ıİ]/g, "i")
    .replace(/[öÖ]/g, "o")
    .replace(/[şŞ]/g, "s")
    .replace(/[üÜ]/g, "u")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "video";
}

function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function cmdCheck() {
  console.log("=== CreatorOS AI Video Studio — Ortam Kontrolü ===");
  console.log(`Node: ${process.version}`);
  try {
    const ff = execFileSync("ffmpeg", ["-version"], { encoding: "utf8" }).split(/\r?\n/)[0];
    console.log(`FFmpeg: ${ff}`);
  } catch {
    console.error("FFmpeg: BULUNAMADI (PATH'e ekleyin)");
    process.exitCode = 1;
  }
  try {
    execFileSync("ffprobe", ["-version"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    console.log("FFprobe: OK");
  } catch {
    console.error("FFprobe: BULUNAMADI (FFmpeg ile birlikte PATH'e ekleyin)");
    process.exitCode = 1;
  }
  const venvPython = [
    path.join(BRAND.root, ".venv", "Scripts", "python.exe"),
    path.join(BRAND.root, ".venv", "bin", "python")
  ].find((p) => fs.existsSync(p));
  if (!venvPython) {
    console.warn("faster-whisper: .venv yok, HyperFrames transcribe yedeği kullanılacak");
  } else {
    try {
      const v = execFileSync(
        venvPython,
        ["-c", "import faster_whisper; print(faster_whisper.__version__)"],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
      ).trim();
      console.log(`faster-whisper: v${v}`);
    } catch {
      console.warn("faster-whisper: .venv var ama paket yüklü değil (.venv\\Scripts\\pip install faster-whisper)");
    }
  }
  try {
    const hfVersion = getHyperframesVersion().replace(/^v/, "");
    console.log(`HyperFrames CLI: v${hfVersion} (sabit sürüm: ${HYPERFRAMES_VERSION})`);
    if (hfVersion !== HYPERFRAMES_VERSION) {
      console.warn(`  ! UYARI: Çalışan HyperFrames sabit sürümle aynı değil (HYPERFRAMES_CLI_PATH eklentisi kullanılıyor olabilir).`);
    }
  } catch (err) {
    console.error(`HyperFrames CLI hatası: ${err.message}`);
    process.exitCode = 1;
  }
  const requiredAssets = [
    path.join(BRAND.root, BRAND.fonts.body.file),
    path.join(BRAND.root, BRAND.fonts.display.fileExtraBold),
    path.join(BRAND.root, BRAND.assets.avatar)
  ];
  for (const p of requiredAssets) {
    const ok = fs.existsSync(p);
    console.log(`Asset ${path.relative(BRAND.root, p)}: ${ok ? "OK" : "EKSİK (npm run pull-assets)"}`);
    if (!ok) process.exitCode = 1;
  }
  const sfxDir = getSfxDir();
  const sfxTotal = Object.keys(SFX_CATALOG).length;
  const sfxPresent = Object.values(SFX_CATALOG).filter((s) => fs.existsSync(path.join(sfxDir, s.file))).length;
  console.log(
    `SFX Paketi (${path.relative(BRAND.root, sfxDir)}): ${sfxPresent}/${sfxTotal} ${sfxPresent === sfxTotal ? "OK" : "(npm run init-sfx)"}`
  );
}

// Render sonrası son mixi hedef LUFS'a getirir (--no-loudnorm ile kapatılır)
function masterRenderedAudio(finalMp4, flags) {
  if (flags["no-loudnorm"]) return;
  const res = masterLoudness(finalMp4);
  if (res) {
    console.log(`  -> Ses seviyesi ayarlandı: ${res.inputLufs} LUFS -> ${res.targetLufs} LUFS (TP <= ${res.truePeakDb} dBFS)`);
  } else {
    console.log(`  -> Ses seviyesi ayarlanmadı (ses akışı yok ya da ölçülemedi).`);
  }
}

function cmdInitSfx(flags) {
  const res = generateSfxPack({ force: Boolean(flags.force) });
  console.log(`SFX paketi hazır -> ${res.sfxDir}`);
  console.log(`  -> Üretilen: ${res.generated.length}, Korunan: ${res.skipped.length}`);
}

function loadSlugContext(slug) {
  const outRoot = path.join(BRAND.root, "output", slug);
  const workDir = path.join(outRoot, "work");
  const projectDir = path.join(outRoot, "project");
  if (!fs.existsSync(outRoot)) {
    throw new Error(`Slug klasörü bulunamadı: ${outRoot}. Önce 'process' çalıştırın.`);
  }
  const footageCandidates = [
    path.join(workDir, "edited.mp4"),
    path.join(workDir, "clean.mp4"),
    path.join(workDir, "normalized.mp4"),
    path.join(projectDir, "assets", "footage.mp4")
  ];
  const footagePath = footageCandidates.find((p) => fs.existsSync(p));
  if (!footagePath) {
    throw new Error(`İşlenmiş video bulunamadı: ${outRoot}`);
  }
  const meta = probeVideo(footagePath);
  const transcriptPath = path.join(projectDir, "assets", "transcript.json");
  const captionsPath = path.join(workDir, "captions.json");
  let words = [];
  let captionGroups = [];
  if (fs.existsSync(transcriptPath)) {
    try {
      const tr = JSON.parse(fs.readFileSync(transcriptPath, "utf8"));
      words = Array.isArray(tr.words) ? tr.words : [];
    } catch {}
  }
  if (fs.existsSync(captionsPath)) {
    try {
      const cap = JSON.parse(fs.readFileSync(captionsPath, "utf8"));
      captionGroups = Array.isArray(cap.groups) ? cap.groups : [];
    } catch {}
  }
  let projectFormat = meta.orientation === "portrait" ? "reels" : "youtube";
  const hfJsonPath = path.join(projectDir, "hyperframes.json");
  if (fs.existsSync(hfJsonPath)) {
    try {
      const hf = JSON.parse(fs.readFileSync(hfJsonPath, "utf8"));
      if (hf.format && BRAND.formats[hf.format]) projectFormat = hf.format;
    } catch {}
  }
  return { outRoot, workDir, projectDir, footagePath, meta, words, captionGroups, projectFormat };
}

function cmdKit(positional, flags) {
  const sub = positional[0];
  if (sub === "catalog") {
    console.log(formatKitCatalogText());
    return;
  }

  if (sub === "plan") {
    const slug = positional[1];
    if (!slug) {
      console.error("Kullanım: node src/cli.mjs kit plan <slug> [--format reels|youtube] [--topic <rozet>] [--overwrite]");
      process.exit(1);
    }
    const ctx = loadSlugContext(slug);
    const planPath = path.join(ctx.workDir, "kit-plan.json");
    if (fs.existsSync(planPath) && !flags.overwrite) {
      console.log(`Mevcut kit planı zaten var: ${planPath} (üzerine yazmak için --overwrite ekleyin)`);
      return;
    }
    const formatId = flags.format || ctx.projectFormat;
    const topic = typeof flags.topic === "string" ? flags.topic : slug.replace(/-/g, " ").toUpperCase();
    const plan = generateKitPlan({
      words: ctx.words,
      captionGroups: ctx.captionGroups,
      duration: ctx.meta.duration,
      formatId,
      topic
    });
    fs.writeFileSync(planPath, JSON.stringify(plan, null, 2), "utf8");
    console.log(`Kit planı oluşturuldu (${plan.items.length} öğe, format=${formatId}) -> ${planPath}`);
    return;
  }

  if (sub === "apply") {
    const slug = positional[1];
    if (!slug) {
      console.error("Kullanım: node src/cli.mjs kit apply <slug> [--plan <dosya>] [--format reels|youtube] [--topic <rozet>] [--no-outro] [--music <dosya>] [--render] [--no-loudnorm] [--force] [--preview]");
      process.exit(1);
    }
    const ctx = loadSlugContext(slug);
    const planPath = flags.plan
      ? path.resolve(process.cwd(), flags.plan)
      : path.join(ctx.workDir, "kit-plan.json");
    if (!fs.existsSync(planPath)) {
      throw new Error(`Kit planı bulunamadı: ${planPath}. Önce 'node src/cli.mjs kit plan ${slug}' çalıştırın.`);
    }
    const kitPlan = JSON.parse(fs.readFileSync(planPath, "utf8"));
    const formatId = flags.format || kitPlan.format || ctx.projectFormat;
    const format = BRAND.formats[formatId] || BRAND.formats.reels;
    const topicBadge = typeof flags.topic === "string" ? flags.topic : kitPlan.topic || "KIDIMAN";
    const captionGroups = ctx.captionGroups.length
      ? ctx.captionGroups
      : ctx.words.length
        ? buildCaptionGroups(ctx.words, { maxWords: format.wordsPerGroup })
        : [];
    let musicPath = typeof flags.music === "string" ? path.resolve(flags.music) : null;
    if (musicPath && !fs.existsSync(musicPath)) {
      console.warn(`  ! UYARI: Müzik dosyası bulunamadı, müziksiz devam ediliyor: ${musicPath}`);
      musicPath = null;
    }

    const built = buildHyperframesProject({
      projectDir: ctx.projectDir,
      footagePath: ctx.footagePath,
      videoDuration: ctx.meta.duration,
      formatId,
      captionGroups,
      topicBadge,
      includeBrandOverlay: Boolean(flags["brand-bar"]),
      includeOutro: !flags["no-outro"],
      musicPath,
      kitPlan
    });
    console.log(
      `Kit uygulandı: ${built.kitItemCount} görsel/SFX öğesi -> ${built.projectDir} (${built.width}x${built.height}, ${built.totalDuration}s)`
    );
    for (const w of built.kitWarnings || []) {
      console.warn(`  ! UYARI: ${w}`);
    }

    console.log(`\nHyperFrames check çalıştırılıyor...`);
    const checkPath = path.join(ctx.workDir, "hyperframes-check.json");
    const checkRes = runHyperframes(["check", "--json"], { cwd: ctx.projectDir, allowFailure: true });
    fs.writeFileSync(checkPath, checkRes.stdout || checkRes.stderr, "utf8");
    let checkOk = checkRes.status === 0;
    try {
      const parsedCheck = JSON.parse(checkRes.stdout);
      const errorCount = ["lint", "runtime", "layout"].reduce(
        (acc, k) => acc + Number(parsedCheck[k]?.errorCount || 0),
        0
      );
      const warningCount = ["lint", "runtime", "layout"].reduce(
        (acc, k) => acc + Number(parsedCheck[k]?.warningCount || 0),
        0
      );
      if (parsedCheck.ok === false) checkOk = false;
      console.log(
        `  -> Check ${checkOk ? "geçti" : "BAŞARISIZ"} (hata=${errorCount}, uyarı=${warningCount}) -> ${checkPath}`
      );
    } catch {
      console.log(`  -> Check ${checkOk ? "tamamlandı" : "BAŞARISIZ"} (exit ${checkRes.status}), çıktı: ${checkPath}`);
    }
    if (!checkOk && flags.render && !flags.force) {
      throw new Error(`HyperFrames check başarısız; render yapılmadı. Ayrıntılar: ${checkPath}`);
    }

    if (flags.render) {
      const finalMp4 = path.join(ctx.outRoot, `${slug}.mp4`);
      console.log(`\nMP4 render alınıyor -> ${finalMp4}`);
      runHyperframes(["render", "-o", finalMp4, "--fps", String(format.fps)], {
        cwd: ctx.projectDir,
        inherit: true
      });
      masterRenderedAudio(finalMp4, flags);
      console.log(`Final video hazır: ${finalMp4}`);

      // process'teki gibi render çıktısını teknik olarak doğrula: boyut, fps, süre, kare sayısı, ses
      const verify = verifyRender(finalMp4, {
        width: built.width,
        height: built.height,
        fps: format.fps,
        duration: built.totalDuration,
        expectAudio: Boolean(ctx.meta.hasAudio || musicPath)
      });
      fs.writeFileSync(path.join(ctx.workDir, "render-verify.json"), JSON.stringify(verify, null, 2), "utf8");
      if (verify.ok) {
        console.log(
          `  -> Render doğrulandı (${verify.checks.width}x${verify.checks.height}, ${verify.checks.fps}fps, ${Number(verify.checks.duration).toFixed(2)}s)`
        );
      } else {
        console.error(`  ! Render doğrulaması BAŞARISIZ:\n    - ${verify.errors.join("\n    - ")}`);
        process.exitCode = 1;
      }
    }

    if (flags.preview) {
      console.log(`\nHyperFrames önizleme başlatılıyor...`);
      runHyperframes(["preview", "--background"], { cwd: ctx.projectDir, inherit: true });
    }
    return;
  }

  console.log(`KIDIMAN Video Kit Komutları:
  node src/cli.mjs kit catalog
  node src/cli.mjs kit plan <slug> [--format reels|youtube] [--topic <rozet>] [--overwrite]
  node src/cli.mjs kit apply <slug> [--plan <dosya>] [--format reels|youtube] [--topic <rozet>] [--no-outro] [--music <dosya>] [--render] [--no-loudnorm] [--force] [--preview]`);
}

function cmdPullAssets() {
  const res = pullBrandAssets();
  console.log(`KIDIMAN marka varlıkları senkronlandı (${res.synced} dosya) -> ${res.assetsDir}`);
}

function cmdProcess(positional, flags) {
  const inputArg = positional[0];
  if (!inputArg) {
    console.error(
      "Kullanım: node src/cli.mjs process <video-yolu> [--format reels|youtube] [--slug <ad>] [--topic <rozet>] [--lang tr] [--cut-mode audio|transcript] [--no-cut] [--keep-claps] [--trim-start <sn>] [--trim-end <sn>] [--music <dosya>] [--model <whisper>] [--hotwords <terimler>] [--gap-sec <sn>] [--breath-sec <sn>] [--nefes <dosya>] [--retranscribe] [--refine-gemini] [--gemini-model <model>] [--silence-db <dB>] [--no-captions] [--apply-mistakes [auto]] [--no-outro] [--reuse] [--force-normalize] [--render] [--no-loudnorm] [--force] [--preview] [--drive]"
    );
    process.exit(1);
  }

  const inputPath = path.resolve(process.cwd(), inputArg);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Video dosyası bulunamadı: ${inputPath}`);
  }

  const slug = flags.slug
    ? slugify(flags.slug)
    : slugify(path.basename(inputPath, path.extname(inputPath)));
  const outRoot = path.join(BRAND.root, "output", slug);
  const workDir = path.join(outRoot, "work");
  const projectDir = path.join(outRoot, "project");
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(projectDir, { recursive: true });

  console.log(`\n[1/5] Video analiz ediliyor: ${path.basename(inputPath)}`);
  const rawMeta = probeVideo(inputPath);
  const formatId =
    flags.format || (rawMeta.orientation === "portrait" ? "reels" : "youtube");
  const format = BRAND.formats[formatId] || BRAND.formats.reels;
  console.log(
    `  -> Kaynak: ${rawMeta.displayWidth}x${rawMeta.displayHeight} (${rawMeta.orientation}), ${rawMeta.duration.toFixed(2)}s, ${rawMeta.codec}, rot=${rawMeta.rotation}`
  );
  console.log(`  -> Hedef format: ${format.label}`);

  const normalizedPath = path.join(workDir, "normalized.mp4");
  const cutPath = path.join(workDir, "clean.mp4");
  const editedPath = path.join(workDir, "edited.mp4");
  const transcriptPath = path.join(projectDir, "assets", "transcript.json");
  const candidatesPath = path.join(workDir, "cut-candidates.json");
  let workingVideoPath = normalizedPath;
  let workingMeta = null;
  const trimStart = flags["trim-start"] !== undefined ? Number(flags["trim-start"]) : 0;
  const trimEnd = flags["trim-end"] !== undefined ? Number(flags["trim-end"]) : null;
  if (flags["cut-mode"] !== undefined && !["audio", "transcript"].includes(flags["cut-mode"])) {
    throw new Error(`Geçersiz --cut-mode: ${flags["cut-mode"]} (audio | transcript)`);
  }
  // Varsayılan: altyazı için transkript zaten çıkarıldığından kesim de kelime zamanlarından yapılır.
  // Ses seviyesine dayalı mod kısa konuşma parçalarını alkış sanabildiği için yalnızca
  // --cut-mode audio ile ya da --no-captions verildiğinde kullanılır.
  const cutMode = flags["cut-mode"] ?? (flags["no-captions"] ? "audio" : "transcript");
  const lang = typeof flags.lang === "string" ? flags.lang : "tr";
  const model = typeof flags.model === "string" ? flags.model : null;
  const applyMistakes = flags["apply-mistakes"];
  const hotwords = typeof flags.hotwords === "string" ? flags.hotwords : "";
  const numFlag = (name) => {
    if (flags[name] === undefined) return undefined;
    const v = Number(flags[name]);
    if (!Number.isFinite(v)) throw new Error(`Geçersiz --${name}: ${flags[name]} (sayı olmalı)`);
    return v;
  };
  // Verilmeyen eşikler brand.config.mjs (BRAND.audio) varsayılanlarını kullanır
  const transcriptCutOpts = Object.fromEntries(
    [["gapSec", numFlag("gap-sec")], ["breathSec", numFlag("breath-sec")]].filter(([, v]) => v !== undefined)
  );
  const silenceDb = numFlag("silence-db");
  // Gemini metin düzeltmesi + sese göre kelime sınırları (ses Google'a gider; yalnızca bayrakla)
  const refineGemini = Boolean(flags["refine-gemini"]);
  const geminiModel = typeof flags["gemini-model"] === "string" ? flags["gemini-model"] : undefined;
  const refineWords = (tr, audioPath) => {
    if (!refineGemini) return tr;
    console.log(`  -> Gemini transkript düzeltmesi: ses agy üzerinden Google'a gönderiliyor (1-2 dk sürebilir)...`);
    const ref = refineTranscriptWithGemini({
      audioPath,
      words: tr.words,
      workDir,
      language: lang,
      hotwords,
      model: geminiModel,
      force: Boolean(flags.retranscribe)
    });
    if (ref.rejected) {
      console.warn(`  ! UYARI: Gemini düzeltmesi kullanılmadı: ${ref.rejected}`);
    } else {
      console.log(`  -> Gemini (${ref.model}${ref.cached ? ", önbellekten" : ""}): ${ref.changes.length} düzeltme`);
      for (const c of ref.changes) console.log(`     "${c.once}" → "${c.sonra}"`);
    }
    console.log(`  -> Sese göre uzatılan kelime sınırı: ${ref.timingChanges.length} (ayrıntılar: ${ref.reportPath})`);
    return { ...tr, words: ref.words, engine: `${tr.engine}+gemini` };
  };

  // Kelime zamanlı transkript (her zaman workingVideoPath'in zaman çizgisinde tutulur)
  let words = [];
  let haveTranscript = false;

  if (flags.reuse && (fs.existsSync(cutPath) || fs.existsSync(normalizedPath))) {
    workingVideoPath = fs.existsSync(cutPath) ? cutPath : normalizedPath;
    workingMeta = probeVideo(workingVideoPath);
    console.log(`\n[2-3/5] Mevcut işlenmiş video yeniden kullanılıyor: ${path.basename(workingVideoPath)} (${workingMeta.duration.toFixed(2)}s)`);
  } else {
    let normMeta;
    // normalized.mp4 yalnızca içerik özeti (sha256) aynı olan kaynak + aynı fps için yeniden kullanılır.
    console.log(`\n[2/5] Kaynak video özeti (sha256) hesaplanıyor...`);
    const sourceSig = { sha256: sha256File(inputPath), path: inputPath, fps: format.fps };
    const sigPath = path.join(workDir, "source.json");
    let cachedSig = null;
    try {
      cachedSig = JSON.parse(fs.readFileSync(sigPath, "utf8"));
    } catch {}
    const cacheValid =
      fs.existsSync(normalizedPath) &&
      cachedSig &&
      cachedSig.sha256 === sourceSig.sha256 &&
      cachedSig.fps === sourceSig.fps;

    if (cacheValid && !flags["force-normalize"]) {
      normMeta = probeVideo(normalizedPath);
      console.log(`  -> Mevcut H.264 normalized.mp4 kullanılıyor (${normMeta.duration.toFixed(2)}s)`);
    } else {
      console.log(
        fs.existsSync(normalizedPath) && !cacheValid
          ? `  -> Kaynak video değişmiş, normalized.mp4 yeniden üretiliyor...`
          : `  -> H.264 MP4 normalizasyonu yapılıyor...`
      );
      normMeta = normalizeVideo(inputPath, normalizedPath, { targetFps: format.fps });
      fs.writeFileSync(sigPath, JSON.stringify(sourceSig, null, 2), "utf8");
    }
    workingVideoPath = normalizedPath;
    workingMeta = normMeta;
    // Önceki çalıştırmadan kalan kesik videolar yeni kaynağa ait değil
    if (fs.existsSync(cutPath)) fs.rmSync(cutPath);
    if (fs.existsSync(editedPath)) fs.rmSync(editedPath);

    if (!flags["no-cut"] && normMeta.hasAudio && cutMode === "audio") {
      console.log(`\n[3/5] Sessizlikler ve el çırpma darbeleri tespit ediliyor (ses seviyesine göre)...`);
      const silences = detectSilences(
        normalizedPath,
        silenceDb !== undefined ? { noiseDb: silenceDb } : {}
      );
      const cutPlan = computeKeepSegments(normMeta.duration, silences, {
        trimStart,
        trimEnd,
        dropClaps: !flags["keep-claps"]
      });
      fs.writeFileSync(
        path.join(workDir, "edl.json"),
        JSON.stringify({ mode: "audio", trimStart, trimEnd, silences, ...cutPlan }, null, 2),
        "utf8"
      );
      if (cutPlan.droppedClaps?.length) {
        console.log(`  -> ${cutPlan.droppedClaps.length} adet senkron/el çırpma darbesi otomatik elendi.`);
      }
      if (cutPlan.totalRemovedSec >= 0.4 || trimStart > 0 || trimEnd !== null) {
        workingMeta = applySilenceCuts(normalizedPath, cutPath, cutPlan.keepSegments, {
          targetFps: format.fps
        });
        workingVideoPath = cutPath;
        console.log(
          `  -> ${cutPlan.totalRemovedSec.toFixed(2)}s boşluk/hazırlık kesildi (${cutPlan.keepSegments.length} parça, yeni süre: ${workingMeta.duration.toFixed(2)}s)`
        );
      } else {
        console.log(`  -> Anlamlı sessizlik bulunmadı (${cutPlan.totalRemovedSec.toFixed(2)}s), video kesilmeden korundu.`);
      }
    } else if (!flags["no-cut"] && normMeta.hasAudio && cutMode === "transcript") {
      // Aynı kaynak videonun transkripti varsa yeniden çıkarılmaz: Whisper her seferinde biraz farklı
      // sonuç verdiği için kesim ayarı (ör. nefes.json) değişince altyazı metni de değişmesin.
      // Yeniden çıkarmak için --retranscribe (ya da --model / --hotwords / farklı --lang).
      const sourceTranscriptPath = path.join(workDir, "transcript-source.json");
      let tr = null;
      const normalizedReused = cacheValid && !flags["force-normalize"];
      if (normalizedReused && !flags.retranscribe && !model && !hotwords && fs.existsSync(sourceTranscriptPath)) {
        try {
          const cached = JSON.parse(fs.readFileSync(sourceTranscriptPath, "utf8"));
          if (cached.language === lang && Array.isArray(cached.words) && cached.words.length) {
            tr = { words: cleanWords(cached.words), engine: cached.engine, model: cached.model };
          }
        } catch {}
      }
      if (tr) {
        console.log(`\n[3/5] Kaynağın mevcut transkripti kullanılıyor (${tr.words.length} kelime, yeniden çıkarmak için --retranscribe); konuşmasız bölümler kesiliyor...`);
      } else {
        console.log(`\n[3/5] Transkript çıkarılıyor; konuşmasız bölümler kelime zamanlarından kesilecek (dil=${lang})...`);
        tr = transcribeVideo(normalizedPath, { projectDir, language: lang, model, hotwords });
        fs.copyFileSync(tr.transcriptPath, sourceTranscriptPath);
      }
      tr = refineWords(tr, normalizedPath);

      // Elle nefes payları: work/nefes.json (ya da --nefes <dosya>)
      const nefesPath =
        typeof flags.nefes === "string" ? path.resolve(process.cwd(), flags.nefes) : path.join(workDir, "nefes.json");
      let holds = [];
      if (fs.existsSync(nefesPath)) {
        const raw = JSON.parse(fs.readFileSync(nefesPath, "utf8"));
        holds = Array.isArray(raw) ? raw : Array.isArray(raw.holds) ? raw.holds : [];
      } else if (typeof flags.nefes === "string") {
        throw new Error(`Nefes dosyası bulunamadı: ${nefesPath}`);
      }
      const cutPlan = computeTranscriptCutPlan(tr.words, normMeta.duration, {
        trimStart,
        trimEnd,
        holds,
        ...transcriptCutOpts
      });
      for (const h of cutPlan.holdsApplied || []) {
        console.log(`  -> Nefes payı: "${h.after}" sonrası ${h.sec}s (kaynakta ${h.at}s)`);
      }
      for (const h of cutPlan.holdsUnmatched || []) {
        console.warn(`  ! UYARI: nefes.json girdisi eşleşmedi: ${JSON.stringify(h)}`);
      }
      fs.writeFileSync(
        path.join(workDir, "edl.json"),
        JSON.stringify({ trimStart, trimEnd, ...cutPlan }, null, 2),
        "utf8"
      );
      words = tr.words;
      if (cutPlan.totalRemovedSec >= 0.4 || trimStart > 0 || trimEnd !== null) {
        workingMeta = applySilenceCuts(normalizedPath, cutPath, cutPlan.keepSegments, {
          targetFps: format.fps
        });
        workingVideoPath = cutPath;
        words = retimeWords(tr.words, cutPlan.keepSegments);
        console.log(
          `  -> ${cutPlan.totalRemovedSec.toFixed(2)}s konuşmasız bölüm kesildi (${cutPlan.keepSegments.length} parça, yeni süre: ${workingMeta.duration.toFixed(2)}s)`
        );
      } else {
        console.log(`  -> Anlamlı boşluk bulunmadı (${cutPlan.totalRemovedSec.toFixed(2)}s), video kesilmeden korundu.`);
      }
      // transcript.json her zaman çalışılan videonun zaman çizgisinde saklanır (--reuse için)
      fs.mkdirSync(path.dirname(transcriptPath), { recursive: true });
      fs.writeFileSync(
        transcriptPath,
        JSON.stringify(
          { engine: tr.engine, model: tr.model, language: lang, text: words.map((w) => w.text).join(" "), words },
          null,
          2
        ),
        "utf8"
      );
      haveTranscript = true;
      console.log(`  -> ${words.length} kelime`);
    } else {
      console.log(`\n[3/5] Sessizlik kesimi atlandı.`);
      if (trimStart > 0 || trimEnd !== null) {
        console.warn(
          `  ! UYARI: --trim-start/--trim-end yok sayıldı (${flags["no-cut"] ? "--no-cut verildi" : "videoda ses yok"}).`
        );
      }
    }
  }

  // [4/5] Transkript (kesim adımında çıkarılmadıysa)
  const needWords = !flags["no-captions"] || Boolean(applyMistakes);
  if (haveTranscript) {
    console.log(`\n[4/5] Transkript kesim adımında çıkarıldı, tekrar çalıştırılmıyor.`);
  } else if (needWords && workingMeta.hasAudio) {
    if (flags.reuse && fs.existsSync(transcriptPath)) {
      console.log(`\n[4/5] Mevcut transkript yeniden kullanılıyor...`);
      const existing = JSON.parse(fs.readFileSync(transcriptPath, "utf8"));
      words = cleanWords(Array.isArray(existing.words) ? existing.words : []);
    } else {
      console.log(`\n[4/5] Transkript çıkarılıyor (dil=${lang})...`);
      words = refineWords(transcribeVideo(workingVideoPath, { projectDir, language: lang, model, hotwords }), workingVideoPath).words;
    }
    console.log(`  -> ${words.length} kelime`);
  } else {
    console.log(`\n[4/5] Transkript adımı atlandı.`);
  }

  // Kekeleme / dolgu sesi / tekrar çekim: önce aday listesi, sonra yalnızca onaylananlar kesilir
  if (words.length) {
    if (applyMistakes) {
      if (!fs.existsSync(candidatesPath)) {
        throw new Error(`Kesim adayı listesi yok: ${candidatesPath}. Önce --apply-mistakes olmadan çalıştırın.`);
      }
      const doc = JSON.parse(fs.readFileSync(candidatesPath, "utf8"));
      if (doc.workingSha256 !== sha256File(workingVideoPath)) {
        throw new Error(
          `Aday listesi farklı bir videoya ait (video yeniden kesilmiş). Aynı komutu --reuse ile çalıştırın ya da adayları yeniden üretin.`
        );
      }
      const all = Array.isArray(doc.candidates) ? doc.candidates : [];
      const selected =
        applyMistakes === "auto"
          ? all.filter((c) => c.confidence === "high" && ["stutter", "filler"].includes(c.type))
          : all.filter((c) => c.approve === true);
      if (!selected.length) {
        console.log(`\nKesim adayları: onaylanmış aday yok, video olduğu gibi kullanılıyor.`);
      } else {
        // Elle düzenlenmiş bir aralık bir kelimenin ortasına düşüyorsa uyar (cümle yarıda kesilir)
        for (const c of selected) {
          const split = words.filter(
            (w) =>
              (c.start > w.start + 0.03 && c.start < w.end - 0.03) ||
              (c.end > w.start + 0.03 && c.end < w.end - 0.03)
          );
          if (split.length) {
            console.warn(
              `  ! UYARI: ${c.id} (${c.start}–${c.end}s) şu kelime(ler)i ortasından bölüyor: ${split.map((w) => `"${w.text}" (${w.start}–${w.end}s)`).join(", ")}`
            );
          }
        }
        const deletes = mergeRanges(selected.map((c) => ({ start: c.start, end: c.end, reason: c.id })));
        const keeps = invertRanges(deletes, workingMeta.duration);
        workingMeta = applySilenceCuts(workingVideoPath, editedPath, keeps, { targetFps: format.fps });
        words = retimeWords(words, keeps);
        workingVideoPath = editedPath;
        fs.writeFileSync(
          path.join(workDir, "mistakes-edl.json"),
          JSON.stringify({ applied: selected.map((c) => c.id), deleteRanges: deletes, keepSegments: keeps }, null, 2),
          "utf8"
        );
        console.log(
          `\nKesim adayları: ${selected.length} onaylı aday kesildi (${selected.map((c) => c.id).join(", ")}), yeni süre: ${workingMeta.duration.toFixed(2)}s`
        );
      }
    } else {
      const candidates = findMistakeCandidates(words);
      fs.writeFileSync(
        candidatesPath,
        JSON.stringify(
          { workingVideo: path.basename(workingVideoPath), workingSha256: sha256File(workingVideoPath), candidates },
          null,
          2
        ),
        "utf8"
      );
      fs.writeFileSync(
        path.join(workDir, "cut-candidates.md"),
        renderCandidatesMarkdown(candidates, { jsonPath: path.relative(BRAND.root, candidatesPath) }),
        "utf8"
      );
      const byType = candidates.reduce((m, c) => ((m[c.type] = (m[c.type] || 0) + 1), m), {});
      const summary = Object.entries(byType).map(([k, v]) => `${v} ${k}`).join(", ") || "yok";
      console.log(`\nKesim adayları: ${candidates.length} öneri (${summary}) -> ${path.join(workDir, "cut-candidates.md")}`);
    }
  }

  let captionGroups = [];
  if (!flags["no-captions"] && words.length) {
    captionGroups = buildCaptionGroups(words, { maxWords: format.wordsPerGroup });
    fs.writeFileSync(
      path.join(workDir, "captions.json"),
      JSON.stringify({ text: words.map((w) => w.text).join(" "), groups: captionGroups }, null, 2),
      "utf8"
    );
    console.log(`  -> ${captionGroups.length} altyazı grubu oluşturuldu.`);
  }

  console.log(`\n[5/5] KIDIMAN Brand Kit ile HyperFrames projesi üretiliyor...`);
  const topicBadge = typeof flags.topic === "string" ? flags.topic : "KIDIMAN";
  let musicPath = typeof flags.music === "string" ? path.resolve(flags.music) : null;
  if (musicPath && !fs.existsSync(musicPath)) {
    console.warn(`  ! UYARI: Müzik dosyası bulunamadı, müziksiz devam ediliyor: ${musicPath}`);
    musicPath = null;
  }
  let kitPlan = null;
  const defaultKitPlanPath = path.join(workDir, "kit-plan.json");
  if (typeof flags["kit-plan"] === "string") {
    const p = path.resolve(process.cwd(), flags["kit-plan"]);
    if (!fs.existsSync(p)) throw new Error(`Kit plan dosyası bulunamadı: ${p}`);
    kitPlan = JSON.parse(fs.readFileSync(p, "utf8"));
  } else if (flags.kit) {
    if (fs.existsSync(defaultKitPlanPath) && !flags["kit-overwrite"]) {
      kitPlan = JSON.parse(fs.readFileSync(defaultKitPlanPath, "utf8"));
      console.log(`  -> Mevcut kit-plan.json kullanılıyor: ${defaultKitPlanPath}`);
    } else {
      kitPlan = generateKitPlan({
        words,
        captionGroups,
        duration: workingMeta.duration,
        formatId,
        topic: topicBadge
      });
      fs.writeFileSync(defaultKitPlanPath, JSON.stringify(kitPlan, null, 2), "utf8");
      console.log(`  -> Kit planı üretildi (${kitPlan.items.length} öğe) -> ${defaultKitPlanPath}`);
    }
  }
  const built = buildHyperframesProject({
    projectDir,
    footagePath: workingVideoPath,
    videoDuration: workingMeta.duration,
    formatId,
    captionGroups,
    topicBadge,
    includeBrandOverlay: Boolean(flags["brand-bar"]),
    includeOutro: !flags["no-outro"],
    musicPath,
    kitPlan
  });
  console.log(
    `  -> Proje hazır: ${built.projectDir} (${built.width}x${built.height}, ${built.totalDuration}s${built.kitItemCount ? `, ${built.kitItemCount} kit öğesi` : ""})`
  );
  for (const w of built.kitWarnings || []) {
    console.warn(`  ! Kit uyarısı: ${w}`);
  }

  console.log(`\nHyperFrames check çalıştırılıyor...`);
  const checkPath = path.join(workDir, "hyperframes-check.json");
  const checkRes = runHyperframes(["check", "--json"], { cwd: projectDir, allowFailure: true });
  // Check başarısız olsa bile çıktıyı kaydet ki hatalar incelenebilsin.
  fs.writeFileSync(checkPath, checkRes.stdout || checkRes.stderr, "utf8");
  let checkOk = checkRes.status === 0;
  try {
    const parsedCheck = JSON.parse(checkRes.stdout);
    const errorCount = ["lint", "runtime", "layout"].reduce(
      (acc, k) => acc + Number(parsedCheck[k]?.errorCount || 0),
      0
    );
    const warningCount = ["lint", "runtime", "layout"].reduce(
      (acc, k) => acc + Number(parsedCheck[k]?.warningCount || 0),
      0
    );
    if (parsedCheck.ok === false) checkOk = false;
    console.log(
      `  -> Check ${checkOk ? "geçti" : "BAŞARISIZ"} (hata=${errorCount}, uyarı=${warningCount}) -> ${checkPath}`
    );
  } catch {
    console.log(`  -> Check ${checkOk ? "tamamlandı" : "BAŞARISIZ"} (exit ${checkRes.status}), çıktı: ${checkPath}`);
  }
  if (!checkOk && flags.render && !flags.force) {
    throw new Error(
      `HyperFrames check başarısız; render yapılmadı. Ayrıntılar: ${checkPath} (yine de render için --force ekleyin)`
    );
  }

  if (flags.render) {
    const finalMp4 = path.join(outRoot, `${slug}.mp4`);
    console.log(`\nMP4 render alınıyor -> ${finalMp4}`);
    runHyperframes(["render", "-o", finalMp4, "--fps", String(format.fps)], {
      cwd: projectDir,
      inherit: true
    });
    masterRenderedAudio(finalMp4, flags);
    console.log(`Final video hazır: ${finalMp4}`);

    // Render çıktısını teknik olarak doğrula: boyut, fps, süre, kare sayısı, ses
    const verify = verifyRender(finalMp4, {
      width: built.width,
      height: built.height,
      fps: format.fps,
      duration: built.totalDuration,
      expectAudio: Boolean(workingMeta.hasAudio || musicPath)
    });
    fs.writeFileSync(path.join(workDir, "render-verify.json"), JSON.stringify(verify, null, 2), "utf8");
    if (verify.ok) {
      console.log(
        `  -> Render doğrulandı (${verify.checks.width}x${verify.checks.height}, ${verify.checks.fps}fps, ${Number(verify.checks.duration).toFixed(2)}s)`
      );
    } else {
      console.error(`  ! Render doğrulaması BAŞARISIZ:\n    - ${verify.errors.join("\n    - ")}`);
      process.exitCode = 1;
    }

    if (flags.drive && !verify.ok && !flags.force) {
      console.error(`  ! Doğrulama başarısız olduğu için Drive'a yüklenmedi (yine de yüklemek için --force).`);
    } else if (flags.drive) {
      const pushRes = pushVideoToDrive(slug);
      console.log(`Drive'a yüklendi:`, pushRes);
    }
  }

  if (flags.preview) {
    console.log(`\nHyperFrames önizleme başlatılıyor...`);
    runHyperframes(["preview", "--background"], { cwd: projectDir, inherit: true });
  }
}

function main() {
  const [, , command, ...rest] = process.argv;
  const { positional, flags } = parseFlags(rest);

  switch (command) {
    case "check":
      cmdCheck();
      break;
    case "pull-assets":
      cmdPullAssets();
      break;
    case "init-sfx":
      cmdInitSfx(flags);
      break;
    case "kit":
      cmdKit(positional, flags);
      break;
    case "qa": {
      const slug = positional[0];
      if (!slug) {
        console.error("Kullanım: node src/cli.mjs qa <slug> [--freeze-sec 2.5] [--gemini] [--gemini-model <model>]");
        process.exit(1);
      }
      const freezeMinSec = flags["freeze-sec"] ? Number(flags["freeze-sec"]) : 2.5;
      if (flags.gemini) {
        console.log("Gemini kulak denetimi açık: kesim klipleri agy üzerinden Google'a gönderilecek (~30-60 sn)...");
      }
      const report = runVideoQa(slug, {
        freezeMinSec,
        gemini: Boolean(flags.gemini),
        geminiModel: typeof flags["gemini-model"] === "string" ? flags["gemini-model"] : undefined
      });
      console.log(`=== KIDIMAN Video QA — ${slug} ===`);
      console.log(`Video: ${report.video.width}x${report.video.height}, ${report.video.duration}s (${report.video.codec})`);
      console.log(`12-Kare Şerit: ${report.stripPath}`);
      console.log(
        `Ses: LUFS=${report.audio.integratedLufs ?? "-"} | TruePeak=${report.audio.truePeakDb ?? "-"} dBFS | Max=${report.audio.maxVolumeDb ?? "-"} dB | Mean=${report.audio.meanVolumeDb ?? "-"} dB`
      );
      console.log(
        `Donuk Kareler (>=${freezeMinSec}s): ${report.frozenSegments.length === 0 ? "Yok (OK)" : report.frozenSegments.map((f) => `${f.start}–${f.end}s (${f.duration}s)`).join(", ")}`
      );
      if (report.speechAudit) {
        const sa = report.speechAudit;
        const list = sa.candidates.filter((c) => c.type !== "bosluk");
        console.log(
          `Konuşma Kesimi (${sa.cutCount} kesim noktası): ${list.length === 0 ? "dinlenecek yer yok (OK)" : `${list.length} aday`}`
        );
        for (const c of sa.candidates) {
          const where = c.atCut ? " [kesimde]" : "";
          console.log(`  - ${c.time.toFixed(2)}s ${c.type}${where}: ${c.note}${c.clip ? ` -> ${path.basename(c.clip)}` : ""}`);
        }
      }
      if (report.geminiReview) {
        const gr = report.geminiReview;
        if (gr.skipped) {
          console.log(`Gemini Kulak: atlandı (${gr.skipped})`);
        } else {
          const issues = gr.items.filter((i) => i.issue);
          console.log(`Gemini Kulak (${gr.model}, ${gr.items.length} klip): ${issues.length === 0 ? "duyulur kusur yok" : `${issues.length} kusur`}`);
          for (const i of gr.items) {
            const mark = i.issue ? "!" : i.issue === false ? "ok" : "?";
            console.log(`  [${mark}] ${i.time.toFixed(2)}s (${i.sources.join("+")}) ${i.type || "-"}: ${i.note}${i.fix ? ` → ${i.fix}` : ""}`);
          }
          if (gr.summary) console.log(`  Genel: ${gr.summary}`);
          if (gr.breathSuggestions?.length) {
            console.log(`Nefes önerileri (work/nefes-onerileri.json): uygun bulduklarını work/nefes.json'a kopyalayıp process'i --reuse OLMADAN yeniden çalıştır`);
            for (const s of gr.breathSuggestions) {
              console.log(`  - "${s.after}" sonrası ${s.current}s → ${s.sec}s (kayıtta ${s.original}s)`);
            }
          }
        }
      }
      if (report.warnings.length) {
        console.log("Uyarılar:");
        for (const w of report.warnings) console.log(`  - ${w}`);
      } else {
        console.log("Durum: TEMİZ (0 uyarı)");
      }
      console.log(`Rapor: ${report.reportPath}`);
      break;
    }
    case "process":
      cmdProcess(positional, flags);
      break;
    case "push-drive":
      if (!positional[0]) {
        console.error("Kullanım: node src/cli.mjs push-drive <slug>");
        process.exit(1);
      }
      console.log(pushVideoToDrive(positional[0]));
      break;
    default:
      console.log(`CreatorOS — AI Video Studio

Komutlar:
  node src/cli.mjs check
  node src/cli.mjs pull-assets
  node src/cli.mjs init-sfx [--force]
  node src/cli.mjs kit catalog
  node src/cli.mjs kit plan <slug> [--format reels|youtube] [--topic <rozet>] [--overwrite]
  node src/cli.mjs kit apply <slug> [--plan <dosya>] [--format reels|youtube] [--topic <rozet>] [--render] [--preview]
  node src/cli.mjs qa <slug> [--freeze-sec 2.5]
  node src/cli.mjs process <video-yolu> [--format reels|youtube] [--slug <ad>] [--topic <rozet>] [--kit] [--kit-plan <dosya>] [--lang tr] [--cut-mode audio|transcript] [--no-cut] [--keep-claps] [--trim-start <sn>] [--trim-end <sn>] [--music <dosya>] [--model <whisper>] [--hotwords <terimler>] [--gap-sec <sn>] [--breath-sec <sn>] [--nefes <dosya>] [--retranscribe] [--refine-gemini] [--gemini-model <model>] [--silence-db <dB>] [--no-captions] [--apply-mistakes [auto]] [--no-outro] [--reuse] [--force-normalize] [--render] [--no-loudnorm] [--force] [--preview] [--drive]
  node src/cli.mjs push-drive <slug>
`);
  }
}

try {
  main();
} catch (err) {
  console.error(`\nHata: ${err.message}`);
  process.exit(1);
}
