import { KIT_COMPONENTS, MASCOT_PRESETS } from "./components.mjs";
import { SFX_CATALOG, resolveSfxFile } from "../sfx-generator.mjs";

const CODE_KEYWORDS = /\b(kod|code|terminal|cli|npm|node|python|git|api|json|script|ffmpeg|react|supabase|docker|otomasyon|pipeline|komut)\b/i;
const QUESTION_KEYWORDS = /(\?|\b(nasıl|neden|niye|peki|hangisi|kim|ne zaman)\b)/i;
const EMPHASIS_KEYWORDS = /\b(önemli|dikkat|kritik|sırrı|hata|harika|süper|muhteşem|hızlı|otomatik|ücretsiz|bedava|sonuç)\b/i;
const NUMBER_REGEX = /(?:%|₺|\$|€)?\b(\d+(?:[.,]\d+)?)\s*(%|x|kat|katı|saniye|sn|dakika|dk|saat|bin|milyon|k|m)?\b/i;

function round3(n) {
  return Number(Number(n).toFixed(3));
}

function truncateWords(text, maxWords = 6) {
  const parts = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length <= maxWords) return parts.join(" ");
  return parts.slice(0, maxWords).join(" ") + "…";
}

/**
 * Group word-level timestamps into sentence-like segments using punctuation or pauses.
 */
function buildSegmentsFromWords(words = []) {
  if (!words.length) return [];
  const segments = [];
  let cur = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = cur[cur.length - 1];
    const gap = prev ? Number(w.start) - Number(prev.end) : 0;
    const prevEndsSentence = prev && /[.!?]$/.test(String(prev.text || "").trim());

    if (cur.length && (prevEndsSentence || gap > 0.65 || cur.length >= 12)) {
      segments.push({
        start: Number(cur[0].start),
        end: Number(cur[cur.length - 1].end),
        text: cur.map((x) => x.text).join(" ").trim()
      });
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) {
    segments.push({
      start: Number(cur[0].start),
      end: Number(cur[cur.length - 1].end),
      text: cur.map((x) => x.text).join(" ").trim()
    });
  }
  return segments;
}

function buildSegmentsFromCaptionGroups(captionGroups = []) {
  return captionGroups.map((g) => ({
    start: Number(g.start),
    end: Number(g.end),
    text: (g.words || []).map((w) => w.text).join(" ").trim()
  }));
}

/**
 * Generate a clean, editable kit-plan.json draft from transcript + duration.
 * Designed so both humans and AI agents can inspect and refine every beat before rendering.
 */
export function generateKitPlan({
  words = [],
  captionGroups = [],
  duration = 15,
  formatId = "reels",
  topic = "KIDIMAN"
} = {}) {
  const safeDur = Math.max(2, Number(duration) || 15);
  const isPortrait = formatId === "reels";
  const defaultCardPos = isPortrait ? "top" : "right";
  const segments = words.length
    ? buildSegmentsFromWords(words)
    : buildSegmentsFromCaptionGroups(captionGroups);

  const items = [];
  let nextId = 1;
  let lastEnd = 0;
  let popToggle = 0;
  const minGap = safeDur <= 20 ? 1.0 : 1.8;
  const maxItems = Math.max(2, Math.min(12, Math.floor(safeDur / 5.5) + 1));

  const pushItem = ({ type, start, dur, position, sfx, sfxVolume = 0.55, props }) => {
    const spec = KIT_COMPONENTS[type];
    const s = round3(Math.max(0.35, start));
    const maxAllowedDur = safeDur - 0.35 - s;
    if (maxAllowedDur < 0.7) return false;
    const d = round3(Math.min(dur || spec.defaultDuration, maxAllowedDur));
    if (s < lastEnd + 0.35 && type !== "transition") return false;

    const id = String(nextId++).padStart(2, "0");
    items.push({
      id,
      type,
      start: s,
      duration: d,
      position: position || defaultCardPos,
      sfx: sfx ?? spec.defaultSfx,
      sfxVolume,
      props
    });
    if (type !== "transition") {
      lastEnd = s + d;
    }
    return true;
  };

  // 1. Opening chapter banner only when a meaningful topic (not generic brand name) is given
  const cleanTopic = String(topic || "").trim();
  const isGenericTopic = !cleanTopic || ["KIDIMAN", "AI VIDEO"].includes(cleanTopic.toUpperCase());
  if (safeDur >= 6 && !isGenericTopic) {
    pushItem({
      type: "chapter",
      start: 0.6,
      dur: Math.min(2.2, safeDur * 0.22),
      position: isPortrait ? "top" : "center",
      sfx: "riser",
      sfxVolume: 0.45,
      props: {
        eyebrow: "KONU",
        title: cleanTopic,
        accentColor: "#2563EB"
      }
    });
  }

  // 2. Scan transcript segments for natural visual beats
  for (const seg of segments) {
    if (items.length >= maxItems) break;
    if (seg.start < lastEnd + minGap) continue;
    if (seg.start > safeDur - 1.4) break;

    const text = seg.text;
    if (!text) continue;

    // A) Number / metric -> stat card
    const numMatch = text.match(NUMBER_REGEX);
    if (numMatch && Number(numMatch[1].replace(",", ".")) > 1) {
      const val = Number(numMatch[1].replace(",", "."));
      const rawUnit = (numMatch[2] || "").trim();
      const prefix = text.includes("%" + numMatch[1]) ? "%" : "";
      const suffix = !prefix && rawUnit ? (rawUnit === "%" || rawUnit === "x" ? rawUnit : " " + rawUnit) : "";
      pushItem({
        type: "stat",
        start: seg.start,
        dur: 2.8,
        position: defaultCardPos,
        sfx: "ding",
        sfxVolume: 0.52,
        props: {
          value: val,
          prefix,
          suffix,
          label: truncateWords(text, 5).toUpperCase(),
          delta: ""
        }
      });
      continue;
    }

    // B) Question -> mascot reaction (never fabricate fake code blocks automatically)
    if (QUESTION_KEYWORDS.test(text)) {
      const sfx = popToggle++ % 2 === 0 ? "pop" : "pop-soft";
      pushItem({
        type: "mascot",
        start: seg.start,
        dur: 2.4,
        position: "right",
        sfx,
        sfxVolume: 0.5,
        props: {
          preset: "curious",
          caption: truncateWords(text, 5)
        }
      });
      continue;
    }

    // D) Emphasis -> callout card
    if (EMPHASIS_KEYWORDS.test(text)) {
      pushItem({
        type: "callout",
        start: seg.start,
        dur: 3.0,
        position: defaultCardPos,
        sfx: "chime",
        sfxVolume: 0.48,
        props: {
          badge: "ÖNEMLİ",
          title: truncateWords(text, 4).toUpperCase(),
          body: truncateWords(text, 10)
        }
      });
      continue;
    }
  }

  // 3. Ensure at least one mascot reaction near the end if room allows
  if (items.length < maxItems && safeDur - lastEnd >= 3.2) {
    const endMascotStart = round3(Math.max(lastEnd + 1.0, safeDur - 3.0));
    pushItem({
      type: "mascot",
      start: endMascotStart,
      dur: 2.2,
      position: "right",
      sfx: popToggle++ % 2 === 0 ? "pop" : "pop-soft",
      sfxVolume: 0.5,
      props: {
        preset: "thumbs-up",
        caption: "Kaydet & dene!"
      }
    });
  }

  return {
    version: 1,
    // Sabit üst marka barı reddedildi (zevk/reddedilenler.md); açmak için true yap
    showBrandBar: false,
    format: formatId,
    topic,
    videoDuration: round3(safeDur),
    notes: "Bu dosyayı elle veya ajanla düzenleyip `node src/cli.mjs kit apply <slug>` ile projeye uygulayabilirsin.",
    items
  };
}

/**
 * Validate and sanitize a kit-plan.json object against videoDuration and catalog.
 */
export function validateKitPlan(plan, { videoDuration = null } = {}) {
  const errors = [];
  const warnings = [];
  const cleanItems = [];

  if (!plan || typeof plan !== "object") {
    return { ok: false, errors: ["kit-plan geçerli bir JSON nesnesi değil."], warnings, items: [] };
  }
  if (!Array.isArray(plan.items)) {
    return { ok: false, errors: ["kit-plan içinde `items` dizisi olmalı."], warnings, items: [] };
  }

  const seenIds = new Set();

  for (let i = 0; i < plan.items.length; i++) {
    const raw = plan.items[i];
    if (!raw || typeof raw !== "object") {
      errors.push(`items[${i}] geçerli bir nesne değil.`);
      continue;
    }

    const id = String(raw.id || String(i + 1).padStart(2, "0")).replace(/[^a-zA-Z0-9_-]/g, "");
    if (!id || seenIds.has(id)) {
      errors.push(`items[${i}] benzersiz ve geçerli bir 'id' içermeli (bulunan: "${raw.id}").`);
      continue;
    }
    seenIds.add(id);

    const spec = KIT_COMPONENTS[raw.type];
    if (!spec) {
      errors.push(`items[${i}] (${id}): geçersiz type="${raw.type}". Geçerliler: ${Object.keys(KIT_COMPONENTS).join(", ")}`);
      continue;
    }

    let start = Number(raw.start);
    let duration = Number(raw.duration ?? spec.defaultDuration);
    if (!Number.isFinite(start) || start < 0) {
      errors.push(`items[${i}] (${id}): start sıfır veya pozitif sayı olmalı.`);
      continue;
    }
    if (!Number.isFinite(duration) || duration <= 0.15) {
      errors.push(`items[${i}] (${id}): duration > 0.15 saniye olmalı.`);
      continue;
    }

    if (videoDuration !== null && Number.isFinite(videoDuration)) {
      if (start >= videoDuration - 0.15) {
        warnings.push(`items[${i}] (${id}): start=${start}s video süresini (${videoDuration}s) aşıyor, atlandı.`);
        continue;
      }
      if (start + duration > videoDuration) {
        const clamped = round3(Math.max(0.25, videoDuration - start - 0.05));
        warnings.push(`items[${i}] (${id}): süre video sonunu aştığı için ${duration}s -> ${clamped}s olarak kırpıldı.`);
        duration = clamped;
      }
    }

    if (raw.type === "mascot" && raw.props?.preset && !MASCOT_PRESETS[raw.props.preset]) {
      warnings.push(
        `items[${i}] (${id}): bilinmeyen maskot preset="${raw.props.preset}", varsayılan "idea" kullanılacak.`
      );
    }

    let sfx = raw.sfx === undefined ? spec.defaultSfx : raw.sfx;
    if (sfx && !SFX_CATALOG[sfx] && !resolveSfxFile(sfx)) {
      warnings.push(`items[${i}] (${id}): sfx="${sfx}" bulunamadı, sessiz bırakılacak.`);
      sfx = null;
    }

    const sfxVolume = Number.isFinite(Number(raw.sfxVolume))
      ? Math.max(0, Math.min(1, Number(raw.sfxVolume)))
      : 0.55;

    cleanItems.push({
      id,
      type: raw.type,
      start: round3(start),
      duration: round3(duration),
      position: raw.position || null,
      sfx,
      sfxVolume,
      props: raw.props && typeof raw.props === "object" ? { ...raw.props } : {}
    });
  }

  cleanItems.sort((a, b) => a.start - b.start);

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    items: cleanItems
  };
}

/**
 * Assign non-overlapping Studio track lanes so clean timelines stay compact.
 */
export function assignTrackLanes(items, firstTrackIndex = 5) {
  const laneEnds = [];
  return items.map((item) => {
    let lane = laneEnds.findIndex((endTime) => item.start >= endTime + 0.05);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = item.start + item.duration;
    return {
      ...item,
      trackIndex: firstTrackIndex + lane
    };
  });
}

export function formatKitCatalogText() {
  const lines = [];
  lines.push("=== KIDIMAN Video Automation Kit — Katalog ===\n");
  lines.push("1) Görsel Bileşenler (type):");
  for (const [key, spec] of Object.entries(KIT_COMPONENTS)) {
    lines.push(`  - ${key.padEnd(11)} | ${spec.label} (varsayılan: ${spec.defaultDuration}s, sfx: ${spec.defaultSfx})`);
    lines.push(`                  props: ${spec.propsDoc}`);
  }
  lines.push("\n2) Pozisyonlar (position):");
  lines.push("  - top | center | right | left | lower-third (boş bırakılırsa 9:16'da top, 16:9'da right)");
  lines.push("\n3) KIDIMAN Maskot Presetleri (mascot -> props.preset):");
  lines.push("  " + Object.keys(MASCOT_PRESETS).join(", "));
  lines.push("\n4) Hazır Sentetik SFX Sesleri (sfx):");
  for (const [key, spec] of Object.entries(SFX_CATALOG)) {
    lines.push(`  - ${key.padEnd(11)} | ${spec.duration}s — ${spec.description}`);
  }
  return lines.join("\n");
}
