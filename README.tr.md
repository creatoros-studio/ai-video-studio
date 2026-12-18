[English](./README.md) · **Türkçe**

# CreatorOS — AI Video Studio

**KIDIMAN (`Kıdıman`)** Brand Kit uyumlu, ham videodan yayına hazır 9:16 Reels/Shorts ve 16:9 YouTube çıktısı üreten HyperFrames tabanlı video otomasyon motoru.

## Hızlı Başlangıç

```bash
npm run check
npm run pull-assets
npm run init-sfx
```

> `pull-assets` marka varlıklarını (fontlar, avatar, maskotlar) yandaki `../carousel-studio/assets` klasöründen kopyalar; `init-sfx` ise `assets/audio/sfx/` altına 8 adet telifsiz sentetik WAV ses efekti üretir.

## Video Otomasyon Kiti (9:16 & 16:9 · Kameralı + Kamerasız)

Kit, hem **kameralı konuşma videolarını** hem **kamerasız (faceless) motion-graphics Reels/YouTube videolarını** tek çatı altında üretir:
- **Tam Ekran Kesme Bileşenleri (Dark PCB / Editorial):** `collage-card`, `terminal-full`, `stat-full`, `grid-full`, `flow-full`, `punch-full`, `broll-full`, `crt-intro`
- **Whiteboard / Açık Tema + Dinamik PiP (`theme: "light"` + `pipLayout`):** `wb-hook`, `wb-checklist`, `wb-notebook`, `wb-filetree`
- **Katman Bileşenleri:** `callout`, `code`, `stat`, `mascot`, `broll`, `chapter`, `transition`
- **Ekstralar:** `zooms` (punch-zoom kamera ritmi), kutusuz tek-kelime vurgulu altyazılar, 20 KIDIMAN maskot preseti, 8 telifsiz sentetik SFX (`assets/audio/sfx/`) ve Türkçe yapay zekâ seslendirme (`src/tts.mjs`).

```bash
# Kullanılabilir bileşen, maskot ve SFX kataloğunu gör
node src/cli.mjs kit catalog

# Ham videoyu tek seferde kit ile işle (otomatik kit-plan.json üretir ve uygular)
node src/cli.mjs process input/yeni-video.mov --topic "AI OTOMASYON" --kit

# Mevcut bir video için kit planı üret, düzenle ve uygula (9:16 veya 16:9)
node src/cli.mjs kit plan <slug> --format reels --topic "AI OTOMASYON"
# -> output/<slug>/work/kit-plan.json dosyasını elle veya ajanla düzenle
node src/cli.mjs kit apply <slug> --render
```

## Ham Videoyu İşleme

Ham videoyu `input/` klasörüne koyun (içeriği `.gitignore` ile depoya girmez). Çıktı klasörü dosya adından türetilir: `input/yeni-video.mov` → `output/yeni-video/` (farklı ad için `--slug`).

```bash
# Sadece HyperFrames projesini oluştur + kontrol et (önizleme ve ince düzenleme için)
node src/cli.mjs process input/yeni-video.mov --topic "AI OTOMASYON"

# Uçtan uca: normalize -> sessizlik kesimi -> Türkçe transkript -> KIDIMAN şablonu -> MP4 render
node src/cli.mjs process input/yeni-video.mov --topic "AI OTOMASYON" --render

# Check hata verirse render durur; yine de render için --force ekleyin

# Render sonrası doğrudan Google Drive (02_Videos/01_Ready/<slug>) klasörüne yükle
node src/cli.mjs process input/yeni-video.mov --topic "AI OTOMASYON" --render --drive
```

## Videoya Göre Ayarlar

Varsayılanlar `brand.config.mjs` → `audio` altında durur; her video için komuttan ezilebilir.

| Bayrak | Varsayılan | Ne zaman değiştirilir |
|---|---|---|
| `--hotwords "React, Supabase"` | yalnızca `Kıdıman, KIDIMAN` | Videoda Whisper'ın yanlış yazabileceği teknik terim / özel isim varsa (marka ipuçlarına eklenir) |
| `--gap-sec 0.5` | `transcriptGapSec` | Bu süreden uzun duraklamalar kısaltılır. Yavaş / düşünerek anlatımda büyütün (ör. `0.8`) |
| `--breath-sec 0.16` | `transcriptBreathSec` | Kısaltılan duraklamada kalan nefes payı. Kesimler sert geliyorsa büyütün (ör. `0.25`) |
| `--silence-db -32` | `silenceNoiseDb` | Yalnızca `--cut-mode audio`. Gürültülü ortamda yükseltin (ör. `-28`), sessiz odada düşürün (ör. `-38`) |

```bash
node src/cli.mjs process input/yeni-video.mov --topic "SUPABASE" --hotwords "Supabase, PostgreSQL" --gap-sec 0.7
```

> `--reuse` önceki kesimi yeniden kullanır; yeni eşiklerin etkili olması için `--reuse` vermeyin.

### Gemini ile transkript düzeltme (isteğe bağlı)

`--refine-gemini` verilirse Whisper'ın transkripti Gemini'ye (Antigravity CLI `agy`, varsayılan `gemini-4-neon-medium`, `--gemini-model` ile değişir) sesle birlikte gönderilir. Gemini yanlış duyulan kelimeleri, teknik terimleri ve noktalamayı düzeltir. Kelime zamanları Whisper'dan kalır; değişen kelimeler Whisper'daki aynı aralığa yerleştirilir.

Ardından kelime sınırları **yerelde** ses enerjisine göre düzeltilir (bu kısım Google'a bir şey göndermez):
- Ses bitmeden biten kelime uzatılır, böylece kesim heceyi yutmaz (ör. "düzeltiyorum" 24.82 → 25.04 sn).
- Sessizliğin içine taşan kelime sonu kırpılır, böylece duraklama gerçek boyuyla görünür ve kesilir (ör. "Kıdıman" 9.50 → 9.11 sn).
- Nefes ve oda sesi konuşma sayılmaz; eşik konuşmanın kendi seviyesine göre belirlenir.

Sonuç olarak kesim genelde biraz daha sıkı olur (deneme videosunda 19.8 sn → 18.7 sn). Aceleci gelirse `--breath-sec` ile nefes payını büyütün.

```bash
node src/cli.mjs process input/yeni-video.mov --topic "SUPABASE" --refine-gemini
```

- **Gizlilik:** ses Google'a gider; bu yüzden varsayılan kapalıdır.
- Gemini'nin değiştirdikleri `work/gemini-duzeltmeler.md` dosyasına yazılır. Altyazı ve kesim bu metne göre yapılır; yanlış bir düzeltme varsa oradan görülür.
- Sonuç `work/gemini-transkript/` altında önbelleğe alınır; aynı Whisper transkripti için Gemini tekrar çağrılmaz (`--retranscribe` ile yenilenir).
- Gemini sesi işleyemezse ya da metin Whisper'dan çok uzaklaşırsa düzeltme kullanılmaz, Whisper metniyle devam edilir.
- Gemini noktalamayı da düzelttiği için cümle sonu nefes payları (`. ! ?`) değişebilir.
- **Eski bir videoyu yeniden işlerken:** kesim değişeceği için mevcut `work/kit-plan.json` içindeki kart zamanları kayar. Planı `--kit --kit-overwrite` ile yeniden üretin ya da zamanları elle kaydırın.
- Kamerasız (TTS) videolar (`build-embedded-*.mjs`) Whisper kullanmaz; metin ve kelime zamanları doğrudan TTS'ten gelir, bu bayrağa ihtiyaçları yoktur.

## Çıktı Yapısı

```text
output/
└── <slug>/
    ├── work/
    │   ├── normalized.mp4
    │   ├── clean.mp4
    │   ├── edl.json
    │   ├── captions.json
    │   └── hyperframes-check.json
    ├── project/                # Düzenlenebilir HyperFrames projesi
    │   ├── index.html
    │   ├── compositions/
    │   │   ├── brand-overlay.html
    │   │   ├── captions.html
    │   │   └── outro.html
    │   └── assets/
    └── <slug>.mp4              # (--render verildiğinde final video)
```

## Lisans

Kaynak kod [MIT Lisansı](./LICENSE) ile yayınlanır. KIDIMAN marka varlıkları (`assets/avatar.png`, `assets/images/kidiman/`) bu lisansa **dahil değildir**, tüm hakları saklıdır; kendi projelerinizde kendi görsellerinizi kullanın. Fontlar SIL Open Font License 1.1 kapsamındadır (`assets/fonts/OFL.txt`).
