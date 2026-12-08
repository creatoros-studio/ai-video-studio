[English](./README.md) · **Türkçe**

# CreatorOS — AI Video Studio

**KIDIMAN (`Kıdıman`)** Brand Kit uyumlu, ham videodan yayına hazır 9:16 Reels/Shorts ve 16:9 YouTube çıktısı üreten HyperFrames tabanlı video otomasyon motoru.

## Hızlı Başlangıç

```bash
npm run check
npm run pull-assets
```

> `pull-assets` marka varlıklarını (fontlar, avatar, maskotlar) yandaki `../carousel-studio/assets` klasöründen kopyalar; Drive'dan indirmez.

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
