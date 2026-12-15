import fs from "node:fs";
import path from "node:path";
import { BRAND } from "../brand.config.mjs";
import { renderKitComponentHtml } from "./kit/components.mjs";
import { validateKitPlan, assignTrackLanes } from "./kit/planner.mjs";
import { generateSfxPack, resolveSfxFile } from "./sfx-generator.mjs";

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
    if (entry.isDirectory()) {
      copyDir(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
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

function buildBrandOverlayHtml({ width, height, duration, isPortrait, topicBadge = "" }) {
  const safeX = isPortrait ? 112 : 196;
  const safeTop = isPortrait ? 196 : 104;
  const pillFontSize = isPortrait ? 24 : 22;
  const subFontSize = isPortrait ? 18 : 16;
  const avatarSize = isPortrait ? 44 : 40;
  const normalizedTopic = String(topicBadge || "").trim();
  const showTopicBadge =
    Boolean(normalizedTopic) &&
    normalizedTopic.toUpperCase() !== BRAND.identity.name.toUpperCase();
  const introEnd = Math.min(Math.max(2.6, duration - 0.5), 3.6);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      font-family: 'Sora', sans-serif;
    }
    .brand-bar {
      position: absolute;
      top: ${safeTop}px;
      left: ${safeX}px;
      right: ${safeX}px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .brand-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 16px 8px 8px;
      border-radius: 999px;
      background: rgba(11, 15, 23, 0.62);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.28);
      opacity: 0;
    }
    .brand-avatar {
      width: ${avatarSize}px;
      height: ${avatarSize}px;
      border-radius: 999px;
      object-fit: cover;
      border: 2px solid var(--brandPrimary, ${BRAND.colors.primary});
      flex-shrink: 0;
    }
    .brand-meta {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
    }
    .brand-name {
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${pillFontSize}px;
      letter-spacing: 0.04em;
      color: ${BRAND.colors.white};
      text-transform: uppercase;
    }
    .brand-handle {
      font-family: 'Sora', sans-serif;
      font-weight: 500;
      font-size: ${subFontSize}px;
      color: #93C5FD;
    }
    .topic-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 999px;
      background: var(--brandPrimary, ${BRAND.colors.primary});
      color: ${BRAND.colors.white};
      font-family: 'Sora', sans-serif;
      font-weight: 700;
      font-size: ${subFontSize}px;
      letter-spacing: 0.03em;
      box-shadow: 0 8px 20px rgba(37, 99, 235, 0.35);
      opacity: 0;
    }
  </style>
  <div id="root" data-composition-id="brand-overlay" data-width="${width}" data-height="${height}">
    <div class="brand-bar">
      <div id="bo-pill" class="brand-pill">
        <img class="brand-avatar" src="assets/avatar.png" alt="KIDIMAN" />
        <div class="brand-meta">
          <span class="brand-name" data-var-text="brandName">${escapeHtml(BRAND.identity.name)}</span>
          <span class="brand-handle" data-var-text="handleText">${escapeHtml(BRAND.identity.instagramHandle)}</span>
        </div>
      </div>
      ${showTopicBadge ? `<div id="bo-topic" class="topic-badge" data-var-text="topicBadge">${escapeHtml(normalizedTopic)}</div>` : ""}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const introEnd = ${introEnd.toFixed(3)};

    tl.fromTo(
      "#bo-pill",
      { opacity: 0, y: -14 },
      { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" },
      0.15
    );
    tl.to(
      "#bo-pill",
      { opacity: 0, y: -10, duration: 0.35, ease: "power2.in" },
      introEnd
    );

    ${
      showTopicBadge
        ? `tl.fromTo(
      "#bo-topic",
      { opacity: 0, y: -14, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(1.4)" },
      0.28
    );
    tl.to(
      "#bo-topic",
      { opacity: 0, y: -10, duration: 0.32, ease: "power2.in" },
      introEnd
    );`
        : ""
    }

    window.__timelines["brand-overlay"] = tl;
  </script>
</template>`;
}

function buildCaptionsHtml({ width, height, isPortrait, captionGroups, theme = "dark" }) {
  const isLight = theme === "light";
  const bottomPx = isPortrait
    ? BRAND.formats.reels.captionBottomPx
    : BRAND.formats.youtube.captionBottomPx;
  const maxWidth = isPortrait
    ? BRAND.formats.reels.captionMaxWidth
    : BRAND.formats.youtube.captionMaxWidth;
  const fontSize = isPortrait ? 64 : 58;

  const groupsMarkup = captionGroups
    .map((g) => {
      const wordsMarkup = g.words
        .map(
          (w) =>
            `<span id="cw-${g.id}-${w.id}" class="cap-word">${escapeHtml(w.text)}</span>`
        )
        .join(" ");
      return `    <div id="cg-${g.id}" class="cap-group">
      <div class="cap-pill">${wordsMarkup}</div>
    </div>`;
    })
    .join("\n");

  const groupsJson = JSON.stringify(captionGroups);

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: visible;
    }
    .cap-stage {
      position: absolute;
      left: 0;
      right: 0;
      bottom: ${bottomPx}px;
      height: 180px;
      overflow: visible;
    }
    .cap-group {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      justify-content: center;
      align-items: center;
      text-align: center;
      opacity: 0;
      visibility: hidden;
      overflow: visible;
    }
    .cap-pill {
      display: inline-flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 8px 14px;
      max-width: ${maxWidth}px;
      padding: 6px 12px;
      background: transparent;
      overflow: visible;
    }
    .cap-word {
      display: inline-block;
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${fontSize + 8}px;
      line-height: 1.06;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: ${isLight ? "#0F172A" : BRAND.colors.white};
      padding: 4px 12px;
      border-radius: 12px;
      background: transparent;
      ${
        isLight
          ? // Kontur rengi değişkende: vurgulu kelimede mavi zemine karışsın diye GSAP ile değiştirilir
            "--cap-stroke: rgba(255, 255, 255, 0.92); -webkit-text-stroke: 4px var(--cap-stroke); paint-order: stroke fill; text-shadow: 0 3px 12px rgba(15, 23, 42, 0.16);"
          : "-webkit-text-stroke: 3px rgba(11, 15, 23, 0.94); paint-order: stroke fill; text-shadow: 0 6px 20px rgba(0, 0, 0, 0.82);"
      }
    }
  </style>
  <div id="root" data-composition-id="captions" data-width="${width}" data-height="${height}">
    <div class="cap-stage">
${groupsMarkup}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const groups = ${groupsJson};
    const accent = "${BRAND.colors.primary}";
    // Açık temada beyaz yazı + beyaz kontur harfleri şişirip iç boşlukları kapatıyordu:
    // vurgu anında kontur zeminle aynı renge geçer, vurgu bitince beyaza döner.
    const isLight = ${isLight ? "true" : "false"};
    const strokeOn = isLight ? { "--cap-stroke": accent } : {};
    const strokeOff = isLight ? { "--cap-stroke": "rgba(255, 255, 255, 0.92)" } : {};

    for (const g of groups) {
      const groupEl = document.getElementById("cg-" + g.id);
      if (!groupEl) continue;

      const start = Math.max(0.1, Number(g.start));
      const end = Math.max(start + 0.2, Number(g.end));
      const fadeOutStart = Math.max(start + 0.08, end - 0.1);

      tl.set(groupEl, { visibility: "visible" }, start);
      tl.fromTo(
        groupEl,
        { opacity: 0, y: 16, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.14, ease: "power3.out" },
        start
      );

      for (let wi = 0; wi < g.words.length; wi++) {
        const w = g.words[wi];
        const nextW = g.words[wi + 1];
        const wEl = document.getElementById("cw-" + g.id + "-" + w.id);
        if (!wEl) continue;
        const ws = Math.max(start, Number(w.start));
        const rawWe = Math.min(end, Math.max(ws + 0.06, Number(w.end)));
        const we = nextW ? Math.min(rawWe, Math.max(ws + 0.05, Number(nextW.start) - 0.01)) : rawWe;

        tl.to(
          wEl,
          { backgroundColor: accent, color: "#FFFFFF", ...strokeOn, scale: 1.06, duration: 0.05, ease: "power2.out" },
          ws
        );
        tl.to(
          wEl,
          { backgroundColor: "transparent", color: "${isLight ? "#0F172A" : "#FFFFFF"}", ...strokeOff, scale: 1, duration: 0.05, ease: "power2.in" },
          Math.max(ws + 0.05, we - 0.04)
        );
      }

      tl.to(groupEl, { opacity: 0, y: -8, duration: 0.1, ease: "power2.in" }, fadeOutStart);
      tl.set(groupEl, { opacity: 0, visibility: "hidden" }, end);
    }

    window.__timelines["captions"] = tl;
  </script>
</template>`;
}

function buildOutroHtml({ width, height, duration, isPortrait }) {
  const mascotSize = isPortrait ? 300 : 250;
  const titleSize = isPortrait ? 96 : 88;
  const ctaSize = isPortrait ? 38 : 34;
  const handleSize = isPortrait ? 30 : 26;

  return `<template>
  <style>
    ${fontFacesCss()}
    #root {
      position: absolute;
      inset: 0;
      overflow: hidden;
    }
    .outro-bg {
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at 50% 35%, #141C2E 0%, ${BRAND.colors.darkBg} 70%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: ${isPortrait ? "200px 120px" : "110px 200px"};
      gap: 24px;
    }
    .outro-mascot {
      width: ${mascotSize}px;
      height: ${mascotSize}px;
      object-fit: contain;
      opacity: 0;
    }
    .outro-brand {
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${titleSize}px;
      letter-spacing: 0.06em;
      color: ${BRAND.colors.white};
      line-height: 1;
      margin: 0;
      opacity: 0;
    }
    .outro-cta {
      font-family: 'Sora', sans-serif;
      font-weight: 600;
      font-size: ${ctaSize}px;
      color: #CBD5E1;
      margin: 0;
      opacity: 0;
    }
    .outro-chips {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 16px;
      margin-top: 8px;
      opacity: 0;
    }
    .outro-chip {
      padding: 14px 28px;
      border-radius: 999px;
      font-family: 'Sora', sans-serif;
      font-weight: 700;
      font-size: ${handleSize}px;
      color: ${BRAND.colors.white};
      background: var(--brandPrimary, ${BRAND.colors.primary});
    }
    .outro-chip.secondary {
      background: rgba(255, 255, 255, 0.08);
      border: 1.5px solid rgba(148, 163, 184, 0.35);
      color: #E2E8F0;
    }
  </style>
  <div id="root" data-composition-id="outro" data-width="${width}" data-height="${height}">
    <div class="outro-bg">
      <img
        id="outro-mascot"
        class="outro-mascot"
        src="assets/images/kidiman/sticker-waving-code-transparent.png"
        alt="KIDIMAN Mascot"
      />
      <h2 id="outro-brand" class="outro-brand" data-var-text="brandName">${escapeHtml(BRAND.identity.name)}</h2>
      <p id="outro-cta" class="outro-cta" data-var-text="ctaText">${escapeHtml(BRAND.identity.ctaText)}</p>
      <div id="outro-chips" class="outro-chips">
        <span class="outro-chip" data-var-text="handleText">${escapeHtml(BRAND.identity.instagramHandle)}</span>
        <span class="outro-chip secondary" data-var-text="websiteText">${escapeHtml(BRAND.identity.website)}</span>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const dur = ${duration.toFixed(3)};

    tl.fromTo(
      "#outro-mascot",
      { opacity: 0, y: 28, scale: 0.88 },
      { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "back.out(1.4)" },
      0.08
    );
    tl.fromTo(
      "#outro-brand",
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" },
      0.24
    );
    tl.fromTo(
      "#outro-cta",
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" },
      0.38
    );
    tl.fromTo(
      "#outro-chips",
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" },
      0.52
    );
    // Subtle breathing motion on mascot before outro ends
    tl.to(
      "#outro-mascot",
      { y: -6, duration: Math.max(0.3, dur - 0.8), ease: "sine.inOut" },
      0.6
    );

    window.__timelines["outro"] = tl;
  </script>
</template>`;
}

export function buildHyperframesProject({
  projectDir,
  footagePath,
  videoDuration,
  formatId = "reels",
  captionGroups = [],
  topicBadge = "AI VIDEO",
  includeBrandOverlay = true,
  includeOutro = true,
  outroDuration = 2.4,
  musicPath = null,
  kitPlan = null
}) {
  const format = BRAND.formats[formatId] || BRAND.formats.reels;
  const { width, height, fps } = format;
  const isPortrait = height > width;
  const cleanVideoDur = Number(Math.max(1, videoDuration).toFixed(3));
  const finalOutroDur = includeOutro ? outroDuration : 0;
  const totalDuration = Number((cleanVideoDur + finalOutroDur).toFixed(3));

  const assetsDir = path.join(projectDir, "assets");
  const compsDir = path.join(projectDir, "compositions");
  fs.mkdirSync(assetsDir, { recursive: true });
  fs.mkdirSync(compsDir, { recursive: true });

  // Copy footage & KIDIMAN brand assets into project/assets
  const targetFootage = path.join(assetsDir, "footage.mp4");
  if (path.resolve(footagePath) !== path.resolve(targetFootage)) {
    fs.copyFileSync(footagePath, targetFootage);
  }
  copyDir(path.join(BRAND.root, "assets", "fonts"), path.join(assetsDir, "fonts"));
  copyDir(
    path.join(BRAND.root, "assets", "images", "kidiman"),
    path.join(assetsDir, "images", "kidiman")
  );
  const avatarSrc = path.join(BRAND.root, "assets", "avatar.png");
  if (fs.existsSync(avatarSrc)) {
    fs.copyFileSync(avatarSrc, path.join(assetsDir, "avatar.png"));
  }

  let musicTag = "";
  if (musicPath && fs.existsSync(musicPath)) {
    const musicExt = path.extname(musicPath) || ".mp3";
    const musicName = `bg-music${musicExt}`;
    fs.copyFileSync(musicPath, path.join(assetsDir, musicName));
    musicTag = `
      <audio
        id="bg-music"
        class="clip"
        src="assets/${musicName}"
        data-start="0"
        data-duration="${totalDuration}"
        data-volume="${BRAND.audio.musicVolume}"
        data-fade-in="0.4"
        data-fade-out="0.8"
        data-track-index="3"
      ></audio>`;
  }

  const variables = [
    { id: "brandPrimary", type: "color", label: "Brand Primary", default: BRAND.colors.primary },
    { id: "brandName", type: "string", label: "Brand Name", default: BRAND.identity.name },
    { id: "handleText", type: "string", label: "Handle", default: BRAND.identity.instagramHandle },
    { id: "websiteText", type: "string", label: "Website", default: BRAND.identity.website },
    { id: "topicBadge", type: "string", label: "Topic Badge", default: topicBadge },
    { id: "ctaText", type: "string", label: "Outro CTA", default: BRAND.identity.ctaText }
  ];

  const outroHostTag = includeOutro
    ? `
      <div
        id="outro"
        data-composition-id="outro"
        data-composition-src="compositions/outro.html"
        data-start="${cleanVideoDur}"
        data-duration="${finalOutroDur}"
        data-track-index="0"
        data-track-kind="graphics"
        data-width="${width}"
        data-height="${height}"
        style="position:absolute;inset:0;z-index:30;"
      ></div>`
    : "";

  const captionsHostTag = captionGroups.length
    ? `
      <div
        id="captions"
        data-composition-id="captions"
        data-composition-src="compositions/captions.html"
        data-start="0"
        data-duration="${cleanVideoDur}"
        data-track-index="2"
        data-track-kind="captions"
        data-width="${width}"
        data-height="${height}"
        style="position:absolute;inset:0;z-index:20;"
      ></div>`
    : "";

  // Remove stale kit compositions from earlier runs
  for (const entry of fs.readdirSync(compsDir)) {
    if (entry.startsWith("kit-") && entry.endsWith(".html")) {
      fs.rmSync(path.join(compsDir, entry), { force: true });
    }
  }

  let kitHostTags = "";
  let kitSfxTags = "";
  let kitItemCount = 0;
  let kitWarnings = [];

  if (kitPlan && Array.isArray(kitPlan.items) && kitPlan.items.length) {
    generateSfxPack({ force: false });
    const validation = validateKitPlan(kitPlan, { videoDuration: cleanVideoDur });
    if (!validation.ok) {
      throw new Error(`kit-plan doğrulama hatası:\n  - ${validation.errors.join("\n  - ")}`);
    }
    kitWarnings = validation.warnings;
    const lanedItems = assignTrackLanes(validation.items, 5);
    const projectSfxDir = path.join(assetsDir, "audio", "sfx");
    const projectBrollDir = path.join(assetsDir, "broll");
    let hasSfx = false;
    let hasBrollCopy = false;

    for (const item of lanedItems) {
      const renderItem = { ...item, props: { ...(item.props || {}) } };

      // Copy external B-roll / collage media file into project/assets/broll/ when needed
      const externalMediaProp =
        renderItem.type === "broll" || renderItem.type === "broll-full"
          ? "src"
          : renderItem.type === "collage-card" || renderItem.type === "wb-hook"
            ? "image"
            : null;
      if (
        externalMediaProp &&
        renderItem.props[externalMediaProp] &&
        !String(renderItem.props[externalMediaProp]).startsWith("assets/")
      ) {
        const rawSrc = String(renderItem.props[externalMediaProp]);
        const resolvedSrc = path.isAbsolute(rawSrc)
          ? rawSrc
          : path.resolve(BRAND.root, rawSrc);
        if (fs.existsSync(resolvedSrc)) {
          if (!hasBrollCopy) {
            fs.mkdirSync(projectBrollDir, { recursive: true });
            hasBrollCopy = true;
          }
          const safeBase = path.basename(resolvedSrc).replace(/[^a-zA-Z0-9._-]/g, "_");
          const brollName = `${renderItem.id}-${safeBase}`;
          fs.copyFileSync(resolvedSrc, path.join(projectBrollDir, brollName));
          renderItem.props.projectMediaSrc = `assets/broll/${brollName}`;
        }
      }

      const rendered = renderKitComponentHtml({
        item: renderItem,
        width,
        height,
        isPortrait
      });
      fs.writeFileSync(path.join(compsDir, `${rendered.compId}.html`), rendered.html, "utf8");
      kitHostTags += `
      <div
        id="${rendered.compId}"
        data-composition-id="${rendered.compId}"
        data-composition-src="compositions/${rendered.compId}.html"
        data-start="${renderItem.start}"
        data-duration="${renderItem.duration}"
        data-track-index="${renderItem.trackIndex}"
        data-track-kind="graphics"
        data-width="${width}"
        data-height="${height}"
        style="position:absolute;inset:0;z-index:${rendered.zIndex};"
      ></div>`;

      if (renderItem.sfx) {
        const sfxInfo = resolveSfxFile(renderItem.sfx);
        if (sfxInfo) {
          if (!hasSfx) {
            fs.mkdirSync(projectSfxDir, { recursive: true });
            hasSfx = true;
          }
          fs.copyFileSync(sfxInfo.path, path.join(projectSfxDir, sfxInfo.file));
          // Visual leads sound by ~1 frame (0.033s)
          const sfxStart = Number(Math.min(totalDuration - 0.1, renderItem.start + 0.033).toFixed(3));
          const sfxDur = Number(Math.min(sfxInfo.duration, Math.max(0.08, totalDuration - sfxStart)).toFixed(3));
          kitSfxTags += `
      <audio
        id="sfx-${renderItem.id}"
        class="clip"
        src="assets/audio/sfx/${sfxInfo.file}"
        data-start="${sfxStart}"
        data-duration="${sfxDur}"
        data-volume="${renderItem.sfxVolume}"
        data-track-index="4"
      ></audio>`;
        }
      }
      kitItemCount += 1;
    }
  }

  const showBrandOverlay = includeBrandOverlay && kitPlan?.showBrandBar !== false;
  const brandOverlayHostTag = showBrandOverlay
    ? `
      <div
        id="brand-overlay"
        data-composition-id="brand-overlay"
        data-composition-src="compositions/brand-overlay.html"
        data-start="0"
        data-duration="${cleanVideoDur}"
        data-track-index="1"
        data-track-kind="graphics"
        data-width="${width}"
        data-height="${height}"
        style="position:absolute;inset:0;z-index:10;"
      ></div>`
    : "";

  const zooms = Array.isArray(kitPlan?.zooms)
    ? kitPlan.zooms
        .map((z) => ({
          start: Math.max(0, Number(z.start) || 0),
          duration: Math.max(0.4, Number(z.duration) || 2),
          scale: Math.max(1.02, Math.min(1.35, Number(z.scale) || 1.1))
        }))
        .filter((z) => z.start < cleanVideoDur - 0.2)
    : [];

  const zoomScriptLines = zooms
    .map((z) => {
      const end = Number(Math.min(cleanVideoDur - 0.05, z.start + z.duration).toFixed(3));
      const inDur = Math.min(0.24, z.duration * 0.2);
      const outDur = Math.min(0.24, z.duration * 0.2);
      return `      mainTl.to("#footage", { scale: ${z.scale}, transformOrigin: "50% 38%", duration: ${inDur.toFixed(3)}, ease: "power2.out" }, ${z.start.toFixed(3)});
      mainTl.to("#footage", { scale: 1, transformOrigin: "50% 38%", duration: ${outDur.toFixed(3)}, ease: "power2.inOut" }, ${Math.max(z.start + inDur, end - outDur).toFixed(3)});`;
    })
    .join("\n");

  const theme = kitPlan?.theme === "light" ? "light" : "dark";
  const canvasBgCss =
    theme === "light"
      ? `background: radial-gradient(rgba(37, 99, 235, 0.14) 2px, transparent 2px), #F7F5F0; background-size: 22px 22px, 100% 100%;`
      : `background: ${BRAND.colors.darkBg};`;
  const pipPresets = isPortrait
    ? {
        full: { x: 0, y: 0, scale: 1, opacity: 1, clipPath: "inset(0% 0% 0% 0% round 0px)" },
        "top-center": { x: 0, y: -420, scale: 0.44, opacity: 1, clipPath: "inset(10% 0% 24% 0% round 56px)" },
        "top-right": { x: 295, y: -620, scale: 0.28, opacity: 1, clipPath: "inset(10% 0% 26% 0% round 72px)" },
        "top-left": { x: -295, y: -620, scale: 0.28, opacity: 1, clipPath: "inset(10% 0% 26% 0% round 72px)" },
        hidden: { x: 0, y: -620, scale: 0.2, opacity: 0, clipPath: "inset(10% 0% 26% 0% round 72px)" }
      }
    : {
        full: { x: 0, y: 0, scale: 1, opacity: 1, clipPath: "inset(0% 0% 0% 0% round 0px)" },
        "top-center": { x: 0, y: -250, scale: 0.36, opacity: 1, clipPath: "inset(0% 0% 0% 0% round 48px)" },
        "top-right": { x: 640, y: -320, scale: 0.28, opacity: 1, clipPath: "inset(0% 0% 0% 0% round 56px)" },
        "top-left": { x: -640, y: -320, scale: 0.28, opacity: 1, clipPath: "inset(0% 0% 0% 0% round 56px)" },
        hidden: { x: 640, y: -320, scale: 0.2, opacity: 0, clipPath: "inset(0% 0% 0% 0% round 56px)" }
      };

  const pipEvents = Array.isArray(kitPlan?.pipLayout)
    ? kitPlan.pipLayout
        .filter((e) => e && pipPresets[e.mode])
        .map((e) => ({
          start: Math.max(0, Number(e.start) || 0),
          mode: e.mode,
          duration: Math.max(0.15, Number(e.duration) || 0.42)
        }))
        .sort((a, b) => a.start - b.start)
    : [];

  const pipScriptLines = pipEvents
    .map((ev, idx) => {
      const p = pipPresets[ev.mode];
      const propsStr = `x: ${p.x}, y: ${p.y}, scale: ${p.scale}, opacity: ${p.opacity}, clipPath: ${JSON.stringify(p.clipPath)}`;
      if (idx === 0 && ev.start <= 0.05) {
        return `      mainTl.set("#footage-pip", { ${propsStr} }, 0);`;
      }
      return `      mainTl.to("#footage-pip", { ${propsStr}, duration: ${ev.duration.toFixed(3)}, ease: "power3.inOut" }, ${ev.start.toFixed(3)});`;
    })
    .join("\n");

  const indexHtml = `<!DOCTYPE html>
<html
  lang="tr"
  data-composition-variables='${escapeHtml(JSON.stringify(variables))}'
>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(BRAND.identity.name)} — ${escapeHtml(topicBadge)}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        ${canvasBgCss}
      }
      #root {
        position: relative;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        ${canvasBgCss}
      }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${totalDuration}"
      data-width="${width}"
      data-height="${height}"
    >
      <div id="footage-pip" style="position:absolute;inset:0;z-index:2;overflow:hidden;">
        <video
          id="footage"
          class="clip"
          src="assets/footage.mp4"
          playsinline
          data-has-audio="true"
          data-start="0"
          data-duration="${cleanVideoDur}"
          data-track-index="0"
          style="position:absolute;left:0;top:0;width:${width}px;height:${height}px;object-fit:cover;"
        ></video>
      </div>${brandOverlayHostTag}${kitHostTags}${captionsHostTag}${outroHostTag}${musicTag}${kitSfxTags}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const mainTl = gsap.timeline({ paused: true });
${zoomScriptLines}
${pipScriptLines}
      window.__timelines["main"] = mainTl;
    </script>
  </body>
</html>
`;

  fs.writeFileSync(path.join(projectDir, "index.html"), indexHtml, "utf8");
  if (showBrandOverlay) {
    fs.writeFileSync(
      path.join(compsDir, "brand-overlay.html"),
      buildBrandOverlayHtml({ width, height, duration: cleanVideoDur, isPortrait, topicBadge }),
      "utf8"
    );
  } else {
    fs.rmSync(path.join(compsDir, "brand-overlay.html"), { force: true });
  }
  if (captionGroups.length) {
    fs.writeFileSync(
      path.join(compsDir, "captions.html"),
      buildCaptionsHtml({ width, height, isPortrait, captionGroups, theme }),
      "utf8"
    );
  }
  if (includeOutro) {
    fs.writeFileSync(
      path.join(compsDir, "outro.html"),
      buildOutroHtml({ width, height, duration: finalOutroDur, isPortrait }),
      "utf8"
    );
  }

  fs.writeFileSync(
    path.join(projectDir, "hyperframes.json"),
    JSON.stringify({ width, height, fps, format: format.id }, null, 2),
    "utf8"
  );

  return {
    projectDir,
    width,
    height,
    fps,
    videoDuration: cleanVideoDur,
    totalDuration,
    captionGroupCount: captionGroups.length,
    kitItemCount,
    kitWarnings
  };
}
