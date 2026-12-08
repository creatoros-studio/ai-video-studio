# KIDIMAN AI Video Studio — Agent Guide

Bu klasör (`@creatoros/ai-video-studio`), ham konuşma/anlatım videolarını **KIDIMAN** marka kimliğiyle (`brand.config.mjs`) HyperFrames kompozisyonlarına ve final MP4 çıktısına dönüştürür.

## Marka Standartları
- **Ana Renk:** `#2563EB` (`primary`), Koyu Arka Plan: `#0B0F17` (`darkBg`), Yüzey: `#141C2E` (`darkSurface`), Metin: `#FFFFFF` / `#F8FAFC`.
- **Tipografi:** Başlık & Altyazı için `Barlow Condensed` (700/800), gövde ve rozetler için `Sora`.
- **Kimlik:** `KIDIMAN`, `@codewithkidiman`, `kidiman.com`, `assets/avatar.png` ve `assets/images/kidiman/` maskot/sticker seti.
- **Güvenli Alanlar:** 9:16 Reels/Shorts videolarında altyazılar alttan en az `672px` yukarıda (`bottom: 700px`) ve `80%` title-safe içinde yer alır.

## Standart İş Akışı
1. `node src/cli.mjs check` ile FFmpeg, HyperFrames ve marka varlıklarını doğrula.
2. ham videoyu `input/` klasörüne koy, `node src/cli.mjs process input/<ham-video> --topic "<konu>"` ile normalize, sessizlik kesimi, transkript ve HyperFrames projesini üret.
3. Gerekirse `output/<slug>/project/` altındaki sahneleri (ek kartlar, maskot tepkileri, vurgu kelimeleri) zenginleştir ve `hyperframes check --json` + `hyperframes snapshot` ile görsel doğrulama yap.
4. Onay sonrası `--render` ile MP4 çıktısı al ve gerekirse `push-drive <slug>` ile Drive'a yükle.
