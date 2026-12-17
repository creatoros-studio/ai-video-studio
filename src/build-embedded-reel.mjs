import fs from "node:fs";
import path from "node:path";
import { BRAND } from "../brand.config.mjs";
import { buildCaptionGroups } from "./transcribe.mjs";
import { generateSfxPack, getSfxDir } from "./sfx-generator.mjs";
import { runHyperframes } from "./hyperframes.mjs";

const SLUG = "gomulu-sistemler";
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

function buildScene1Hook(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 360px 96px 460px 96px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .tag {
      padding: 10px 24px; border-radius: 999px;
      background: rgba(37, 99, 235, 0.2); border: 1.5px solid rgba(59, 130, 246, 0.55);
      color: #93C5FD; font-weight: 700; font-size: 24px; letter-spacing: 0.1em; text-transform: uppercase;
      opacity: 0;
    }
    .big-num {
      margin: 42px 0 12px 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 260px; line-height: 0.9;
      color: #FFFFFF; letter-spacing: -0.02em; font-variant-numeric: tabular-nums;
      text-shadow: 0 0 60px rgba(37, 99, 235, 0.55);
      opacity: 0;
    }
    .headline {
      margin: 16px 0 0 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 86px; line-height: 1.02;
      color: #F8FAFC; text-transform: uppercase; letter-spacing: 0.02em;
      opacity: 0;
    }
    .accent { color: #3B82F6; }
    .sub-line {
      margin-top: 28px; width: 180px; height: 7px; border-radius: 999px;
      background: #2563EB; transform-origin: center center;
    }
  </style>
  <div id="root" data-composition-id="scene-1" data-width="${WIDTH}" data-height="${HEIGHT}">
    <div id="s1-tag" class="tag">GÖMÜLÜ SİSTEMLER</div>
    <div id="s1-num" class="big-num">0+</div>
    <h1 id="s1-head" class="headline">FARKINDA OLMADAN<br/><span class="accent">BİLGİSAYARA</span> DOKUNDUN</h1>
    <div id="s1-bar" class="sub-line"></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const numEl = document.getElementById("s1-num");
    const c = { v: 0 };
    tl.fromTo("#s1-tag", { opacity: 0, y: -18 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.08);
    tl.fromTo("#s1-num", { opacity: 0, scale: 0.72 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, 0.35);
    tl.to(c, {
      v: 50, duration: 1.85, ease: "power2.out",
      onUpdate: () => { numEl.textContent = Math.round(c.v) + "+"; }
    }, 0.4);
    tl.to("#s1-num", { scale: 1.08, duration: 0.16, ease: "power2.out" }, 2.2);
    tl.to("#s1-num", { scale: 1, duration: 0.22, ease: "power2.inOut" }, 2.36);
    tl.fromTo("#s1-head", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.42, ease: "power3.out" }, 2.15);
    tl.fromTo("#s1-bar", { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: "power3.out" }, 2.45);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-1"] = tl;
  </script>
</template>`;
}

function buildScene2Devices(dur) {
  // Starts at 4.70s: kahve=0.6s, camasir=1.6s, abs=2.6s, saat=4.2s
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 250px 84px 440px 84px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .sec-title {
      margin: 0 0 42px 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 74px;
      color: #FFFFFF; letter-spacing: 0.03em; text-transform: uppercase; text-align: center;
      opacity: 0;
    }
    .grid {
      width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 26px;
    }
    .dev-card {
      padding: 34px 28px; border-radius: 26px;
      background: rgba(20, 28, 46, 0.88);
      border: 1.5px solid rgba(59, 130, 246, 0.35);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      display: flex; flex-direction: column; align-items: flex-start; gap: 16px;
      opacity: 0; box-sizing: border-box;
    }
    .icon-box {
      width: 74px; height: 74px; border-radius: 18px;
      background: rgba(37, 99, 235, 0.2); border: 1px solid rgba(59, 130, 246, 0.45);
      display: flex; align-items: center; justify-content: center;
    }
    .dev-name {
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 46px;
      line-height: 1.02; color: #FFFFFF; text-transform: uppercase;
    }
    .dev-sub {
      font-size: 21px; font-weight: 500; color: #94A3B8; line-height: 1.35;
    }
  </style>
  <div id="root" data-composition-id="scene-2" data-width="${WIDTH}" data-height="${HEIGHT}">
    <h2 id="s2-title" class="sec-title">HER GÜN ELİNİN ALTINDA</h2>
    <div class="grid">
      <div id="d1" class="dev-card">
        <div class="icon-box">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>
        </div>
        <div class="dev-name">KAHVE MAKİNESİ</div>
        <div class="dev-sub">PID sıcaklık & basınç kontrolü</div>
      </div>
      <div id="d2" class="dev-card">
        <div class="icon-box">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="2" width="18" height="20" rx="2"/><circle cx="12" cy="13" r="5"/><path d="M12 18a2.5 2.5 0 0 0 0-5 2.5 2.5 0 0 1 0-5"/></svg>
        </div>
        <div class="dev-name">ÇAMAŞIR MAKİNESİ</div>
        <div class="dev-sub">Motor devri & su sensör döngüsü</div>
      </div>
      <div id="d3" class="dev-card">
        <div class="icon-box">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#F87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>
        </div>
        <div class="dev-name">ABS FREN SİSTEMİ</div>
        <div class="dev-sub">Milisaniyelik tekerlek tepkisi</div>
      </div>
      <div id="d4" class="dev-card">
        <div class="icon-box">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="6" width="10" height="12" rx="2"/><path d="M9 6V3h6v3M9 18v3h6v-3"/><path d="M12 10v2l1.5 1.5"/></svg>
        </div>
        <div class="dev-name">AKILLI SAAT</div>
        <div class="dev-sub">Ultra düşük güç & nabız sensörü</div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s2-title", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.05);
    tl.fromTo("#d1", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)" }, 0.55);
    tl.fromTo("#d2", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)" }, 1.6);
    tl.fromTo("#d3", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)" }, 2.65);
    tl.fromTo("#d4", { opacity: 0, y: 28, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)" }, 4.2);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-2"] = tl;
  </script>
</template>`;
}

function buildScene3ChipHero(dur) {
  // Starts at 10.80s: "gömülü sistemler" hits around +2.3s
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 310px 90px 440px 90px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .chip-wrap {
      position: relative; width: 380px; height: 380px;
      display: flex; align-items: center; justify-content: center;
      opacity: 0;
    }
    .chip-glow {
      position: absolute; width: 340px; height: 340px; border-radius: 999px;
      background: radial-gradient(circle, rgba(37, 99, 235, 0.52) 0%, transparent 70%);
    }
    .eyebrow {
      margin-top: 46px; font-size: 26px; font-weight: 700; letter-spacing: 0.14em;
      color: #93C5FD; text-transform: uppercase; opacity: 0;
    }
    .hero-title {
      margin: 14px 0 0 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 124px; line-height: 0.94;
      color: #FFFFFF; letter-spacing: 0.03em; text-transform: uppercase;
      opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="scene-3" data-width="${WIDTH}" data-height="${HEIGHT}">
    <div id="s3-chip" class="chip-wrap">
      <div id="s3-glow" class="chip-glow"></div>
      <svg width="310" height="310" viewBox="0 0 220 220" fill="none">
        <g stroke="#3B82F6" stroke-width="6" stroke-linecap="round">
          <line x1="65" y1="16" x2="65" y2="42"/><line x1="95" y1="16" x2="95" y2="42"/><line x1="125" y1="16" x2="125" y2="42"/><line x1="155" y1="16" x2="155" y2="42"/>
          <line x1="65" y1="178" x2="65" y2="204"/><line x1="95" y1="178" x2="95" y2="204"/><line x1="125" y1="178" x2="125" y2="204"/><line x1="155" y1="178" x2="155" y2="204"/>
          <line x1="16" y1="65" x2="42" y2="65"/><line x1="16" y1="95" x2="42" y2="95"/><line x1="16" y1="125" x2="42" y2="125"/><line x1="16" y1="155" x2="42" y2="155"/>
          <line x1="178" y1="65" x2="204" y2="65"/><line x1="178" y1="95" x2="204" y2="95"/><line x1="178" y1="125" x2="204" y2="125"/><line x1="178" y1="155" x2="204" y2="155"/>
        </g>
        <rect x="42" y="42" width="136" height="136" rx="22" fill="#141C2E" stroke="#60A5FA" stroke-width="4"/>
        <rect x="64" y="64" width="92" height="92" rx="12" fill="#0B0F17" stroke="#2563EB" stroke-width="3"/>
        <text x="110" y="106" text-anchor="middle" fill="#FFFFFF" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="30" letter-spacing="2">MCU</text>
        <text x="110" y="134" text-anchor="middle" fill="#60A5FA" font-family="Consolas, monospace" font-weight="700" font-size="16">32-BIT</text>
      </svg>
    </div>
    <div id="s3-eye" class="eyebrow">HEPSİNİN İÇİNDE MİNİK BİR BEYİN</div>
    <h2 id="s3-title" class="hero-title">GÖMÜLÜ<br/>SİSTEMLER</h2>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s3-chip", { opacity: 0, scale: 0.72, rotation: -8 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.55, ease: "back.out(1.5)" }, 0.1);
    tl.fromTo("#s3-eye", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.38, ease: "power3.out" }, 0.5);
    tl.fromTo("#s3-title", { opacity: 0, y: 30, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: "back.out(1.4)" }, 2.2);
    tl.to("#s3-glow", { scale: 1.25, opacity: 0.9, duration: 0.5, ease: "sine.inOut" }, 2.2);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-3"] = tl;
  </script>
</template>`;
}

function buildScene4Architecture(dur) {
  // Starts at 15.10s: "milisaniyeler" around +2.85s
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 230px 96px 430px 96px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .sec-head {
      margin: 0 0 36px 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 72px;
      color: #FFFFFF; text-transform: uppercase; letter-spacing: 0.03em; opacity: 0;
    }
    .flow {
      width: 100%; display: flex; flex-direction: column; align-items: center; gap: 0;
    }
    .node {
      width: 100%; padding: 28px 34px; border-radius: 24px;
      background: rgba(20, 28, 46, 0.92);
      border: 1.5px solid rgba(148, 163, 184, 0.24);
      display: flex; align-items: center; justify-content: space-between; gap: 20px;
      box-sizing: border-box; opacity: 0;
    }
    .node.core {
      background: rgba(37, 99, 235, 0.22);
      border-color: rgba(59, 130, 246, 0.75);
      box-shadow: 0 0 40px rgba(37, 99, 235, 0.28);
    }
    .n-left { display: flex; flex-direction: column; gap: 6px; }
    .n-step { font-size: 18px; font-weight: 700; color: #93C5FD; letter-spacing: 0.1em; text-transform: uppercase; }
    .n-title { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 52px; color: #FFFFFF; line-height: 1; text-transform: uppercase; }
    .n-desc { font-size: 21px; color: #CBD5E1; }
    .n-pill {
      padding: 10px 20px; border-radius: 999px; font-family: 'Consolas', monospace;
      font-weight: 700; font-size: 22px; color: #6EE7B7; background: rgba(16, 185, 129, 0.16);
      border: 1px solid rgba(16, 185, 129, 0.45); flex-shrink: 0;
    }
    .connector {
      width: 6px; height: 54px; background: rgba(59, 130, 246, 0.28); position: relative; overflow: hidden;
    }
    .pulse {
      width: 100%; height: 100%; background: #3B82F6; transform-origin: top center;
    }
    .rt-badge {
      margin-top: 34px; padding: 14px 30px; border-radius: 999px;
      background: #2563EB; color: #FFFFFF;
      font-family: 'Sora', sans-serif; font-weight: 700; font-size: 26px;
      box-shadow: 0 14px 34px rgba(37, 99, 235, 0.45);
      opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="scene-4" data-width="${WIDTH}" data-height="${HEIGHT}">
    <h2 id="s4-head" class="sec-head">NASIL ÇALIŞIR?</h2>
    <div class="flow">
      <div id="n1" class="node">
        <div class="n-left">
          <span class="n-step">01 · GİRDİ</span>
          <span class="n-title">SENSÖR VERİSİ</span>
          <span class="n-desc">Isı, hız, basınç veya dokunma</span>
        </div>
        <span class="n-pill">INPUT</span>
      </div>
      <div class="connector"><div id="p1" class="pulse"></div></div>
      <div id="n2" class="node core">
        <div class="n-left">
          <span class="n-step">02 · KARAR</span>
          <span class="n-title">MİKRODENETLEYİCİ</span>
          <span class="n-desc">Tek göreve adanmış gerçek zamanlı işlem</span>
        </div>
        <span class="n-pill" style="color:#93C5FD;background:rgba(37,99,235,0.28);border-color:#3B82F6;">MCU</span>
      </div>
      <div class="connector"><div id="p2" class="pulse"></div></div>
      <div id="n3" class="node">
        <div class="n-left">
          <span class="n-step">03 · ÇIKTI</span>
          <span class="n-title">FİZİKSEL EYLEM</span>
          <span class="n-desc">Freni sık, ısıyı sabitle, motoru durdur</span>
        </div>
        <span class="n-pill">ACTION</span>
      </div>
    </div>
    <div id="s4-rt" class="rt-badge">&#9889; GERÇEK ZAMANLI TEPKİ · &lt; 1ms</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s4-head", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.08);
    tl.fromTo("#n1", { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.4, ease: "power3.out" }, 0.4);
    tl.fromTo("#p1", { scaleY: 0 }, { scaleY: 1, duration: 0.35, ease: "power2.out" }, 0.9);
    tl.fromTo("#n2", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.42, ease: "back.out(1.4)" }, 1.25);
    tl.fromTo("#p2", { scaleY: 0 }, { scaleY: 1, duration: 0.35, ease: "power2.out" }, 1.8);
    tl.fromTo("#n3", { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.4, ease: "power3.out" }, 2.15);
    tl.fromTo("#s4-rt", { opacity: 0, y: 20, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "back.out(1.5)" }, 2.85);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-4"] = tl;
  </script>
</template>`;
}

function buildScene5EmbeddedCode(dur) {
  // Starts at 22.65s: "C ve C++" hits around +4.0s
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 250px 70px 440px 70px; box-sizing: border-box;
      font-family: 'Sora', sans-serif;
    }
    .ide {
      width: 100%; border-radius: 24px; background: #0F1523;
      border: 1.5px solid rgba(59, 130, 246, 0.38);
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.65); overflow: hidden; opacity: 0;
    }
    .ide-bar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 16px 24px; background: #141C2E; border-bottom: 1px solid rgba(255,255,255,0.08);
    }
    .dots { display: flex; gap: 9px; }
    .dot { width: 13px; height: 13px; border-radius: 999px; }
    .r { background: #EF4444; } .y { background: #F59E0B; } .g { background: #10B981; }
    .fname { color: #E2E8F0; font-weight: 600; font-size: 21px; }
    .lang { padding: 5px 14px; border-radius: 999px; background: rgba(37,99,235,0.28); color: #93C5FD; font-weight: 700; font-size: 17px; }
    .code {
      padding: 28px 26px 32px 26px; display: flex; flex-direction: column; gap: 14px;
      font-family: 'Consolas', 'Courier New', monospace; font-size: 26px; line-height: 1.45; color: #F8FAFC;
    }
    .ln { display: flex; gap: 16px; opacity: 0; }
    .no { color: #475569; min-width: 26px; text-align: right; }
    .kw { color: #C084FC; } .fn { color: #60A5FA; } .num { color: #F59E0B; } .cm { color: #64748B; }
    .badges {
      margin-top: 38px; display: flex; gap: 20px; justify-content: center; opacity: 0;
    }
    .b-chip {
      padding: 16px 34px; border-radius: 18px;
      background: #2563EB; color: #FFFFFF;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 52px; letter-spacing: 0.04em;
      box-shadow: 0 16px 40px rgba(37, 99, 235, 0.45);
    }
    .b-chip.alt {
      background: rgba(20, 28, 46, 0.95); border: 2px solid #3B82F6; color: #93C5FD;
    }
  </style>
  <div id="root" data-composition-id="scene-5" data-width="${WIDTH}" data-height="${HEIGHT}">
    <div id="s5-ide" class="ide">
      <div class="ide-bar">
        <div class="dots"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span></div>
        <span class="fname">firmware.c</span>
        <span class="lang">BARE-METAL</span>
      </div>
      <div class="code">
        <div id="l0" class="ln"><span class="no">1</span><span><span class="kw">#define</span> BRAKE_PIN (<span class="num">1</span> &lt;&lt; <span class="num">5</span>)</span></div>
        <div id="l1" class="ln"><span class="no">2</span><span><span class="cm">// Ağır OS yok — doğrudan donanım</span></span></div>
        <div id="l2" class="ln"><span class="no">3</span><span><span class="kw">while</span> (<span class="num">1</span>) &#123;</span></div>
        <div id="l3" class="ln"><span class="no">4</span><span>&nbsp;&nbsp;<span class="kw">if</span> (<span class="fn">wheel_lock</span>() == <span class="num">1</span>) &#123;</span></div>
        <div id="l4" class="ln"><span class="no">5</span><span>&nbsp;&nbsp;&nbsp;&nbsp;PORTB |= BRAKE_PIN;</span></div>
        <div id="l5" class="ln"><span class="no">6</span><span>&nbsp;&nbsp;&#125;</span></div>
        <div id="l6" class="ln"><span class="no">7</span><span>&#125;</span></div>
      </div>
    </div>
    <div id="s5-badges" class="badges">
      <span class="b-chip">C</span>
      <span class="b-chip alt">C++</span>
      <span class="b-chip alt">REGISTER</span>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s5-ide", { opacity: 0, y: 26, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "power3.out" }, 0.08);
    for (let i = 0; i < 7; i++) {
      tl.fromTo("#l" + i, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.22, ease: "power2.out" }, 0.35 + i * 0.26);
    }
    tl.fromTo("#s5-badges", { opacity: 0, y: 24, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: "back.out(1.6)" }, 3.85);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-5"] = tl;
  </script>
</template>`;
}

function buildScene6Punch(dur) {
  // Starts at 28.80s: "Yani yazılım sadece telefon ekranında değil, dokunduğun her cihazın kalbinde."
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: 310px 96px 440px 96px; box-sizing: border-box; text-align: center;
      font-family: 'Sora', sans-serif;
    }
    .mascot {
      width: 260px; height: 260px; object-fit: contain; opacity: 0;
    }
    .punch {
      margin: 34px 0 0 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 98px; line-height: 0.98;
      color: #FFFFFF; text-transform: uppercase; letter-spacing: 0.02em; opacity: 0;
    }
    .hl { color: #3B82F6; }
    .sub {
      margin-top: 22px; font-size: 30px; font-weight: 600; color: #CBD5E1; opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="scene-6" data-width="${WIDTH}" data-height="${HEIGHT}">
    <img id="s6-m" class="mascot" src="assets/images/kidiman/expression-idea.png" alt="KIDIMAN" />
    <h2 id="s6-p" class="punch">YAZILIM SADECE<br/>EKRANDA DEĞİL,<br/><span class="hl">HER CİHAZIN KALBİNDE</span></h2>
    <div id="s6-s" class="sub">Dokunduğun her akıllı donanımın içinde.</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#s6-m", { opacity: 0, y: 28, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: "back.out(1.6)" }, 0.1);
    tl.fromTo("#s6-p", { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.42, ease: "power3.out" }, 0.45);
    tl.fromTo("#s6-s", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }, 1.2);
    tl.to("#s6-m", { y: -10, duration: 2.2, ease: "sine.inOut" }, 0.7);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${(dur - 0.22).toFixed(3)});
    window.__timelines["scene-6"] = tl;
  </script>
</template>`;
}

function buildScene7Outro(dur) {
  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      background: radial-gradient(circle at 50% 35%, #141C2E 0%, #0B0F17 70%);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 180px 100px; gap: 24px; box-sizing: border-box;
    }
    .m { width: 290px; height: 290px; object-fit: contain; opacity: 0; }
    .b { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 98px; letter-spacing: 0.06em; color: #FFFFFF; margin: 0; line-height: 1; opacity: 0; }
    .c { font-family: 'Sora', sans-serif; font-weight: 600; font-size: 36px; color: #CBD5E1; margin: 0; opacity: 0; }
    .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; margin-top: 8px; opacity: 0; }
    .chip { padding: 14px 28px; border-radius: 999px; font-family: 'Sora', sans-serif; font-weight: 700; font-size: 28px; color: #FFFFFF; background: #2563EB; }
    .chip.sec { background: rgba(255,255,255,0.08); border: 1.5px solid rgba(148,163,184,0.35); color: #E2E8F0; }
  </style>
  <div id="root" data-composition-id="outro" data-width="${WIDTH}" data-height="${HEIGHT}">
    <img id="o-m" class="m" src="assets/images/kidiman/sticker-waving-code-transparent.png" alt="KIDIMAN" />
    <h2 id="o-b" class="b">KIDIMAN</h2>
    <p id="o-c" class="c">Gömülü sistem serisi için takip et</p>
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
    tl.fromTo("#o-ch", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.34, ease: "power3.out" }, 0.5);
    tl.to("#o-m", { y: -8, duration: ${(Math.max(0.5, dur - 0.7)).toFixed(3)}, ease: "sine.inOut" }, 0.6);
    window.__timelines["outro"] = tl;
  </script>
</template>`;
}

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
    .cap-stage { position: absolute; left: 0; right: 0; bottom: 240px; height: 180px; overflow: visible; }
    .cap-group {
      position: absolute; left: 0; right: 0; bottom: 0;
      display: flex; justify-content: center; align-items: center; text-align: center;
      opacity: 0; visibility: hidden; overflow: visible;
    }
    .cap-pill {
      display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center;
      gap: 8px 14px; max-width: 860px; padding: 6px 12px; background: transparent; overflow: visible;
    }
    .cap-word {
      display: inline-block; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: 68px; line-height: 1.06; letter-spacing: 0.02em; text-transform: uppercase;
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
  const totalDuration = 38.4;

  // Exclude the very last CTA words from bottom captions since Outro shows the CTA cleanly
  const mainWords = (vo.words || []).filter((w) => Number(w.start) < 34.4);
  const captionGroups = buildCaptionGroups(mainWords, { maxWords: 3 });

  const scenes = [
    { id: "scene-1", start: 0.0, duration: 4.7, html: buildScene1Hook(4.7) },
    { id: "scene-2", start: 4.7, duration: 6.1, html: buildScene2Devices(6.1) },
    { id: "scene-3", start: 10.8, duration: 4.3, html: buildScene3ChipHero(4.3) },
    { id: "scene-4", start: 15.1, duration: 7.55, html: buildScene4Architecture(7.55) },
    { id: "scene-5", start: 22.65, duration: 6.15, html: buildScene5EmbeddedCode(6.15) },
    { id: "scene-6", start: 28.8, duration: 5.6, html: buildScene6Punch(5.6) },
    { id: "outro", start: 34.4, duration: 4.0, html: buildScene7Outro(4.0) }
  ];

  for (const s of scenes) {
    fs.writeFileSync(path.join(compsDir, `${s.id}.html`), s.html, "utf8");
  }
  fs.writeFileSync(path.join(compsDir, "captions.html"), buildCaptionsHtml(captionGroups), "utf8");

  const sfxCues = [
    { id: "sfx-1", file: "riser.wav", start: 0.35, dur: 0.55, vol: 0.36 },
    { id: "sfx-2", file: "ding.wav", start: 2.23, dur: 0.52, vol: 0.42 },
    { id: "sfx-3", file: "pop.wav", start: 5.28, dur: 0.14, vol: 0.42 },
    { id: "sfx-4", file: "pop-soft.wav", start: 6.33, dur: 0.16, vol: 0.42 },
    { id: "sfx-5", file: "pop.wav", start: 7.38, dur: 0.14, vol: 0.42 },
    { id: "sfx-6", file: "pop-soft.wav", start: 8.93, dur: 0.16, vol: 0.42 },
    { id: "sfx-7", file: "whoosh.wav", start: 10.83, dur: 0.34, vol: 0.38 },
    { id: "sfx-8", file: "ding.wav", start: 13.03, dur: 0.52, vol: 0.42 },
    { id: "sfx-9", file: "whoosh-fast.wav", start: 15.13, dur: 0.22, vol: 0.36 },
    { id: "sfx-10", file: "chime.wav", start: 17.98, dur: 0.62, vol: 0.38 },
    { id: "sfx-11", file: "key-click.wav", start: 23.0, dur: 0.24, vol: 0.45 },
    { id: "sfx-12", file: "pop.wav", start: 26.53, dur: 0.14, vol: 0.44 },
    { id: "sfx-13", file: "whoosh.wav", start: 28.83, dur: 0.34, vol: 0.36 },
    { id: "sfx-14", file: "chime.wav", start: 34.45, dur: 0.62, vol: 0.4 }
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
    <title>KIDIMAN — Gömülü Sistemler</title>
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
        data-duration="34.4"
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
        data-duration="37.944"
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

  console.log(`Faceless Reels projesi hazır: ${projectDir} (${WIDTH}x${HEIGHT}, ${totalDuration}s, ${scenes.length} sahne, ${sfxCues.length} SFX)`);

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
    console.log(`Final faceless Reels hazır: ${outMp4}`);
  }
}

main();
