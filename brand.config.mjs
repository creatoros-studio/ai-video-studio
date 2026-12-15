import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

export const BRAND = {
  root: ROOT,
  identity: {
    name: "KIDIMAN",
    displayName: "Kıdıman",
    instagramHandle: "@codewithkidiman",
    linkedinUrl: "linkedin.com/in/yigitardakidiman",
    website: "kidiman.com",
    ctaText: "Daha fazlası için takip et"
  },
  colors: {
    primary: "#2563EB",
    primaryDark: "#1D4ED8",
    primaryLight: "#EFF6FF",
    ink: "#0F172A",
    body: "#334155",
    muted: "#64748B",
    surface: "#F8FAFC",
    surfaceAlt: "#F1F5F9",
    border: "#E2E8F0",
    darkBg: "#0B0F17",
    darkSurface: "#141C2E",
    darkBorder: "#1E293B",
    darkText: "#F8FAFC",
    darkMuted: "#94A3B8",
    red: "#EF4444",
    green: "#10B981",
    yellow: "#F59E0B",
    cyan: "#06B6D4",
    purple: "#8B5CF6",
    pink: "#EC4899",
    white: "#FFFFFF"
  },
  fonts: {
    display: {
      family: "Barlow Condensed",
      fileBold: "assets/fonts/BarlowCondensed-Bold.ttf",
      fileExtraBold: "assets/fonts/BarlowCondensed-ExtraBold.ttf"
    },
    body: {
      family: "Sora",
      file: "assets/fonts/Sora.ttf"
    }
  },
  formats: {
    reels: {
      id: "reels",
      label: "Reels / Shorts (9:16)",
      width: 1080,
      height: 1920,
      fps: 30,
      // Instagram Reels Safe Zone (1080x1920): alt >= 430px (organik UI ~350-420px üstü), genişlik <= 840px (sağ 120px buton sütunundan uzak)
      captionBottomPx: 430,
      captionMaxWidth: 840,
      wordsPerGroup: 3
    },
    youtube: {
      id: "youtube",
      label: "YouTube (16:9)",
      width: 1920,
      height: 1080,
      fps: 30,
      captionBottomPx: 110,
      captionMaxWidth: 1480,
      wordsPerGroup: 5
    }
  },
  audio: {
    // --- Transkript tabanlı kesim (varsayılan mod) ---
    // Kelimeler arası bu süreden uzun duraklamalar kısaltılır (komut: --gap-sec)
    transcriptGapSec: 0.5,
    // Kısaltılan duraklamada bırakılan nefes payı (komut: --breath-sec)
    transcriptBreathSec: 0.16,
    // Cümle sonundaki (. ! ?) duraklamada bırakılan pay
    transcriptSentenceBreathSec: 0.24,
    // Nefes payı, asıl duraklamanın gapSec'i aşan kısmının bu oranı kadar büyür (uzun, bilinçli duraklama
    // daha fazla pay alır). 0 verilirse her duraklama sabit paya iner (eski davranış).
    transcriptBreathScale: 0.3,
    transcriptBreathMaxSec: 0.35,
    transcriptSentenceBreathMaxSec: 0.6,
    // İlk kelimeden önce / son kelimeden sonra bırakılan pay
    transcriptHeadPadSec: 0.2,
    transcriptTailPadSec: 0.35,

    // --- Ses seviyesine dayalı kesim (--cut-mode audio) ---
    // Bu seviyenin altı sessizlik sayılır; mikrofon/odaya göre değişir (komut: --silence-db)
    silenceNoiseDb: -32,
    minSilenceDurationSec: 0.55,
    keepPaddingSec: 0.12,
    // Sessizlikle çevrili bu süreden kısa ses patlamaları alkış/senkron sayılıp atılır (--keep-claps ile kapatılır)
    clapMaxDurationSec: 0.48,
    clapMinSurroundingSilenceSec: 0.5,

    musicVolume: 0.14,
    // Render sonrası son mix bu ses yüksekliğine getirilir (Instagram/YouTube -14 LUFS civarını hedefler).
    // Kapatmak için: --no-loudnorm
    targetLufs: -14,
    targetTruePeakDb: -1.5,
    // Whisper'a her videoda verilen ipuçları: yalnızca marka / özel isimler.
    // Videoya özel terimler için: --hotwords "React, Supabase"
    whisperHotwords: "Kıdıman, KIDIMAN"
  },
  assets: {
    avatar: "assets/avatar.png",
    mascotDir: "assets/images/kidiman",
    fontsDir: "assets/fonts",
    audioDir: "assets/audio"
  }
};
