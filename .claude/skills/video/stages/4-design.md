# ④ Design — frames, sound, captions

Read `docs/frames.md` first (the frame file contract), and look at the five frames in `examples/hello/` once.

## Order

1. **Poster and hook (cut 1) first.** Before building, sketch two or three *different ideas* for the poster — a different picture or a different way to show "this", not the title moved around — and keep the strongest. Avoid the layout of your last few videos. Then write `compositions/frames/01-….html` so that frame 0 is the finished poster, the subject moves from 0 s, the keyword moment lands on its time from `timing.mjs --show`, and the screen changes around 3 s:
   ```bash
   node pipeline/audio.mjs <p> && node pipeline/captions.mjs <p> && node pipeline/assemble.mjs <p>
   node pipeline/check.mjs <p> --sheet        # stills 0–3.5 s + poster.jpg + poster-notext.jpg; works while the other cuts are still placeholders
   ```
   **Cold read.** Show only `output/review/poster-notext.jpg` (the same frame with its text removed) to someone who hasn't seen the script — a sub-agent with nothing but the image, if you have one: *what is this picture about, and what is about to happen?* Then `poster.jpg`: *what is the topic, what will the video show, what looks empty or odd?* Write the answers on the README line "Cold read of frame 0" as they came, ending with `picture: <what the picture alone said>`.
   - The picture alone says the topic or the stakes → go on.
   - It says nothing, or the opposite of the script → change the **picture** (another subject, a mark on the thing, a comparison), not the wording. `check.mjs` stops on `picture: none`.
   - The subject got small to make room for the title → make the subject big again and find the title a calmer spot on the picture.
2. **The other cuts.** One frame per cut. The stage fills the screen; the device in the plan's `visual` acts on it. For each: the subject is on screen at the cut's first frame; it moves before its keyword; on the keyword it changes; the result holds long enough to read. Look at each frame at its start, middle and end, and improve it once before moving on — the first version is a draft. Vary the layouts: the same composition every cut reads as a template.
3. **Sound.** Every visual event the viewer can see (arrival, landing, impact, swap, reveal) gets a cue in `cuts.json` `sfx`, preferably on a word (`"word": "…"`). `node pipeline/audio.mjs --list` shows the library.
   - Pick by what the thing is made of and how it moves: a card slaps, paper slides, a stamp thuds, a number ticks. Not a whoosh on every cut change.
   - Short sounds. A long tail runs over the next words; a long whoosh goes *before* the keyword and the hit goes *on* it.
   - The same sound over and over gets dull — vary, also from your last video.
   - Levels are measured: `audio.mjs` puts each effect at the voice's level and the music 17 LU below it. If one cue should step back, give it `"level": -6`; don't tune by guessing volumes. A cue marked `!` in its output will not be heard — move it a little or swap it.
   - Music comes from `"mood"`; `--bgm <id>` or `"bgm"` chooses a track. Don't use the same track as your last videos.
4. **Assemble and check.**
   ```bash
   node pipeline/build.mjs <p> --from audio      # audio → captions → assemble → check (with the still sheet)
   ```

## Judging the sheet (do it, every time)

`output/review/sheet.jpg` holds 0–3 s and the start / middle / end of every cut, left to right.

- Frame 0 is a poster: the hook text is the biggest, the thing it points at is in the picture, no empty area.
- Every cut shows what its line is about — not a generic background — and something on it acts. Cover the text with your hand: does the picture still say something?
- Photo cuts: compare start, middle and end. Name in one word what changed *inside* the photo. If the word is "bigger" or "shifted", it isn't moving yet (`docs/frames.md` "Photos").
- The concept's device is there at the start, in the body and at the end.
- Values: the number, its unit and its label belong to the same moment; no half-changed price.
- Nothing important is cut off at the edges or hidden under the captions (y 1330–1500; 1310–1520 with a second line). Text inside a box has the same space on all four sides.
- Text is readable at phone size (≥ 40 px for anything that matters; labels ≥ 30 px).
- No two cuts in a row look the same, and no cut re-opens a photo crop you already used.

Expected on every video (not your doing): `outside_safe_zone` for `#el-captions` (the caption band sits below the platforms' clear area by choice — `docs/safe-zones.md`) `timeline_track_too_dense` for `captions.html`, and `duplicate_media_discovery_risk` when a photo cut uses copies of the same photo as layers. The cut-1 poster size check reads the source only — confirm the size on the sheet.

`hyperframes check` warnings: read each one. `outside_safe_zone` for a full-screen photo or an entrance from off-screen is fine; for a number or a sentence it is not. `content_overlap` and `contrast` on text that matters — fix. `line_unread` — hold the text longer or shorten it.

Placeholders: `assemble.mjs` creates a labelled placeholder for any cut without a frame; `check.mjs` refuses to pass while one remains.

Update README "Status": stage ⑤ next.
