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
| A voice is optional | voice.provider "none" is the default; Kokoro, macOS say or ElevenLabs can read the lines | studio.json | yes |
| Every shape is code | frames are HTML/CSS/SVG + GSAP; no images or clips | hyperframes/compositions/frames/ | yes |

## Hook — first 3 seconds
- Throw: Still editing shorts on a timeline? This one never touched an editor.
- Keyword: never
- Poster title: NO TIMELINE
- Poster hook: NEVER EDITED
- Key visual: a full-screen editing timeline of coloured clips; a playhead already crossing it
- Payoff: cuts 02–04 show the three steps that replaced the editor

## Assets and sources
No photos, generated images or clips. Music and sound effects come from the CC0 library in resources/ — `audio.mjs` adds their rows below.

| File | What | Licence | Source |
|---|---|---|---|

## Notes
