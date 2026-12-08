import fs from "node:fs";
import path from "node:path";
import { BRAND } from "../brand.config.mjs";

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

function buildBrandOverlayHtml({ width, height, duration, isPortrait, topicBadge = "AI VIDEO" }) {
  const safeX = isPortrait ? 112 : 196;
  const safeTop = isPortrait ? 204 : 112;
  const pillFontSize = isPortrait ? 28 : 24;
  const subFontSize = isPortrait ? 20 : 18;
  const avatarSize = isPortrait ? 52 : 46;
  const badgeEnd = Math.min(duration - 0.25, Math.max(4.5, duration * 0.25));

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
      gap: 12px;
      padding: 10px 18px 10px 10px;
      border-radius: 999px;
      background: rgba(11, 15, 23, 0.78);
      border: 1.5px solid rgba(37, 99, 235, 0.65);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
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
      padding: 10px 18px;
      border-radius: 12px;
      background: var(--brandPrimary, ${BRAND.colors.primary});
      color: ${BRAND.colors.white};
      font-family: 'Sora', sans-serif;
      font-weight: 700;
      font-size: ${subFontSize}px;
      letter-spacing: 0.02em;
      box-shadow: 0 10px 24px rgba(37, 99, 235, 0.45);
      opacity: 0;
    }
    .progress-track {
      position: absolute;
      left: ${safeX}px;
      right: ${safeX}px;
      bottom: ${isPortrait ? 200 : 48}px;
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.2);
      overflow: hidden;
    }
    .progress-fill {
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background: var(--brandPrimary, ${BRAND.colors.primary});
      transform-origin: left center;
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
      <div id="bo-topic" class="topic-badge" data-var-text="topicBadge">${escapeHtml(topicBadge)}</div>
    </div>
    <div class="progress-track" data-layout-ignore>
      <div id="bo-progress" class="progress-fill"></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const dur = ${duration.toFixed(3)};
    const badgeEnd = ${badgeEnd.toFixed(3)};

    tl.fromTo(
      "#bo-pill",
      { opacity: 0, y: -18 },
      { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" },
      0.15
    );
    tl.to(
      "#bo-pill",
      { opacity: 0, y: -12, duration: 0.3, ease: "power2.in" },
      Math.max(0.6, dur - 0.35)
    );

    tl.fromTo(
      "#bo-topic",
      { opacity: 0, y: -18, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)" },
      0.3
    );
    tl.to(
      "#bo-topic",
      { opacity: 0, y: -10, duration: 0.3, ease: "power2.in" },
      Math.max(0.8, badgeEnd)
    );

    tl.fromTo(
      "#bo-progress",
      { scaleX: 0 },
      { scaleX: 1, duration: Math.max(0.2, dur - 0.05), ease: "none" },
      0
    );

    window.__timelines["brand-overlay"] = tl;
  </script>
</template>`;
}

function buildCaptionsHtml({ width, height, isPortrait, captionGroups }) {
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
      gap: 10px 14px;
      max-width: ${maxWidth}px;
      padding: 14px 26px;
      border-radius: 20px;
      background: rgba(11, 15, 23, 0.82);
      border: 1.5px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
      overflow: visible;
    }
    .cap-word {
      display: inline-block;
      font-family: 'Barlow Condensed', sans-serif;
      font-weight: 800;
      font-size: ${fontSize}px;
      line-height: 1.08;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: ${BRAND.colors.white};
      padding: 2px 10px;
      border-radius: 10px;
      background: transparent;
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

      for (const w of g.words) {
        const wEl = document.getElementById("cw-" + g.id + "-" + w.id);
        if (!wEl) continue;
        const ws = Math.max(start, Number(w.start));
        const we = Math.min(end, Math.max(ws + 0.08, Number(w.end)));

        tl.to(
          wEl,
          { backgroundColor: accent, color: "#FFFFFF", scale: 1.06, duration: 0.07, ease: "power2.out" },
          ws
        );
        tl.to(
          wEl,
          { backgroundColor: "transparent", scale: 1, duration: 0.08, ease: "power2.in" },
          Math.max(ws + 0.07, we - 0.02)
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
  includeOutro = true,
  outroDuration = 2.4,
  musicPath = null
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
        background: ${BRAND.colors.darkBg};
      }
      #root {
        position: relative;
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        background: ${BRAND.colors.darkBg};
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
      <video
        id="footage"
        class="clip"
        src="assets/footage.mp4"
        playsinline
        data-has-audio="true"
        data-start="0"
        data-duration="${cleanVideoDur}"
        data-track-index="0"
        style="position:absolute;left:0;top:0;width:${width}px;height:${height}px;object-fit:cover;z-index:1;"
      ></video>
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
      ></div>${captionsHostTag}${outroHostTag}${musicTag}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;

  fs.writeFileSync(path.join(projectDir, "index.html"), indexHtml, "utf8");
  fs.writeFileSync(
    path.join(compsDir, "brand-overlay.html"),
    buildBrandOverlayHtml({ width, height, duration: cleanVideoDur, isPortrait, topicBadge }),
    "utf8"
  );
  if (captionGroups.length) {
    fs.writeFileSync(
      path.join(compsDir, "captions.html"),
      buildCaptionsHtml({ width, height, isPortrait, captionGroups }),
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
    captionGroupCount: captionGroups.length
  };
}
