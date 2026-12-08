**English** · [Türkçe](./README.tr.md)

# CreatorOS — AI Video Studio

A **KIDIMAN (`Kıdıman`)** Brand Kit compliant, HyperFrames-based video automation engine that turns raw footage into publish-ready 9:16 Reels/Shorts and 16:9 YouTube videos.

## Quick Start

```bash
npm run check
npm run pull-assets
```

> `pull-assets` copies the brand assets (fonts, avatar, mascots) from the sibling `../carousel-studio/assets` folder; it does not download them from Drive.

## Processing Raw Footage

Put the raw video in the `input/` folder (its contents are kept out of the repo by `.gitignore`). The output folder is derived from the file name: `input/new-video.mov` → `output/new-video/` (use `--slug` for a different name).

```bash
# Only build + check the HyperFrames project (for preview and fine-tuning)
node src/cli.mjs process input/new-video.mov --topic "AI AUTOMATION"

# End to end: normalize -> silence cut -> Turkish transcript -> KIDIMAN template -> MP4 render
node src/cli.mjs process input/new-video.mov --topic "AI AUTOMATION" --render

# If the check fails, the render stops; add --force to render anyway

# After rendering, upload straight to Google Drive (02_Videos/01_Ready/<slug>)
node src/cli.mjs process input/new-video.mov --topic "AI AUTOMATION" --render --drive
```

## Per-Video Settings

Defaults live in `brand.config.mjs` → `audio` and can be overridden per video from the command line.

| Flag | Default | When to change it |
|---|---|---|
| `--hotwords "React, Supabase"` | only `Kıdıman, KIDIMAN` | The video contains technical terms / proper names Whisper may misspell (added to the brand hints) |
| `--gap-sec 0.5` | `transcriptGapSec` | Pauses longer than this are shortened. Increase for slow / thoughtful delivery (e.g. `0.8`) |
| `--breath-sec 0.16` | `transcriptBreathSec` | Breathing room left in a shortened pause. Increase if cuts feel abrupt (e.g. `0.25`) |
| `--silence-db -32` | `silenceNoiseDb` | Only with `--cut-mode audio`. Raise in noisy rooms (e.g. `-28`), lower in quiet ones (e.g. `-38`) |

```bash
node src/cli.mjs process input/new-video.mov --topic "SUPABASE" --hotwords "Supabase, PostgreSQL" --gap-sec 0.7
```

> `--reuse` reuses the previous cut; leave it out for new thresholds to take effect.

## Output Structure

```text
output/
└── <slug>/
    ├── work/
    │   ├── normalized.mp4
    │   ├── clean.mp4
    │   ├── edl.json
    │   ├── captions.json
    │   └── hyperframes-check.json
    ├── project/                # Editable HyperFrames project
    │   ├── index.html
    │   ├── compositions/
    │   │   ├── brand-overlay.html
    │   │   ├── captions.html
    │   │   └── outro.html
    │   └── assets/
    └── <slug>.mp4              # (final video, when --render is given)
```

## License

The source code is released under the [MIT License](./LICENSE). The KIDIMAN brand assets (`assets/avatar.png`, `assets/images/kidiman/`) are **not** covered by it and are all rights reserved; replace them with your own. Fonts are under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
