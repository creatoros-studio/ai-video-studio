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

### Transcript correction with Gemini (optional)

With `--refine-gemini`, Whisper's transcript is sent along with the audio to Gemini (Antigravity CLI `agy`, default `gemini-4-neon-medium`, change with `--gemini-model`). Gemini fixes misheard words, technical terms and punctuation. Word timings stay Whisper's; changed words are placed in the same span Whisper had.

Word boundaries are then corrected **locally** from the audio energy (this part sends nothing to Google):
- A word that ends before the speech does is extended, so cuts don't swallow syllables (e.g. "düzeltiyorum" 24.82 → 25.04 s).
- A word end that runs into silence is trimmed, so pauses show their real length and get cut (e.g. "Kıdıman" 9.50 → 9.11 s).
- Breaths and room tone don't count as speech; the threshold is relative to the speaker's own level.

Cuts usually end up a little tighter (test video: 19.8 s → 18.7 s). If it feels rushed, raise `--breath-sec`.

```bash
node src/cli.mjs process input/new-video.mov --topic "SUPABASE" --refine-gemini
```

- **Privacy:** the audio goes to Google, so this is off by default.
- Gemini's edits are listed in `work/gemini-duzeltmeler.md`. Captions and cuts follow the corrected text.
- The result is cached under `work/gemini-transkript/`; Gemini is not called again for the same Whisper transcript (`--retranscribe` refreshes it).
- If Gemini can't process the audio or its text strays too far from Whisper's, the correction is dropped and the Whisper text is used.
- Gemini also fixes punctuation, so sentence-end breath pads (`. ! ?`) may change.
- **Reprocessing an old video:** the cut changes, so card timings in an existing `work/kit-plan.json` will drift. Regenerate it with `--kit --kit-overwrite` or shift the timings by hand.
- Faceless (TTS) videos (`build-embedded-*.mjs`) don't use Whisper; text and word timings come straight from TTS, so they don't need this flag.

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
