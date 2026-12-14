import fs from "node:fs";
import path from "node:path";
import { BRAND } from "../brand.config.mjs";

const SAMPLE_RATE = 48000;

/**
 * Deterministic PRNG (Mulberry32) so synthesized noise sounds are reproducible.
 */
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo = -1, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Peak-normalize a Float32Array to target dBTP (default -3 dBFS) with tiny edge fades.
 */
function normalizeBuffer(samples, targetDb = -3) {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  const targetAmp = Math.pow(10, targetDb / 20);
  const gain = peak > 1e-6 ? targetAmp / peak : 1;
  const fadeSamples = Math.min(Math.floor(SAMPLE_RATE * 0.004), Math.floor(samples.length / 8));
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i >= samples.length - fadeSamples) env = (samples.length - 1 - i) / fadeSamples;
    out[i] = clamp(samples[i] * gain * env);
  }
  return out;
}

/**
 * Encode mono Float32Array to 16-bit PCM WAV Buffer.
 */
function encodeWavMono16(samples, sampleRate = SAMPLE_RATE) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.round(clamp(samples[i]) * 32767);
    buf.writeInt16LE(s, 44 + i * 2);
  }
  return buf;
}

/**
 * Simple one-pole lowpass + highpass filter helper for sculpting noise sweeps.
 */
function createBandFilter(sampleRate) {
  let lp = 0;
  let hp = 0;
  let prevIn = 0;
  return {
    process(x, lowCutHz, highCutHz) {
      const rcHigh = 1 / (2 * Math.PI * Math.max(40, highCutHz));
      const dt = 1 / sampleRate;
      const alphaLp = dt / (rcHigh + dt);
      lp += alphaLp * (x - lp);

      const rcLow = 1 / (2 * Math.PI * Math.max(20, lowCutHz));
      const alphaHp = rcLow / (rcLow + dt);
      hp = alphaHp * (hp + lp - prevIn);
      prevIn = lp;
      return hp;
    }
  };
}

function synthPop({ duration = 0.14, startHz = 260, endHz = 680, clickAmp = 0.25 } = {}) {
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  const rng = createRng(101);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const u = i / n;
    const freq = startHz + (endHz - startHz) * (1 - Math.exp(-t * 48));
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.pow(Math.min(1, t / 0.004), 1.2) * Math.exp(-t * 34);
    const body = Math.sin(phase) * 0.85 + Math.sin(phase * 2) * 0.15;
    const click = (rng() * 2 - 1) * Math.exp(-t * 240) * clickAmp;
    out[i] = (body * env + click) * (1 - u * 0.15);
  }
  return normalizeBuffer(out, -3);
}

function synthWhoosh({ duration = 0.34, seed = 202, lowStart = 180, highPeak = 3200 } = {}) {
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  const rng = createRng(seed);
  const filt = createBandFilter(SAMPLE_RATE);
  let subPhase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const u = i / n;
    // Asymmetric bell envelope peaking around 38% of duration
    const peakPos = 0.38;
    const shape =
      u < peakPos
        ? Math.pow(u / peakPos, 1.8)
        : Math.pow(1 - (u - peakPos) / (1 - peakPos), 2.1);
    const highCut = 420 + highPeak * shape;
    const lowCut = lowStart + 280 * shape;
    const noise = rng() * 2 - 1;
    const filtered = filt.process(noise, lowCut, highCut);

    const subFreq = 65 + 75 * shape;
    subPhase += (2 * Math.PI * subFreq) / SAMPLE_RATE;
    const airBody = Math.sin(subPhase) * 0.12 * shape;
    out[i] = filtered * shape * 1.6 + airBody;
  }
  return normalizeBuffer(out, -4);
}

function synthDing({ duration = 0.52, rootHz = 880 } = {}) {
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  const partials = [
    { ratio: 1.0, amp: 0.72, decay: 6.8 },
    { ratio: 2.0, amp: 0.28, decay: 11.5 },
    { ratio: 2.998, amp: 0.14, decay: 16.0 },
    { ratio: 4.02, amp: 0.06, decay: 22.0 }
  ];
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const attack = Math.min(1, t / 0.003);
    let s = 0;
    for (const p of partials) {
      s += Math.sin(2 * Math.PI * rootHz * p.ratio * t) * p.amp * Math.exp(-t * p.decay);
    }
    out[i] = s * attack;
  }
  return normalizeBuffer(out, -4);
}

function synthChime({ duration = 0.62 } = {}) {
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  // Warm C6 -> G6 soft notification shimmer
  const notes = [
    { start: 0.0, freq: 523.25, amp: 0.55, decay: 6.5 },
    { start: 0.065, freq: 659.25, amp: 0.5, decay: 6.2 },
    { start: 0.13, freq: 783.99, amp: 0.45, decay: 5.8 }
  ];
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    let s = 0;
    for (const note of notes) {
      const dt = t - note.start;
      if (dt < 0) continue;
      const atk = Math.min(1, dt / 0.005);
      const env = atk * Math.exp(-dt * note.decay);
      s +=
        (Math.sin(2 * Math.PI * note.freq * dt) * 0.78 +
          Math.sin(2 * Math.PI * note.freq * 2 * dt) * 0.22) *
        note.amp *
        env;
    }
    out[i] = s;
  }
  return normalizeBuffer(out, -4);
}

function synthKeyClick({ duration = 0.24 } = {}) {
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  const rng = createRng(404);
  const filt = createBandFilter(SAMPLE_RATE);
  const hits = [0.0, 0.055, 0.118, 0.172];
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    let s = 0;
    for (let h = 0; h < hits.length; h++) {
      const dt = t - hits[h];
      if (dt < 0 || dt > 0.045) continue;
      const env = Math.exp(-dt * 140);
      const body = Math.sin(2 * Math.PI * (1450 + h * 90) * dt) * 0.45 * Math.exp(-dt * 180);
      const snap = (rng() * 2 - 1) * env * 0.8;
      s += (body + snap) * (0.85 + (h % 2) * 0.15);
    }
    out[i] = filt.process(s, 700, 6200);
  }
  return normalizeBuffer(out, -5);
}

function synthRiser({ duration = 0.55 } = {}) {
  const n = Math.floor(SAMPLE_RATE * duration);
  const out = new Float32Array(n);
  const rng = createRng(505);
  const filt = createBandFilter(SAMPLE_RATE);
  let phase = 0;
  const hitTime = duration * 0.72;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    if (t < hitTime) {
      const u = t / hitTime;
      const freq = 110 + 340 * Math.pow(u, 2.2);
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const env = Math.pow(u, 2.0);
      const tone = Math.sin(phase) * 0.35 * env;
      const air = filt.process(rng() * 2 - 1, 250 + u * 600, 900 + u * 4500) * env * 0.9;
      out[i] = tone + air;
    } else {
      const dt = t - hitTime;
      const thumpFreq = 135 * Math.exp(-dt * 18) + 48;
      phase += (2 * Math.PI * thumpFreq) / SAMPLE_RATE;
      const impact = Math.sin(phase) * Math.exp(-dt * 16) * 0.95;
      const tail = filt.process(rng() * 2 - 1, 180, 1600) * Math.exp(-dt * 18) * 0.45;
      out[i] = impact + tail;
    }
  }
  return normalizeBuffer(out, -3);
}

export const SFX_CATALOG = {
  pop: {
    file: "pop.wav",
    duration: 0.14,
    description: "Keskin pop — rozet, maskot, küçük kart girişi",
    generate: () => synthPop({ duration: 0.14, startHz: 260, endHz: 680, clickAmp: 0.25 })
  },
  "pop-soft": {
    file: "pop-soft.wav",
    duration: 0.16,
    description: "Yumuşak pop — tekrar eden kartlarda çeşitlilik için",
    generate: () => synthPop({ duration: 0.16, startHz: 210, endHz: 520, clickAmp: 0.12 })
  },
  whoosh: {
    file: "whoosh.wav",
    duration: 0.34,
    description: "Hava geçişi — büyük kart veya B-roll girişi",
    generate: () => synthWhoosh({ duration: 0.34, seed: 202, lowStart: 180, highPeak: 3200 })
  },
  "whoosh-fast": {
    file: "whoosh-fast.wav",
    duration: 0.22,
    description: "Hızlı whoosh — sahne geçişi ve wipe efektleri",
    generate: () => synthWhoosh({ duration: 0.22, seed: 303, lowStart: 260, highPeak: 4200 })
  },
  ding: {
    file: "ding.wav",
    duration: 0.52,
    description: "Temiz zil — istatistik, sayı, fikir vurgusu",
    generate: () => synthDing({ duration: 0.52, rootHz: 880 })
  },
  chime: {
    file: "chime.wav",
    duration: 0.62,
    description: "Sıcak akor — alıntı ve önemli callout kartları",
    generate: () => synthChime({ duration: 0.62 })
  },
  "key-click": {
    file: "key-click.wav",
    duration: 0.24,
    description: "Mekanik klavye — kod ve terminal blokları",
    generate: () => synthKeyClick({ duration: 0.24 })
  },
  riser: {
    file: "riser.wav",
    duration: 0.55,
    description: "Yükseliş + vuruş — bölüm başlığı ve ana vurgu",
    generate: () => synthRiser({ duration: 0.55 })
  }
};

export function getSfxDir() {
  return path.join(BRAND.root, BRAND.assets.audioDir, "sfx");
}

export function generateSfxPack({ force = false } = {}) {
  const sfxDir = getSfxDir();
  fs.mkdirSync(sfxDir, { recursive: true });
  const generated = [];
  const skipped = [];

  for (const [id, spec] of Object.entries(SFX_CATALOG)) {
    const outPath = path.join(sfxDir, spec.file);
    if (!force && fs.existsSync(outPath)) {
      skipped.push({ id, file: spec.file, path: outPath });
      continue;
    }
    const samples = spec.generate();
    const wav = encodeWavMono16(samples, SAMPLE_RATE);
    fs.writeFileSync(outPath, wav);
    generated.push({ id, file: spec.file, path: outPath, bytes: wav.length, duration: spec.duration });
  }

  return { sfxDir, generated, skipped };
}

export function resolveSfxFile(sfxId) {
  if (!sfxId) return null;
  const spec = SFX_CATALOG[sfxId];
  const sfxDir = getSfxDir();
  if (spec) {
    const p = path.join(sfxDir, spec.file);
    return fs.existsSync(p) ? { id: sfxId, file: spec.file, path: p, duration: spec.duration } : null;
  }
  // Allow custom wav/mp3 filename inside assets/audio/sfx/
  const custom = path.join(sfxDir, sfxId);
  if (fs.existsSync(custom)) {
    return { id: sfxId, file: path.basename(custom), path: custom, duration: 0.6 };
  }
  return null;
}
