# ⑤ Render, look, fix

```bash
node pipeline/render.mjs <p>          # quick check → output/<slug>-vN.mp4 + .srt + cover.jpg → verifies size, fps, audio, length
node pipeline/review.mjs <p>          # stills from the MP4: hook-sheet · final-sheet (every cut) · seam-sheet (around each cut) · detail-sheet (1:1 crops)
```

`--draft` renders fast at low quality for checking motion; never deliver a draft.

## Look at the MP4, not the source

1. **hook-sheet.jpg** — the four rows of the first three seconds:
   - 0.0: poster complete (title, hook biggest, key visual filling the screen, the thing the hook points at visible)?
   - 0–1 s: the subject moves, the text does not?
   - keyword moment: the subject changes, the caption highlights, (a sound plays)?
   - ~3 s: the screen has changed, the answer not yet given?
2. **final-sheet.jpg** — each cut shows its point; something acts on every stage; photo cuts differ inside the photo from start to end; nothing cut off or covered; captions readable; the promise is paid and the ending lands.
3. **seam-sheet.jpg** — the last and first frame of neighbouring cuts, in pairs: no empty first frame, no flash of background, no jump in brightness inside one scene, nothing that was on screen appearing twice.
4. **detail-sheet.jpg** — 1:1 pixels from the middle of each cut: blur from an enlarged photo, ragged cut-out edges, text touching its box.
5. **Sound** — you can't hear. Use what you can measure: `render.mjs` fails a near-silent file; with narration, transcribe the MP4 to confirm the words are all there and in order (skip this when there is no voice):
   ```bash
   ffmpeg -v error -y -i projects/<p>/output/<file>.mp4 -ar 16000 -ac 1 /tmp/check.wav
   npx -y hyperframes@<version in studio.json> transcribe /tmp/check.wav --dir /tmp/check-tr --json > /dev/null
   node -e "console.log(require('/tmp/check-tr/transcript.json').map(w => w.text).join(' '))"   # compare with the script
   ```
   Then tell the user plainly that a human still needs to listen (music level, effect timing).
6. **Fresh eyes.** If you can start a sub-agent, give it the sheets, the script and the README facts — not your opinion — and ask for: defects (with the time), changes that would make it clearer or stronger, and what it could not check. What nobody checked stays "not verified" in the report.

## Fixing

Collect every problem first (yours and the user's), group them by kind (defect · improvement · taste — `SKILL.md` "Fix requests"), check every cut for each kind, fix them all, re-run from the earliest step affected, render once. The version number goes up by itself (`-v2`, `-v3`); keep old versions until the user picks one.

| Changed | Re-run from |
|---|---|
| a spoken line | `voice.mjs` → `timing.mjs` → `audio.mjs` → `captions.mjs` → `assemble.mjs` → `render.mjs` |
| `hold` | `timing.mjs` → `audio.mjs` → `captions.mjs` → `assemble.mjs` → `render.mjs` (every later cut moves) |
| `keywords` | `captions.mjs` → `assemble.mjs` → `render.mjs` |
| sound cues, mood | `audio.mjs` → `assemble.mjs` → `render.mjs` |
| a frame | `assemble.mjs` (sets the frame's length again) → `check.mjs` → `render.mjs` |

In one command: `node pipeline/build.mjs <p> --from <first step> --render`.

Update README "Status": delivered file name, then stage ⑥.
