import fs from "node:fs";
import path from "node:path";
import { BRAND } from "../brand.config.mjs";
import { buildCaptionGroups } from "./transcribe.mjs";
import { generateSfxPack, getSfxDir } from "./sfx-generator.mjs";
import { runHyperframes } from "./hyperframes.mjs";

const SLUG = "gomulu-bolum-2-lojik-kapilar";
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

function dottedBgCss() {
  return `
    background:
      radial-gradient(rgba(37, 99, 235, 0.14) 2px, transparent 2px),
      #F7F5F0;
    background-size: 22px 22px, 100% 100%;
  `;
}

// Scene 1 (0.00s - 9.00s): Halftone Whiteboard Hook
function buildScene1(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      background:
        radial-gradient(rgba(37, 99, 235, 0.14) 2px, transparent 2px),
        #F7F5F0;
      background-size: 22px 22px, 100% 100%;
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 100px 620px 100px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .ribbon {
      padding: 12px 30px; border-radius: 10px;
      background: #2563EB; color: #FFFFFF;
      border: 3px solid #0F172A; box-shadow: 7px 7px 0 #0F172A;
      font-weight: 800; font-size: 24px; letter-spacing: 0.06em; text-transform: uppercase;
      opacity: 0;
    }
    .title {
      margin: 38px 0 0 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 146px; line-height: 0.92; letter-spacing: 0.02em; text-transform: uppercase;
      color: #2563EB;
      -webkit-text-stroke: 7px #FFFFFF; paint-order: stroke fill;
      filter: drop-shadow(9px 11px 0 #0F172A);
      opacity: 0;
    }
    .mascot {
      margin-top: 38px; width: 320px; height: 320px; object-fit: contain;
      filter: drop-shadow(0 0 0 #FFFFFF) drop-shadow(8px 12px 0 rgba(15, 23, 42, 0.18));
      opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="scene-1" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <div id="s1-r" class="ribbon">GÖMÜLÜ SİSTEMLER ÖĞRENİYORUM · BÖLÜM 2</div>
    <h1 id="s1-t" class="title">LOJİK<br/>KAPILAR</h1>
    <img id="s1-m" class="mascot" src="assets/images/kidiman/expression-idea.png" alt="KIDIMAN" />
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s1-r", { opacity: 0, y: -18, rotation: 2 }, { opacity: 1, y: 0, rotation: -1.4, duration: 0.34, ease: "back.out(1.6)" }, 0.08);
    tl.fromTo("#s1-t", { opacity: 0, scale: 0.82, rotation: -5 }, { opacity: 1, scale: 1, rotation: -2.2, duration: 0.4, ease: "back.out(1.6)" }, 0.42);
    tl.fromTo("#s1-m", { opacity: 0, y: 36, scale: 0.86 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "back.out(1.5)" }, 0.72);
    tl.to("#s1-m", { y: -10, duration: 3.0, ease: "sine.inOut" }, 1.2);
    tl.to("#root", { opacity: 0, duration: 0.18, ease: "power2.in" }, ${(dur - 0.2).toFixed(3)});
    window.__timelines["scene-1"] = tl;
  </script>
</template>`;
}

// Scene 2 (9.00s - 26.00s): Taped Notebook Paper — AND vs OR
function buildScene2(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden; ${dottedBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 270px 96px 620px 96px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .paper {
      position: relative; width: 100%; padding: 36px 28px 34px 28px; border-radius: 14px;
      background:
        repeating-linear-gradient(transparent, transparent 36px, #E2E8F0 37px),
        #FFFDF7;
      border: 2.5px solid #CBD5E1; box-shadow: 0 22px 54px rgba(15, 23, 42, 0.14);
      display: flex; flex-direction: column; align-items: center; gap: 12px;
      box-sizing: border-box; opacity: 0;
    }
    .tape {
      position: absolute; top: -16px; width: 132px; height: 32px;
      background: rgba(250, 204, 21, 0.65); border: 1px solid rgba(202, 138, 4, 0.25);
    }
    .tape.l { left: 56px; }
    .tape.r { right: 56px; }
    .gate-card {
      width: 100%; border-radius: 16px; background: #FFFFFF;
      border: 3px solid #0F172A; box-shadow: 8px 8px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .gc-head {
      padding: 12px 20px; background: #1E2430; color: #FFFFFF;
      display: flex; align-items: center; justify-content: space-between;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 24px;
    }
    .gc-head.or { background: #2563EB; }
    .gc-body { padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
    .gc-rule { font-size: 23px; font-weight: 700; color: #0F172A; }
    .gc-circuit {
      padding: 12px 16px; border-radius: 10px; background: #F8FAFC; border: 2px solid #E2E8F0;
      font-family: 'Consolas', monospace; font-size: 21px; font-weight: 700; color: #1E293B;
    }
    .gc-hl {
      display: inline-block; padding: 3px 10px; border-radius: 6px;
      background: rgba(250, 204, 21, 0.5); color: #0F172A;
    }
    .arr { opacity: 0; margin: 2px 0; }
  </style>
  <div id="root" data-composition-id="scene-2" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <div id="s2-p" class="paper">
      <div class="tape l"></div>
      <div class="tape r"></div>
      <div id="g-and" class="gate-card">
        <div class="gc-head"><span>AND (VE) · SERİ ANAHTAR</span><span>&amp; / &amp;&amp;</span></div>
        <div class="gc-body">
          <div class="gc-rule">Yalnızca <span class="gc-hl">1 &amp; 1 = 1</span> olduğunda çıkış HIGH</div>
          <div class="gc-circuit">[Kapak = 1] ── [Başlat = 1] ──▶ Motor AÇIK</div>
        </div>
      </div>
      <svg id="s2-arr" class="arr" width="60" height="58" viewBox="0 0 60 58" fill="none">
        <path id="s2-path" d="M 32 4 C 16 20, 20 38, 30 52" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-dasharray="90" stroke-dashoffset="90"/>
        <path d="M 20 44 L 31 54 L 38 42" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div id="g-or" class="gate-card">
        <div class="gc-head or"><span>OR (VEYA) · PARALEL ANAHTAR</span><span>| / ||</span></div>
        <div class="gc-body">
          <div class="gc-rule">En az biri <span class="gc-hl">1</span> ise çıkış HIGH (sadece 0|0 = 0)</div>
          <div class="gc-circuit">[Yangın Sensörü] || [Buton] ──▶ Siren ÇALAR</div>
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s2-p", { opacity: 0, y: 24, rotation: -2 }, { opacity: 1, y: 0, rotation: -1.1, duration: 0.36, ease: "power3.out" }, 0.06);
    // "AND kapısı" = 9.28 - 9.00 = 0.28s
    tl.fromTo("#g-and", { opacity: 0, y: 20, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "back.out(1.4)" }, 0.28);
    // "OR kapısı" = 19.16 - 9.00 = 10.16s
    tl.to("#s2-arr", { opacity: 1, duration: 0.1 }, 9.85);
    tl.to("#s2-path", { strokeDashoffset: 0, duration: 0.36, ease: "power2.out" }, 9.85);
    tl.fromTo("#g-or", { opacity: 0, y: 20, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "back.out(1.4)" }, 10.15);
    tl.to("#root", { opacity: 0, duration: 0.18, ease: "power2.in" }, ${(dur - 0.2).toFixed(3)});
    window.__timelines["scene-2"] = tl;
  </script>
</template>`;
}

// Scene 3 (26.00s - 38.30s): NOT Gate + Active-LOW Datasheet Window
function buildScene3(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden; ${dottedBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 270px 96px 620px 96px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .not-card {
      width: 100%; border-radius: 18px; background: #FFFFFF;
      border: 3px solid #0F172A; box-shadow: 9px 9px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .nc-h {
      padding: 13px 22px; background: #1E2430; color: #FFFFFF;
      display: flex; justify-content: space-between; font-family: 'Consolas', monospace;
      font-weight: 700; font-size: 24px;
    }
    .nc-b {
      padding: 22px; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; text-align: center;
    }
    .flip {
      padding: 18px; border-radius: 14px; background: #F8FAFC; border: 2.5px solid #0F172A;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 64px; color: #0F172A;
    }
    .flip span { color: #2563EB; }
    .arr { margin: 14px 0; opacity: 0; }
    .ds-win {
      width: 100%; border-radius: 18px; background: #FFFFFF;
      border: 3px solid #0F172A; box-shadow: 10px 10px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .ds-h {
      padding: 13px 22px; background: #EF4444; color: #FFFFFF;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 23px;
      display: flex; justify-content: space-between;
    }
    .ds-b { padding: 20px 22px; display: flex; flex-direction: column; gap: 14px; }
    .ds-row {
      padding: 14px 18px; border-radius: 12px; border: 2px solid #E2E8F0; background: #F8FAFC;
      display: flex; justify-content: space-between; align-items: center;
      font-family: 'Consolas', monospace; font-size: 22px; font-weight: 700; color: #334155;
      opacity: 0;
    }
    .ds-row.hl {
      background: rgba(250, 204, 21, 0.45); border-color: #0F172A; color: #0F172A;
    }
    .over { text-decoration: overline; }
  </style>
  <div id="root" data-composition-id="scene-3" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <div id="s3-not" class="not-card">
      <div class="nc-h"><span>NOT (EVİRİCİ) KAPISI</span><span>~ / !</span></div>
      <div class="nc-b">
        <div class="flip">0 <span>→</span> 1</div>
        <div class="flip">1 <span>→</span> 0</div>
      </div>
    </div>
    <svg id="s3-arr" class="arr" width="60" height="58" viewBox="0 0 60 58" fill="none">
      <path id="s3-path" d="M 32 4 C 16 20, 20 38, 30 52" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-dasharray="90" stroke-dashoffset="90"/>
      <path d="M 20 44 L 31 54 L 38 42" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div id="s3-ds" class="ds-win">
      <div class="ds-h"><span>datasheet.pdf · PIN TANIMI</span><span>ACTIVE-LOW</span></div>
      <div class="ds-b">
        <div id="dr-1" class="ds-row"><span>ENABLE (Active-HIGH)</span><span>3.3V → ÇALIŞIR</span></div>
        <div id="dr-2" class="ds-row hl"><span class="over">ENABLE</span><span>0.0V (LOW) → ÇALIŞIR</span></div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s3-not", { opacity: 0, y: 20, rotation: -1.4 }, { opacity: 1, y: 0, rotation: -0.8, duration: 0.36, ease: "back.out(1.4)" }, 0.15);
    // "datasheet" = 31.48 - 26.00 = 5.48s
    tl.to("#s3-arr", { opacity: 1, duration: 0.1 }, 5.2);
    tl.to("#s3-path", { strokeDashoffset: 0, duration: 0.36, ease: "power2.out" }, 5.2);
    tl.fromTo("#s3-ds", { opacity: 0, y: 24, rotation: 1.5 }, { opacity: 1, y: 0, rotation: 0.8, duration: 0.36, ease: "back.out(1.4)" }, 5.5);
    tl.fromTo("#dr-1", { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.28 }, 6.1);
    tl.fromTo("#dr-2", { opacity: 0, x: -16, scale: 0.96 }, { opacity: 1, x: 0, scale: 1, duration: 0.32, ease: "back.out(1.4)" }, 8.3);
    tl.to("#root", { opacity: 0, duration: 0.18, ease: "power2.in" }, ${(dur - 0.2).toFixed(3)});
    window.__timelines["scene-3"] = tl;
  </script>
</template>`;
}

// Scene 4 (38.30s - 48.60s): XOR Taped Notebook + blink.c Window
function buildScene4(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden; ${dottedBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 270px 96px 620px 96px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .paper {
      position: relative; width: 100%; padding: 34px 28px 28px 28px; border-radius: 14px;
      background: repeating-linear-gradient(transparent, transparent 34px, #E2E8F0 35px), #FFFDF7;
      border: 2.5px solid #CBD5E1; box-shadow: 0 22px 54px rgba(15, 23, 42, 0.14);
      box-sizing: border-box; opacity: 0;
    }
    .tape {
      position: absolute; top: -15px; width: 126px; height: 30px;
      background: rgba(250, 204, 21, 0.65); border: 1px solid rgba(202, 138, 4, 0.25);
    }
    .tape.l { left: 52px; } .tape.r { right: 52px; }
    .p-title {
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 56px;
      color: #0F172A; margin: 0 0 18px 0; text-align: center;
    }
    .tt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .tt-item {
      padding: 14px 18px; border-radius: 12px; background: #FFFFFF;
      border: 2.5px solid #0F172A; box-shadow: 5px 5px 0 #0F172A;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 28px; color: #64748B;
      text-align: center;
    }
    .tt-item.one { background: rgba(37, 99, 235, 0.14); border-color: #2563EB; color: #0F172A; }
    .tt-item.one span { color: #2563EB; }
    .arr { margin: 12px 0; opacity: 0; }
    .code-win {
      width: 100%; border-radius: 18px; background: #FFFFFF;
      border: 3px solid #0F172A; box-shadow: 10px 10px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .cw-h {
      padding: 12px 20px; background: #1E2430; color: #FFFFFF;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 22px;
      display: flex; justify-content: space-between;
    }
    .cw-b { padding: 18px 20px; font-family: 'Consolas', monospace; font-size: 24px; color: #0F172A; display: flex; flex-direction: column; gap: 8px; }
    .cl { padding: 6px 12px; border-radius: 8px; }
    .cl.hl { background: rgba(250, 204, 21, 0.5); font-weight: 700; }
  </style>
  <div id="root" data-composition-id="scene-4" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <div id="s4-p" class="paper">
      <div class="tape l"></div><div class="tape r"></div>
      <div class="p-title">XOR (ÖZEL VEYA) · FARKLIYSA 1</div>
      <div class="tt-grid">
        <div class="tt-item">0 ^ 0 = 0</div>
        <div class="tt-item one">0 ^ 1 = <span>1</span></div>
        <div class="tt-item one">1 ^ 0 = <span>1</span></div>
        <div class="tt-item">1 ^ 1 = 0</div>
      </div>
    </div>
    <svg id="s4-arr" class="arr" width="60" height="58" viewBox="0 0 60 58" fill="none">
      <path id="s4-path" d="M 32 4 C 16 20, 20 38, 30 52" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-dasharray="90" stroke-dashoffset="90"/>
      <path d="M 20 44 L 31 54 L 38 42" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div id="s4-c" class="code-win">
      <div class="cw-h"><span>blink.c</span><span>TOGGLE</span></div>
      <div class="cw-b">
        <div class="cl">// Tek satırda LED durumunu tersle</div>
        <div class="cl hl">PORTB ^= (1 &lt;&lt; 5);</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s4-p", { opacity: 0, y: 22, rotation: -2.2 }, { opacity: 1, y: 0, rotation: -1.3, duration: 0.36, ease: "power3.out" }, 0.12);
    // "tek satırda LED terslemek" = 45.61 - 38.30 = 7.31s
    tl.to("#s4-arr", { opacity: 1, duration: 0.1 }, 6.9);
    tl.to("#s4-path", { strokeDashoffset: 0, duration: 0.36, ease: "power2.out" }, 6.9);
    tl.fromTo("#s4-c", { opacity: 0, y: 22, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "back.out(1.4)" }, 7.2);
    tl.to("#root", { opacity: 0, duration: 0.18, ease: "power2.in" }, ${(dur - 0.2).toFixed(3)});
    window.__timelines["scene-4"] = tl;
  </script>
</template>`;
}

// Scene 5 (48.60s - 59.00s): Dual Tilted Cards — Bitwise vs Logical
function buildScene5(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden; ${dottedBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 290px 88px 620px 88px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .h2 {
      margin: 0 0 36px 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 74px; color: #0F172A; text-transform: uppercase; text-align: center; opacity: 0;
    }
    .h2 span { color: #2563EB; }
    .dual { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .card {
      border-radius: 18px; background: #FFFFFF; border: 3px solid #0F172A;
      box-shadow: 10px 10px 0 #0F172A; overflow: hidden; opacity: 0;
    }
    .ch {
      padding: 14px 18px; background: #1E2430; color: #FFFFFF;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 22px; text-align: center;
    }
    .ch.blue { background: #2563EB; }
    .cb { padding: 18px 16px; display: flex; flex-direction: column; gap: 12px; }
    .row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; border-radius: 10px; background: #F8FAFC; border: 1.5px solid #E2E8F0;
      font-family: 'Consolas', monospace; font-size: 24px; font-weight: 700; color: #0F172A;
    }
    .tag {
      padding: 4px 10px; border-radius: 8px; font-size: 16px; font-weight: 700;
      background: #10B981; color: #FFFFFF;
    }
    .tag.b { background: #2563EB; }
  </style>
  <div id="root" data-composition-id="scene-5" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <h2 id="s5-h" class="h2">C'DE <span>KARIŞTIRMA!</span></h2>
    <div class="dual">
      <div id="c-bit" class="card">
        <div class="ch">BITWISE (REGISTER)</div>
        <div class="cb">
          <div class="row"><span>&amp;</span><span class="tag">AND</span></div>
          <div class="row"><span>|</span><span class="tag">OR</span></div>
          <div class="row"><span>~</span><span class="tag">NOT</span></div>
          <div class="row"><span>^</span><span class="tag">XOR</span></div>
        </div>
      </div>
      <div id="c-log" class="card">
        <div class="ch blue">LOGICAL (IF / WHILE)</div>
        <div class="cb">
          <div class="row"><span>&amp;&amp;</span><span class="tag b">VE</span></div>
          <div class="row"><span>||</span><span class="tag b">VEYA</span></div>
          <div class="row"><span>!</span><span class="tag b">DEĞİL</span></div>
          <div class="row"><span>!=</span><span class="tag b">FARKLI</span></div>
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0);
    tl.fromTo("#s5-h", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.34, ease: "power3.out" }, 0.1);
    // "register bitlerini... bitwise" = 50.44 - 48.60 = 1.84s
    tl.fromTo("#c-bit", { opacity: 0, x: -26, rotation: -3 }, { opacity: 1, x: 0, rotation: -1.6, duration: 0.38, ease: "back.out(1.4)" }, 1.6);
    // "if içinde... mantıksal" = 54.10 - 48.60 = 5.50s
    tl.fromTo("#c-log", { opacity: 0, x: 26, rotation: 3 }, { opacity: 1, x: 0, rotation: 1.6, duration: 0.38, ease: "back.out(1.4)" }, 5.3);
    tl.to("#root", { opacity: 0, duration: 0.18, ease: "power2.in" }, ${(dur - 0.2).toFixed(3)});
    window.__timelines["scene-5"] = tl;
  </script>
</template>`;
}

// Scene 6 (59.00s - 66.50s): Light-Mode Halftone KIDIMAN Outro
function buildScene6(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      background:
        radial-gradient(rgba(37, 99, 235, 0.14) 2px, transparent 2px),
        #F7F5F0;
      background-size: 22px 22px, 100% 100%;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 260px 100px 440px 100px; gap: 22px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .m { width: 270px; height: 270px; object-fit: contain; opacity: 0; }
    .b {
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 100px;
      letter-spacing: 0.05em; color: #0F172A; margin: 0; line-height: 1; opacity: 0;
    }
    .c { font-weight: 700; font-size: 32px; color: #334155; margin: 0; opacity: 0; }
    .repo {
      padding: 12px 26px; border-radius: 12px; background: #FFFFFF;
      border: 3px solid #0F172A; box-shadow: 6px 6px 0 #0F172A;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 23px; color: #2563EB; opacity: 0;
    }
    .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; margin-top: 6px; opacity: 0; }
    .chip {
      padding: 14px 28px; border-radius: 999px; font-weight: 700; font-size: 26px;
      color: #FFFFFF; background: #2563EB; border: 2.5px solid #0F172A; box-shadow: 5px 5px 0 #0F172A;
    }
    .chip.sec { background: #FFFFFF; color: #0F172A; }
  </style>
  <div id="root" data-composition-id="outro" data-width="${WIDTH}" data-height="${HEIGHT}" data-layout-ignore>
    <img id="o-m" class="m" src="assets/images/kidiman/sticker-waving-code-transparent.png" alt="KIDIMAN" />
    <h2 id="o-b" class="b">KIDIMAN</h2>
    <p id="o-c" class="c">Bölüm 3: Temel Elektronik için takip et</p>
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

// Light Whiteboard Reels Safe Zone captions (bottom: 430px, max-width: 840px)
function buildLightCaptionsHtml(captionGroups) {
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
      color: #0F172A; padding: 4px 12px; border-radius: 12px; background: transparent;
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
        tl.to(wEl, { backgroundColor: "transparent", color: "#0F172A", scale: 1, duration: 0.05, ease: "power2.in" }, Math.max(ws + 0.05, we - 0.04));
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
  const totalDuration = 66.5;

  const mainWords = (vo.words || []).filter((w) => Number(w.start) < 59.0);
  const captionGroups = buildCaptionGroups(mainWords, { maxWords: 3 });

  const scenes = [
    { id: "scene-1", start: 0.0, duration: 9.0, html: buildScene1(9.0) },
    { id: "scene-2", start: 9.0, duration: 17.0, html: buildScene2(17.0) },
    { id: "scene-3", start: 26.0, duration: 12.3, html: buildScene3(12.3) },
    { id: "scene-4", start: 38.3, duration: 10.3, html: buildScene4(10.3) },
    { id: "scene-5", start: 48.6, duration: 10.4, html: buildScene5(10.4) },
    { id: "outro", start: 59.0, duration: 7.5, html: buildScene6(7.5) }
  ];

  for (const s of scenes) {
    fs.writeFileSync(path.join(compsDir, `${s.id}.html`), s.html, "utf8");
  }
  fs.writeFileSync(path.join(compsDir, "captions.html"), buildLightCaptionsHtml(captionGroups), "utf8");

  const sfxCues = [
    { id: "sfx-1", file: "pop.wav", start: 0.45, dur: 0.14, vol: 0.42 },
    { id: "sfx-2", file: "whoosh.wav", start: 9.03, dur: 0.34, vol: 0.36 },
    { id: "sfx-3", file: "pop-soft.wav", start: 9.3, dur: 0.16, vol: 0.42 },
    { id: "sfx-4", file: "pop.wav", start: 19.18, dur: 0.14, vol: 0.42 },
    { id: "sfx-5", file: "whoosh-fast.wav", start: 26.03, dur: 0.22, vol: 0.36 },
    { id: "sfx-6", file: "pop-soft.wav", start: 31.52, dur: 0.16, vol: 0.42 },
    { id: "sfx-7", file: "ding.wav", start: 34.35, dur: 0.52, vol: 0.4 },
    { id: "sfx-8", file: "whoosh.wav", start: 38.33, dur: 0.34, vol: 0.36 },
    { id: "sfx-9", file: "key-click.wav", start: 45.55, dur: 0.24, vol: 0.45 },
    { id: "sfx-10", file: "whoosh-fast.wav", start: 48.63, dur: 0.22, vol: 0.36 },
    { id: "sfx-11", file: "pop.wav", start: 50.25, dur: 0.14, vol: 0.42 },
    { id: "sfx-12", file: "pop-soft.wav", start: 53.95, dur: 0.16, vol: 0.42 },
    { id: "sfx-13", file: "chime.wav", start: 59.05, dur: 0.62, vol: 0.4 }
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
    <title>KIDIMAN — Gömülü Sistemler Öğreniyorum · Bölüm 2 (Lojik Kapılar)</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      html, body, #root {
        margin: 0; padding: 0; width: ${WIDTH}px; height: ${HEIGHT}px;
        overflow: hidden; ${dottedBgCss()} position: relative;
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
        data-duration="59.0"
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
        data-duration="66.072"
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

  console.log(`Bölüm 2 Whiteboard Reels projesi hazır: ${projectDir} (${WIDTH}x${HEIGHT}, ${totalDuration}s, ${scenes.length} sahne, ${sfxCues.length} SFX)`);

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
    console.log(`Final Bölüm 2 Whiteboard Reels hazır: ${outMp4}`);
  }
}

main();
