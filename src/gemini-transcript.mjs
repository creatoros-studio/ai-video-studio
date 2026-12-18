// Gemini ile transkript düzeltme (--refine-gemini).
//
// Whisper kelimeleri ve zamanları çıkarır; bu modül iki şeyi iyileştirir:
//  1) METİN: Gemini (Antigravity CLI `agy`) sesi dinleyip Whisper metnini düzeltir: yanlış duyulan kelime,
//     teknik terim / özel isim, noktalama. Zamanlar Whisper'dan kalır; değişen kelimeler Whisper'ın aynı
//     aralığına harf sayısıyla orantılı yerleştirilir.
//  2) ZAMAN (yerel, Google'a bir şey gitmez): Whisper bazen kelimeyi ses bitmeden bitmiş sayar
//     ("düzeltiyorum" 24.79'da biter, ses 25.08'e kadar sürer) ve kesim heceyi yutabilir; bazen de sonu
//     sessizliğin içine uzatır ve duraklama kesilmez. Kelime sınırları ses enerjisine göre düzeltilir.
//
// Gizlilik: ses Google'a gider. Bu yüzden yalnızca --refine-gemini ile açıkça çağrılır.
// Gemini'nin değişiklikleri work/gemini-duzeltmeler.md'ye yazılır; son karar kullanıcıda.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { BRAND } from "../brand.config.mjs";
import { DEFAULT_GEMINI_MODEL } from "./gemini-review.mjs";

const r3 = (n) => Number(Number(n).toFixed(3));
const norm = (t) => String(t).toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "");

const SCHEMA = {
  type: "object",
  properties: {
    ses_islenebildi: {
      type: "boolean",
      description: "Ses dosyasının içeriğini gerçekten dinleyebildiysen true; yalnızca metinden tahmin ettiysen false."
    },
    metin: { type: "string", description: "Düzeltilmiş transkriptin tamamı" },
    degisiklikler: {
      type: "array",
      items: {
        type: "object",
        properties: { once: { type: "string" }, sonra: { type: "string" }, neden: { type: "string" } },
        required: ["once", "sonra"]
      }
    }
  },
  required: ["ses_islenebildi", "metin", "degisiklikler"]
};

function buildPrompt(whisperText, { language, hotwords }) {
  return [
    `ses.mp3 dosyasını DİNLE (içeriği doğrudan işle, dosya adından veya metinden tahmin etme). Dil: ${language}.`,
    "Aşağıda aynı sesin otomatik (Whisper) transkripti var. Görevin bu transkripti sese bakarak düzeltmek:",
    "yanlış duyulmuş / eksik / fazla kelimeler, yanlış yazılmış teknik terim ve özel isimler, noktalama.",
    "Konuşmacının GERÇEKTEN söylediğini yaz. Dil bilgisini güzelleştirme, söylenmemiş kelime ekleme.",
    "Dolgu seslerini (ııı, eee), tekrarları, yarım kalan kelimeleri ve tekrar çekim sözlerini SİLME, duyulduğu gibi bırak:",
    "bunlar sonradan ayrı bir adımda kullanıcıya kesim önerisi olarak gösteriliyor.",
    hotwords ? `Videoda geçebilecek özel isim ve terimler: ${hotwords}.` : "",
    "Değiştirdiğin her yeri degisiklikler listesine yaz. Sesi işleyemiyorsan ses_islenebildi=false yaz ve metni değiştirme.",
    "",
    "WHISPER:",
    whisperText
  ]
    .filter((l) => l !== "")
    .join("\n");
}

function parseAgyResult(stdout) {
  let envelope;
  try {
    envelope = JSON.parse(stdout);
  } catch {
    const m = stdout.match(/\{[\s\S]*\}\s*$/);
    if (!m) throw new Error(`agy çıktısı okunamadı:\n${stdout.slice(-600)}`);
    envelope = JSON.parse(m[0]);
  }
  if (envelope.status && envelope.status !== "SUCCESS") {
    throw new Error(`agy başarısız (${envelope.status}): ${String(envelope.response || envelope.error || "").slice(0, 600)}`);
  }
  const resp = envelope.response;
  if (resp && typeof resp === "object") return resp;
  const text = String(resp ?? "");
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error(`Gemini yanıtında JSON yok:\n${text.slice(0, 600)}`);
    return JSON.parse(m[0]);
  }
}

/** a ve b token dizilerinin en uzun ortak alt dizisindeki eşleşen [i, j] çiftleri */
function lcsPairs(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

/**
 * Düzeltilmiş metni Whisper zamanlarına oturtur. Eşleşen kelime Whisper zamanını alır; değişen/eklenen
 * kelimeler yerini aldıkları Whisper aralığına (yoksa komşu kelimeler arasındaki boşluğa) harf sayısıyla
 * orantılı dağıtılır.
 */
export function alignTextToWords(words, fixedText) {
  const tokens = String(fixedText).split(/\s+/).filter(Boolean);
  const pairs = lcsPairs(words.map((w) => norm(w.text)), tokens.map(norm));
  const anchors = [[-1, -1], ...pairs, [words.length, tokens.length]];
  const out = [];
  for (let k = 0; k < anchors.length - 1; k++) {
    const [ai, aj] = anchors[k];
    const [bi, bj] = anchors[k + 1];
    if (ai >= 0) out.push({ text: tokens[aj], start: words[ai].start, end: words[ai].end });
    const newToks = tokens.slice(aj + 1, bj);
    if (!newToks.length) continue;
    const replaced = words.slice(ai + 1, bi);
    let s;
    let e;
    if (replaced.length) {
      s = replaced[0].start;
      e = replaced[replaced.length - 1].end;
    } else {
      s = ai >= 0 ? words[ai].end : Math.max(0, (words[0]?.start ?? 0.3) - 0.3);
      e = bi < words.length ? words[bi].start : s + 0.3;
      if (e - s < 0.08 * newToks.length) e = s + 0.08 * newToks.length;
    }
    const total = newToks.reduce((p, t) => p + Math.max(1, norm(t).length), 0);
    let t = s;
    for (const tok of newToks) {
      const d = ((e - s) * Math.max(1, norm(tok).length)) / total;
      out.push({ text: tok, start: r3(t), end: r3(t + d) });
      t += d;
    }
  }
  return { words: out.map((w, i) => ({ id: `w${i}`, ...w })), matched: pairs.length };
}

const ENV_SR = 16000;
const ENV_FRAME = 160; // 10 ms

function speechEnvelope(audioPath) {
  const res = spawnSync(
    "ffmpeg",
    ["-v", "error", "-nostdin", "-i", audioPath, "-vn", "-ac", "1", "-ar", String(ENV_SR), "-af", "highpass=f=120", "-f", "f32le", "-"],
    { maxBuffer: 1024 * 1024 * 1024 }
  );
  if (res.status !== 0) throw new Error(`Ses okunamadı: ${String(res.stderr || "").slice(-300)}`);
  const x = new Float32Array(res.stdout.buffer, res.stdout.byteOffset, Math.floor(res.stdout.length / 4));
  const n = Math.floor(x.length / ENV_FRAME);
  const env = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let p = 0;
    for (let j = i * ENV_FRAME; j < (i + 1) * ENV_FRAME; j++) p += x[j] * x[j];
    env[i] = 10 * Math.log10(p / ENV_FRAME + 1e-14);
  }
  const sorted = Array.from(env).sort((a, b) => a - b);
  const floor = sorted[Math.floor(n * 0.1)] ?? -90;
  return { env, floor };
}

/**
 * Kelime sınırlarını sese göre düzeltir: önce genişletir (komşu kelimeye taşmadan), sonra sessiz kuyrukları kırpar.
 * Ses, kelime sonundan sonra kesintisiz sürüyorsa (30 ms'den uzun sessizlik görülene kadar) son uzatılır;
 * başlangıç için de aynısı geriye doğru yapılır.
 * Eşik konuşmanın kendi seviyesine göredir (medyanın speechDropDb altı): nefes ve oda sesi genelde
 * konuşmadan 17 dB+ aşağıdadır ve kelimeye katılmaz. Aksi halde duraklamalar kısa görünür, kesim gevşer.
 */
export function extendWordsToSpeech(words, audioPath, { maxExtendSec = 0.5, gapFrames = 3, speechDropDb = 14, trimMinSec = 0.1, trimMarginSec = 0.06, minWordSec = 0.08 } = {}) {
  const { env, floor } = speechEnvelope(audioPath);
  const fps = ENV_SR / ENV_FRAME;
  const inside = [];
  for (const w of words) {
    for (let f = Math.floor(w.start * fps); f < w.end * fps && f < env.length; f++) inside.push(env[f]);
  }
  inside.sort((a, b) => a - b);
  const speechMedian = inside.length ? inside[Math.floor(inside.length / 2)] : floor + 30;
  const threshold = Math.max(floor + 15, speechMedian - speechDropDb);
  const loud = (f) => f >= 0 && f < env.length && env[f] > threshold;
  const out = words.map((w) => ({ ...w }));
  const changed = [];

  for (let i = 0; i < out.length; i++) {
    const w = out[i];
    const limit = Math.min(i + 1 < out.length ? out[i + 1].start : Infinity, w.end + maxExtendSec);
    let f = Math.floor(w.end * fps);
    let lastLoud = -1;
    let quiet = 0;
    while (f / fps < limit && quiet < gapFrames) {
      if (loud(f)) {
        lastLoud = f;
        quiet = 0;
      } else quiet++;
      f++;
    }
    if (lastLoud >= 0) {
      const newEnd = r3(Math.min(limit, (lastLoud + 1) / fps));
      if (newEnd - w.end >= 0.04) {
        changed.push({ text: w.text, edge: "son", from: w.end, to: newEnd });
        w.end = newEnd;
      }
    }
  }
  for (let i = 0; i < out.length; i++) {
    const w = out[i];
    const limit = Math.max(i > 0 ? out[i - 1].end : 0, w.start - maxExtendSec);
    let f = Math.ceil(w.start * fps) - 1;
    let firstLoud = -1;
    let quiet = 0;
    while (f / fps > limit && quiet < gapFrames) {
      if (loud(f)) {
        firstLoud = f;
        quiet = 0;
      } else quiet++;
      f--;
    }
    if (firstLoud >= 0) {
      const newStart = r3(Math.max(limit, firstLoud / fps));
      if (w.start - newStart >= 0.04) {
        changed.push({ text: w.text, edge: "baş", from: w.start, to: newStart });
        w.start = newStart;
      }
    }
  }
  // Whisper sonu sessizliğin içine uzatabiliyor ("Kıdıman" 9.50'de biter, ses ~9.1'de bitmiş): duraklama
  // olduğundan kısa görünür ve kesilmez. Kelimenin sonundaki ≥ trimMinSec sessiz kuyruk, son yüksek kareden
  // trimMarginSec sonrasına kadar kırpılır (başlangıç için simetrik). Kelime en az minWordSec kalır.
  const trimMin = Math.round(trimMinSec * fps);
  const margin = trimMarginSec;
  for (const w of out) {
    const a = Math.floor(w.start * fps);
    const b = Math.min(env.length, Math.ceil(w.end * fps));
    let last = -1;
    let first = -1;
    for (let f = a; f < b; f++) {
      if (loud(f)) {
        if (first < 0) first = f;
        last = f;
      }
    }
    if (last < 0) continue; // hiç yüksek kare yok: dokunma
    if (b - 1 - last >= trimMin) {
      const newEnd = r3(Math.max(w.start + minWordSec, (last + 1) / fps + margin));
      if (w.end - newEnd >= 0.04) {
        changed.push({ text: w.text, edge: "son", from: w.end, to: newEnd });
        w.end = newEnd;
      }
    }
    if (first - a >= trimMin) {
      const newStart = r3(Math.min(w.end - minWordSec, first / fps - margin));
      if (newStart - w.start >= 0.04) {
        changed.push({ text: w.text, edge: "baş", from: w.start, to: newStart });
        w.start = newStart;
      }
    }
  }
  return { words: out, changed };
}

function renderChangesMarkdown({ model, changes, timing, rejected }) {
  const lines = [`# Gemini transkript düzeltmeleri (${model})`, ""];
  if (rejected) {
    lines.push(`**Gemini düzeltmesi kullanılmadı:** ${rejected}`, "");
  } else {
    lines.push("Gemini'nin metinde değiştirdikleri. Yanlış bulduğun varsa söyle; altyazı ve kesim bu metne göre yapıldı.", "");
    if (!changes.length) lines.push("- (değişiklik yok)");
    for (const c of changes) lines.push(`- "${c.once}" → "${c.sonra}"${c.neden ? ` — ${c.neden}` : ""}`);
    lines.push("");
  }
  lines.push("## Sese göre uzatılan kelime sınırları (yerel)", "");
  if (!timing.length) lines.push("- (yok)");
  for (const t of timing) lines.push(`- "${t.text}" ${t.edge}: ${t.from}s → ${t.to}s`);
  return lines.join("\n") + "\n";
}

/**
 * @param {object} p
 * @param {string} p.audioPath  Kelime zamanlarının ait olduğu video/ses
 * @param {Array} p.words       Whisper kelimeleri (cleanWords çıktısı)
 * @param {string} p.workDir    Önbellek ve rapor klasörü
 */
export function refineTranscriptWithGemini({
  audioPath,
  words,
  workDir,
  language = "tr",
  hotwords = "",
  model = DEFAULT_GEMINI_MODEL,
  timeoutSec = 600,
  force = false
}) {
  const geminiDir = path.join(workDir, "gemini-transkript");
  const cachePath = path.join(geminiDir, "sonuc.json");
  const whisperKey = crypto
    .createHash("sha256")
    .update(JSON.stringify(words.map((w) => [w.text, w.start, w.end])))
    .digest("hex");

  let result = null;
  let cached = false;
  if (!force && fs.existsSync(cachePath)) {
    try {
      const c = JSON.parse(fs.readFileSync(cachePath, "utf8"));
      if (c.whisperKey === whisperKey && c.model === model) {
        result = c.result;
        cached = true;
      }
    } catch {}
  }

  if (!result) {
    fs.rmSync(geminiDir, { recursive: true, force: true });
    fs.mkdirSync(geminiDir, { recursive: true });
    const mp3 = path.join(geminiDir, "ses.mp3");
    const ff = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", audioPath, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", mp3], {
      encoding: "utf8"
    });
    if (ff.status !== 0) throw new Error(`Ses çıkarılamadı: ${String(ff.stderr).slice(-300)}`);
    const schemaPath = path.join(geminiDir, "sema.json");
    fs.writeFileSync(schemaPath, JSON.stringify(SCHEMA, null, 2), "utf8");
    const allHotwords = [BRAND.audio.whisperHotwords, hotwords].map((s) => String(s || "").trim()).filter(Boolean).join(", ");
    const res = spawnSync(
      "agy",
      [
        "-p", buildPrompt(words.map((w) => w.text).join(" "), { language, hotwords: allHotwords }),
        "--model", model,
        "--output-format", "json",
        "--json-schema", schemaPath,
        "--print-timeout", `${timeoutSec}s`
      ],
      { cwd: geminiDir, encoding: "utf8", maxBuffer: 20 * 1024 * 1024, timeout: (timeoutSec + 60) * 1000, windowsHide: true }
    );
    if (res.error) {
      throw new Error(
        res.error.code === "ENOENT"
          ? "agy bulunamadı (Antigravity CLI kurulu ve PATH'te olmalı, 'agy login' ile giriş yapılmış olmalı)."
          : `agy çalıştırılamadı: ${res.error.message}`
      );
    }
    if (res.status !== 0) throw new Error(`agy hata kodu ${res.status}:\n${(res.stderr || res.stdout || "").slice(-800)}`);
    result = parseAgyResult(res.stdout);
    fs.writeFileSync(cachePath, JSON.stringify({ whisperKey, model, result }, null, 2), "utf8");
  }

  // Güvenlik: ses işlenmediyse ya da metin Whisper'dan çok uzaklaştıysa Gemini metni kullanılmaz
  let rejected = null;
  let textWords = words;
  if (result.ses_islenebildi === false) {
    rejected = "Gemini sesi işleyemediğini bildirdi.";
  } else if (!String(result.metin || "").trim()) {
    rejected = "Gemini boş metin döndürdü.";
  } else {
    const aligned = alignTextToWords(words, result.metin);
    const ratio = words.length ? aligned.matched / words.length : 1;
    if (ratio < 0.6) {
      rejected = `Gemini metni Whisper'dan fazla uzak (kelimelerin yalnızca %${Math.round(ratio * 100)}'i eşleşti).`;
    } else {
      textWords = aligned.words;
    }
  }

  const timing = extendWordsToSpeech(textWords, audioPath);
  const changes = rejected ? [] : result.degisiklikler || [];
  const mdPath = path.join(workDir, "gemini-duzeltmeler.md");
  fs.writeFileSync(mdPath, renderChangesMarkdown({ model, changes, timing: timing.changed, rejected }), "utf8");

  return {
    words: timing.words.map((w, i) => ({ ...w, id: `w${i}` })),
    model,
    cached,
    rejected,
    changes,
    timingChanges: timing.changed,
    reportPath: mdPath
  };
}
