import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { BRAND } from "../brand.config.mjs";
import { runHyperframes } from "./hyperframes.mjs";

function getVenvPython() {
  const candidates = [
    path.join(BRAND.root, ".venv", "Scripts", "python.exe"),
    path.join(BRAND.root, ".venv", "bin", "python")
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function transcribeVideo(
  videoPath,
  { projectDir, language = "tr", model = null, engine = "auto", hotwords = "" } = {}
) {
  // Marka ipuçları + videoya özel ipuçları (--hotwords)
  const allHotwords = [BRAND.audio.whisperHotwords, hotwords]
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .join(", ");
  // Varsayılan medium: small Türkçede kelime kaçırıyor ("daha yapalım" → "ayak olun").
  // Daha hızlı ama daha az doğru sonuç için --model small verilebilir.
  const chosenModel = model || (language === "en" ? "medium.en" : "medium");
  const transcriptPath = path.join(projectDir, "assets", "transcript.json");
  fs.mkdirSync(path.dirname(transcriptPath), { recursive: true });

  const venvPython = getVenvPython();
  const whisperScript = path.join(BRAND.root, "src", "transcribe_whisper.py");

  if (engine !== "hyperframes" && venvPython && fs.existsSync(whisperScript)) {
    const args = [
      whisperScript,
      videoPath,
      "--output",
      transcriptPath,
      "--model",
      chosenModel
    ];
    if (language) args.push("--language", language);
    if (allHotwords) {
      args.push("--hotwords", allHotwords);
    }

    const res = spawnSync(venvPython, args, {
      cwd: projectDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"]
    });

    if (res.status !== 0) {
      throw new Error(
        `faster-whisper transkript hatası:\n${res.stderr || res.stdout}`
      );
    }

    const transcript = JSON.parse(fs.readFileSync(transcriptPath, "utf8"));
    const words = cleanWords(extractWords(transcript));
    return {
      transcriptPath,
      engine: "faster-whisper",
      language,
      model: chosenModel,
      text: words.map((w) => w.text).join(" "),
      words
    };
  }

  // Fallback to HyperFrames CLI transcribe
  const args = ["transcribe", videoPath, "--model", chosenModel, "--json"];
  if (language && !chosenModel.endsWith(".en")) {
    args.push("--language", language);
  }

  const raw = runHyperframes(args, { cwd: projectDir });
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const jsonStart = raw.indexOf("{");
    if (jsonStart !== -1) {
      parsed = JSON.parse(raw.slice(jsonStart));
    }
  }

  if (parsed && parsed.ok === false) {
    throw new Error(
      `Transkript motoru kullanılamıyor (${parsed.reason || "unknown"}). Yerel .venv içine faster-whisper kurun: py -3.13 -m venv .venv && .venv\\Scripts\\pip install faster-whisper`
    );
  }

  const outPath = parsed?.outputPath || parsed?.path || transcriptPath;
  let transcript = parsed;
  if (fs.existsSync(outPath)) {
    transcript = JSON.parse(fs.readFileSync(outPath, "utf8"));
  }

  const words = cleanWords(extractWords(transcript));
  return {
    transcriptPath: outPath,
    engine: "hyperframes",
    language,
    model: chosenModel,
    text: words.map((w) => w.text).join(" "),
    words
  };
}

function extractWords(transcript) {
  if (!transcript) return [];
  if (Array.isArray(transcript.words) && transcript.words.length) {
    return transcript.words;
  }
  if (Array.isArray(transcript.segments)) {
    const out = [];
    for (const seg of transcript.segments) {
      if (Array.isArray(seg.words) && seg.words.length) {
        out.push(...seg.words);
      } else if (seg.text) {
        const tokens = seg.text.trim().split(/\s+/).filter(Boolean);
        const start = Number(seg.start ?? 0);
        const end = Number(seg.end ?? start + 1);
        const span = Math.max(0.1, end - start);
        const step = span / Math.max(1, tokens.length);
        tokens.forEach((tok, i) => {
          out.push({
            text: tok,
            start: start + i * step,
            end: start + (i + 1) * step
          });
        });
      }
    }
    return out;
  }
  return [];
}

export function cleanWords(rawWords) {
  const cleaned = [];
  for (let i = 0; i < rawWords.length; i++) {
    const w = rawWords[i];
    const text = String(w.text ?? w.word ?? "").trim();
    if (!text) continue;
    if (/^[\[(♪].*[\])♪]?$/.test(text) || text.includes("\uFFFD")) continue;
    const start = Number(w.start ?? 0);
    const end = Math.max(start + 0.08, Number(w.end ?? start + 0.25));
    cleaned.push({
      id: `w${cleaned.length}`,
      text,
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3))
    });
  }
  return cleaned;
}

export function buildCaptionGroups(
  words,
  { maxWords = 3, pauseBreakSec = 0.28, minStartSec = 0.12 } = {}
) {
  if (!words.length) return [];

  const groups = [];
  let bucket = [];

  const flush = () => {
    if (!bucket.length) return;
    const first = bucket[0];
    const last = bucket[bucket.length - 1];
    const start = Math.max(minStartSec, first.start);
    const end = Math.max(start + 0.25, last.end);
    groups.push({
      id: `cg${groups.length}`,
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3)),
      text: bucket.map((w) => w.text).join(" "),
      words: bucket.map((w, idx) => ({
        ...w,
        id: w.id || `w${idx}`,
        start: Number(Math.max(start, w.start).toFixed(3)),
        end: Number(Math.min(end, Math.max(w.start + 0.08, w.end)).toFixed(3))
      }))
    });
    bucket = [];
  };

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = bucket[bucket.length - 1];

    if (prev) {
      const gap = w.start - prev.end;
      const prevEndedSentence = /[.!?…]$/.test(prev.text);
      if (bucket.length >= maxWords || gap >= pauseBreakSec || prevEndedSentence) {
        flush();
      }
    }
    bucket.push(w);
  }
  flush();

  for (let i = 0; i < groups.length - 1; i++) {
    const cur = groups[i];
    const next = groups[i + 1];
    if (cur.end > next.start - 0.04) {
      cur.end = Number(Math.max(cur.start + 0.18, next.start - 0.04).toFixed(3));
    }
  }

  return groups;
}
