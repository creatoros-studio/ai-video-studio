// Kelime zamanlı transkript üzerinden kesim planı araçları:
//  - Transkript tabanlı sessizlik kesimi (kelime aralarındaki boşluklar)
//  - Kesim sonrası kelime zamanlarını yeni zaman çizgisine taşıma
//  - Türkçe uyumlu kekeleme / dolgu sesi / tekrar çekim aday tespiti
//
// Tüm zamanlar saniye cinsindendir.

import { BRAND } from "../brand.config.mjs";

const round3 = (n) => Number(Number(n).toFixed(3));

// ---------------------------------------------------------------------------
// Aralık yardımcıları
// ---------------------------------------------------------------------------

/** Çakışan / bitişik silme aralıklarını birleştirir (reason listesi korunur). */
export function mergeRanges(ranges) {
  const sorted = ranges
    .filter((r) => Number.isFinite(r.start) && Number.isFinite(r.end) && r.end > r.start)
    .map((r) => ({ start: r.start, end: r.end, reasons: r.reasons || (r.reason ? [r.reason] : []) }))
    .sort((a, b) => a.start - b.start);
  const out = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
      last.reasons.push(...r.reasons);
    } else {
      out.push({ ...r, reasons: [...r.reasons] });
    }
  }
  return out;
}

/** [0, duration] içinde silme aralıklarının tümleyeni olan tutulacak parçalar. */
export function invertRanges(deletes, duration, { minKeepSec = 0.05 } = {}) {
  const keeps = [];
  let cursor = 0;
  for (const d of deletes) {
    if (d.start > cursor) keeps.push({ start: cursor, end: Math.min(d.start, duration) });
    cursor = Math.max(cursor, d.end);
  }
  if (cursor < duration) keeps.push({ start: cursor, end: duration });
  return keeps
    .filter((k) => k.end - k.start >= minKeepSec)
    .map((k) => ({ start: round3(k.start), end: round3(k.end) }));
}

/**
 * Kelimeleri, tutulan parçalar birleştirildikten sonraki zaman çizgisine taşır.
 * Bir kelime tutulan parçaya en az yarısıyla girmiyorsa atılır.
 */
export function retimeWords(words, keepSegments) {
  // Her tutulan parçanın yeni çizgideki başlangıcı
  const offsets = [];
  let acc = 0;
  for (const k of keepSegments) {
    offsets.push({ ...k, outStart: acc });
    acc += k.end - k.start;
  }
  const out = [];
  for (const w of words) {
    const dur = Math.max(0.001, w.end - w.start);
    let best = null;
    let bestOverlap = 0;
    for (const k of offsets) {
      const overlap = Math.min(w.end, k.end) - Math.max(w.start, k.start);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        best = k;
      }
    }
    if (!best || bestOverlap < dur * 0.5) continue;
    const s = Math.max(w.start, best.start);
    const e = Math.min(w.end, best.end);
    out.push({
      ...w,
      sourceStart: w.sourceStart ?? w.start,
      sourceEnd: w.sourceEnd ?? w.end,
      start: round3(best.outStart + (s - best.start)),
      end: round3(best.outStart + (e - best.start))
    });
  }
  return out.map((w, i) => ({ ...w, id: `w${i}` }));
}

// ---------------------------------------------------------------------------
// Transkript tabanlı sessizlik kesimi
// ---------------------------------------------------------------------------

/**
 * Konuşma olmayan bölümleri kelime zamanlarından bulur:
 *  - ilk kelimeden önceki ve son kelimeden sonraki boşluk (pay bırakarak)
 *  - kelimeler arasında gapSec'ten uzun duraklamalar, doğal bir nefes payına indirilir
 * Konuşma dışı sesler (alkış, tıkırtı) kelime olmadığından kendiliğinden kesilir.
 *
 * Nefes payı: kısaltılan duraklamada bırakılan pay, konuşmacının asıl duraklamasıyla orantılı büyür
 * (breathScale). Kısa duraklama hızlı kurgu ritmini korur; uzun, bilinçli bir duraklama (ör. kapanış
 * cümlesinden önceki vurgu) daha fazla pay alır. En fazla breathMaxSec / sentenceBreathMaxSec.
 * `holds` ile belirli duraklamalara elle pay verilir (work/nefes.json):
 *   { "after": "düzeltiyorum", "sec": 0.45 }   bu kelimeden sonraki duraklama (her geçişi; "nth": 2 ile yalnızca 2.si)
 *   { "at": 24.79, "sec": 0.45 }               kaynak videoda bu saniyede biten kelimeden sonraki duraklama
 * Pay hiçbir zaman asıl duraklamadan uzun olamaz; olmayan bir sessizlik eklenmez.
 */
export function computeTranscriptCutPlan(
  words,
  duration,
  {
    trimStart = 0,
    trimEnd = null,
    gapSec = BRAND.audio.transcriptGapSec ?? 0.5,
    breathSec = BRAND.audio.transcriptBreathSec ?? 0.16,
    sentenceBreathSec = BRAND.audio.transcriptSentenceBreathSec ?? 0.24,
    breathScale = BRAND.audio.transcriptBreathScale ?? 0.3,
    breathMaxSec = BRAND.audio.transcriptBreathMaxSec ?? 0.35,
    sentenceBreathMaxSec = BRAND.audio.transcriptSentenceBreathMaxSec ?? 0.6,
    holds = [],
    headPadSec = BRAND.audio.transcriptHeadPadSec ?? 0.2,
    tailPadSec = BRAND.audio.transcriptTailPadSec ?? 0.35
  } = {}
) {
  const windowEndLimit = trimEnd !== null && trimEnd !== undefined ? Math.min(duration, trimEnd) : duration;
  const inWindow = words.filter((w) => w.end > trimStart && w.start < windowEndLimit);

  if (!inWindow.length) {
    const keepSegments = invertRanges(
      mergeRanges([
        { start: 0, end: trimStart, reason: "trim-start" },
        { start: windowEndLimit, end: duration, reason: "trim-end" }
      ]),
      duration
    );
    const kept = keepSegments.reduce((a, k) => a + (k.end - k.start), 0);
    return { mode: "transcript", keepSegments, deleteRanges: [], totalRemovedSec: round3(duration - kept), outputDuration: round3(kept) };
  }

  const deletes = [];
  const first = inWindow[0];
  const last = inWindow[inWindow.length - 1];
  // Elle verilen --trim-start / --trim-end kesin sınırdır: video tam oradan başlar / orada biter,
  // aradaki sessiz giriş (ör. sandalyeyle dönerek kadraja girme) konuşma olmasa da korunur.
  const explicitStart = trimStart > 0;
  const explicitEnd = trimEnd !== null && trimEnd !== undefined;
  const headEnd = explicitStart ? trimStart : Math.max(0, first.start - headPadSec);
  if (headEnd > 0) deletes.push({ start: 0, end: headEnd, reason: explicitStart ? "trim-start" : "konuşma öncesi boşluk" });
  const tailStart = explicitEnd ? windowEndLimit : Math.min(windowEndLimit, last.end + tailPadSec);
  if (tailStart < duration) deletes.push({ start: tailStart, end: duration, reason: "konuşma sonrası boşluk" });

  // Elle verilen nefes payları: hangi duraklamaya (önceki kelimenin indeksi) ne kadar pay
  const holdByIndex = new Map();
  const holdsApplied = [];
  const holdsUnmatched = [];
  const tokenAt = inWindow.map((w) => normalizeToken(w.text));
  for (const h of Array.isArray(holds) ? holds : []) {
    const sec = Number(h?.sec);
    if (!Number.isFinite(sec) || sec <= 0) continue;
    const matches = [];
    if (Number.isFinite(Number(h.at))) {
      const at = Number(h.at);
      let best = -1;
      for (let i = 0; i < inWindow.length - 1; i++) {
        const src = inWindow[i].sourceEnd ?? inWindow[i].end;
        if (Math.abs(src - at) <= 0.35 && (best < 0 || Math.abs(src - at) < Math.abs((inWindow[best].sourceEnd ?? inWindow[best].end) - at))) best = i;
      }
      if (best >= 0) matches.push(best);
    } else if (h.after) {
      const target = normalizeToken(h.after);
      let n = 0;
      for (let i = 0; i < inWindow.length - 1; i++) {
        if (tokenAt[i] !== target) continue;
        n += 1;
        if (!h.nth || Number(h.nth) === n) matches.push(i);
      }
    }
    if (!matches.length) holdsUnmatched.push(h);
    for (const i of matches) {
      holdByIndex.set(i, Math.max(holdByIndex.get(i) || 0, sec));
      holdsApplied.push({ after: inWindow[i].text, at: round3(inWindow[i].end), sec });
    }
  }

  for (let i = 1; i < inWindow.length; i++) {
    const prev = inWindow[i - 1];
    const next = inWindow[i];
    const gap = next.start - prev.end;
    if (gap < gapSec) continue;
    const sentenceEnd = /[.!?…]$/.test(prev.text || "");
    const base = sentenceEnd ? sentenceBreathSec : breathSec;
    const cap = sentenceEnd ? sentenceBreathMaxSec : breathMaxSec;
    // Uzun duraklama daha fazla pay alır: base + ölçek × (fazlalık), üst sınırla
    let keep = Math.min(Math.max(base, base + breathScale * (gap - gapSec)), Math.max(base, cap));
    let why = "";
    if (holdByIndex.has(i - 1)) {
      keep = holdByIndex.get(i - 1);
      why = " (nefes.json)";
    }
    keep = Math.min(keep, gap);
    const delStart = prev.end + keep / 2;
    const delEnd = next.start - keep / 2;
    if (delEnd - delStart > 0.05) {
      deletes.push({ start: delStart, end: delEnd, reason: `duraklama ${gap.toFixed(2)}s → ${keep.toFixed(2)}s${why}` });
    }
  }

  const deleteRanges = mergeRanges(deletes).map((d) => ({ ...d, start: round3(d.start), end: round3(d.end) }));
  const keepSegments = invertRanges(deleteRanges, duration);
  const outputDuration = keepSegments.reduce((a, k) => a + (k.end - k.start), 0);
  return {
    mode: "transcript",
    keepSegments,
    deleteRanges,
    totalRemovedSec: round3(Math.max(0, duration - outputDuration)),
    outputDuration: round3(outputDuration),
    holdsApplied,
    holdsUnmatched
  };
}

// ---------------------------------------------------------------------------
// Türkçe uyumlu hata / tekrar tespiti
// ---------------------------------------------------------------------------

// Konuşmada sık geçen, tek başına anlam taşımayan kelimeler (karşılaştırmada yok sayılır)
const TR_STOPWORDS = new Set(
  (
    "ve ile ama fakat ancak veya ya da de da ki mi mı mu mü bu şu o bir iki çok daha en gibi için kadar " +
    "sonra önce şimdi yani işte hani şey böyle şöyle öyle ben sen biz siz onlar bunu şunu onu bunun onun " +
    "benim senin bizim sizin var yok olan olarak olan olduğu diye ne nasıl neden niye her hep hiç zaten " +
    "aslında bence tamam evet hayır çünkü eğer ise hem bile sadece artık tabii tabi okey"
  ).split(/\s+/)
);

// Tek başına dolgu sesleri ("ııı", "eee", "hmm" ...). Tek harfli "a", "e", "ı" ile "ah", "eh"
// Türkçede gerçek ünlem olabildiği için yalnızca uzatılmış biçimler dolgu sayılır.
const FILLER_RE = /^(ı{2,}m*|i{2,}m*|e{2,}m*|a{2,}m*|hı+m*|hm+|ım{2,}|mm+|eh{2,}|ah{2,})$/u;

/** Türkçe kurallarıyla küçük harfe çevirir, baştaki/sondaki noktalama işaretlerini atar. */
export function normalizeToken(text) {
  return String(text ?? "")
    .toLocaleLowerCase("tr")
    .normalize("NFC")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

// Türkçe eklemeli bir dil: "gösteriyorum" / "göstereceğim" gibi çekimleri yakalamak için
// kelimenin ilk 5 harfini kaba bir kök olarak kullanırız.
const stemOf = (token) => Array.from(token).slice(0, 5).join("");

// Çekim sırasında kameraya değil ekibe/kendine söylenen sözler ("tamam, bunu son bir kez daha
// yapalım", "baştan alıyorum", "kayıt başladı mı"). Normalize edilmiş, boşlukla birleştirilmiş
// token dizisi üzerinde aranır (JS'deki \b Türkçe harflerde çalışmadığı için boşluk sınırı kullanılır).
const SLATE_PATTERNS = [
  /(^| )(son )?bir (kez|kere|defa) daha (yapalım|alalım|çekelim|deneyelim|başlayalım|alıyorum|çekiyorum|deniyorum|başlıyorum)( |$)/u,
  /(^| )(baştan|tekrar|yeniden) (alalım|alıyorum|alıyoruz|başlıyorum|başlayalım|çekelim|çekiyorum|deneyelim|deniyorum)( |$)/u,
  /(^| )(kayıt başladı mı|kaydediyor mu|çekiyor mu|kayıtta mıyız|ses geliyor mu)( |$)/u,
  /(^| )(bir daha|bir dahakine|yanlış oldu|olmadı) (yapalım|alalım|çekelim|baştan)( |$)/u
];

// Çekim sözünün yanında tek başına anlam taşımayan kelimeler ("tamam, bunu ...", "hadi ...")
const SLATE_FILLERS = new Set(
  "tamam evet okey ok hadi peki bunu şunu onu o zaman ya şimdi bir dakika pardon kusura bakmayın aynen arkadaşlar".split(" ")
);

/**
 * Cümlede çekim sözü var mı? `pure`: cümle yalnızca çekim sözü + dolgu kelimelerinden oluşuyor
 * ("Tamam, bunu son bir kez daha yapalım."). "Bu projeyi bir kez daha yapalım dedim" gibi
 * içerik cümleleri eşleşse de pure olmaz ve otomatik kesilmez.
 */
function classifySlate(text) {
  const norm = String(text ?? "")
    .split(/\s+/)
    .map(normalizeToken)
    .filter(Boolean)
    .join(" ");
  const re = SLATE_PATTERNS.find((p) => p.test(norm));
  if (!re) return null;
  const leftover = norm.replace(re, " ").split(" ").filter((t) => t && !SLATE_FILLERS.has(t));
  return { pure: leftover.length === 0 };
}

function segmentWords(words, { gapBreakSec = 0.8, maxSegSec = 14 } = {}) {
  const segs = [];
  let startIdx = 0;
  for (let i = 1; i <= words.length; i++) {
    const prev = words[i - 1];
    const cur = words[i];
    const brk =
      !cur ||
      cur.start - prev.end >= gapBreakSec ||
      /[.!?…]$/.test(prev.text || "") ||
      cur.end - words[startIdx].start > maxSegSec;
    if (brk) {
      const slice = words.slice(startIdx, i);
      segs.push({
        idx: segs.length,
        start: slice[0].start,
        end: slice[slice.length - 1].end,
        text: slice.map((w) => w.text).join(" "),
        wordCount: slice.length,
        stems: slice
          .map((w) => normalizeToken(w.text))
          .filter((t) => Array.from(t).length >= 3 && !TR_STOPWORDS.has(t))
          .map(stemOf)
      });
      startIdx = i;
    }
  }
  return segs;
}

function jaccard(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  return inter / (A.size + B.size - inter);
}

const contextOf = (words, i, span = 5) =>
  words
    .slice(Math.max(0, i - span), Math.min(words.length, i + span + 1))
    .map((w) => w.text)
    .join(" ");

/**
 * Kesilmesi muhtemel hataları ÖNERİR, kendisi kesmez.
 * Her aday `approve: false` ile gelir; kullanıcı onaylamak istediklerini true yapar.
 *  - stutter: aynı kelimenin hemen tekrarı ("bu bu", "ben- ben")
 *  - filler: tek başına dolgu sesi ("ııı", "eee", "hmm")
 *  - retake: aynı cümlenin kısa süre içinde yeniden söylenmesi (sonraki çekim tutulur)
 */
export function findMistakeCandidates(words) {
  const cands = [];
  const tokens = words.map((w) => normalizeToken(w.text));

  // 1) Kekeleme ve yarım kalan kelime
  for (let i = 1; i < words.length; i++) {
    const a = words[i - 1];
    const b = words[i];
    const ta = tokens[i - 1];
    const tb = tokens[i];
    if (!ta || !tb) continue;
    const gap = b.start - a.end;
    if (gap > 0.6) continue;
    // Aynı başlangıç zamanlı kelimeler sıfır uzunluklu kesim üretir, atla
    if (b.start <= a.start) continue;
    const exact = ta === tb;
    const partial =
      !exact && /[-–—]$/.test(String(a.text).trim()) && tb.startsWith(ta) && Array.from(ta).length >= 1;
    if (exact || partial) {
      cands.push({
        type: "stutter",
        // "yavaş yavaş", "çok çok" gibi ikilemeler Türkçede bilinçli kullanılır: 3+ harfli
        // tekrarlar "medium" (otomatik onaylanmaz), kısa tekrarlar ("bu bu", "o o") "high".
        confidence: exact && Array.from(ta).length <= 2 ? "high" : "medium",
        start: round3(a.start),
        end: round3(b.start),
        removes: a.text,
        keeps: b.text,
        context: contextOf(words, i),
        note: exact
          ? `"${ta}" art arda iki kez${Array.from(ta).length > 2 ? " (ikileme olabilir, kontrol edin)" : ""}`
          : `"${a.text}" yarım kaldı, "${b.text}" ile yeniden başladı`
      });
    }
  }

  // 2) Dolgu sesleri
  for (let i = 0; i < words.length; i++) {
    if (!tokens[i] || !FILLER_RE.test(tokens[i])) continue;
    cands.push({
      type: "filler",
      confidence: Array.from(tokens[i]).length >= 3 ? "high" : "medium",
      start: round3(words[i].start),
      end: round3(words[i].end),
      removes: words[i].text,
      keeps: null,
      context: contextOf(words, i),
      note: "dolgu sesi"
    });
  }

  const segs = segmentWords(words);

  // 3) Çekim sözleri ("tamam, bunu son bir kez daha yapalım"): cümle bir sonraki cümlenin
  // başına kadar kesilir. Yalnızca ÖNERİDİR: "Tamam, bunu son bir kez daha yapalım" gibi bir açılış
  // kasıtlı bir hook olabilir, bu yüzden --apply-mistakes auto bu türü asla kesmez (elle approve gerekir).
  const slates = [];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const slate = classifySlate(seg.text);
    if (!slate) continue;
    const next = segs[i + 1];
    slates.push({
      type: "slate",
      confidence: i <= 1 && slate.pure ? "high" : "medium",
      start: round3(seg.start),
      end: round3(next ? next.start : seg.end + 0.1),
      removes: seg.text,
      keeps: next ? next.text : null,
      context: null,
      note: "çekim sözü olabilir; kasıtlı bir açılışsa (ör. \"yeniden başlıyoruz\" hook'u) kesmeyin — yalnızca elle onayla kesilir"
    });
  }

  // 4) Tekrar çekimler (aynı cümle yeniden söylenmiş)
  const retakes = [];
  for (let i = 0; i < segs.length; i++) {
    if (segs[i].stems.length < 3) continue;
    for (let j = i + 1; j < Math.min(segs.length, i + 4); j++) {
      if (segs[j].start - segs[i].end > 30) break;
      if (segs[j].stems.length < 3) continue;
      const score = jaccard(segs[i].stems, segs[j].stems);
      const sameOpening =
        segs[i].stems.slice(0, 3).filter((s, k) => s === segs[j].stems[k]).length >= 2;
      if (score >= 0.4 || (score >= 0.3 && sameOpening)) {
        // Kesim i'den j'nin başına kadar gider: aradaki cümleler de silinir, bu yüzden
        // hepsi "removes" içinde gösterilir ve böyle bir öneri en fazla "medium" olur.
        const between = segs.slice(i + 1, j);
        retakes.push({
          type: "retake",
          confidence: score >= 0.55 && !between.length ? "high" : "medium",
          score: round3(score),
          start: round3(segs[i].start),
          end: round3(segs[j].start),
          removes: [segs[i], ...between].map((sg) => sg.text).join(" "),
          keeps: segs[j].text,
          context: null,
          note:
            `benzerlik ${score.toFixed(2)}${sameOpening ? ", aynı açılış" : ""}` +
            (between.length ? `, aradaki ${between.length} cümle de silinir` : "")
        });
      }
    }
  }
  // Çakışan tekrar çekim önerilerinden yalnızca en yüksek skorlu olan kalır
  retakes.sort((a, b) => b.score - a.score);
  const keptRetakes = [];
  for (const r of retakes) {
    if (!keptRetakes.some((k) => r.start < k.end && k.start < r.end)) keptRetakes.push(r);
  }

  // Çekim sözüyle çakışan kekeleme/dolgu/tekrar önerileri gereksiz: o aralık zaten kesiliyor
  const overlapsSlate = (c) => slates.some((s) => c.start < s.end && s.start < c.end);
  return [...cands.filter((c) => !overlapsSlate(c)), ...slates, ...keptRetakes.filter((c) => !overlapsSlate(c))]
    .sort((a, b) => a.start - b.start)
    .map((c, i) => ({ id: `c${String(i + 1).padStart(3, "0")}`, approve: false, ...c }));
}

const fmtTime = (s) => {
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${(s - m * 60).toFixed(2).padStart(5, "0")}`;
};

/** Adayları insan tarafından okunabilir bir Markdown listesine çevirir. */
export function renderCandidatesMarkdown(candidates, { jsonPath } = {}) {
  const lines = [
    "# Kesim adayları",
    "",
    `${candidates.length} aday bulundu. Hiçbiri otomatik kesilmez.`,
    "",
    `Onaylamak için ${jsonPath ? `\`${jsonPath}\`` : "cut-candidates.json"} içinde ilgili adayın \`approve\` alanını \`true\` yapın,`,
    "sonra aynı komutu `--reuse --apply-mistakes` ile tekrar çalıştırın.",
    "`--apply-mistakes auto` yalnızca yüksek güvenli kekeleme ve dolgu seslerini onaylar. Çekim sözleri (slate) kasıtlı olabileceği için hiçbir zaman otomatik kesilmez.",
    ""
  ];
  for (const c of candidates) {
    lines.push(`## ${c.id} · ${c.type} · ${c.confidence}`);
    lines.push(`${fmtTime(c.start)}–${fmtTime(c.end)} (${(c.end - c.start).toFixed(2)}s) — ${c.note}`);
    lines.push("");
    lines.push(`- kesilecek: ${c.removes}`);
    if (c.keeps) lines.push(`- kalacak: ${c.keeps}`);
    if (c.context) lines.push(`- bağlam: …${c.context}…`);
    lines.push("");
  }
  return lines.join("\n");
}
