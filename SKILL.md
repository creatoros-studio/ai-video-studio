# KIDIMAN AI Video Studio — Agent Guide

Bu klasör (`@creatoros/ai-video-studio`), ham konuşma/anlatım videolarını **KIDIMAN** marka kimliğiyle (`brand.config.mjs`) HyperFrames kompozisyonlarına ve final MP4 çıktısına dönüştürür.

## Marka Standartları
- **Ana Renk:** `#2563EB` (`primary`), Koyu Arka Plan: `#0B0F17` (`darkBg`), Yüzey: `#141C2E` (`darkSurface`), Metin: `#FFFFFF` / `#F8FAFC`.
- **Tipografi:** Başlık & Altyazı için `Barlow Condensed` (700/800), gövde ve rozetler için `Sora`.
- **Kimlik:** `KIDIMAN`, `@codewithkidiman`, `kidiman.com`, `assets/avatar.png` ve `assets/images/kidiman/` maskot/sticker seti.
- **Güvenli Alanlar (Instagram Reels 9:16 — 1080×1920):**
  - **Üst:** en az `260–270px` boş bırak (durum çubuğu, Reels başlığı, kamera ikonu).
  - **Alt:** organik Reels için en az `430px` boş bırak (profil/açıklama/ses barı `350–420px`); reklam (Reels Ads) için `670px`. Hem kameralı hem kamerasız (faceless) videolarda altyazı `bottom: 430px` altında **olmamalı**.
  - **Yanlar:** soldan en az `65px`, sağdan etkileşim butonları (beğen/yorum/paylaş) için en az `100–120px` boş bırak (`captionMaxWidth <= 840px`, tam ekran kartlarda yatay padding `>= 100px`).

## Standart İş Akışı (Kameralı + Kamerasız Hibrit Kit)
1. `node src/cli.mjs check` ile FFmpeg, HyperFrames, marka varlıkları ve SFX paketini doğrula (`npm run init-sfx` ile 8 sentetik WAV SFX üretilir).
2. **Kameralı video:** Ham videoyu `input/` klasörüne koy, `node src/cli.mjs process input/<ham-video> --topic "<konu>" --kit` ile normalize, sessizlik kesimi, transkript ve `work/kit-plan.json` üret.
3. **Sade & Boğmayan KIDIMAN Stili:** Kameralı videolarda sabit üst marka barı (`showBrandBar: false`) ve progress bar kullanma; konuşma anlarını ferah bırakıp ritmi `zooms` (punch-zoom) ile ver, önemli anlarda tam ekran kesme bileşenlerine geç (`collage-card`, `terminal-full`, `stat-full`, `grid-full`, `flow-full`, `punch-full`, `broll-full`).
4. **Kamerasız (Faceless) video:** `src/tts.mjs` (`edge-tts`, `tr-TR-AhmetNeural`) ile Türkçe seslendirme + kelime zaman damgaları üretip tam ekran PCB motion-graphics sahneleriyle birleştir (örnek: `src/build-embedded-reel.mjs`).
5. **Whiteboard / Açık Tema + Dinamik PiP Modu:** `kit-plan.json` içinde `"theme": "light"` (tüm video boyunca sıcak krem `#F7F5F0` + `#2563EB` noktalı halftone zemin) ve `"pipLayout": [{ "start": 0, "mode": "top-center|top-right|top-left|full|hidden" }]` kullanarak yuvarlatılmış dinamik PiP kamera + 4 neo-brutalist bileşen (`wb-hook`, `wb-checklist`, `wb-notebook`, `wb-filetree`) ile ikinci bir görsel stil üretebilirsin.
   - **Tam ekran açılış** (kullanıcı "açılış tam ekran olsun" derse): `pipLayout` ilk olayını `{ "start": 0, "mode": "full" }` yap, ilk karta kadar PiP'e geçme (ilk kartın başında `top-right` vb. olay ekle); `wb-hook` öğesine `"props": { "layout": "overlay" }` ver: hook krem zemin yerine kameranın üstünde, üst güvenli alanda şeffaf bant olur (yüzü ve altyazıyı kapatmaz). Süresini açılış cümlesinin bitişine göre ayarla.
   - Kamera tam ekrandayken (`mode: "full"`) altyazı kendiliğinden koyu stile (beyaz yazı, koyu kontur) geçer; ayrıca bir şey yapma.
   - Sabit üst marka barı varsayılan kapalıdır; yalnızca `--brand-bar` bayrağı ya da planda `"showBrandBar": true` açar.
6. `node src/cli.mjs kit catalog` ile 19 bileşeni, 20 KIDIMAN maskot presetini ve 8 SFX sesini gör; `kit-plan.json` düzenlemesi sonrası `node src/cli.mjs kit apply <slug> --render` ile 9:16 veya 16:9 final MP4 üret.
7. **Zevk Hafızası & Kalite Denetimi (QA):**
   - Her yeni video planlamasından önce `zevk/kimlik.md`, `zevk/tutanlar.md` ve `zevk/reddedilenler.md` dosyalarını oku; kullanıcının beğendiği/reddettiği yeni bir stil kararı olursa bu dosyalara ekle.
   - Görüntünün zaten gösterdiği şeyi yazıyla/ikonla tekrarlama; yeni bir görsel stil denerken uzun videolarda önce kısa bir önizleme/onay al, sonra tam render'a geç.
   - Render sonrası `node src/cli.mjs qa <slug>` çalıştırarak 12-karelik şeridi (`work/qa-strip-12.jpg`), donuk kareleri ve LUFS/TruePeak ses seviyelerini denetle. Aynı komut kesilmiş konuşmada hece kesiği / tık-delik / kesimdeki seviye farkı adaylarını bulur ve `work/dinle/` altına 3 sn'lik dinleme klipleri bırakır.
   - **Nefes payı:** Kesim, duraklamaları konuşmacının asıl duraklamasıyla orantılı kısaltır (`BRAND.audio.transcriptBreathScale`); uzun, bilinçli bir duraklama daha fazla pay alır. Belirli bir yere elle pay vermek için `work/nefes.json` yaz (`[{ "after": "düzeltiyorum", "sec": 0.45 }]` ya da `{ "at": <kaynak sn>, "sec": ... }`) ve `process`'i `--reuse` OLMADAN yeniden çalıştır (aynı kaynağın transkripti yeniden kullanılır, altyazı değişmez; `--retranscribe` ile yeniden çıkarılır).
   - **Kulak denetimi (isteğe bağlı):** `node src/cli.mjs qa <slug> --gemini` bütün kesim noktalarını ve adayları Antigravity CLI (`agy`, varsayılan `gemini-4-neon-medium`) ile Gemini'ye dinletir; klipler tarafsız adlandırılır, yerel bulgular modele söylenmez. Klipler Google'a gider, bu yüzden yalnızca kullanıcı isteyince çalıştır. Gemini'nin bulguları da öneridir; son karar kullanıcıda. Yerel denetim dijital deliği, Gemini anlamsal kusuru (yutulan hece, sıkışmış duraklama) daha iyi yakalar.
