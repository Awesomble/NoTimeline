# No timeline — example video

A 20-second vertical video about this repository itself. It is the smoke test: if it renders, the setup works.
Every frame in `hyperframes/compositions/frames/` is hand-written HTML + GSAP — read them as worked examples of the frame contract (docs/frames.md). Their motion is tied to words (`at('never')`), so it lines up with or without narration.

## Status
- Stage: example — frames written, ready to build
- Next: node pipeline/new.mjs hello --from examples/hello, then node pipeline/build.mjs <its number> --render

## Brief
Show a creator that a short can be made from a few lines of text, with no editing app.

## Facts (every on-screen claim needs a row)
| Claim | Value / condition | Source (primary first) | Checked |
|---|---|---|---|
| Made without an editing app | HTML compositions rendered to MP4 by HyperFrames | this repository (pipeline/render.mjs) | yes |
| Each line sets its own timing | with narration: the spoken length; without: reading time — plus lead-in, tail and hold | pipeline/timing.mjs | yes |
| A voice is optional | voice.provider "none" is the default; Kokoro or a paid voice can read the lines | studio.json | yes |
| Every shape is code | frames are HTML/CSS/SVG + GSAP; no images or clips | hyperframes/compositions/frames/ | yes |

## Hook — first 3 seconds
- Throw: Still editing shorts on a timeline? This one never touched an editor.
- Keyword: never
- Poster title: NO TIMELINE
- Poster hook: NEVER EDITED
- Key visual: a full-screen editing timeline of coloured clips; a playhead already crossing it
- What "this" is, and where it shows in the key visual: the video itself, made without the timeline that fills the screen — the timeline is what falls apart
- Three colours (background · title and subject · one accent, used in one place): near-black · cream hook over coloured clips · yellow for the title and the caption highlight
- First movement (0–1 s, the subject, not the text): the playhead sweeps right while the rows of clips drift left
- Cold read of frame 0 (④, step 1): picture: an editing timeline falling apart, clips tumbling off their tracks · with the text: making a video with no editing software (the first version showed an intact timeline and read as the opposite of the title — the loose clips fixed it)

## Concept and payoff
- Concept: a short can be made with no editor → an editing timeline that falls apart and is rebuilt by lines of text (0 s: the full timeline · body: one line becomes five blocks · end: five empty lines waiting for the viewer)
- Answer: 02-script (five lines of text), 04-code (the shapes are code)
- Why: 03-voice (the line sets the timing, so there is nothing to drag)
- Action: 05-end (write five lines, ask your AI)
- Condition: none — nothing to buy or sign up for

## Cards
Five cards: the promise, then one card per step of how it was made, then what to do. No engagement card — nothing here is a real choice.
Card hook: 5 LINES, 1 VIDEO

| # | job | label | biggest text (h1) | subject / picture |
|---|---|---|---|---|
| 1 | the reason to swipe | No editing app | 5 LINES, 1 VIDEO | a small note with five lines next to a large glowing video |
| 2 | re-hook, first answer | — | PLAIN LINES (with a big 5) | the script file itself |
| 3 | one point | Timing | EACH LINE SETS ITS OWN LENGTH | a voice wave |
| 4 | one point | Motion | EVERY SHAPE IS CODE | brackets and loose shapes |
| 5 | the reason to save | How to start | YOUR TURN | the four steps |

## Assets and sources
No photos or clips. Music and sound effects come from the CC0 library in resources/ — `audio.mjs` adds their rows below.

| File | What | Licence | Source |
|---|---|---|---|

## Notes
