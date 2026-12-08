# ⑤ Render, look, fix

```bash
node pipeline/render.mjs <p>          # quick check → output/<slug>-vN.mp4 + .srt + cover.jpg → verifies size, fps, audio, length
node pipeline/review.mjs <p>          # stills from the MP4: hook-sheet.jpg (0–3 s every 0.25 s) and final-sheet.jpg (every cut)
```

`--draft` renders fast at low quality for checking motion; never deliver a draft.

## Look at the MP4, not the source

1. **hook-sheet.jpg** — the four rows of the first three seconds:
   - 0.0: poster complete (title, hook biggest, key visual filling the screen)?
   - 0–1 s: the subject moves, the text does not?
   - keyword moment: the subject changes, the caption highlights, (a sound plays)?
   - ~3 s: the screen has changed, the answer not yet given?
2. **final-sheet.jpg** — each cut shows its point; nothing cut off or covered; captions readable; the ending lands.
3. **Sound** — you can't hear. Use what you can measure: `render.mjs` fails a near-silent file; transcribe the MP4 to confirm the words are all there and in order:
   ```bash
   ffmpeg -v error -y -i projects/<p>/output/<file>.mp4 -ar 16000 -ac 1 /tmp/check.wav
   npx -y hyperframes@<version in studio.json> transcribe /tmp/check.wav --dir /tmp/check-tr --json > /dev/null
   node -e "console.log(require('/tmp/check-tr/transcript.json').map(w => w.text).join(' '))"   # compare with the script
   ```
   Then tell the user plainly that a human still needs to listen (music level, effect timing).

## Fixing

Collect every problem first (yours and the user's), group them by kind, check every cut for each kind, fix them all, re-run from the earliest step affected, render once. The version number goes up by itself (`-v2`, `-v3`); keep old versions until the user picks one.

| Changed | Re-run from |
|---|---|
| a spoken line | `voice.mjs` → `timing.mjs` → `audio.mjs` → `captions.mjs` → `assemble.mjs` → `render.mjs` |
| `hold`, `keywords` | `timing.mjs` (hold) / `captions.mjs` (keywords) → `assemble.mjs` → `render.mjs` |
| sound cues, mood | `audio.mjs` → `assemble.mjs` → `render.mjs` |
| a frame | `check.mjs` → `render.mjs` |

Update README "Status": delivered file name, then stage ⑥.
