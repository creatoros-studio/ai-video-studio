// Konuşma kesimi denetimi: kesilmiş konuşma sesinde kulakla dinlenmesi gereken yerleri bulur.
// Hiçbir şeyi kendisi düzeltmez; bulduğu her şey ADAYDIR (saniye + 3 sn'lik dinleme klibi).
// Karar kulağa (kullanıcıya ya da ileride sesli bir modele) aittir.
//
//  delik    : sesin dijital sıfıra düştüğü ≥15 ms'lik yer, çevresi duyulur seviyedeyse "tık / delik" gibi duyulur
//  kesik    : konuşmadan sessizliğe 10 ms içinde ≥19 dB düşüş (200–4000 Hz): kelime sonu / hece kesilmiş olabilir.
//             Doğal kelime sonu yavaş söner; ani düşüş çoğunlukla kesim izidir.
//  sicrama  : kesim noktasının iki yanında konuşma seviyesi ≥4 dB farklı (iki ayrı çekim birleşmiş gibi duyulur)
//  bosluk   : 2 sn'den uzun dijital sessizlik (bilerek bırakılmış olabilir, yalnızca bilgi)
//
// Kesim noktaları (work/edl.json, work/mistakes-edl.json) biliniyorsa her aday en yakın kesime göre işaretlenir;
// kesime 0.25 sn'den yakın adaylar "kesimde" sayılır ve önce bunlar dinlenmelidir.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const SR = 48000;
const FRAME = 240; // 5 ms

function decodeMono(filePath, filter = null) {
  const args = ["-v", "error", "-nostdin", "-i", filePath, "-vn", "-ac", "1", "-ar", String(SR)];
  if (filter) args.push("-af", filter);
  args.push("-f", "f32le", "-");
  const res = spawnSync("ffmpeg", args, { maxBuffer: 1024 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`Ses okunamadı (${path.basename(filePath)}): ${String(res.stderr || "").slice(-400)}`);
  }
  const buf = res.stdout;
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 4));
}

/** 5 ms'lik pencerelerde dB zarfı */
function envelopeDb(x) {
  const n = Math.floor(x.length / FRAME);
  const env = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let p = 0;
    for (let j = i * FRAME; j < (i + 1) * FRAME; j++) p += x[j] * x[j];
    env[i] = 10 * Math.log10(p / FRAME + 1e-14);
  }
  return env;
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

const r3 = (n) => Number(Number(n).toFixed(3));

function findDigitalZeros(x, env) {
  const out = [];
  let i = 0;
  while (i < x.length) {
    if (Math.abs(x[i]) >= 1e-7) {
      i++;
      continue;
    }
    let j = i;
    while (j < x.length && Math.abs(x[j]) < 1e-7) j++;
    const dur = (j - i) / SR;
    const atEdge = i === 0 || j >= x.length - 1;
    if (dur >= 0.015 && !atEdge) {
      const fb = Math.floor(i / FRAME);
      const fe = Math.floor(j / FRAME);
      const around = [
        ...env.slice(Math.max(0, fb - 40), fb),
        ...env.slice(fe + 1, fe + 41)
      ].filter((v) => v > -120);
      const level = median(around) ?? -120;
      if (dur > 2) {
        out.push({ type: "bosluk", time: r3(i / SR), durationMs: Math.round(dur * 1000), note: "2 sn'den uzun tam sessizlik (bilerek bırakılmış olabilir)" });
      } else if (level > -60) {
        out.push({
          type: "delik",
          time: r3(i / SR),
          durationMs: Math.round(dur * 1000),
          note: `${Math.round(dur * 1000)} ms tam sessizlik, çevresi ${level.toFixed(0)} dB: tık/delik gibi duyulabilir`
        });
      }
    }
    i = j;
  }
  return out;
}

/** Konuşmanın ani bitişleri: 10 ms içinde ≥19 dB düşüş ve ardından en az 60 ms sessizlik */
function findAbruptEnds(envSpeech, speechMedian) {
  const out = [];
  const activeFloor = speechMedian - 20; // konuşma sayılacak en düşük seviye
  for (let i = 4; i < envSpeech.length - 14; i++) {
    const before = Math.max(envSpeech[i - 1], envSpeech[i]);
    if (before < activeFloor) continue;
    const after = envSpeech[i + 2];
    const drop = before - after;
    if (drop < 19) continue;
    // sonrasında gerçekten sessizlik mi (yeniden konuşmaya dönmüyor mu)?
    let quiet = true;
    for (let k = i + 2; k < i + 14; k++) {
      if (envSpeech[k] > before - 15) {
        quiet = false;
        break;
      }
    }
    if (!quiet) continue;
    out.push({
      type: "kesik",
      time: r3(((i + 1) * FRAME) / SR),
      dropDb: Number(drop.toFixed(1)),
      note: `konuşma 10 ms içinde ${drop.toFixed(0)} dB düşüyor: hece/kelime sonu kesilmiş olabilir`
    });
    i += 20; // aynı kenarı birden çok kez sayma
  }
  return out;
}

/** Kesim noktasının iki yanındaki konuşma seviyesi farkı */
function findLevelJumps(envSpeech, joins, speechMedian) {
  const out = [];
  const activeFloor = speechMedian - 20;
  const win = Math.round(1.5 / (FRAME / SR)); // 1.5 sn
  for (const t of joins) {
    const c = Math.round(t / (FRAME / SR));
    const pre = [...envSpeech.slice(Math.max(0, c - win), c)].filter((v) => v >= activeFloor);
    const post = [...envSpeech.slice(c, c + win)].filter((v) => v >= activeFloor);
    if (pre.length < 40 || post.length < 40) continue; // yeterli konuşma yok
    const diff = median(post) - median(pre);
    if (Math.abs(diff) >= 4) {
      out.push({
        type: "sicrama",
        time: r3(t),
        diffDb: Number(diff.toFixed(1)),
        note: `kesimden sonra konuşma ${diff > 0 ? "+" : ""}${diff.toFixed(1)} dB: iki çekim farklı seviyede birleşmiş olabilir`
      });
    }
  }
  return out;
}

/** Bir zamanı, tutulan parçalar birleştirildikten sonraki zaman çizgisine taşır (kesilmişse null). */
function mapThroughKeeps(t, keeps) {
  let acc = 0;
  for (const k of keeps) {
    if (t >= k.start - 1e-6 && t <= k.end + 1e-6) return acc + (t - k.start);
    acc += k.end - k.start;
  }
  return null;
}

function joinsOf(keeps) {
  const joins = [];
  let acc = 0;
  keeps.forEach((k, i) => {
    acc += k.end - k.start;
    if (i < keeps.length - 1) joins.push(acc);
  });
  return joins;
}

const keepsDuration = (keeps) => keeps.reduce((a, k) => a + (k.end - k.start), 0);

/**
 * work/edl.json ve work/mistakes-edl.json'dan, denetlenen dosyanın zaman çizgisindeki kesim noktalarını çıkarır.
 * Dosyalar önceki çalıştırmalardan kalmış olabileceği için yalnızca süresi tutan aşamalar kullanılır.
 */
export function loadCutJoins(workDir, footageDuration) {
  const read = (name) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(workDir, name), "utf8"));
    } catch {
      return null;
    }
  };
  const tol = 0.15;
  const edl = read("edl.json");
  const mistakes = read("mistakes-edl.json");
  const edlKeeps = Array.isArray(edl?.keepSegments) ? edl.keepSegments : null;
  const misKeeps = Array.isArray(mistakes?.keepSegments) ? mistakes.keepSegments : null;

  if (misKeeps && Math.abs(keepsDuration(misKeeps) - footageDuration) <= tol) {
    const joins = joinsOf(misKeeps);
    if (edlKeeps) {
      for (const j of joinsOf(edlKeeps)) {
        const m = mapThroughKeeps(j, misKeeps);
        if (m !== null) joins.push(m);
      }
    }
    return joins.sort((a, b) => a - b);
  }
  if (edlKeeps && Math.abs(keepsDuration(edlKeeps) - footageDuration) <= tol) {
    return joinsOf(edlKeeps);
  }
  return [];
}

function makeClip(srcPath, center, outPath) {
  const start = Math.max(0, center - 1.5);
  const res = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-ss", start.toFixed(3), "-t", "3", "-i", srcPath, "-vn", "-ac", "1", "-b:a", "128k", outPath],
    { encoding: "utf8" }
  );
  return res.status === 0;
}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}.${(s % 60).toFixed(3).padStart(6, "0")}`;

/**
 * Konuşma sesini denetler.
 * @param {string} audioPath  Konuşma kaynağı (efekt/müzik eklenmemiş kesilmiş video ya da WAV)
 * @param {object} opts { joins: kesim saniyeleri, clipDir: dinleme klipleri klasörü (verilmezse klip yok) }
 */
export function auditSpeechCuts(audioPath, { joins = [], clipDir = null } = {}) {
  const x = decodeMono(audioPath);
  const env = envelopeDb(x);
  const envSpeech = envelopeDb(decodeMono(audioPath, "highpass=f=200,lowpass=f=4000"));
  const speechMedian = median([...envSpeech].filter((v) => v > -50)) ?? -30;

  const candidates = [
    ...findDigitalZeros(x, env),
    ...findAbruptEnds(envSpeech, speechMedian),
    ...findLevelJumps(envSpeech, joins, speechMedian)
  ].sort((a, b) => a.time - b.time);

  for (const c of candidates) {
    if (!joins.length) continue;
    const nearest = joins.reduce((best, j) => (Math.abs(j - c.time) < Math.abs(best - c.time) ? j : best), joins[0]);
    c.nearestCut = r3(nearest);
    c.atCut = Math.abs(nearest - c.time) <= 0.25;
  }

  if (clipDir) {
    fs.rmSync(clipDir, { recursive: true, force: true });
    fs.mkdirSync(clipDir, { recursive: true });
    for (const c of candidates) {
      if (c.type === "bosluk") continue;
      const name = `${c.type}-${fmt(c.time)}.mp3`;
      if (makeClip(audioPath, c.time, path.join(clipDir, name))) c.clip = path.join(clipDir, name);
    }
  }

  return {
    source: audioPath,
    durationSec: r3(x.length / SR),
    speechMedianDb: Number(speechMedian.toFixed(1)),
    cutCount: joins.length,
    candidates
  };
}
