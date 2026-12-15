// Gemini ile "kulak" denetimi: kesim noktalarını ve yerel denetimin adaylarını Gemini 4 Neon'a
// (Antigravity CLI `agy` üzerinden, kullanıcının kendi hesabıyla) dinletir.
//
// - Her nokta için ortası (1.5. sn) nokta olan 3 sn'lik bir mp3 klip hazırlanır.
// - Klipler tarafsız adlandırılır (klip-01.mp3 ...) ve modele yerel denetimin ne bulduğu SÖYLENMEZ;
//   böylece beklenen hatayı onaylamaya yönelmez (bağımsız kulak).
// - Sonuç yine ÖNERİDİR: model saniyeyi kaydırabilir ya da olmayan bir sorun duyabilir. Son karar kullanıcıda.
//
// Gizlilik: klipler Google'a gider. Bu yüzden yalnızca `qa --gemini` ile açıkça çağrılır.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

export const DEFAULT_GEMINI_MODEL = "gemini-4-neon-medium";
const CLIP_SEC = 3;
const MAX_CLIPS = 20;

const RESULT_SCHEMA = {
  type: "object",
  properties: {
    ses_islenebildi: {
      type: "boolean",
      description: "Ses dosyalarının içeriğini gerçekten dinleyebildiysen true; yalnızca ad/meta veriden tahmin ettiysen false."
    },
    klipler: {
      type: "array",
      items: {
        type: "object",
        properties: {
          dosya: { type: "string" },
          sozler: { type: "string", description: "Klipte duyulan sözler" },
          sorun: { type: "boolean", description: "Dinleyicinin fark edeceği bir kurgu kusuru var mı" },
          tur: {
            type: "string",
            enum: ["hece_kesik", "delik_tik", "seviye_farki", "nefes_kesik", "tokezleme", "dogal", "diger"]
          },
          saniye: { type: "number", description: "Kusurun klip içindeki yaklaşık saniyesi (yoksa 1.5)" },
          aciklama: { type: "string" },
          oneri: { type: "string", description: "Nasıl düzeltilebilir (ör. kesimi 80 ms sonraya al)" }
        },
        required: ["dosya", "sorun", "tur", "aciklama"]
      }
    },
    genel: { type: "string", description: "Kesimlerin genel ritmi hakkında kısa görüş" }
  },
  required: ["ses_islenebildi", "klipler"]
};

function buildPrompt(files) {
  return [
    "Bu klasördeki mp3 dosyalarını sırayla DİNLE. Ses içeriğini doğrudan işle; dosya adından veya meta veriden tahmin etme.",
    "Her biri Türkçe konuşan bir içerik üreticisinin kurgulanmış videosundan 3 saniyelik bir parça.",
    "Her klibin ortasında (yaklaşık 1.5. saniye) bir kurgu kesimi var ya da olabilir.",
    "Her klip için kurgu açısından değerlendir: kesim duyuluyor mu? Hece veya kelime sonu yutulmuş mu (hece_kesik),",
    "tık/delik var mı (delik_tik), kesimin iki yanında ses seviyesi ya da oda sesi farklı mı (seviye_farki),",
    "nefes yarıda kesilmiş mi (nefes_kesik), cümle tökezliyor ya da duraklama doğal olmayan şekilde kısalmış mı (tokezleme)?",
    "Kusur yoksa tur=dogal ve sorun=false yaz. Emin olmadığın şeyi sorun diye işaretleme; dinleyicinin gerçekten fark edeceği kusurları işaretle.",
    "Sesi işleyemiyorsan ses_islenebildi=false yaz ve tahmin yürütme.",
    "",
    `Dosyalar: ${files.join(", ")}`
  ].join("\n");
}

function makeClip(srcPath, center, outPath) {
  const start = Math.max(0, center - CLIP_SEC / 2);
  const res = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-ss", start.toFixed(3), "-t", String(CLIP_SEC), "-i", srcPath, "-vn", "-ac", "1", "-b:a", "128k", outPath],
    { encoding: "utf8" }
  );
  if (res.status !== 0) throw new Error(`Klip üretilemedi (${center}s): ${String(res.stderr).slice(-300)}`);
  return start;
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
  if (resp && typeof resp === "object") return { result: resp, usage: envelope.usage };
  const text = String(resp ?? "");
  try {
    return { result: JSON.parse(text), usage: envelope.usage };
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error(`Gemini yanıtında JSON yok:\n${text.slice(0, 600)}`);
    return { result: JSON.parse(m[0]), usage: envelope.usage };
  }
}

/**
 * @param {object} p
 * @param {string} p.audioPath  Konuşma kaynağı (kesilmiş footage)
 * @param {Array<{time:number, source:string}>} p.points  Dinlenecek noktalar (kesimler + yerel adaylar)
 * @param {string} p.outDir     Kliplerin ve sonucun yazılacağı klasör (her çalıştırmada temizlenir)
 */
export function reviewCutsWithGemini({ audioPath, points, outDir, model = DEFAULT_GEMINI_MODEL, timeoutSec = 300 }) {
  // Birbirine 1 sn'den yakın noktaları tek klipte birleştir
  const sorted = [...points].sort((a, b) => a.time - b.time);
  const merged = [];
  for (const p of sorted) {
    const last = merged[merged.length - 1];
    if (last && p.time - last.time < 1.0) last.sources.push(p.source);
    else merged.push({ time: p.time, sources: [p.source] });
  }
  const selected = merged.slice(0, MAX_CLIPS);
  if (!selected.length) return { skipped: "dinlenecek kesim noktası yok", items: [] };

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const clips = selected.map((p, i) => {
    const file = `klip-${String(i + 1).padStart(2, "0")}.mp3`;
    const clipStart = makeClip(audioPath, p.time, path.join(outDir, file));
    return { ...p, file, clipStart };
  });
  const schemaPath = path.join(outDir, "sema.json");
  fs.writeFileSync(schemaPath, JSON.stringify(RESULT_SCHEMA, null, 2), "utf8");

  const res = spawnSync(
    "agy",
    [
      "-p", buildPrompt(clips.map((c) => c.file)),
      "--model", model,
      "--output-format", "json",
      "--json-schema", schemaPath,
      "--print-timeout", `${timeoutSec}s`
    ],
    { cwd: outDir, encoding: "utf8", maxBuffer: 20 * 1024 * 1024, timeout: (timeoutSec + 60) * 1000, windowsHide: true }
  );
  if (res.error) {
    throw new Error(
      res.error.code === "ENOENT"
        ? "agy bulunamadı (Antigravity CLI kurulu ve PATH'te olmalı, 'agy login' ile giriş yapılmış olmalı)."
        : `agy çalıştırılamadı: ${res.error.message}`
    );
  }
  if (res.status !== 0) throw new Error(`agy hata kodu ${res.status}:\n${(res.stderr || res.stdout || "").slice(-800)}`);

  const { result, usage } = parseAgyResult(res.stdout);
  fs.writeFileSync(path.join(outDir, "gemini-yanit.json"), JSON.stringify(result, null, 2), "utf8");

  const byFile = new Map((result.klipler || []).map((k) => [k.dosya?.replace(/^.*[\\/]/, ""), k]));
  const items = clips.map((c) => {
    const k = byFile.get(c.file) || null;
    const inClip = Number.isFinite(Number(k?.saniye)) ? Number(k.saniye) : CLIP_SEC / 2;
    return {
      file: path.join(outDir, c.file),
      point: Number(c.time.toFixed(3)),
      sources: c.sources,
      heard: k ? k.sozler || "" : null,
      issue: k ? Boolean(k.sorun) : null,
      type: k?.tur || null,
      time: Number((c.clipStart + inClip).toFixed(2)),
      note: k?.aciklama || (k ? "" : "model bu klibi yanıtlamadı"),
      fix: k?.oneri || ""
    };
  });

  return {
    model,
    audioProcessed: result.ses_islenebildi !== false,
    summary: result.genel || "",
    usage,
    items
  };
}
