# ④ Design — frames, sound, captions

Read `docs/frames.md` first (the frame file contract), and look at the five frames in `examples/hello/` once.

## Order

1. **Poster and hook (cut 1) first.** Write `compositions/frames/01-….html` so that frame 0 is the finished poster (title + hook over the key visual, smallest text ≥ 110 px), the subject moves from 0 s, the keyword moment lands on its time from `timing.mjs --show`, and the screen changes around 3 s. Then:
   ```bash
   node pipeline/audio.mjs <p> && node pipeline/captions.mjs <p> && node pipeline/assemble.mjs <p>
   node pipeline/check.mjs <p> --sheet        # stills 0–3.5 s, works while the other cuts are still placeholders
   ```
   Open `output/review/sheet.jpg`. Judge the poster cold, as if you'd never seen the script: what is it about? why watch? what will it show? Is anything empty? Fix cut 1 until all four answers are good. Only then do the rest.
2. **The other cuts.** One frame per cut. For each: the subject is on screen at the cut's first frame; it moves before its keyword; on the keyword it changes; the result holds long enough to read. Vary the layouts — the same composition every cut reads as a template.
3. **Sound.** For every visual event (arrival, landing, impact, swap, reveal, transition) add a cue in `cuts.json` `sfx`, preferably on a word (`"word": "…"`). `node pipeline/audio.mjs --list` shows the library. Rules: a cue never covers the keyword itself (put long whooshes before it, hits on it); effects sit about as loud as the voice, not louder (`volume` 0.4–0.8); the same sound over and over gets dull — vary. Music is picked from `"mood"`; `--bgm <id>` or `"bgm"` chooses a specific track.
4. **Assemble and check.**
   ```bash
   node pipeline/build.mjs <p> --from audio      # audio → captions → assemble → check (with the still sheet)
   ```

## Judging the sheet (do it, every time)

`output/review/sheet.jpg` holds 0–3 s and the start / middle / end of every cut, left to right.

- Frame 0 is a poster; the hook text is the biggest; no empty area.
- Every cut shows what its line is about — not a generic background.
- Nothing important is cut off at the edges or hidden under the captions (y 1330–1500).
- Text is readable at phone size (≥ 40 px for anything that matters; labels ≥ 30 px).
- No two cuts in a row look the same.

Expected on every video (not your doing): `outside_safe_zone` for `#el-captions` (the caption band sits below the platforms' clear area by choice — `docs/safe-zones.md`) and `timeline_track_too_dense` for `captions.html`. The cut-1 poster size check reads the source only — confirm the size on the sheet.

`hyperframes check` warnings: read each one. `outside_safe_zone` for a full-screen photo or an entrance from off-screen is fine; for a number or a sentence it is not. `content_overlap` and `contrast` on text that matters — fix. `line_unread` — hold the text longer or shorten it.

Placeholders: `assemble.mjs` creates a labelled placeholder for any cut without a frame; `check.mjs` refuses to pass while one remains.

Update README "Status": stage ⑤ next.
