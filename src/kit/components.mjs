import { BRAND } from "../../brand.config.mjs";

/**
 * Alta yaslanan (justify-content: flex-end) kartların altyazı bandına girmemesi için bırakılan
 * alt boşluk. Altyazı `captionBottomPx`'ten başlar ve iki satıra kadar uzar
 * (9:16'da ~180px, 16:9'da ~100px); üstüne biraz nefes payı eklenir.
 * Bu bileşenler `data-layout-ignore` taşıdığı için HyperFrames check çakışmayı göremez.
 */
function captionClearPx(isPortrait) {
  return isPortrait
    ? BRAND.formats.reels.captionBottomPx + 250
    : BRAND.formats.youtube.captionBottomPx + 120;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

/**
 * All 20 KIDIMAN mascot PNGs mapped to short preset keys.
 */
export const MASCOT_PRESETS = {
  idea: "expression-idea.png",
  surprised: "expression-surprised.png",
  focused: "expression-focused.png",
  curious: "expression-curious.png",
  skeptical: "expression-skeptical.png",
  thinking: "expression-thinking.png",
  tired: "expression-tired.png",
  neutral: "expression-neutral.png",
  "waving-code": "sticker-waving-code-transparent.png",
  "thumbs-up": "sticker-thumbs-up-transparent.png",
  sunglasses: "sticker-sunglasses-transparent.png",
  crown: "sticker-crown.png",
  laptop: "sticker-laptop-transparent.png",
  listening: "sticker-listening.png",
  "arms-crossed": "pose-arms-crossed.png",
  cup: "pose-holding-cup.png",
  "laptop-desk": "pose-laptop-desk.png",
  phone: "pose-sitting-phone.png",
  backpack: "pose-standing-backpack.png",
  walking: "pose-walking-backpack.png"
};

export function resolveMascotAsset(preset = "idea") {
  const file = MASCOT_PRESETS[preset] || MASCOT_PRESETS.idea;
  return `assets/images/kidiman/${file}`;
}

/**
 * Returns safe-area flexbox stage CSS for a given position and orientation.
 * Avoids CSS transform centering so GSAP can freely animate x/y/scale/rotation.
 */
function stageSlotCss({ position, isPortrait, maxWidthPortrait = 856, maxWidthLandscape = 680 }) {
  const pos = position || (isPortrait ? "top" : "right");

  if (isPortrait) {
    // 1080x1920: brand bar ends ~285px, captions sit at bottom:700px (y=1040..1220)
    const padX = 112;
    if (pos === "lower-third") {
      return `
        position: absolute;
        left: ${padX}px;
        right: ${padX}px;
        top: 720px;
        display: flex;
        justify-content: center;
        align-items: flex-start;
      `;
    }
    if (pos === "right") {
      return `
        position: absolute;
        left: ${padX}px;
        right: ${padX}px;
        top: 320px;
        display: flex;
        justify-content: flex-end;
        align-items: flex-start;
      `;
    }
    if (pos === "left") {
      return `
        position: absolute;
        left: ${padX}px;
        right: ${padX}px;
        top: 320px;
        display: flex;
        justify-content: flex-start;
        align-items: flex-start;
      `;
    }
    // "top" or "center" -> safe upper-middle stage above captions
    return `
      position: absolute;
      left: ${padX}px;
      right: ${padX}px;
      top: ${pos === "center" ? 440 : 320}px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      max-width: ${maxWidthPortrait}px;
      margin: 0 auto;
    `;
  }

  // 1920x1080: brand bar ends ~185px, captions sit at bottom:110px
  if (pos === "left") {
    return `
      position: absolute;
      left: 120px;
      top: 210px;
      width: ${maxWidthLandscape}px;
      display: flex;
      justify-content: flex-start;
      align-items: flex-start;
    `;
  }
  if (pos === "top" || pos === "center") {
    return `
      position: absolute;
      left: 196px;
      right: 196px;
      top: ${pos === "center" ? 260 : 200}px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
    `;
  }
  if (pos === "lower-third") {
    return `
      position: absolute;
      left: 120px;
      bottom: 220px;
      width: ${maxWidthLandscape + 40}px;
      display: flex;
      justify-content: flex-start;
      align-items: flex-end;
    `;
  }
  // default landscape: right side panel leaving speaker on left visible
  return `
    position: absolute;
    right: 120px;
    top: 210px;
    width: ${maxWidthLandscape}px;
    display: flex;
    justify-content: flex-end;
    align-items: flex-start;
  `;
}

function buildCalloutHtml({ compId, width, height, duration, isPortrait, position, props = {} }) {
  const accent = props.accentColor || BRAND.colors.primary;
  const badge = props.badge || "";
  const title = props.title || "ÖNEMLİ NOKTA";
  const body = props.body || "";
  const cardWidth = isPortrait ? 856 : 640;
  const titleSize = isPortrait ? 58 : 48;
  const bodySize = isPortrait ? 28 : 24;
  const badgeSize = isPortrait ? 20 : 18;
  const outStart = Math.max(0.55, duration - 0.38);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .kit-stage {
      ${stageSlotCss({ position, isPortrait, maxWidthPortrait: cardWidth, maxWidthLandscape: cardWidth })}
    }
    .callout-card {
      width: 100%;
      max-width: ${cardWidth}px;
      padding: ${isPortrait ? "28px 32px" : "26px 30px"};
      border-radius: 22px;
      background: rgba(11, 15, 23, 0.86);
      border: 1.5px solid rgba(255, 255, 255, 0.14);
      border-left: 6px solid ${escapeHtml(accent)};
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.52);
      display: flex;
      flex-direction: column;
      gap: 12px;
      opacity: 0;
      box-sizing: border-box;
    }
    .callout-badge {
      display: inline-flex;
      align-self: flex-start;
      align-items: center;
      padding: 6px 14px;
      border-radius: 999px;
      background: ${escapeHtml(accent)};
      color: #FFFFFF;
      font-family: 'Sora', sans-serif;
      font-weight: 700;
      font-size: ${badgeSize}px;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    .callout-title {
      margin: 0;
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${titleSize}px;
      line-height: 1.04;
      letter-spacing: 0.02em;
      color: #FFFFFF;
      text-transform: uppercase;
    }
    .callout-body {
      margin: 0;
      font-family: 'Sora', sans-serif;
      font-weight: 500;
      font-size: ${bodySize}px;
      line-height: 1.42;
      color: #CBD5E1;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}">
    <div class="kit-stage">
      <div id="card-main" class="callout-card">
        ${badge ? `<span class="callout-badge">${escapeHtml(badge)}</span>` : ""}
        <h3 class="callout-title">${escapeHtml(title)}</h3>
        ${body ? `<p class="callout-body">${escapeHtml(body)}</p>` : ""}
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(
      "#card-main",
      { opacity: 0, y: 24, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: "power3.out" },
      0.04
    );
    tl.to(
      "#card-main",
      { opacity: 0, y: -14, scale: 0.98, duration: 0.32, ease: "power2.in" },
      ${outStart.toFixed(3)}
    );
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildCodeHtml({ compId, width, height, duration, isPortrait, position, props = {} }) {
  const filename = props.filename || "terminal.sh";
  const language = props.language || "bash";
  const rawLines = Array.isArray(props.lines) && props.lines.length
    ? props.lines
    : ["$ npm run process input/video.mov", "# KIDIMAN Video Kit hazır"];
  const lines = rawLines.slice(0, 7);
  const highlightSet = new Set(Array.isArray(props.highlightLines) ? props.highlightLines : []);
  const cardWidth = isPortrait ? 856 : 700;
  const codeSize = isPortrait ? 25 : 22;
  const outStart = Math.max(0.65, duration - 0.38);

  const linesMarkup = lines
    .map((line, idx) => {
      const lineNo = idx + 1;
      const isHl = highlightSet.has(lineNo);
      return `        <div id="cl-${idx}" class="code-line${isHl ? " hl" : ""}">
          <span class="code-num">${lineNo}</span>
          <span class="code-text">${escapeHtml(line)}</span>
        </div>`;
    })
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .kit-stage {
      ${stageSlotCss({ position, isPortrait, maxWidthPortrait: cardWidth, maxWidthLandscape: cardWidth })}
    }
    .code-window {
      width: 100%;
      max-width: ${cardWidth}px;
      border-radius: 20px;
      background: rgba(11, 15, 23, 0.92);
      border: 1.5px solid rgba(59, 130, 246, 0.38);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.58);
      overflow: hidden;
      opacity: 0;
      box-sizing: border-box;
    }
    .code-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 20px;
      background: rgba(20, 28, 46, 0.95);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .code-dots {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .dot {
      width: 12px;
      height: 12px;
      border-radius: 999px;
    }
    .dot.r { background: #EF4444; }
    .dot.y { background: #F59E0B; }
    .dot.g { background: #10B981; }
    .code-file {
      font-family: 'Sora', sans-serif;
      font-weight: 600;
      font-size: ${isPortrait ? 20 : 17}px;
      color: #E2E8F0;
    }
    .code-lang {
      padding: 4px 10px;
      border-radius: 8px;
      background: rgba(37, 99, 235, 0.25);
      color: #93C5FD;
      font-weight: 700;
      font-size: ${isPortrait ? 16 : 14}px;
      text-transform: uppercase;
    }
    .code-body {
      padding: 18px 20px 22px 20px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .code-line {
      display: flex;
      align-items: baseline;
      gap: 14px;
      padding: 6px 12px;
      border-radius: 10px;
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: ${codeSize}px;
      line-height: 1.38;
      color: #F8FAFC;
      opacity: 0;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .code-line.hl {
      background: rgba(37, 99, 235, 0.28);
      border-left: 3px solid ${BRAND.colors.primary};
    }
    .code-num {
      color: #64748B;
      min-width: 24px;
      text-align: right;
      user-select: none;
      flex-shrink: 0;
    }
    .code-text {
      color: #F8FAFC;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}">
    <div class="kit-stage">
      <div id="code-win" class="code-window">
        <div class="code-header">
          <div class="code-dots">
            <span class="dot r"></span>
            <span class="dot y"></span>
            <span class="dot g"></span>
          </div>
          <span class="code-file">${escapeHtml(filename)}</span>
          <span class="code-lang">${escapeHtml(language)}</span>
        </div>
        <div class="code-body">
${linesMarkup}
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const lineCount = ${lines.length};
    tl.fromTo(
      "#code-win",
      { opacity: 0, y: 26, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "power3.out" },
      0.04
    );
    for (let i = 0; i < lineCount; i++) {
      tl.fromTo(
        "#cl-" + i,
        { opacity: 0, x: -14 },
        { opacity: 1, x: 0, duration: 0.24, ease: "power2.out" },
        0.22 + i * 0.14
      );
    }
    tl.to(
      "#code-win",
      { opacity: 0, y: -14, scale: 0.98, duration: 0.32, ease: "power2.in" },
      ${outStart.toFixed(3)}
    );
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildStatHtml({ compId, width, height, duration, isPortrait, position, props = {} }) {
  const accent = props.accentColor || BRAND.colors.primary;
  const rawValue = Number.isFinite(Number(props.value)) ? Number(props.value) : 100;
  const decimals = Number.isInteger(props.decimals) ? props.decimals : Number.isInteger(rawValue) ? 0 : 1;
  const prefix = props.prefix || "";
  const suffix = props.suffix || "";
  const label = props.label || "PERFORMANS ARTIŞI";
  const delta = props.delta || "";
  const cardWidth = isPortrait ? 660 : 520;
  const numSize = isPortrait ? 116 : 96;
  const labelSize = isPortrait ? 28 : 24;
  const outStart = Math.max(0.7, duration - 0.36);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .kit-stage {
      ${stageSlotCss({ position, isPortrait, maxWidthPortrait: cardWidth, maxWidthLandscape: cardWidth })}
    }
    .stat-card {
      width: 100%;
      max-width: ${cardWidth}px;
      padding: ${isPortrait ? "30px 34px" : "26px 32px"};
      border-radius: 24px;
      background: rgba(11, 15, 23, 0.88);
      border: 1.5px solid rgba(255, 255, 255, 0.14);
      border-top: 5px solid ${escapeHtml(accent)};
      box-shadow: 0 24px 56px rgba(0, 0, 0, 0.54);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 10px;
      opacity: 0;
      box-sizing: border-box;
    }
    .stat-value {
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${numSize}px;
      line-height: 0.96;
      letter-spacing: 0.02em;
      color: #FFFFFF;
      font-variant-numeric: tabular-nums;
    }
    .stat-label {
      font-family: 'Sora', sans-serif;
      font-weight: 600;
      font-size: ${labelSize}px;
      color: #CBD5E1;
      line-height: 1.3;
    }
    .stat-delta {
      margin-top: 4px;
      padding: 6px 16px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.2);
      border: 1px solid rgba(16, 185, 129, 0.55);
      color: #6EE7B7;
      font-weight: 700;
      font-size: ${isPortrait ? 20 : 18}px;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}">
    <div class="kit-stage">
      <div id="stat-box" class="stat-card">
        <div id="stat-num" class="stat-value">${escapeHtml(prefix)}0${escapeHtml(suffix)}</div>
        <div class="stat-label">${escapeHtml(label)}</div>
        ${delta ? `<div class="stat-delta">${escapeHtml(delta)}</div>` : ""}
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const numEl = document.getElementById("stat-num");
    const targetVal = ${rawValue};
    const decimals = ${decimals};
    const prefix = ${JSON.stringify(prefix)};
    const suffix = ${JSON.stringify(suffix)};
    const counter = { val: 0 };

    tl.fromTo(
      "#stat-box",
      { opacity: 0, y: 24, scale: 0.92 },
      { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "back.out(1.4)" },
      0.04
    );
    tl.to(
      counter,
      {
        val: targetVal,
        duration: Math.min(1.1, Math.max(0.45, ${duration.toFixed(3)} * 0.42)),
        ease: "power2.out",
        onUpdate: () => {
          const formatted = decimals > 0
            ? counter.val.toFixed(decimals)
            : Math.round(counter.val).toLocaleString("tr-TR");
          numEl.textContent = prefix + formatted + suffix;
        }
      },
      0.14
    );
    tl.to(
      "#stat-box",
      { opacity: 0, y: -14, scale: 0.96, duration: 0.32, ease: "power2.in" },
      ${outStart.toFixed(3)}
    );
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildMascotHtml({ compId, width, height, duration, isPortrait, position, props = {} }) {
  const preset = props.preset || "idea";
  const imgSrc = resolveMascotAsset(preset);
  const caption = props.caption || "";
  const imgSize = isPortrait ? 220 : 210;
  const bubbleSize = isPortrait ? 26 : 22;
  const pos = position || (isPortrait ? "right" : "right");
  const outStart = Math.max(0.6, duration - 0.34);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .kit-stage {
      ${stageSlotCss({ position: pos, isPortrait, maxWidthPortrait: 600, maxWidthLandscape: 500 })}
    }
    .mascot-wrap {
      display: inline-flex;
      flex-direction: ${pos === "left" ? "row" : "row-reverse"};
      align-items: center;
      gap: 12px;
      padding: 12px 18px;
      border-radius: 26px;
      background: rgba(11, 15, 23, 0.78);
      border: 1.5px solid rgba(37, 99, 235, 0.55);
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.48);
      opacity: 0;
    }
    .mascot-img {
      width: ${isPortrait ? 136 : 132}px;
      height: ${isPortrait ? 136 : 132}px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .mascot-bubble {
      max-width: ${isPortrait ? 380 : 320}px;
      padding: 4px 8px;
      font-family: 'Sora', sans-serif;
      font-weight: 700;
      font-size: ${bubbleSize}px;
      line-height: 1.3;
      color: #FFFFFF;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}">
    <div class="kit-stage">
      <div id="mascot-box" class="mascot-wrap">
        <img id="mascot-img" class="mascot-img" src="${escapeHtml(imgSrc)}" alt="KIDIMAN ${escapeHtml(preset)}" />
        ${caption ? `<div class="mascot-bubble">${escapeHtml(caption)}</div>` : ""}
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const floatDur = Math.max(0.4, ${(outStart - 0.45).toFixed(3)});
    tl.fromTo(
      "#mascot-box",
      { opacity: 0, y: 34, scale: 0.82 },
      { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: "back.out(1.7)" },
      0.03
    );
    tl.to(
      "#mascot-img",
      { y: -8, rotation: 2.5, duration: floatDur * 0.5, ease: "sine.inOut" },
      0.42
    );
    tl.to(
      "#mascot-img",
      { y: 0, rotation: 0, duration: floatDur * 0.5, ease: "sine.inOut" },
      0.42 + floatDur * 0.5
    );
    tl.to(
      "#mascot-box",
      { opacity: 0, y: 20, scale: 0.88, duration: 0.3, ease: "power2.in" },
      ${outStart.toFixed(3)}
    );
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildBrollHtml({ compId, width, height, duration, isPortrait, position, props = {} }) {
  const mediaSrc = props.projectMediaSrc || props.src || "assets/images/kidiman/pose-laptop-desk.png";
  const isVideo = /\.(mp4|webm|mov)$/i.test(mediaSrc);
  const title = props.title || "";
  const caption = props.caption || "";
  const fit = props.fit === "contain" ? "contain" : "cover";
  const frameW = isPortrait ? 856 : 740;
  const frameH = isPortrait ? 500 : 440;
  const outStart = Math.max(0.65, duration - 0.38);

  const mediaTag = isVideo
    ? `<video id="broll-media" class="broll-media clip" src="${escapeHtml(mediaSrc)}" muted playsinline data-start="0" data-duration="${duration.toFixed(3)}" style="object-fit:${fit};"></video>`
    : `<img id="broll-media" class="broll-media" src="${escapeHtml(mediaSrc)}" alt="${escapeHtml(title || "B-Roll")}" style="object-fit:${fit};" />`;

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .kit-stage {
      ${stageSlotCss({ position, isPortrait, maxWidthPortrait: frameW, maxWidthLandscape: frameW })}
    }
    .broll-frame {
      width: 100%;
      max-width: ${frameW}px;
      border-radius: 22px;
      background: rgba(11, 15, 23, 0.9);
      border: 1.5px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 26px 64px rgba(0, 0, 0, 0.58);
      overflow: hidden;
      opacity: 0;
      box-sizing: border-box;
    }
    .broll-viewport {
      position: relative;
      width: 100%;
      height: ${frameH}px;
      overflow: hidden;
      background: #0B0F17;
    }
    .broll-media {
      width: 100%;
      height: 100%;
      display: block;
    }
    .broll-footer {
      padding: 14px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      background: rgba(20, 28, 46, 0.94);
    }
    .broll-title {
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${isPortrait ? 34 : 28}px;
      color: #FFFFFF;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }
    .broll-cap {
      font-family: 'Sora', sans-serif;
      font-weight: 500;
      font-size: ${isPortrait ? 20 : 17}px;
      color: #93C5FD;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}">
    <div class="kit-stage">
      <div id="broll-box" class="broll-frame">
        <div class="broll-viewport">
          ${mediaTag}
        </div>
        ${
          title || caption
            ? `<div class="broll-footer">
          <span class="broll-title">${escapeHtml(title)}</span>
          ${caption ? `<span class="broll-cap">${escapeHtml(caption)}</span>` : ""}
        </div>`
            : ""
        }
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(
      "#broll-box",
      { opacity: 0, y: 28, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "power3.out" },
      0.04
    );
    ${
      isVideo
        ? ""
        : `tl.fromTo(
      "#broll-media",
      { scale: 1.0 },
      { scale: 1.06, duration: ${Math.max(0.5, duration - 0.1).toFixed(3)}, ease: "none" },
      0.04
    );`
    }
    tl.to(
      "#broll-box",
      { opacity: 0, y: -16, scale: 0.97, duration: 0.34, ease: "power2.in" },
      ${outStart.toFixed(3)}
    );
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildChapterHtml({ compId, width, height, duration, isPortrait, position, props = {} }) {
  const accent = props.accentColor || BRAND.colors.primary;
  const eyebrow = props.eyebrow || "BÖLÜM";
  const title = props.title || "YENİ KONU";
  const titleSize = isPortrait ? 78 : 72;
  const eyebrowSize = isPortrait ? 22 : 20;
  const outStart = Math.max(0.6, duration - 0.35);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .kit-stage {
      ${stageSlotCss({ position: position || "center", isPortrait, maxWidthPortrait: 856, maxWidthLandscape: 1120 })}
    }
    .chapter-banner {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 10px;
      padding: ${isPortrait ? "26px 38px" : "24px 46px"};
      border-radius: 22px;
      background: rgba(11, 15, 23, 0.88);
      border: 1.5px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.56);
      opacity: 0;
    }
    .chapter-eyebrow {
      font-family: 'Sora', sans-serif;
      font-weight: 700;
      font-size: ${eyebrowSize}px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #93C5FD;
    }
    .chapter-title {
      margin: 0;
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${titleSize}px;
      line-height: 0.98;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: #FFFFFF;
    }
    .chapter-bar {
      width: 140px;
      height: 6px;
      border-radius: 999px;
      background: ${escapeHtml(accent)};
      transform-origin: center center;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}">
    <div class="kit-stage">
      <div id="chap-box" class="chapter-banner">
        <span class="chapter-eyebrow">${escapeHtml(eyebrow)}</span>
        <h2 class="chapter-title">${escapeHtml(title)}</h2>
        <div id="chap-bar" class="chapter-bar"></div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(
      "#chap-box",
      { opacity: 0, y: 22, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: "power3.out" },
      0.04
    );
    tl.fromTo(
      "#chap-bar",
      { scaleX: 0 },
      { scaleX: 1, duration: 0.36, ease: "power3.out" },
      0.16
    );
    tl.to(
      "#chap-box",
      { opacity: 0, y: -16, scale: 0.97, duration: 0.3, ease: "power2.in" },
      ${outStart.toFixed(3)}
    );
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildTransitionHtml({ compId, width, height, duration, props = {} }) {
  const accent = props.accentColor || BRAND.colors.primary;
  const mid = Math.max(0.18, duration * 0.45);
  const sweepDist = Math.round(width * 1.45);

  return `<template>
  <style>
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .wipe-band {
      position: absolute;
      top: -20%;
      left: -40%;
      width: 38%;
      height: 140%;
      background: linear-gradient(90deg, transparent 0%, ${escapeHtml(accent)} 45%, #60A5FA 55%, transparent 100%);
      opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div id="tr-wipe" class="wipe-band" data-layout-ignore></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(
      "#tr-wipe",
      { x: 0, skewX: -14, opacity: 0.85 },
      { x: ${sweepDist}, skewX: -14, opacity: 0.0, duration: ${Math.max(0.3, duration - 0.04).toFixed(3)}, ease: "power2.inOut" },
      0.02
    );
    tl.to("#tr-wipe", { opacity: 0.95, duration: ${mid.toFixed(3)}, ease: "power1.out" }, 0.02);
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildCrtIntroHtml({ compId, width, height, duration, props = {} }) {
  const borderGlow = props.glowColor || "#FFFFFF";
  const barHeight = Math.round(height * 0.24);
  const openStart = Math.min(0.45, duration * 0.35);
  const openDur = Math.max(0.35, duration - openStart - 0.08);

  return `<template>
  <style>
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .crt-bar {
      position: absolute;
      left: -4%;
      width: 108%;
      height: ${barHeight}px;
      background: #000000;
      box-shadow: 0 0 28px ${escapeHtml(borderGlow)};
    }
    .crt-top {
      top: 0;
      border-bottom: 5px solid ${escapeHtml(borderGlow)};
      border-bottom-left-radius: 50% 24px;
      border-bottom-right-radius: 50% 24px;
    }
    .crt-bottom {
      bottom: 0;
      border-top: 5px solid ${escapeHtml(borderGlow)};
      border-top-left-radius: 50% 24px;
      border-top-right-radius: 50% 24px;
    }
    .crt-vignette {
      position: absolute;
      inset: 0;
      box-shadow: inset 0 0 110px rgba(0, 0, 0, 0.72);
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div id="crt-vig" class="crt-vignette" data-layout-ignore></div>
    <div id="crt-top" class="crt-bar crt-top" data-layout-ignore></div>
    <div id="crt-bot" class="crt-bar crt-bottom" data-layout-ignore></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const barH = ${barHeight + 48};
    tl.fromTo("#crt-top", { y: ${Math.round(height * 0.14)} }, { y: 0, duration: 0.24, ease: "power3.out" }, 0);
    tl.fromTo("#crt-bot", { y: ${-Math.round(height * 0.14)} }, { y: 0, duration: 0.24, ease: "power3.out" }, 0);
    tl.to("#crt-top", { y: -barH, opacity: 0, duration: ${openDur.toFixed(3)}, ease: "power3.inOut" }, ${openStart.toFixed(3)});
    tl.to("#crt-bot", { y: barH, opacity: 0, duration: ${openDur.toFixed(3)}, ease: "power3.inOut" }, ${openStart.toFixed(3)});
    tl.to("#crt-vig", { opacity: 0, duration: ${openDur.toFixed(3)}, ease: "power2.out" }, ${openStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildCollageCardHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const title = props.title || "KIDIMAN";
  const subtitle = props.subtitle || "";
  const accent = props.accentColor || BRAND.colors.primary;
  const imgSrc = props.projectMediaSrc || props.image || resolveMascotAsset(props.mascot || "sunglasses");
  const titleSize = isPortrait ? 132 : 124;
  const subSize = isPortrait ? 30 : 26;
  const imgSize = isPortrait ? 460 : 380;
  const outStart = Math.max(0.45, duration - 0.18);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .collage-bg {
      position: absolute;
      inset: 0;
      background:
        repeating-conic-gradient(
          from 0deg at 50% 48%,
          #F3EFE6 0deg 12deg,
          #E7E0D0 12deg 24deg
        );
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 26px;
      padding: ${isPortrait ? "160px 80px" : "90px 140px"};
      box-sizing: border-box;
      opacity: 0;
    }
    .collage-accent-shape {
      position: absolute;
      width: ${isPortrait ? 720 : 880}px;
      height: ${isPortrait ? 720 : 620}px;
      border-radius: 42px;
      background: ${escapeHtml(accent)};
      opacity: 0.16;
    }
    .paper-title-wrap {
      position: relative;
      z-index: 2;
      padding: 16px 42px;
      background: #FFFDF7;
      border: 4px solid #0F172A;
      box-shadow: 12px 12px 0 #0F172A;
      opacity: 0;
    }
    .paper-title {
      margin: 0;
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${titleSize}px;
      line-height: 0.94;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #0F172A;
    }
    .collage-subject {
      position: relative;
      z-index: 2;
      width: ${imgSize}px;
      height: ${imgSize}px;
      object-fit: contain;
      filter: drop-shadow(0 0 0 #FFFFFF) drop-shadow(8px 12px 0 rgba(15, 23, 42, 0.25));
      opacity: 0;
    }
    .collage-sub {
      position: relative;
      z-index: 2;
      margin: 0;
      padding: 10px 24px;
      background: #0F172A;
      color: #F8FAFC;
      font-family: 'Sora', sans-serif;
      font-weight: 700;
      font-size: ${subSize}px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div id="col-bg" class="collage-bg">
      <div id="col-shape" class="collage-accent-shape" data-layout-ignore></div>
      <div id="col-title" class="paper-title-wrap">
        <h2 class="paper-title">${escapeHtml(title)}</h2>
      </div>
      <img id="col-img" class="collage-subject" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(title)}" />
      ${subtitle ? `<p id="col-sub" class="collage-sub">${escapeHtml(subtitle)}</p>` : ""}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#col-bg", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, 0);
    tl.fromTo("#col-shape", { rotation: -12, scale: 0.88 }, { rotation: -5, scale: 1.04, duration: ${Math.max(0.4, duration - 0.12).toFixed(3)}, ease: "power2.out" }, 0);
    tl.fromTo("#col-title", { opacity: 0, scale: 0.82, rotation: -6 }, { opacity: 1, scale: 1, rotation: -3, duration: 0.28, ease: "back.out(1.6)" }, 0.04);
    tl.fromTo("#col-img", { opacity: 0, y: 36, scale: 0.88 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.5)" }, 0.1);
    tl.to("#col-img", { y: -8, duration: ${Math.max(0.4, outStart - 0.45).toFixed(3)}, ease: "sine.inOut" }, 0.44);
    ${subtitle ? `tl.fromTo("#col-sub", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.26, ease: "power3.out" }, 0.18);` : ""}
    tl.to("#col-bg", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildBrollFullHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const mediaSrc = props.projectMediaSrc || props.src || "assets/images/kidiman/pose-laptop-desk.png";
  const isVideo = /\.(mp4|webm|mov)$/i.test(mediaSrc);
  const label = props.label || "";
  const fit = props.fit === "contain" ? "contain" : "cover";
  const outStart = Math.max(0.4, duration - 0.16);

  const mediaTag = isVideo
    ? `<video id="bf-media" class="bf-media clip" src="${escapeHtml(mediaSrc)}" muted playsinline data-start="0" data-duration="${duration.toFixed(3)}" style="object-fit:${fit};"></video>`
    : `<img id="bf-media" class="bf-media" src="${escapeHtml(mediaSrc)}" alt="${escapeHtml(label || "B-Roll")}" style="object-fit:${fit};" />`;

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      background: #0B0F17;
      font-family: 'Sora', sans-serif;
    }
    .bf-wrap {
      position: absolute;
      inset: 0;
      overflow: hidden;
      opacity: 0;
    }
    .bf-media {
      width: 100%;
      height: 100%;
      display: block;
    }
    .bf-label {
      position: absolute;
      left: ${isPortrait ? 72 : 96}px;
      top: ${isPortrait ? 180 : 88}px;
      padding: 8px 18px;
      border-radius: 999px;
      background: rgba(11, 15, 23, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.18);
      color: #F8FAFC;
      font-weight: 700;
      font-size: ${isPortrait ? 20 : 18}px;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div id="bf-wrap" class="bf-wrap">
      ${mediaTag}
      ${label ? `<div class="bf-label">${escapeHtml(label)}</div>` : ""}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#bf-wrap", { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "power2.out" }, 0);
    ${isVideo ? "" : `tl.fromTo("#bf-media", { scale: 1.0 }, { scale: 1.07, duration: ${Math.max(0.4, duration).toFixed(3)}, ease: "none" }, 0);`}
    tl.to("#bf-wrap", { opacity: 0, duration: 0.14, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildTerminalFullHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const title = props.title || "Terminal";
  const filename = props.filename || "kidiman-app.ts";
  const command = props.command || "npm run deploy --hotfix";
  const rawLines = Array.isArray(props.lines) && props.lines.length
    ? props.lines
    : [
        { tag: "DEV", color: "#38BDF8", text: "Writing new feature..." },
        { tag: "ERR", color: "#EF4444", text: "Unhandled exception detected" },
        { tag: "FIX", color: "#F59E0B", text: "Hotfix patch loaded. Re-verifying..." },
        { tag: "OK", color: "#10B981", text: "Fixed & deployed." }
      ];
  const lines = rawLines.slice(0, 7).map((l) =>
    typeof l === "string" ? { tag: "", color: "#E2E8F0", text: l } : l
  );
  const fontSize = isPortrait ? 27 : 26;
  const outStart = Math.max(0.6, duration - 0.2);
  const stepGap = Math.min(0.46, Math.max(0.24, (duration - 0.95) / Math.max(1, lines.length)));

  const linesMarkup = lines
    .map(
      (l, i) => `          <div id="tf-${i}" class="tf-line">
            ${l.tag ? `<span class="tf-pill" style="color:${escapeHtml(l.color || "#38BDF8")};border-color:${escapeHtml(l.color || "#38BDF8")}44;background:${escapeHtml(l.color || "#38BDF8")}1A;">${escapeHtml(l.tag)}</span>` : ""}
            <span class="tf-text">${escapeHtml(l.text)}</span>
          </div>`
    )
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      font-family: 'Sora', sans-serif;
    }
    .tf-screen {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 50% 28%, rgba(37, 99, 235, 0.22) 0%, rgba(11, 15, 23, 0.96) 62%),
        #0B0F17;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      padding: ${isPortrait ? "270px 100px 520px 100px" : "110px 160px"};
      box-sizing: border-box;
      opacity: 0;
    }
    .tf-window {
      width: 100%;
      border-radius: 24px;
      background: #0F1523;
      border: 1.5px solid rgba(148, 163, 184, 0.2);
      box-shadow: 0 30px 80px rgba(0, 0, 0, 0.65), 0 0 60px rgba(37, 99, 235, 0.14);
      overflow: hidden;
      opacity: 0;
    }
    .tf-titlebar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 24px;
      background: #141C2E;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .tf-dots {
      display: flex;
      gap: 9px;
    }
    .tf-dot {
      width: 13px;
      height: 13px;
      border-radius: 999px;
    }
    .tf-dot.r { background: #EF4444; }
    .tf-dot.y { background: #F59E0B; }
    .tf-dot.g { background: #10B981; }
    .tf-file {
      font-family: 'Sora', sans-serif;
      font-size: ${isPortrait ? 20 : 18}px;
      font-weight: 600;
      color: #CBD5E1;
    }
    .tf-status-badge {
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(37, 99, 235, 0.22);
      color: #93C5FD;
      font-size: ${isPortrait ? 15 : 14}px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .tf-code-preview {
      padding: 20px 26px;
      background: #0D121F;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: ${isPortrait ? 22 : 20}px;
      line-height: 1.55;
      color: #64748B;
    }
    .c-kw { color: #C084FC; }
    .c-fn { color: #60A5FA; }
    .c-str { color: #34D399; }
    .c-cm { color: #64748B; }
    .tf-tabs {
      display: flex;
      align-items: center;
      gap: 24px;
      padding: 14px 26px 0 26px;
      background: #111827;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      font-size: ${isPortrait ? 19 : 17}px;
      color: #64748B;
      font-weight: 600;
    }
    .tf-tab {
      padding-bottom: 12px;
    }
    .tf-tab-active {
      color: #F8FAFC;
      padding-bottom: 10px;
      border-bottom: 3px solid ${BRAND.colors.primary};
    }
    .tf-body {
      padding: 24px 26px 28px 26px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: ${fontSize}px;
      line-height: 1.4;
    }
    .tf-cmd {
      display: flex;
      align-items: center;
      gap: 10px;
      color: #F8FAFC;
      font-weight: 700;
      padding-bottom: 6px;
    }
    .tf-prompt {
      color: ${BRAND.colors.primary};
    }
    .tf-line {
      display: flex;
      align-items: center;
      gap: 14px;
      opacity: 0;
    }
    .tf-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 68px;
      padding: 4px 10px;
      border-radius: 8px;
      border: 1px solid;
      font-weight: 700;
      font-size: ${isPortrait ? 20 : 18}px;
      flex-shrink: 0;
    }
    .tf-text {
      color: #E2E8F0;
    }
    .tf-meter-wrap {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .tf-meter-track {
      width: 100%;
      height: 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
    }
    .tf-meter-fill {
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, ${BRAND.colors.primary} 0%, #10B981 100%);
      transform-origin: left center;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div id="tf-screen" class="tf-screen">
      <div id="tf-win" class="tf-window">
        <div class="tf-titlebar">
          <div class="tf-dots">
            <span class="tf-dot r"></span>
            <span class="tf-dot y"></span>
            <span class="tf-dot g"></span>
          </div>
          <span class="tf-file">${escapeHtml(filename)}</span>
          <span class="tf-status-badge">LIVE</span>
        </div>
        <div class="tf-code-preview">
          <div><span class="c-kw">export async function</span> <span class="c-fn">shipUpdate</span>() &#123;</div>
          <div>&nbsp;&nbsp;<span class="c-kw">const</span> build = <span class="c-kw">await</span> <span class="c-fn">compile</span>(<span class="c-str">"production"</span>);</div>
          <div>&nbsp;&nbsp;<span class="c-cm">// break things, learn fast, fix faster</span></div>
          <div>&#125;</div>
        </div>
        <div class="tf-tabs">
          <span class="tf-tab">Problems</span>
          <span class="tf-tab">Output</span>
          <span class="tf-tab-active">${escapeHtml(title)}</span>
        </div>
        <div class="tf-body">
          <div class="tf-cmd"><span class="tf-prompt">&#10095;</span><span>${escapeHtml(command)}</span></div>
${linesMarkup}
          <div class="tf-meter-wrap">
            <div class="tf-meter-track"><div id="tf-meter" class="tf-meter-fill"></div></div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const count = ${lines.length};
    const gap = ${stepGap.toFixed(3)};
    tl.fromTo("#tf-screen", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, 0);
    tl.fromTo("#tf-win", { opacity: 0, y: 26, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: "power3.out" }, 0.04);
    for (let i = 0; i < count; i++) {
      tl.fromTo("#tf-" + i, { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.18, ease: "power2.out" }, 0.24 + i * gap);
    }
    tl.fromTo("#tf-meter", { scaleX: 0 }, { scaleX: 1, duration: Math.max(0.5, ${outStart.toFixed(3)} - 0.35), ease: "power2.inOut" }, 0.24);
    tl.to("#tf-screen", { opacity: 0, duration: 0.18, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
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

function buildStatFullHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const tag = props.tag || "ÖNEMLİ VERİ";
  const value = Number.isFinite(Number(props.value)) ? Number(props.value) : 50;
  const prefix = props.prefix || "";
  const suffix = props.suffix ?? "+";
  const headline = props.headline || "FARKINDA OLMADAN KULLANDIĞIN SİSTEM";
  const accent = props.accentColor || BRAND.colors.primary;
  const outStart = Math.max(0.6, duration - 0.22);
  const countDur = Math.min(1.6, Math.max(0.6, duration * 0.42));

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: ${isPortrait ? "340px 92px 460px 92px" : "120px 180px 200px 180px"};
      box-sizing: border-box; text-align: center; font-family: 'Sora', sans-serif;
    }
    .sf-tag {
      padding: 10px 24px; border-radius: 999px;
      background: rgba(37, 99, 235, 0.2); border: 1.5px solid rgba(59, 130, 246, 0.55);
      color: #93C5FD; font-weight: 700; font-size: ${isPortrait ? 24 : 20}px;
      letter-spacing: 0.1em; text-transform: uppercase; opacity: 0;
    }
    .sf-num {
      margin: ${isPortrait ? "38px 0 12px 0" : "24px 0 8px 0"};
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: ${isPortrait ? 250 : 200}px; line-height: 0.9;
      color: #FFFFFF; font-variant-numeric: tabular-nums;
      text-shadow: 0 0 60px rgba(37, 99, 235, 0.55); opacity: 0;
    }
    .sf-head {
      margin: 14px 0 0 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: ${isPortrait ? 82 : 74}px; line-height: 1.02; color: #F8FAFC;
      text-transform: uppercase; letter-spacing: 0.02em; opacity: 0;
    }
    .sf-bar {
      margin-top: 26px; width: 180px; height: 7px; border-radius: 999px;
      background: ${escapeHtml(accent)}; transform-origin: center center;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div id="sf-tag" class="sf-tag">${escapeHtml(tag)}</div>
    <div id="sf-num" class="sf-num">${escapeHtml(prefix)}0${escapeHtml(suffix)}</div>
    <h2 id="sf-head" class="sf-head">${escapeHtml(headline)}</h2>
    <div id="sf-bar" class="sf-bar"></div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const numEl = document.getElementById("sf-num");
    const c = { v: 0 };
    const target = ${value};
    const pre = ${JSON.stringify(prefix)};
    const suf = ${JSON.stringify(suffix)};
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, 0);
    tl.fromTo("#sf-tag", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, 0.06);
    tl.fromTo("#sf-num", { opacity: 0, scale: 0.74 }, { opacity: 1, scale: 1, duration: 0.38, ease: "back.out(1.5)" }, 0.16);
    tl.to(c, {
      v: target, duration: ${countDur.toFixed(3)}, ease: "power2.out",
      onUpdate: () => { numEl.textContent = pre + Math.round(c.v).toLocaleString("tr-TR") + suf; }
    }, 0.2);
    tl.fromTo("#sf-head", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.36, ease: "power3.out" }, 0.35);
    tl.fromTo("#sf-bar", { scaleX: 0 }, { scaleX: 1, duration: 0.36, ease: "power3.out" }, 0.45);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildGridFullHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const title = props.title || "ÖNE ÇIKANLAR";
  const rawCards = Array.isArray(props.cards) && props.cards.length
    ? props.cards
    : [
        { badge: "01", title: "HIZLI", body: "Milisaniyelik tepki süresi", color: "#60A5FA" },
        { badge: "02", title: "GÜVENİLİR", body: "Kesintisiz çalışma döngüsü", color: "#34D399" },
        { badge: "03", title: "VERİMLİ", body: "Ultra düşük güç tüketimi", color: "#F59E0B" },
        { badge: "04", title: "ÖZEL", body: "Tek göreve adanmış mimari", color: "#A78BFA" }
      ];
  const cards = rawCards.slice(0, 4);
  const outStart = Math.max(0.7, duration - 0.22);
  const gap = Math.min(0.45, Math.max(0.18, (duration - 1.1) / Math.max(1, cards.length)));

  const cardsMarkup = cards
    .map(
      (c, i) => `      <div id="gf-${i}" class="gf-card">
        <span class="gf-badge" style="color:${escapeHtml(c.color || "#60A5FA")};border-color:${escapeHtml(c.color || "#60A5FA")}55;background:${escapeHtml(c.color || "#60A5FA")}1A;">${escapeHtml(c.badge || `0${i + 1}`)}</span>
        <div class="gf-name">${escapeHtml(c.title || "")}</div>
        ${c.body ? `<div class="gf-sub">${escapeHtml(c.body)}</div>` : ""}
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
      padding: ${isPortrait ? "270px 100px 460px 100px" : "96px 140px 180px 140px"};
      box-sizing: border-box; font-family: 'Sora', sans-serif;
    }
    .gf-title {
      margin: 0 0 ${isPortrait ? 38 : 28}px 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: ${isPortrait ? 74 : 64}px; color: #FFFFFF;
      letter-spacing: 0.03em; text-transform: uppercase; text-align: center; opacity: 0;
    }
    .gf-grid {
      width: 100%; display: grid;
      grid-template-columns: ${isPortrait ? "1fr 1fr" : `repeat(${Math.min(4, cards.length)}, 1fr)`};
      gap: 24px;
    }
    .gf-card {
      padding: ${isPortrait ? "32px 26px" : "26px 24px"}; border-radius: 24px;
      background: rgba(20, 28, 46, 0.9); border: 1.5px solid rgba(59, 130, 246, 0.34);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      display: flex; flex-direction: column; align-items: flex-start; gap: 14px;
      opacity: 0; box-sizing: border-box;
    }
    .gf-badge {
      padding: 6px 14px; border-radius: 10px; border: 1px solid;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: ${isPortrait ? 20 : 18}px;
    }
    .gf-name {
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: ${isPortrait ? 46 : 40}px; line-height: 1.02; color: #FFFFFF; text-transform: uppercase;
    }
    .gf-sub {
      font-size: ${isPortrait ? 21 : 18}px; font-weight: 500; color: #94A3B8; line-height: 1.35;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <h2 id="gf-title" class="gf-title">${escapeHtml(title)}</h2>
    <div class="gf-grid">
${cardsMarkup}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const count = ${cards.length};
    const gap = ${gap.toFixed(3)};
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, 0);
    tl.fromTo("#gf-title", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, 0.06);
    for (let i = 0; i < count; i++) {
      tl.fromTo("#gf-" + i, { opacity: 0, y: 26, scale: 0.93 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.4)" }, 0.22 + i * gap);
    }
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildFlowFullHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const title = props.title || "NASIL ÇALIŞIR?";
  const badge = props.badge || "";
  const rawSteps = Array.isArray(props.steps) && props.steps.length
    ? props.steps
    : [
        { step: "01 · GİRDİ", title: "SENSÖR", desc: "Veriyi anlık okur", pill: "INPUT" },
        { step: "02 · İŞLEM", title: "KARAR MOTORU", desc: "Kuralı milisaniyede işler", pill: "CORE", highlight: true },
        { step: "03 · ÇIKTI", title: "AKSİYON", desc: "Sonucu anında uygular", pill: "OUT" }
      ];
  const steps = rawSteps.slice(0, 3);
  const outStart = Math.max(0.75, duration - 0.22);
  const stepGap = Math.min(0.65, Math.max(0.32, (duration - 1.2) / Math.max(1, steps.length)));

  const nodesMarkup = steps
    .map((s, i) => {
      const connector = i < steps.length - 1 ? `<div class="ff-conn"><div id="fp-${i}" class="ff-pulse"></div></div>` : "";
      return `      <div id="fn-${i}" class="ff-node${s.highlight ? " core" : ""}">
        <div class="ff-left">
          <span class="ff-step">${escapeHtml(s.step || `0${i + 1}`)}</span>
          <span class="ff-title">${escapeHtml(s.title || "")}</span>
          ${s.desc ? `<span class="ff-desc">${escapeHtml(s.desc)}</span>` : ""}
        </div>
        ${s.pill ? `<span class="ff-pill">${escapeHtml(s.pill)}</span>` : ""}
      </div>
      ${connector}`;
    })
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: ${isPortrait ? "270px 100px 460px 100px" : "80px 180px 160px 180px"};
      box-sizing: border-box; font-family: 'Sora', sans-serif;
    }
    .ff-head {
      margin: 0 0 ${isPortrait ? 34 : 22}px 0;
      font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: ${isPortrait ? 72 : 60}px; color: #FFFFFF;
      text-transform: uppercase; letter-spacing: 0.03em; opacity: 0;
    }
    .ff-flow { width: 100%; max-width: ${isPortrait ? 896 : 1080}px; display: flex; flex-direction: column; align-items: center; }
    .ff-node {
      width: 100%; padding: ${isPortrait ? "26px 32px" : "20px 28px"}; border-radius: 22px;
      background: rgba(20, 28, 46, 0.92); border: 1.5px solid rgba(148, 163, 184, 0.24);
      display: flex; align-items: center; justify-content: space-between; gap: 20px;
      box-sizing: border-box; opacity: 0;
    }
    .ff-node.core {
      background: rgba(37, 99, 235, 0.22); border-color: rgba(59, 130, 246, 0.75);
      box-shadow: 0 0 40px rgba(37, 99, 235, 0.28);
    }
    .ff-left { display: flex; flex-direction: column; gap: 5px; }
    .ff-step { font-size: ${isPortrait ? 18 : 16}px; font-weight: 700; color: #93C5FD; letter-spacing: 0.1em; text-transform: uppercase; }
    .ff-title { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: ${isPortrait ? 50 : 42}px; color: #FFFFFF; line-height: 1; text-transform: uppercase; }
    .ff-desc { font-size: ${isPortrait ? 20 : 18}px; color: #CBD5E1; }
    .ff-pill {
      padding: 10px 18px; border-radius: 999px; font-family: 'Consolas', monospace;
      font-weight: 700; font-size: ${isPortrait ? 20 : 18}px; color: #6EE7B7;
      background: rgba(16, 185, 129, 0.16); border: 1px solid rgba(16, 185, 129, 0.45); flex-shrink: 0;
    }
    .ff-conn { width: 6px; height: ${isPortrait ? 48 : 30}px; background: rgba(59, 130, 246, 0.28); overflow: hidden; }
    .ff-pulse { width: 100%; height: 100%; background: #3B82F6; transform-origin: top center; }
    .ff-badge {
      margin-top: ${isPortrait ? 30 : 20}px; padding: 12px 28px; border-radius: 999px;
      background: #2563EB; color: #FFFFFF; font-weight: 700; font-size: ${isPortrait ? 24 : 20}px;
      box-shadow: 0 14px 34px rgba(37, 99, 235, 0.45); opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <h2 id="ff-head" class="ff-head">${escapeHtml(title)}</h2>
    <div class="ff-flow">
${nodesMarkup}
    </div>
    ${badge ? `<div id="ff-badge" class="ff-badge">${escapeHtml(badge)}</div>` : ""}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const count = ${steps.length};
    const gap = ${stepGap.toFixed(3)};
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, 0);
    tl.fromTo("#ff-head", { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, 0.06);
    for (let i = 0; i < count; i++) {
      const t = 0.22 + i * gap;
      tl.fromTo("#fn-" + i, { opacity: 0, y: 20, scale: 0.95 }, { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: "power3.out" }, t);
      if (i < count - 1) {
        tl.fromTo("#fp-" + i, { scaleY: 0 }, { scaleY: 1, duration: 0.26, ease: "power2.out" }, t + 0.24);
      }
    }
    ${badge ? `tl.fromTo("#ff-badge", { opacity: 0, y: 18, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)" }, 0.26 + count * gap);` : ""}
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildPunchFullHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const headline = props.headline || "ÖNEMLİ ÇIKARIM";
  const highlight = props.highlight || "";
  const subtitle = props.subtitle || "";
  const imgSrc = resolveMascotAsset(props.mascot || "idea");
  const outStart = Math.max(0.6, duration - 0.22);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; overflow: hidden;
      ${basePcbBgCss()}
      display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
      padding: ${isPortrait ? "300px 92px 440px 92px" : "110px 180px 180px 180px"};
      box-sizing: border-box; text-align: center; font-family: 'Sora', sans-serif;
    }
    .pf-mascot { width: ${isPortrait ? 240 : 200}px; height: ${isPortrait ? 240 : 200}px; object-fit: contain; opacity: 0; }
    .pf-head {
      margin: 28px 0 0 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: ${isPortrait ? 96 : 84}px; line-height: 0.98; color: #FFFFFF;
      text-transform: uppercase; letter-spacing: 0.02em; opacity: 0;
    }
    .pf-hl { color: #3B82F6; display: block; margin-top: 6px; }
    .pf-sub { margin-top: 20px; font-size: ${isPortrait ? 28 : 24}px; font-weight: 600; color: #CBD5E1; opacity: 0; }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <img id="pf-m" class="pf-mascot" src="${escapeHtml(imgSrc)}" alt="KIDIMAN" />
    <h2 id="pf-h" class="pf-head">${escapeHtml(headline)}${highlight ? `<span class="pf-hl">${escapeHtml(highlight)}</span>` : ""}</h2>
    ${subtitle ? `<div id="pf-s" class="pf-sub">${escapeHtml(subtitle)}</div>` : ""}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, 0);
    tl.fromTo("#pf-m", { opacity: 0, y: 26, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: "back.out(1.6)" }, 0.08);
    tl.fromTo("#pf-h", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.38, ease: "power3.out" }, 0.24);
    ${subtitle ? `tl.fromTo("#pf-s", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.32, ease: "power2.out" }, 0.45);` : ""}
    tl.to("#pf-m", { y: -10, duration: ${Math.max(0.5, outStart - 0.5).toFixed(3)}, ease: "sine.inOut" }, 0.48);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildWbHookHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const title = props.title || "YENİ PROJE";
  const banner = props.banner || "BAŞLAMADAN ÖNCE 3 ADIM";
  const accent = props.accentColor || BRAND.colors.primary;
  const imgSrc = props.projectMediaSrc || props.image || resolveMascotAsset(props.mascot || "waving-code");
  // layout "overlay": kamera tam ekrandayken üst güvenli alanda şeffaf bant (maskot solda, başlık + bant sağda);
  // yüzü ve altyazıyı kapatmaz. Varsayılan "full": krem zeminli tam ekran açılış kartı.
  const overlay = props.layout === "overlay";
  const titleSize = overlay ? (isPortrait ? 104 : 92) : isPortrait ? 136 : 124;
  const outStart = Math.max(0.5, duration - 0.18);
  const rootCss = overlay
    ? `
      position: absolute; inset: 0; overflow: hidden; background: transparent;
      display: block; box-sizing: border-box; text-align: left; font-family: 'Sora', sans-serif;`
    : `
      position: absolute; inset: 0; overflow: hidden;
      background:
        radial-gradient(${escapeHtml(accent)}22 2px, transparent 2px),
        #F7F5F0;
      background-size: 22px 22px, 100% 100%;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: ${isPortrait ? "260px 96px 420px 96px" : "90px 160px"};
      box-sizing: border-box; text-align: center; font-family: 'Sora', sans-serif;`;
  const imgSize = overlay ? (isPortrait ? 190 : 170) : isPortrait ? 400 : 310;

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {${rootCss}
    }
    .wbh-band {
      position: absolute; left: 0; right: 0; top: ${isPortrait ? 230 : 60}px;
      display: flex; flex-direction: row; align-items: center; justify-content: center;
      gap: ${isPortrait ? 26 : 30}px;
    }
    .wbh-text { display: flex; flex-direction: column; align-items: ${overlay ? "flex-start" : "center"}; }
    .wbh-title {
      margin: 0; font-family: 'Barlow Condensed', sans-serif; font-weight: 800;
      font-size: ${titleSize}px; line-height: 0.94; letter-spacing: 0.03em;
      text-transform: uppercase; color: ${escapeHtml(accent)};
      -webkit-text-stroke: 6px #FFFFFF; paint-order: stroke fill;
      filter: drop-shadow(8px 10px 0 #0F172A);
      opacity: 0;
    }
    .wbh-banner {
      margin-top: ${overlay ? 12 : 22}px; padding: 14px 36px; border-radius: 10px;
      background: ${escapeHtml(accent)}; color: #FFFFFF;
      border: 3px solid #0F172A; box-shadow: 7px 7px 0 #0F172A;
      font-family: 'Sora', sans-serif; font-weight: 800; font-size: ${isPortrait ? 30 : 26}px;
      letter-spacing: 0.04em; text-transform: uppercase; opacity: 0;
    }
    .wbh-img {
      margin-top: ${overlay ? 0 : 38}px; width: ${imgSize}px; height: ${imgSize}px; flex-shrink: 0;
      object-fit: contain;
      filter: drop-shadow(0 0 0 #FFFFFF) drop-shadow(10px 14px 0 rgba(15, 23, 42, 0.2));
      opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    ${overlay ? `<div class="wbh-band"><img id="wbh-i" class="wbh-img" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(title)}" />` : ""}
    <div class="wbh-text">
      <h1 id="wbh-t" class="wbh-title">${escapeHtml(title)}</h1>
      <div id="wbh-b" class="wbh-banner">${escapeHtml(banner)}</div>
    </div>
    ${overlay ? "</div>" : `<img id="wbh-i" class="wbh-img" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(title)}" />`}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#root", { opacity: 0 }, { opacity: 1, duration: 0.1 }, 0);
    tl.fromTo("#wbh-t", { opacity: 0, scale: 0.8, rotation: -6 }, { opacity: 1, scale: 1, rotation: -3, duration: 0.26, ease: "back.out(1.7)" }, 0.03);
    tl.fromTo("#wbh-b", { opacity: 0, y: 18, rotation: 2 }, { opacity: 1, y: 0, rotation: -1.5, duration: 0.24, ease: "back.out(1.5)" }, 0.12);
    tl.fromTo("#wbh-i", { opacity: 0, y: 40, scale: 0.88 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(1.4)" }, 0.18);
    tl.to("#root", { opacity: 0, duration: 0.16, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildWbChecklistHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const filename = props.filename || "fikirler.md";
  const accent = props.accentColor || BRAND.colors.primary;
  const items = Array.isArray(props.items) && props.items.length
    ? props.items.slice(0, 4)
    : [
        { text: "Temel MVP akışı", done: true },
        { text: "Veri modeli & API", done: true },
        { text: "Gereksiz ekstra özellik", struck: true }
      ];
  const sideTitle = props.sideTitle || "Şimdilik Yok";
  const outStart = Math.max(0.7, duration - 0.22);

  const itemsMarkup = items
    .map(
      (it, i) => `          <div id="wbc-${i}" class="wbc-row${it.struck ? " struck" : ""}">
            <span class="wbc-box">${it.done ? "&#10003;" : it.struck ? "&#10005;" : ""}</span>
            <span class="wbc-txt">${escapeHtml(it.text || "")}</span>
          </div>`
    )
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; pointer-events: none; overflow: hidden;
      display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
      padding: ${isPortrait ? "520px 96px" : "200px 140px"} ${captionClearPx(isPortrait)}px ${isPortrait ? "96px" : "140px"};
      box-sizing: border-box; font-family: 'Sora', sans-serif;
    }
    .wbc-stage {
      width: 100%; display: flex; flex-direction: ${isPortrait ? "column" : "row"};
      align-items: center; justify-content: center; gap: 18px;
    }
    .wbc-win {
      width: 100%; max-width: ${isPortrait ? 860 : 620}px; border-radius: 18px;
      background: #FFFFFF; border: 3px solid #0F172A; box-shadow: 10px 10px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .wbc-head {
      padding: 14px 22px; background: #1E2430; color: #FFFFFF;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: ${isPortrait ? 24 : 20}px;
      display: flex; align-items: center; gap: 10px;
    }
    .wbc-dot { width: 12px; height: 12px; border-radius: 999px; background: ${escapeHtml(accent)}; }
    .wbc-body { padding: 22px 24px; display: flex; flex-direction: column; gap: 14px; }
    .wbc-row {
      display: flex; align-items: center; gap: 14px; padding: 10px 14px; border-radius: 12px;
      background: #F8FAFC; border: 2px solid #E2E8F0;
      font-size: ${isPortrait ? 26 : 22}px; font-weight: 600; color: #0F172A; opacity: 0;
    }
    .wbc-row.struck { background: #FEF2F2; border-color: #FCA5A5; color: #991B1B; text-decoration: line-through; }
    .wbc-box {
      width: 30px; height: 30px; border-radius: 8px; border: 2.5px solid #0F172A;
      display: inline-flex; align-items: center; justify-content: center;
      font-weight: 800; font-size: 18px; background: #FFFFFF; flex-shrink: 0;
    }
    .wbc-arrow { opacity: 0; }
    .wbc-side {
      width: ${isPortrait ? "72%" : "340px"}; border-radius: 18px;
      background: #FFFFFF; border: 3px solid #0F172A; box-shadow: 8px 8px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .wbc-side-h {
      padding: 12px 18px; background: #EF4444; color: #FFFFFF;
      font-weight: 800; font-size: ${isPortrait ? 24 : 20}px; text-transform: uppercase;
    }
    .wbc-side-b { padding: 18px; display: flex; flex-direction: column; gap: 12px; }
    .wbc-slot { height: 22px; border-radius: 8px; border: 2px dashed #CBD5E1; background: #F8FAFC; }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div class="wbc-stage">
      <div id="wbc-win" class="wbc-win">
        <div class="wbc-head"><span class="wbc-dot"></span><span>${escapeHtml(filename)}</span></div>
        <div class="wbc-body">
${itemsMarkup}
        </div>
      </div>
      <svg id="wbc-arr" class="wbc-arrow" width="84" height="64" viewBox="0 0 84 64" fill="none">
        <path id="wbc-path" d="M 14 8 C 16 36, 48 34, 64 52" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-dasharray="120" stroke-dashoffset="120"/>
        <path d="M 54 50 L 66 54 L 62 42" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div id="wbc-side" class="wbc-side">
        <div class="wbc-side-h">&#128683; ${escapeHtml(sideTitle)}</div>
        <div class="wbc-side-b">
          <div class="wbc-slot"></div>
          <div class="wbc-slot"></div>
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const n = ${items.length};
    tl.fromTo("#wbc-win", { opacity: 0, y: 24, rotation: -1.2 }, { opacity: 1, y: 0, rotation: -0.8, duration: 0.34, ease: "back.out(1.4)" }, 0.06);
    for (let i = 0; i < n; i++) {
      tl.fromTo("#wbc-" + i, { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.24, ease: "power2.out" }, 0.26 + i * 0.28);
    }
    tl.to("#wbc-arr", { opacity: 1, duration: 0.1 }, 0.35 + n * 0.28);
    tl.to("#wbc-path", { strokeDashoffset: 0, duration: 0.42, ease: "power2.out" }, 0.35 + n * 0.28);
    tl.fromTo("#wbc-side", { opacity: 0, y: 20, rotation: 2.2 }, { opacity: 1, y: 0, rotation: 1.5, duration: 0.32, ease: "back.out(1.5)" }, 0.55 + n * 0.28);
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildWbNotebookHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const accent = props.accentColor || BRAND.colors.primary;
  const codeFile = props.codeFile || "schema.sql";
  const tables = Array.isArray(props.tables) && props.tables.length
    ? props.tables.slice(0, 3)
    : [
        { name: "Kullanıcı", fields: ["id", "ad", "e_posta"] },
        { name: "Gönderi", fields: ["id", "kullanici_id", "metin"] },
        { name: "Yorum", fields: ["id", "gonderi_id", "kullanici_id"] }
      ];
  const codeLines = Array.isArray(props.codeLines) && props.codeLines.length
    ? props.codeLines.slice(0, 4)
    : [
        "CREATE TABLE yorum (",
        "  id SERIAL PRIMARY KEY,",
        "  gonderi_id INT REFERENCES gonderi(id),",
        "  kullanici_id INT REFERENCES kullanici(id)"
      ];
  const highlightLine = Number(props.highlightLine) || 4;
  const outStart = Math.max(0.8, duration - 0.22);

  const tablesMarkup = tables
    .map(
      (tb, i) => `        <div id="wbt-${i}" class="nb-table">
          <div class="nb-th">${escapeHtml(tb.name)}</div>
          <div class="nb-tb">${(tb.fields || []).map((f) => `<div class="nb-f${String(f).endsWith("_id") ? " fk" : ""}">${escapeHtml(f)}</div>`).join("")}</div>
        </div>`
    )
    .join("\n");

  const codeMarkup = codeLines
    .map(
      (ln, i) => `        <div id="nbc-${i}" class="nb-cl${i + 1 === highlightLine ? " hl" : ""}">
          <span class="nb-ln">${i + 1}</span><span>${escapeHtml(ln)}</span>
        </div>`
    )
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; pointer-events: none; overflow: hidden;
      display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
      padding: ${isPortrait ? "420px 88px" : "160px 140px"} ${captionClearPx(isPortrait)}px ${isPortrait ? "88px" : "140px"};
      box-sizing: border-box; font-family: 'Sora', sans-serif;
    }
    .nb-paper {
      position: relative; width: 100%; max-width: ${isPortrait ? 880 : 960}px;
      padding: 36px 28px 32px 28px; border-radius: 12px;
      background:
        repeating-linear-gradient(transparent, transparent 34px, #E2E8F0 35px),
        #FFFDF7;
      border: 2.5px solid #CBD5E1; box-shadow: 0 22px 54px rgba(15, 23, 42, 0.16);
      box-sizing: border-box; opacity: 0;
    }
    .nb-tape {
      position: absolute; top: -16px; width: 130px; height: 32px;
      background: rgba(250, 204, 21, 0.65); border: 1px solid rgba(202, 138, 4, 0.25);
    }
    .nb-tape.l { left: 56px; }
    .nb-tape.r { right: 56px; }
    .nb-grid {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 22px;
    }
    .nb-table {
      min-width: ${isPortrait ? 240 : 250}px; border-radius: 12px;
      background: #FFFFFF; border: 3px solid #0F172A; box-shadow: 6px 6px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .nb-th {
      padding: 8px 14px; border-bottom: 2.5px solid #0F172A; background: #F8FAFC;
      font-weight: 800; font-size: 22px; color: #0F172A; text-align: center;
    }
    .nb-tb { padding: 10px 14px; font-family: 'Consolas', monospace; font-size: 19px; color: #0F172A; display: flex; flex-direction: column; gap: 4px; }
    .nb-f.fk { color: ${escapeHtml(accent)}; font-weight: 700; }
    .nb-arrow { margin: 8px 0; opacity: 0; }
    .nb-code {
      width: 100%; max-width: ${isPortrait ? 880 : 960}px; border-radius: 18px;
      background: #FFFFFF; border: 3px solid #0F172A; box-shadow: 10px 10px 0 #0F172A;
      overflow: hidden; opacity: 0;
    }
    .nb-ch {
      padding: 12px 20px; background: #1E2430; color: #FFFFFF;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: 21px;
    }
    .nb-cb { padding: 16px 20px; font-family: 'Consolas', monospace; font-size: ${isPortrait ? 21 : 20}px; color: #0F172A; display: flex; flex-direction: column; gap: 6px; }
    .nb-cl { display: flex; gap: 14px; padding: 4px 10px; border-radius: 8px; opacity: 0; }
    .nb-cl.hl { background: rgba(250, 204, 21, 0.42); font-weight: 700; }
    .nb-ln { color: #94A3B8; min-width: 22px; text-align: right; }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div id="nb-p" class="nb-paper">
      <div class="nb-tape l"></div>
      <div class="nb-tape r"></div>
      <div class="nb-grid">
${tablesMarkup}
      </div>
    </div>
    <svg id="nb-arr" class="nb-arrow" width="60" height="58" viewBox="0 0 60 58" fill="none">
      <path id="nb-path" d="M 32 4 C 16 20, 20 38, 30 52" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-dasharray="90" stroke-dashoffset="90"/>
      <path d="M 20 44 L 31 54 L 38 42" stroke="#0F172A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <div id="nb-c" class="nb-code">
      <div class="nb-ch">${escapeHtml(codeFile)}</div>
      <div class="nb-cb">
${codeMarkup}
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const tCount = ${tables.length};
    const cCount = ${codeLines.length};
    tl.fromTo("#nb-p", { opacity: 0, y: 24, rotation: -2.2 }, { opacity: 1, y: 0, rotation: -1.4, duration: 0.35, ease: "power3.out" }, 0.05);
    for (let i = 0; i < tCount; i++) {
      tl.fromTo("#wbt-" + i, { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: 0.28, ease: "back.out(1.5)" }, 0.2 + i * 0.32);
    }
    const codeT = 0.35 + tCount * 0.32;
    tl.to("#nb-arr", { opacity: 1, duration: 0.1 }, codeT);
    tl.to("#nb-path", { strokeDashoffset: 0, duration: 0.35, ease: "power2.out" }, codeT);
    tl.fromTo("#nb-c", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.32, ease: "power3.out" }, codeT + 0.18);
    for (let i = 0; i < cCount; i++) {
      tl.fromTo("#nbc-" + i, { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.2, ease: "power2.out" }, codeT + 0.34 + i * 0.2);
    }
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

function buildWbFiletreeHtml({ compId, width, height, duration, isPortrait, props = {} }) {
  const leftTitle = props.leftTitle || "Proje Özeti";
  const folderName = props.folderName || "proje/";
  const files = Array.isArray(props.files) && props.files.length
    ? props.files.slice(0, 5)
    : [
        { name: "src/", ok: false },
        { name: ".git/", ok: false },
        { name: ".gitignore", ok: true },
        { name: "README.md", ok: true }
      ];
  const outStart = Math.max(0.7, duration - 0.22);

  const filesMarkup = files
    .map(
      (f, i) => `          <div id="wbf-${i}" class="ft-row">
            <span class="ft-name">${escapeHtml(f.name)}</span>
            ${f.ok ? `<span class="ft-ok">&#10003;</span>` : ""}
          </div>`
    )
    .join("\n");

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute; inset: 0; pointer-events: none; overflow: hidden;
      display: flex; align-items: center; justify-content: center;
      padding: ${isPortrait ? "340px 80px 460px 80px" : "120px 140px"};
      box-sizing: border-box; font-family: 'Sora', sans-serif;
    }
    .ft-wrap {
      width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 26px; align-items: center;
    }
    .ft-card {
      border-radius: 18px; background: #FFFFFF; border: 3px solid #0F172A;
      box-shadow: 10px 10px 0 #0F172A; overflow: hidden; opacity: 0;
    }
    .ft-h {
      padding: 14px 20px; background: #1E2430; color: #FFFFFF;
      font-family: 'Consolas', monospace; font-weight: 700; font-size: ${isPortrait ? 24 : 21}px;
    }
    .ft-b { padding: 22px 20px; display: flex; flex-direction: column; gap: 14px; }
    .sk-bar { height: 18px; border-radius: 8px; background: #E2E8F0; }
    .sk-bar.s { width: 65%; }
    .sk-bar.hl { background: ${BRAND.colors.primary}33; border: 1.5px solid ${BRAND.colors.primary}; }
    .ft-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; border-radius: 10px; background: #F8FAFC; border: 1.5px solid #E2E8F0;
      font-family: 'Consolas', monospace; font-size: ${isPortrait ? 23 : 20}px; font-weight: 700; color: #0F172A;
      opacity: 0;
    }
    .ft-ok {
      width: 28px; height: 28px; border-radius: 999px; background: #10B981; color: #FFFFFF;
      display: inline-flex; align-items: center; justify-content: center; font-size: 16px;
    }
  </style>
  <div id="root" data-composition-id="${escapeHtml(compId)}" data-width="${width}" data-height="${height}" data-layout-ignore>
    <div class="ft-wrap">
      <div id="ft-l" class="ft-card">
        <div class="ft-h">${escapeHtml(leftTitle)}</div>
        <div class="ft-b">
          <div class="sk-bar hl"></div>
          <div class="sk-bar"></div>
          <div class="sk-bar s"></div>
          <div class="sk-bar"></div>
        </div>
      </div>
      <div id="ft-r" class="ft-card">
        <div class="ft-h">${escapeHtml(folderName)}</div>
        <div class="ft-b">
${filesMarkup}
        </div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const count = ${files.length};
    tl.fromTo("#ft-l", { opacity: 0, x: -24, rotation: -3 }, { opacity: 1, x: 0, rotation: -1.8, duration: 0.36, ease: "back.out(1.4)" }, 0.08);
    tl.fromTo("#ft-r", { opacity: 0, x: 24, rotation: 3 }, { opacity: 1, x: 0, rotation: 1.8, duration: 0.36, ease: "back.out(1.4)" }, 0.18);
    for (let i = 0; i < count; i++) {
      tl.fromTo("#wbf-" + i, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.22, ease: "power2.out" }, 0.36 + i * 0.22);
    }
    tl.to("#root", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${outStart.toFixed(3)});
    window.__timelines["${escapeHtml(compId)}"] = tl;
  </script>
</template>`;
}

export const KIT_COMPONENTS = {
  callout: {
    label: "Vurgu / Alıntı Kartı",
    defaultDuration: 3.2,
    defaultSfx: "chime",
    zIndex: 15,
    propsDoc: "badge, title, body, accentColor",
    build: buildCalloutHtml
  },
  code: {
    label: "Kod / Terminal Bloğu",
    defaultDuration: 4.0,
    defaultSfx: "key-click",
    zIndex: 15,
    propsDoc: "filename, language, lines[], highlightLines[]",
    build: buildCodeHtml
  },
  stat: {
    label: "İstatistik / Sayaç Kartı",
    defaultDuration: 3.0,
    defaultSfx: "ding",
    zIndex: 15,
    propsDoc: "value, prefix, suffix, decimals, label, delta, accentColor",
    build: buildStatHtml
  },
  mascot: {
    label: "KIDIMAN Maskot Tepkisi",
    defaultDuration: 2.4,
    defaultSfx: "pop",
    zIndex: 16,
    propsDoc: "preset (20 hazır maskot), caption",
    build: buildMascotHtml
  },
  broll: {
    label: "Görsel / B-Roll Penceresi",
    defaultDuration: 3.6,
    defaultSfx: "whoosh",
    zIndex: 14,
    propsDoc: "src (yerel görsel/video), title, caption, fit (cover|contain)",
    build: buildBrollHtml
  },
  chapter: {
    label: "Bölüm Başlığı / Kinetic Callout",
    defaultDuration: 2.4,
    defaultSfx: "riser",
    zIndex: 17,
    propsDoc: "eyebrow, title, accentColor",
    build: buildChapterHtml
  },
  transition: {
    label: "Geçiş Efekti (Brand Wipe)",
    defaultDuration: 0.55,
    defaultSfx: "whoosh-fast",
    zIndex: 24,
    propsDoc: "accentColor",
    build: buildTransitionHtml
  },
  "crt-intro": {
    label: "CRT / TV Açılış Çerçevesi (Tam Ekran)",
    defaultDuration: 1.35,
    defaultSfx: "whoosh-fast",
    zIndex: 12,
    propsDoc: "glowColor",
    build: buildCrtIntroHtml
  },
  "collage-card": {
    label: "Kolaj / Yırtık Kâğıt Kimlik Sahnesi (Tam Ekran)",
    defaultDuration: 1.0,
    defaultSfx: "pop",
    zIndex: 18,
    propsDoc: "title, subtitle, mascot (veya image), accentColor",
    build: buildCollageCardHtml
  },
  "broll-full": {
    label: "Tam Ekran B-Roll Kesmesi (9:16 & 16:9)",
    defaultDuration: 2.6,
    defaultSfx: "whoosh",
    zIndex: 18,
    propsDoc: "src (yerel görsel/video), label, fit (cover|contain)",
    build: buildBrollFullHtml
  },
  "terminal-full": {
    label: "Tam Ekran VS Code / Terminal Log Kesmesi",
    defaultDuration: 2.8,
    defaultSfx: "key-click",
    zIndex: 18,
    propsDoc: "title, filename, command, lines[] ({ tag, color, text } veya string)",
    build: buildTerminalFullHtml
  },
  "stat-full": {
    label: "Tam Ekran PCB Sayaç / Hook Sahnesi",
    defaultDuration: 3.2,
    defaultSfx: "ding",
    zIndex: 18,
    propsDoc: "tag, value, prefix, suffix, headline, accentColor",
    build: buildStatFullHtml
  },
  "grid-full": {
    label: "Tam Ekran 2x2 / 4 Kart Özellik Grid'i",
    defaultDuration: 4.0,
    defaultSfx: "pop",
    zIndex: 18,
    propsDoc: "title, cards[] ({ badge, title, body, color })",
    build: buildGridFullHtml
  },
  "flow-full": {
    label: "Tam Ekran 3 Adımlı Mimari / Akış Diyagramı",
    defaultDuration: 4.2,
    defaultSfx: "chime",
    zIndex: 18,
    propsDoc: "title, steps[] ({ step, title, desc, pill, highlight }), badge",
    build: buildFlowFullHtml
  },
  "punch-full": {
    label: "Tam Ekran Maskot + Vurucu Özet Sahnesi",
    defaultDuration: 3.2,
    defaultSfx: "whoosh",
    zIndex: 18,
    propsDoc: "headline, highlight, subtitle, mascot",
    build: buildPunchFullHtml
  },
  "wb-hook": {
    label: "Whiteboard Açılış Hook Kartı (Halftone + 3D Başlık)",
    defaultDuration: 1.4,
    defaultSfx: "pop",
    zIndex: 19,
    propsDoc: "title, banner, mascot (veya image), accentColor, layout (full | overlay: tam ekran kameranın üstünde üst bant)",
    build: buildWbHookHtml
  },
  "wb-checklist": {
    label: "Whiteboard Checklist Penceresi + SVG Ok + Yasak Kartı",
    defaultDuration: 4.0,
    defaultSfx: "pop-soft",
    zIndex: 16,
    propsDoc: "filename, items[] ({ text, done, struck }), sideTitle, accentColor",
    build: buildWbChecklistHtml
  },
  "wb-notebook": {
    label: "Whiteboard Bantlı Defter ERD + Kavisli Ok + Kod Penceresi",
    defaultDuration: 4.8,
    defaultSfx: "key-click",
    zIndex: 16,
    propsDoc: "tables[] ({ name, fields[] }), codeFile, codeLines[], highlightLine",
    build: buildWbNotebookHtml
  },
  "wb-filetree": {
    label: "Whiteboard Çift Kart: Proje Özeti + Tikli Dosya Ağacı",
    defaultDuration: 3.6,
    defaultSfx: "chime",
    zIndex: 16,
    propsDoc: "leftTitle, folderName, files[] ({ name, ok })",
    build: buildWbFiletreeHtml
  }
};

export function renderKitComponentHtml({ item, width, height, isPortrait }) {
  const spec = KIT_COMPONENTS[item.type];
  if (!spec) {
    throw new Error(`Bilinmeyen kit bileşeni: "${item.type}". Geçerliler: ${Object.keys(KIT_COMPONENTS).join(", ")}`);
  }
  const compId = `kit-${item.id}`;
  return {
    compId,
    zIndex: spec.zIndex,
    html: spec.build({
      compId,
      width,
      height,
      duration: Number(item.duration || spec.defaultDuration),
      isPortrait,
      position: item.position,
      props: item.props || {}
    })
  };
}
