# ⚖️ The Data Desk — Chambers Engine

**"How to Underwrite a Lawsuit"** — a premium long-form explainer on litigation finance, rendered frame by frame at 1080p/30 from `litigation_finance_script.md`, with a 3D presenter, parchment documents, an original chamber score and karaoke captions.

- **~37 minutes** at 1080p/30, 8 chapters, 51 beats, 37 scene types, every figure cited on screen
- **A different film from *Architecting Resilience*** — the "Chambers" design system: deep evergreen room, parchment filings, brass hairlines, wax seals, Cormorant Garamond / IBM Plex, a `§` brand — no midnight navy, no champagne, no doodle stickman
- **A 3D presenter** rendered offline in Blender (9 loop libraries, 512×640 RGBA + per-frame head/mouth anchors) and composited with 2D lip-sync; a 2D rig is the fallback
- **A new score** — 70 BPM in 3/4, E minor, six voices (string pad, cello, felt piano, double bass, brush, heartbeat) with General MIDI soundfont beds; a new motif ("the Summons") on every chapter card
- Free toolchain only: Edge TTS (word boundaries → frame-accurate timeline), node-canvas, ffmpeg, Cycles

---

## Render the film

```bash
npm install
node tools/render.mjs --voice                 # TTS (cached in ./voice-cache) + the full film with audio → film.mp4
node tools/render.mjs --use-voice --from 0 --to 12 --out preview/opening.mp4   # a few seconds, with audio
node tools/render.mjs --audio-only --out mix.wav                              # the mix alone
```

`--voice` fetches each sentence from Edge TTS once (3 workers, bounded retries), writes `voice-cache/<chapter>-<beat>-<sentence>.mp3` + a `.json` sidecar (`durationMs`, word boundaries). `tools/frame-dump.mjs --voice` and `tools/render.mjs --use-voice` build the timeline from those sidecars; without them the deterministic word-duration estimate is used.

Render speed on 2 cores ≈ 4 fps → about 2.5 h for the full film. Use `--from/--to` to chunk it, `--preset veryfast --crf 20` for drafts.

## Look at single frames first

```bash
npm run sheet          # one frame per scene type → preview/sheet-*.png, collision guard on
node tools/frame-dump.mjs --scene durationDemo --frac 0.7 --out f.png
node tools/frame-dump.mjs --voice --at 77400 --out card.png
node tools/list-beats.cjs
```

## Assets

| Asset | Where | Rebuild |
|---|---|---|
| 3D presenter loops (9 × 24 frames + `meta.json` anchors) | `public/loops3d/` | `npm run loops` (headless Blender 4.5, Cycles CPU, 32 samples) |
| Soundfont beds (8 moods × 4 variants, 24 kHz) + MIDI | `public/beds/` | `npm run beds` (downloads GeneralUser GS once into `.bed-build/`, not committed) |
| Fonts (OFL): Cormorant Garamond, IBM Plex Sans/Mono | `public/fonts/` | static instances made with fonttools |
| Thumbnails A/B/C | `public/thumbnails/` | `npm run thumbs` |

Missing beds or loops fall back silently to the DSP voices / the 2D rig, so a fresh clone renders identically in structure.

## Engine map (`src/lib/engine/`)

- `theme.ts` — palette, type floors, `paper()`, `card()`, `chip()`, `seal()`, `stamp()`, the room
- `effects.ts`, `stage.ts`, `particles.ts` — camera state, depth, grain, vignette, rays, § wipe, page turn
- `counsel3d.ts` / `counsel2d.ts` — the presenter: loop selection, placement, viseme from the active word
- `charts.ts` — headline, panels, ledger rows, bars, gauges, arrows, source tags
- `textfx.ts` — karaoke transcript strip, chapter docket card, watermark, progress rail
- `scenes-*.ts` — 37 scene types (presenter, statement, documents, data A/B); `scenes.ts` registers them
- `script-data.ts` — the script as data: 51 beats with verbatim VO, scene props, citations, packaging copy
- `timeline.ts` / `director.ts` — the frame-accurate timeline and the per-frame direction (camera moves, cuts, veils, captions)
- `score.ts` / `audio.ts` / `beds.ts` — the score as data, the pure-JS mixer, the bed loader
- `thumbnail.ts` — three poster concepts

## The studio page

`npm run dev` opens the browser studio (voice, timeline, mix, frame scrubber, full MP4 export, YouTube packaging). `npm run typecheck` is the guard; `npm run build` must pass before a push.

## Regenerate everything from the script

1. Edit `src/lib/engine/script-data.ts` (VO verbatim, `[SRC]` citations in each beat's source line).
2. `rm -rf voice-cache && node tools/render.mjs --voice`
3. `npm run sheet` → fix collisions → `node tools/render.mjs --voice`

## Credits & licences

Fonts are SIL Open Font License (licence files in `public/fonts/`). GeneralUser GS is used only offline to render the committed bed WAVs and is not redistributed here. Edge TTS voices are used under Microsoft's terms; the voice cache is not committed.
