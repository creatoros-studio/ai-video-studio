import fs from "node:fs";
import path from "node:path";
import { BRAND } from "../brand.config.mjs";
import { buildCaptionGroups } from "./transcribe.mjs";
import { generateSfxPack, getSfxDir } from "./sfx-generator.mjs";
import { runHyperframes } from "./hyperframes.mjs";

const SLUG = "gomulu-bolum-1-bit-byte";
const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function fontFacesCss() {
  return `
    @font-face {
      font-family: 'Barlow Condensed';
      src: url('assets/fonts/BarlowCondensed-Bold.ttf') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
    @font-face {
      font-family: 'Barlow Condensed';
      src: url('assets/fonts/BarlowCondensed-ExtraBold.ttf') format('truetype');
      font-weight: 800;
      font-style: normal;
    }
    @font-face {
      font-family: 'Sora';
      src: url('assets/fonts/Sora.ttf') format('truetype');
      font-weight: 100 900;
      font-style: normal;
    }
  `;
}

function basePcbBgCss() {
  return `
    background:
      radial-gradient(circle at 50% 34%, rgba(37, 99, 235, 0.22) 0%, rgba(11, 15, 23, 0.96) 62%),
      linear-gradient(rgba(37, 99, 235, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(37, 99, 235, 0.06) 1px, transparent 1px),
      #0B0F17;
    background-size: 100% 100%, 54px 54px, 54px 54px, 100% 100%;
  `;
}

// Scene 1 (0.00s - 8.10s): Hook — Series badge + 0/1 voltage cards
function buildScene1(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 100px 620px 100px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .series-pill {
      padding: 10px 24px; border-radius: 999px;
      background: rgba(37, 99, 235, 0.22); border: 1.5px solid rgba(59, 130, 246, 0.6);
      color: #93C5FD; font-weight: 700; font-size: 21px; letter-spacing: 0.08em; text-transform: uppercase;
      opacity: 0;
    }
    .ep-title {
      margin: 34px 0 12px 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 108px; line-height: 0.96;
      color: #FFFFFF; text-transform: uppercase; letter-spacing: 0.02em; opacity: 0;
    }
    .hl { color: #3B82F6; }
    .ep-sub {
      margin: 8px 0 44px 0; font-size: 24px; font-weight: 500; color: #94A3B8; opacity: 0;
    }
    .volt-row {
      width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 24px;
    }
    .v-card {
      padding: 32px 20px; border-radius: 24px;
      background: rgba(20, 28, 46, 0.9); border: 1.5px solid rgba(148, 163, 184, 0.28);
      display: flex; flex-direction: column; align-items: center; gap: 10px; opacity: 0;
    }
    .v-card.hi {
      background: rgba(37, 99, 235, 0.2); border-color: rgba(59, 130, 246, 0.75);
      box-shadow: 0 0 40px rgba(37, 99, 235, 0.28);
    }
    .v-bit {
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 124px; line-height: 0.9;
      color: #FFFFFF;
    }
    .v-volt {
      padding: 6px 16px; border-radius: 999px; font-family: 'Consolas', monospace;
      font-weight: 700; font-size: 22px; color: #CBD5E1; background: rgba(255, 255, 255, 0.08);
    }
    .v-card.hi .v-volt { color: #93C5FD; background: rgba(37, 99, 235, 0.35); }
    .v-lbl { font-size: 19px; font-weight: 700; letter-spacing: 0.1em; color: #94A3B8; }
    .v-card.hi .v-lbl { color: #60A5FA; }
  </style>
  <div id="root" data-composition-id="scene-1" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <div id="s1-pill" class="series-pill">GÖMÜLÜ SİSTEMLER ÖĞRENİYORUM · BÖLÜM 1</div>
    <h1 id="s1-title" class="ep-title">BİT, BYTE VE<br/><span class="hl">SAYI SİSTEMLERİ</span></h1>
    <div id="s1-sub" class="ep-sub">embedded101 · 1. Konu</div>
    <div class="volt-row">
      <div id="v-lo" class="v-card">
        <div class="v-bit">0</div>
        <div class="v-volt">0.0V (GND)</div>
        <div class="v-lbl">LOW</div>
      </div>
      <div id="v-hi" class="v-card hi">
        <div class="v-bit">1</div>
        <div class="v-volt">3.3V / 5V</div>
        <div class="v-lbl">HIGH</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s1-pill", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.08);
    tl.fromTo("#s1-title", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.42, ease: "power3.out" }, 0.55);
    tl.fromTo("#s1-sub", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 1.1);
    tl.fromTo("#v-lo", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: "back.out(1.4)" }, 5.45);
    tl.fromTo("#v-hi", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: "back.out(1.4)" }, 5.95);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-1"] = tl;
  </script>
</template>`;
}

// Scene 2 (8.10s - 19.50s): 1 Bit -> 8-Bit Register = 1 Byte = 256 states
function buildScene2(dur) {
  const bits = [1, 0, 1, 1, 0, 0, 1, 0];
  const cells = bits
    .map(
      (b, i) => `        <div id="rb-${i}" class="r-cell${b ? " on" : ""}">
          <span class="r-idx">b${7 - i}</span>
          <span class="r-val">${b}</span>
        </div>`
    )
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 100px 620px 100px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .h2 {
      margin: 0 0 32px 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 76px; color: #FFFFFF; text-transform: uppercase; letter-spacing: 0.03em; opacity: 0;
    }
    .pin-card {
      width: 100%; padding: 26px 30px; border-radius: 22px;
      background: rgba(20, 28, 46, 0.9); border: 1.5px solid rgba(59, 130, 246, 0.4);
      display: flex; align-items: center; justify-content: space-between;
      box-sizing: border-box; margin-bottom: 34px; opacity: 0;
    }
    .pin-l { text-align: left; }
    .pin-k { font-size: 18px; font-weight: 700; color: #93C5FD; letter-spacing: 0.1em; }
    .pin-t { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 52px; color: #FFFFFF; line-height: 1.05; }
    .pin-v {
      padding: 12px 22px; border-radius: 14px; background: rgba(37, 99, 235, 0.25);
      border: 1px solid #3B82F6; color: #FFFFFF; font-family: 'Consolas', monospace;
      font-weight: 700; font-size: 24px;
    }
    .reg-label {
      width: 100%; text-align: left; font-size: 20px; font-weight: 700; color: #94A3B8;
      letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 14px; opacity: 0;
    }
    .reg-grid {
      width: 100%; display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px;
    }
    .r-cell {
      padding: 16px 4px; border-radius: 14px; background: rgba(20, 28, 46, 0.92);
      border: 1.5px solid rgba(148, 163, 184, 0.24);
      display: flex; flex-direction: column; align-items: center; gap: 6px; opacity: 0;
    }
    .r-cell.on {
      background: rgba(37, 99, 235, 0.28); border-color: #3B82F6;
      box-shadow: 0 0 24px rgba(37, 99, 235, 0.35);
    }
    .r-idx { font-family: 'Consolas', monospace; font-size: 16px; color: #94A3B8; font-weight: 700; }
    .r-val { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 54px; color: #FFFFFF; line-height: 1; }
    .cap-badge {
      margin-top: 38px; padding: 18px 34px; border-radius: 20px;
      background: #2563EB; color: #FFFFFF;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 48px;
      letter-spacing: 0.04em; box-shadow: 0 18px 44px rgba(37, 99, 235, 0.45); opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="scene-2" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <h2 id="s2-h" class="h2">BİT VE BYTE MANTIĞI</h2>
    <div id="s2-pin" class="pin-card">
      <div class="pin-l">
        <div class="pin-k">EN KÜÇÜK BİRİM · 1 BİT</div>
        <div class="pin-t">0V (LOW) ↔ 3.3V (HIGH)</div>
      </div>
      <div class="pin-v">2¹ = 2</div>
    </div>
    <div id="s2-rl" class="reg-label">8 BİT = 1 BYTE (DONANIM REGISTER KUTUSU)</div>
    <div class="reg-grid">
${cells}
    </div>
    <div id="s2-cap" class="cap-badge">2⁸ = 256 FARKLI DURUM (0 – 255)</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s2-h", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.08);
    tl.fromTo("#s2-pin", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }, 0.35);
    // "Sekiz bit yan yana gelince bir bayt" hits at 14.38 - 8.10 = 6.28s
    tl.fromTo("#s2-rl", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 6.1);
    for (let i = 0; i < 8; i++) {
      tl.fromTo("#rb-" + i, { opacity: 0, y: 20, scale: 0.88 }, { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: "back.out(1.4)" }, 6.25 + i * 0.12);
    }
    // "256 farklı durum" hits at 16.85 - 8.10 = 8.75s
    tl.fromTo("#s2-cap", { opacity: 0, y: 22, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "back.out(1.5)" }, 8.65);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-2"] = tl;
  </script>
</template>`;
}

// Scene 3 (19.50s - 29.90s): Binary -> Decimal example (0001 0101 = 16 + 4 + 1 = 21)
function buildScene3(dur) {
  const weights = [128, 64, 32, 16, 8, 4, 2, 1];
  const bits = [0, 0, 0, 1, 0, 1, 0, 1];
  const cells = bits
    .map(
      (b, i) => `        <div id="b3-${i}" class="b-cell">
          <span class="b-w">${weights[i]}</span>
          <span class="b-v">${b}</span>
        </div>`
    )
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 100px 620px 100px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .h2 {
      margin: 0 0 12px 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 76px; color: #FFFFFF; text-transform: uppercase; opacity: 0;
    }
    .sub {
      margin: 0 0 42px 0; font-size: 24px; color: #93C5FD; font-weight: 600; opacity: 0;
    }
    .b-grid {
      width: 100%; display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px;
    }
    .b-cell {
      padding: 18px 4px; border-radius: 14px; background: rgba(20, 28, 46, 0.9);
      border: 1.5px solid rgba(148, 163, 184, 0.24);
      display: flex; flex-direction: column; align-items: center; gap: 10px;
    }
    .b-w { font-family: 'Consolas', monospace; font-size: 18px; color: #94A3B8; font-weight: 700; }
    .b-v { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 58px; color: #FFFFFF; line-height: 1; }
    .eq-box {
      margin-top: 48px; padding: 26px 38px; border-radius: 24px;
      background: rgba(20, 28, 46, 0.94); border: 1.5px solid rgba(59, 130, 246, 0.55);
      display: inline-flex; align-items: center; gap: 18px;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 74px; color: #FFFFFF;
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.5);
    }
    .eq-p { opacity: 0; color: #93C5FD; }
    .eq-res { opacity: 0; color: #FFFFFF; padding: 6px 24px; border-radius: 16px; background: #2563EB; }
  </style>
  <div id="root" data-composition-id="scene-3" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <h2 id="s3-h" class="h2">BINARY → ONLUK SİSTEM</h2>
    <div id="s3-s" class="sub">Sadece 1 olan basamakların ağırlığını topla</div>
    <div id="s3-grid" class="b-grid">
${cells}
    </div>
    <div class="eq-box">
      <span id="eq-16" class="eq-p">16</span>
      <span id="eq-4" class="eq-p">+ 4</span>
      <span id="eq-1" class="eq-p">+ 1</span>
      <span id="eq-21" class="eq-res">= 21</span>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s3-h", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.08);
    tl.fromTo("#s3-s", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.4);
    tl.fromTo("#s3-grid", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }, 0.65);
    // "on altı" = 25.90 - 19.50 = 6.40s | "artı dört" = 7.42s | "artı bir" = 8.12s | "yirmi bir" = 8.84s
    tl.to("#b3-3", { backgroundColor: "rgba(37, 99, 235, 0.38)", borderColor: "#3B82F6", scale: 1.06, duration: 0.28 }, 6.35);
    tl.fromTo("#eq-16", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.25 }, 6.4);
    tl.to("#b3-5", { backgroundColor: "rgba(37, 99, 235, 0.38)", borderColor: "#3B82F6", scale: 1.06, duration: 0.28 }, 7.35);
    tl.fromTo("#eq-4", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.25 }, 7.4);
    tl.to("#b3-7", { backgroundColor: "rgba(37, 99, 235, 0.38)", borderColor: "#3B82F6", scale: 1.06, duration: 0.28 }, 8.05);
    tl.fromTo("#eq-1", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.25 }, 8.1);
    tl.fromTo("#eq-21", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.32, ease: "back.out(1.6)" }, 8.75);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-3"] = tl;
  </script>
</template>`;
}

// Scene 4 (29.90s - 43.10s): Hexadecimal & Nibble (1100 0111 -> 0xC7)
function buildScene4(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 100px 620px 100px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .h2 {
      margin: 0 0 12px 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 76px; color: #FFFFFF; text-transform: uppercase; opacity: 0;
    }
    .sub {
      margin: 0 0 38px 0; font-size: 24px; color: #93C5FD; font-weight: 600; opacity: 0;
    }
    .nib-row {
      width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 24px;
    }
    .nib-card {
      padding: 30px 22px; border-radius: 24px;
      background: rgba(20, 28, 46, 0.92); border: 1.5px solid rgba(59, 130, 246, 0.45);
      display: flex; flex-direction: column; align-items: center; gap: 12px; opacity: 0;
    }
    .nib-tag { font-size: 18px; font-weight: 700; color: #93C5FD; letter-spacing: 0.1em; }
    .nib-bits {
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 52px; color: #FFFFFF;
      letter-spacing: 0.12em;
    }
    .nib-calc { font-size: 21px; color: #94A3B8; font-weight: 600; }
    .nib-hex {
      margin-top: 6px; padding: 8px 26px; border-radius: 14px;
      background: rgba(37, 99, 235, 0.28); border: 1.5px solid #3B82F6;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 68px; color: #FFFFFF; line-height: 1;
    }
    .hex-final {
      margin-top: 44px; padding: 20px 56px; border-radius: 24px;
      background: #2563EB; color: #FFFFFF;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 86px;
      letter-spacing: 0.06em; box-shadow: 0 22px 60px rgba(37, 99, 235, 0.55); opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="scene-4" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <h2 id="s4-h" class="h2">HEXADECIMAL &amp; NIBBLE</h2>
    <div id="s4-s" class="sub">4 Bit = 1 Nibble = 1 Hex Basamağı</div>
    <div class="nib-row">
      <div id="nib-hi" class="nib-card">
        <span class="nib-tag">ÜST NIBBLE (4 BİT)</span>
        <span class="nib-bits">1100</span>
        <span class="nib-calc">8 + 4 = 12</span>
        <span class="nib-hex">C</span>
      </div>
      <div id="nib-lo" class="nib-card">
        <span class="nib-tag">ALT NIBBLE (4 BİT)</span>
        <span class="nib-bits">0111</span>
        <span class="nib-calc">4 + 2 + 1 = 7</span>
        <span class="nib-hex">7</span>
      </div>
    </div>
    <div id="hex-out" class="hex-final">0xC7</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s4-h", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.08);
    tl.fromTo("#s4-s", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.4);
    // "dörderli iki gruba, yani nibble" hits at 33.69 - 29.90 = 3.79s
    tl.fromTo("#nib-hi", { opacity: 0, x: -24, scale: 0.94 }, { opacity: 1, x: 0, scale: 1, duration: 0.4, ease: "back.out(1.4)" }, 3.6);
    tl.fromTo("#nib-lo", { opacity: 0, x: 24, scale: 0.94 }, { opacity: 1, x: 0, scale: 1, duration: 0.4, ease: "back.out(1.4)" }, 4.2);
    // "sıfır iks C yedi" hits at 41.26 - 29.90 = 11.36s
    tl.fromTo("#hex-out", { opacity: 0, y: 24, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: "back.out(1.6)" }, 11.1);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-4"] = tl;
  </script>
</template>`;
}

// Scene 5 (43.10s - 51.00s): 4 Hardware Bitwise Operators Grid
function buildScene5(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 100px 620px 100px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .h2 {
      margin: 0 0 36px 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 74px; color: #FFFFFF; text-transform: uppercase; text-align: center; opacity: 0;
    }
    .grid { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
    .op-card {
      padding: 28px 24px; border-radius: 22px;
      background: rgba(20, 28, 46, 0.92); border: 1.5px solid rgba(59, 130, 246, 0.35);
      display: flex; flex-direction: column; align-items: flex-start; gap: 12px; opacity: 0;
    }
    .op-sym {
      padding: 6px 16px; border-radius: 10px; font-family: 'Consolas', monospace;
      font-weight: 700; font-size: 28px; border: 1px solid;
    }
    .op-name { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 46px; color: #FFFFFF; line-height: 1; text-transform: uppercase; }
    .op-code { font-family: 'Consolas', monospace; font-size: 19px; color: #CBD5E1; }
  </style>
  <div id="root" data-composition-id="scene-5" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <h2 id="s5-h" class="h2">DONANIM BİT OPERATÖRLERİ</h2>
    <div class="grid">
      <div id="op1" class="op-card">
        <span class="op-sym" style="color:#34D399;border-color:#34D39955;background:#34D3991A;">|=</span>
        <div class="op-name">OR · PİN AÇ</div>
        <div class="op-code">PORTB |= (1 &lt;&lt; 1);</div>
      </div>
      <div id="op2" class="op-card">
        <span class="op-sym" style="color:#F87171;border-color:#F8717155;background:#F871711A;">&amp;= ~</span>
        <div class="op-name">AND NOT · KAPAT</div>
        <div class="op-code">PORTB &amp;= ~(1 &lt;&lt; 3);</div>
      </div>
      <div id="op3" class="op-card">
        <span class="op-sym" style="color:#F59E0B;border-color:#F59E0B55;background:#F59E0B1A;">^=</span>
        <div class="op-name">XOR · TERSLE</div>
        <div class="op-code">PORTB ^= (1 &lt;&lt; 4);</div>
      </div>
      <div id="op4" class="op-card">
        <span class="op-sym" style="color:#60A5FA;border-color:#60A5FA55;background:#60A5FA1A;">&lt;&lt;</span>
        <div class="op-name">SHIFT · MASKE</div>
        <div class="op-code">(1 &lt;&lt; 5) == 0x20</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s5-h", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.32, ease: "power3.out" }, 0.06);
    // OR=1.8s, AND NOT=2.8s, XOR=4.2s, SHIFT=5.5s
    tl.fromTo("#op1", { opacity: 0, y: 24, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.4)" }, 1.6);
    tl.fromTo("#op2", { opacity: 0, y: 24, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.4)" }, 2.7);
    tl.fromTo("#op3", { opacity: 0, y: 24, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.4)" }, 4.1);
    tl.fromTo("#op4", { opacity: 0, y: 24, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.4)" }, 5.4);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-5"] = tl;
  </script>
</template>`;
}

// Scene 6 (51.00s - 58.10s): The Critical `~` Trap in Embedded C
function buildScene6(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 100px 620px 100px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .warn-pill {
      padding: 10px 24px; border-radius: 999px;
      background: rgba(239, 68, 68, 0.2); border: 1.5px solid rgba(239, 68, 68, 0.6);
      color: #FCA5A5; font-weight: 700; font-size: 22px; letter-spacing: 0.08em; text-transform: uppercase;
      margin-bottom: 24px; opacity: 0;
    }
    .ide {
      width: 100%; border-radius: 24px; background: #0F1523;
      border: 1.5px solid rgba(148, 163, 184, 0.24);
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.65); overflow: hidden; opacity: 0;
    }
    .ide-bar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 16px 24px; background: #141C2E; border-bottom: 1px solid rgba(255,255,255,0.08);
    }
    .dots { display: flex; gap: 9px; }
    .dot { width: 13px; height: 13px; border-radius: 999px; }
    .r { background: #EF4444; } .y { background: #F59E0B; } .g { background: #10B981; }
    .fname { color: #E2E8F0; font-weight: 600; font-size: 20px; }
    .body { padding: 26px; display: flex; flex-direction: column; gap: 22px; }
    .row {
      padding: 22px 24px; border-radius: 18px; border: 1.5px solid;
      display: flex; flex-direction: column; gap: 10px; opacity: 0;
    }
    .row.bad { background: rgba(239, 68, 68, 0.14); border-color: rgba(239, 68, 68, 0.55); }
    .row.good { background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.55); }
    .r-tag { font-size: 19px; font-weight: 700; letter-spacing: 0.06em; }
    .row.bad .r-tag { color: #FCA5A5; }
    .row.good .r-tag { color: #6EE7B7; }
    .r-code { font-family: 'Consolas', monospace; font-size: 32px; font-weight: 700; color: #FFFFFF; }
    .r-desc { font-size: 21px; color: #CBD5E1; }
  </style>
  <div id="root" data-composition-id="scene-6" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <div id="s6-w" class="warn-pill">KRİTİK GÖMÜLÜ C TUZAĞI</div>
    <div id="s6-ide" class="ide">
      <div class="ide-bar">
        <div class="dots"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span></div>
        <span class="fname">pin_clear.c</span>
        <span style="color:#93C5FD;font-weight:700;font-size:16px;">BIT 4</span>
      </div>
      <div class="body">
        <div id="r-bad" class="row bad">
          <span class="r-tag">&#10060; YANLIŞ (~ UNUTULURSA)</span>
          <span class="r-code">PORTB &amp;= (1 &lt;&lt; 4);</span>
          <span class="r-desc">Diğer tüm pinler yanlışlıkla sıfırlanır!</span>
        </div>
        <div id="r-good" class="row good">
          <span class="r-tag">&#9989; DOĞRU (~ İLE MASKE TERSLE)</span>
          <span class="r-code">PORTB &amp;= ~(1 &lt;&lt; 4);</span>
          <span class="r-desc">Sadece Bit 4 sıfırlanır, diğerleri korunur.</span>
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s6-w", { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.32 }, 0.1);
    tl.fromTo("#s6-ide", { opacity: 0, y: 22, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "power3.out" }, 0.3);
    // "tilda işaretini unutursan" = 53.38 - 51.00 = 2.38s
    tl.fromTo("#r-bad", { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.35, ease: "power3.out" }, 2.1);
    tl.fromTo("#r-good", { opacity: 0, x: 20 }, { opacity: 1, x: 0, duration: 0.35, ease: "power3.out" }, 4.5);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-6"] = tl;
  </script>
</template>`;
}

// Scene 7 (58.10s - 65.40s): KIDIMAN Outro + embedded101 repo CTA
function buildScene7(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      background: radial-gradient(circle at 50% 35%, #141C2E 0%, #0B0F17 70%);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 260px 100px 440px 100px; gap: 22px; box-sizing: border-box;
    }
    .m { width: 270px; height: 270px; object-fit: contain; opacity: 0; }
    .b { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 96px; letter-spacing: 0.06em; color: #FFFFFF; margin: 0; line-height: 1; opacity: 0; }
    .c { font-family: 'Sora', sans-serif; font-weight: 600; font-size: 32px; color: #CBD5E1; margin: 0; line-height: 1.35; opacity: 0; }
    .repo {
      padding: 12px 26px; border-radius: 14px;
      background: rgba(37, 99, 235, 0.2); border: 1.5px solid rgba(59, 130, 246, 0.55);
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 24px; color: #93C5FD; opacity: 0;
    }
    .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; margin-top: 6px; opacity: 0; }
    .chip { padding: 14px 28px; border-radius: 999px; font-family: 'Sora', sans-serif; font-weight: 700; font-size: 26px; color: #FFFFFF; background: #2563EB; }
    .chip.sec { background: rgba(255,255,255,0.08); border: 1.5px solid rgba(148,163,184,0.35); color: #E2E8F0; }
  </style>
  <div id="root" data-composition-id="outro" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <img id="o-m" class="m" src="assets/images/kidiman/sticker-waving-code-transparent.png" alt="KIDIMAN" />
    <h2 id="o-b" class="b">KIDIMAN</h2>
    <p id="o-c" class="c">Bölüm 2: Lojik Kapılar için takip et</p>
    <div id="o-r" class="repo">github.com/yigitardakidiman/embedded101</div>
    <div id="o-ch" class="chips">
      <span class="chip">@codewithkidiman</span>
      <span class="chip sec">kidiman.com</span>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#o-m", { opacity: 0, y: 28, scale: 0.88 }, { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: "back.out(1.4)" }, 0.08);
    tl.fromTo("#o-b", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.34, ease: "power3.out" }, 0.22);
    tl.fromTo("#o-c", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.34, ease: "power3.out" }, 0.36);
    tl.fromTo("#o-r", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.34, ease: "power3.out" }, 0.48);
    tl.fromTo("#o-ch", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.34, ease: "power3.out" }, 0.6);
    tl.to("#o-m", { y: -8, duration: ${(Math.max(0.5, dur - 0.8)).toFixed(3)}, ease: "sine.inOut" }, 0.7);
    window.__timelines["outro"] = tl;
  </script>
</template>`;
}

// Reels Safe Zone compliant boxless captions (bottom: 430px, max-width: 840px)
function buildCaptionsHtml(captionGroups) {
  const groupsMarkup = captionGroups
    .map((g) => {
      const wordsMarkup = g.words
        .map((w) => `<span id="cw-${g.id}-${w.id}" class="cap-word">${escapeHtml(w.text)}</span>`)
        .join(" ");
      return `    <div id="cg-${g.id}" class="cap-group"><div class="cap-pill">${wordsMarkup}</div></div>`;
    })
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
    .cap-stage { position: absolute; left: 0; right: 0; bottom: ${BRAND.formats.reels.captionBottomPx}px; height: 170px; overflow: visible; }
    .cap-group {
      position: absolute; left: 0; right: 0; bottom: 0;
      display: flex; justify-content: center; align-items: center; text-align: center;
      opacity: 0; visibility: hidden; overflow: visible;
    }
    .cap-pill {
      display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center;
      gap: 8px 14px; max-width: ${BRAND.formats.reels.captionMaxWidth}px; padding: 6px 12px; background: transparent; overflow: visible;
    }
    .cap-word {
      display: inline-block; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 66px; line-height: 1.06; letter-spacing: 0.02em; text-transform: uppercase;
      color: #FFFFFF; padding: 4px 12px; border-radius: 12px; background: transparent;
      -webkit-text-stroke: 3px rgba(11, 15, 23, 0.94); paint-order: stroke fill;
      text-shadow: 0 6px 20px rgba(0, 0, 0, 0.85);
    }
  </style>
  <div id="root" data-composition-id="captions" data-width="${WIDTH}" data-height="${HEIGHT}">
    <div class="cap-stage">
${groupsMarkup}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const groups = ${JSON.stringify(captionGroups)};
    const accent = "#2563EB";
    for (const g of groups) {
      const groupEl = document.getElementById("cg-" + g.id);
      if (!groupEl) continue;
      const start = Math.max(0.05, Number(g.start));
      const end = Math.max(start + 0.2, Number(g.end));
      const fadeOutStart = Math.max(start + 0.08, end - 0.1);
      tl.set(groupEl, { visibility: "visible" }, start);
      tl.fromTo(groupEl, { opacity: 0, y: 14, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.12, ease: "power3.out" }, start);
      for (let wi = 0; wi < g.words.length; wi++) {
        const w = g.words[wi];
        const nextW = g.words[wi + 1];
        const wEl = document.getElementById("cw-" + g.id + "-" + w.id);
        if (!wEl) continue;
        const ws = Math.max(start, Number(w.start));
        const rawWe = Math.min(end, Math.max(ws + 0.06, Number(w.end)));
        const we = nextW ? Math.min(rawWe, Math.max(ws + 0.05, Number(nextW.start) - 0.01)) : rawWe;
        tl.to(wEl, { backgroundColor: accent, color: "#FFFFFF", scale: 1.06, duration: 0.05, ease: "power2.out" }, ws);
        tl.to(wEl, { backgroundColor: "transparent", scale: 1, duration: 0.05, ease: "power2.in" }, Math.max(ws + 0.05, we - 0.04));
      }
      tl.to(groupEl, { opacity: 0, y: -8, duration: 0.09, ease: "power2.in" }, fadeOutStart);
      tl.set(groupEl, { opacity: 0, visibility: "hidden" }, end);
    }
    window.__timelines["captions"] = tl;
  </script>
</template>`;
}

function main() {
  const outRoot = path.join(BRAND.root, "output", SLUG);
  const workDir = path.join(outRoot, "work");
  const projectDir = path.join(outRoot, "project");
  const assetsDir = path.join(projectDir, "assets");
  const compsDir = path.join(projectDir, "compositions");
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.mkdirSync(compsDir, { recursive: true });

  const voAudio = path.join(workDir, "voiceover.mp3");
  const voJson = path.join(workDir, "voiceover.json");
  if (!fs.existsSync(voAudio) || !fs.existsSync(voJson)) {
    throw new Error("Önce voiceover.mp3 üretilmeli.");
  }

  generateSfxPack({ force: false });
  copyDir(path.join(BRAND.root, "assets", "fonts"), path.join(assetsDir, "fonts"));
  // GSAP yerelden yüklenir (CDN'e bağımlılık yok, sürüm sabit)
  copyDir(path.join(BRAND.root, "assets", "vendor"), path.join(assetsDir, "vendor"));
  copyDir(path.join(BRAND.root, "assets", "images", "kidiman"), path.join(assetsDir, "images", "kidiman"));
  copyDir(getSfxDir(), path.join(assetsDir, "audio", "sfx"));
  fs.copyFileSync(voAudio, path.join(assetsDir, "voiceover.mp3"));

  const vo = JSON.parse(fs.readFileSync(voJson, "utf8"));
  const totalDuration = 65.4;

  const mainWords = (vo.words || []).filter((w) => Number(w.start) < 58.1);
  const captionGroups = buildCaptionGroups(mainWords, { maxWords: 3 });

  const scenes = [
    { id: "scene-1", start: 0.0, duration: 8.1, html: buildScene1(8.1) },
    { id: "scene-2", start: 8.1, duration: 11.4, html: buildScene2(11.4) },
    { id: "scene-3", start: 19.5, duration: 10.4, html: buildScene3(10.4) },
    { id: "scene-4", start: 29.9, duration: 13.2, html: buildScene4(13.2) },
    { id: "scene-5", start: 43.1, duration: 7.9, html: buildScene5(7.9) },
    { id: "scene-6", start: 51.0, duration: 7.1, html: buildScene6(7.1) },
    { id: "outro", start: 58.1, duration: 7.3, html: buildScene7(7.3) }
  ];

  for (const s of scenes) {
    fs.writeFileSync(path.join(compsDir, `${s.id}.html`), s.html, "utf8");
  }
  fs.writeFileSync(path.join(compsDir, "captions.html"), buildCaptionsHtml(captionGroups), "utf8");

  const sfxCues = [
    { id: "sfx-1", file: "riser.wav", start: 0.1, dur: 0.55, vol: 0.34 },
    { id: "sfx-2", file: "pop.wav", start: 5.48, dur: 0.14, vol: 0.42 },
    { id: "sfx-3", file: "pop-soft.wav", start: 5.98, dur: 0.16, vol: 0.42 },
    { id: "sfx-4", file: "whoosh.wav", start: 8.13, dur: 0.34, vol: 0.36 },
    { id: "sfx-5", file: "ding.wav", start: 16.78, dur: 0.52, vol: 0.4 },
    { id: "sfx-6", file: "whoosh-fast.wav", start: 19.53, dur: 0.22, vol: 0.34 },
    { id: "sfx-7", file: "pop.wav", start: 25.9, dur: 0.14, vol: 0.4 },
    { id: "sfx-8", file: "pop-soft.wav", start: 26.9, dur: 0.16, vol: 0.4 },
    { id: "sfx-9", file: "pop.wav", start: 27.6, dur: 0.14, vol: 0.4 },
    { id: "sfx-10", file: "ding.wav", start: 28.28, dur: 0.52, vol: 0.42 },
    { id: "sfx-11", file: "whoosh.wav", start: 29.93, dur: 0.34, vol: 0.36 },
    { id: "sfx-12", file: "chime.wav", start: 41.05, dur: 0.62, vol: 0.42 },
    { id: "sfx-13", file: "pop.wav", start: 44.73, dur: 0.14, vol: 0.4 },
    { id: "sfx-14", file: "pop-soft.wav", start: 45.83, dur: 0.16, vol: 0.4 },
    { id: "sfx-15", file: "pop.wav", start: 47.23, dur: 0.14, vol: 0.4 },
    { id: "sfx-16", file: "pop-soft.wav", start: 48.53, dur: 0.16, vol: 0.4 },
    { id: "sfx-17", file: "key-click.wav", start: 53.15, dur: 0.24, vol: 0.45 },
    { id: "sfx-18", file: "ding.wav", start: 55.55, dur: 0.52, vol: 0.4 },
    { id: "sfx-19", file: "chime.wav", start: 58.15, dur: 0.62, vol: 0.4 }
  ];

  const sceneTags = scenes
    .map(
      (s) => `      <div
        id="${s.id}"
        data-composition-id="${s.id}"
        data-composition-src="compositions/${s.id}.html"
        data-start="${s.start}"
        data-duration="${s.duration}"
        data-track-index="0"
        data-track-kind="graphics"
        data-width="${WIDTH}"
        data-height="${HEIGHT}"
        style="position:absolute;inset:0;z-index:10;"
      ></div>`
    )
    .join("\n");

  const sfxTags = sfxCues
    .map(
      (c) => `      <audio
        id="${c.id}"
        class="clip"
        src="assets/audio/sfx/${c.file}"
        data-start="${c.start}"
        data-duration="${c.dur}"
        data-volume="${c.vol}"
        data-track-index="3"
      ></audio>`
    )
    .join("\n");

  const indexHtml = `<!DOCTYPE html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>KIDIMAN — Gömülü Sistemler Öğreniyorum · Bölüm 1</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      html, body, #root {
        margin: 0; padding: 0; width: ${WIDTH}px; height: ${HEIGHT}px;
        overflow: hidden; background: #0B0F17; position: relative;
      }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${totalDuration}"
      data-width="${WIDTH}"
      data-height="${HEIGHT}"
    >
${sceneTags}
      <div
        id="captions"
        data-composition-id="captions"
        data-composition-src="compositions/captions.html"
        data-start="0"
        data-duration="58.1"
        data-track-index="1"
        data-track-kind="captions"
        data-width="${WIDTH}"
        data-height="${HEIGHT}"
        style="position:absolute;inset:0;z-index:20;"
      ></div>
      <audio
        id="voiceover"
        class="clip"
        src="assets/voiceover.mp3"
        data-start="0"
        data-duration="64.896"
        data-volume="1.0"
        data-track-index="2"
      ></audio>
${sfxTags}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>`;

  fs.writeFileSync(path.join(projectDir, "index.html"), indexHtml, "utf8");
  fs.writeFileSync(
    path.join(projectDir, "hyperframes.json"),
    JSON.stringify({ width: WIDTH, height: HEIGHT, fps: FPS, format: "reels" }, null, 2),
    "utf8"
  );

  console.log(`Bölüm 1 Reels projesi hazır: ${projectDir} (${WIDTH}x${HEIGHT}, ${totalDuration}s, ${scenes.length} sahne, ${sfxCues.length} SFX)`);

  console.log("HyperFrames check çalıştırılıyor...");
  const checkRes = runHyperframes(["check", "--json"], { cwd: projectDir, allowFailure: true });
  fs.writeFileSync(path.join(workDir, "hyperframes-check.json"), checkRes.stdout || checkRes.stderr, "utf8");
  const parsed = JSON.parse(checkRes.stdout);
  const errCount = ["lint", "runtime", "layout"].reduce((a, k) => a + Number(parsed[k]?.errorCount || 0), 0);
  const warnCount = ["lint", "runtime", "layout"].reduce((a, k) => a + Number(parsed[k]?.warningCount || 0), 0);
  console.log(`  -> Check ${parsed.ok ? "geçti" : "BAŞARISIZ"} (hata=${errCount}, uyarı=${warnCount})`);
  if (!parsed.ok) {
    console.error(JSON.stringify(parsed, null, 2).slice(0, 2000));
    process.exit(1);
  }

  if (process.argv.includes("--render")) {
    const outMp4 = path.join(outRoot, `${SLUG}.mp4`);
    console.log(`MP4 render alınıyor -> ${outMp4}`);
    runHyperframes(["render", "-o", outMp4, "--fps", String(FPS)], { cwd: projectDir, inherit: true });
    console.log(`Final Bölüm 1 Reels hazır: ${outMp4}`);
  }
}

main();
