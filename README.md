# CreatorOS — AI Video Studio

**KIDIMAN (`Kıdıman`)** Brand Kit uyumlu, ham videodan yayına hazır 9:16 Reels/Shorts ve 16:9 YouTube çıktısı üreten HyperFrames tabanlı video otomasyon motoru.

## Hızlı Başlangıç

```bash
npm run check
npm run pull-assets
```

> `pull-assets` marka varlıklarını (fontlar, avatar, maskotlar) yandaki `../carousel-studio/assets` klasöründen kopyalar; Drive'dan indirmez.

## Ham Videoyu İşleme

```bash
# Sadece HyperFrames projesini oluştur + kontrol et (önizleme ve ince düzenleme için)
node src/cli.mjs process deneme-videosu.mov --topic "AI OTOMASYON"

# Uçtan uca: normalize -> sessizlik kesimi -> Türkçe transkript -> KIDIMAN şablonu -> MP4 render
node src/cli.mjs process deneme-videosu.mov --topic "AI OTOMASYON" --render

# Check hata verirse render durur; yine de render için --force ekleyin

# Render sonrası doğrudan Google Drive (02_Videos/01_Ready/<slug>) klasörüne yükle
node src/cli.mjs process deneme-videosu.mov --topic "AI OTOMASYON" --render --drive
```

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
