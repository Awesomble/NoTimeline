# Writing frames

A **frame** is one cut's picture and motion: `projects/<p>/hyperframes/compositions/frames/<cut id>.html`.
`pipeline/assemble.mjs` places every frame on the timeline at its cut's start, keeps its length equal to the cut's length, and adds the voice, music, effects and captions around it. You write the frames; the pipeline does the wiring.

The five frames in `examples/hello/` are worked examples of everything below.

## The shape of a frame file

```html
<template>
<style>
#f03{position:absolute;inset:0;width:1080px;height:1920px;overflow:hidden}
#f03-bg{position:absolute;inset:0;background:var(--bg)}          /* fill a child, never the root */
#f03-title{position:absolute;left:120px;top:400px;width:760px;font-size:140px;color:var(--accent)}
</style>
<div id="f03" data-composition-id="03-why" data-start="0" data-duration="4.2" data-width="1080" data-height="1920">
  <div id="f03-bg"></div>
  <div id="f03-title" class="t-head">WHY?</div>
</div>
<script>(()=>{
  const at = (w, n) => window.__at('03-why', w, n), D = window.__dur('03-why');   // word times and cut length, injected by assemble.mjs
  const tl = gsap.timeline({paused:true});
  tl.fromTo('#f03-title', {opacity:0, scale:1.6}, {opacity:1, scale:1, duration:0.18, ease:'power4.in'}, at('why') - 0.06);  // slams on the word "why"
  tl.set({}, {}, D);                                     // the timeline covers the whole cut
  window.__timelines = window.__timelines || {};
  window.__timelines["03-why"] = tl;                     // key = data-composition-id = the cut id
})();</script>
</template>
```

Rules that make or break a render:

| Rule | Why |
|---|---|
| Everything — `<style>`, markup, `<script>` — inside `<template>` | only the template's contents are loaded |
| Root: `data-composition-id` = cut id, then `data-start="0"`, `data-duration`, `data-width`, `data-height` | `assemble.mjs` rewrites `data-duration` when the timing changes; keep the attribute order |
| Register exactly one paused timeline at `window.__timelines["<cut id>"]` | the renderer seeks it frame by frame |
| Times inside a frame start at 0 = the cut's start. Anchor motion on words: `at('never')` (the 2nd one: `at('never', 2)`), and the end on `D` | `assemble.mjs` injects `window.__at(cut, word, nth)` and `window.__dur(cut)`; when a line, the voice or the reading pace changes, the motion follows by itself. `check.mjs` fails an `at('…')` the cut never says. `timing.mjs --show` lists the words |
| Prefix every id with the frame (`#f03-…`) | ids must be unique across the whole video — duplicates render blank |
| Put the background on a full-bleed child, not on the root | a root background can render black |
| No `Math.random`, `Date.now`, timers, `requestAnimationFrame`, network calls, `repeat:-1` | the same time must always give the same picture; use fixed arrays and finite repeats |
| Don't give an element a CSS `transform` and also tween it | set the start state in `fromTo` instead (`lint` rejects the conflict) |
| Several tweens on one property: start with `fromTo`, follow with `to` | the first tween fixes the starting value. A **second** `fromTo` on the same element applies its from-values at load time and overwrites the first — give it `immediateRender:false`, or use `to` |
| Something that appears later must be hidden from 0: set its start state with `fromTo` (from-values render at load), not with `to` | a `to` tween leaves the element in its CSS state — visible — until the tween starts; stray dots and rings showing at 0 s come from this |
| Intentional layering or off-canvas motion: put the readable element above (`z-index`) and mark it `data-layout-allow-occlusion` / `data-layout-allow-overflow` | `hyperframes check` samples moments; a shape passing behind a glyph or an entrance from off-screen can be flagged as an error at one timing and not another — mark only what you checked on the sheet |
| Move with transforms: `x`, `y`, `scale`, `rotation`, plus `opacity` | tweening `left`/`top`/`width`/`height` fails lint (`gsap_non_transform_motion`) and renders slower |
| Never tween `display`/`visibility`; use `opacity` | the framework owns visibility |
| No `<br>` in text — use block `<span>`s; transformed elements are blocks with a size | line breaks and inline transforms measure wrong |
| Fonts: the root's `Inter` (or `Pretendard` for Korean), or files you add to `hyperframes/fonts/` | system fonts differ between computers |
| Media: `<img src="assets/images/…">`, `<video src="assets/clips/…" muted playsinline class="clip" data-start="0" data-duration="…" data-track-index="0">` | the framework seeks video itself; clip sound is never used |

Brand variables and type roles come from `index.html` (written from `studio.json`): `var(--bg) --ink --accent --accent2 --alert --muted` and the classes `.t-poster .t-head .t-body .t-num .t-label`.

## Choreography: the word is the cue

1. Run `node pipeline/timing.mjs <p> --show`. Each line's key word has a time (spoken, or — with no narration — when it is shown).
2. The thing the word names **changes at that time** (`at('word')`, never a typed number) — it lands, splits, fills, swaps, counts, stamps. Put the tween's peak on the word (start a fast `power4.in` slam ~0.06 s before it).
3. Give the same moment a sound (`cuts.json` → `"sfx": [{"sound": "impact-punch", "word": "never"}]`) and a caption highlight (`"keywords": ["never"]`).
4. Before the word, the subject is already on screen and already moving a little (a drift, a breathing scale, a playhead). A cut never starts empty: whatever the cut is about is visible at its first frame.
5. Hold the result long enough to read: about 0.5 s + 0.3 s per word on screen (`hyperframes check` reports `line_unread` when a line leaves too soon).

Good motion is cause → reaction → result, in that order, pointing at one place. A value changes after the action that changes it, never before.

## Photos, generated images and clips in a frame

- Full-screen photo: an `<img>` with `position:absolute; inset:0; width:100%; height:100%; object-fit:cover`, moved slowly (`scale 1 → 1.08`, a small `x` drift) so the still is never frozen. Keep the photo's display size ≤ its pixel size (a 1080×1920 frame needs a photo at least that big; zooming a small photo blurs it).
- Cut-out objects (transparent PNG) can fly, land and stack like any element.
- Clips (`clips.provider = "files"`): put MP4s in `hyperframes/assets/clips/`, one `<video>` per frame as in the table above; set `data-media-start` to choose where in the clip to begin and `data-playback-rate` to slow it down.

## Placement

Key text and numbers inside **x 120–888 · y 288–1248** (clear on TikTok, Reels and Shorts — `docs/safe-zones.md`). Below y 840 keep them left of x 780 (TikTok's buttons). Captions own y 1330–1500. Backgrounds, photos and motion may use the whole 1080×1920 and cross the edges.

## Check

`node pipeline/check.mjs <p>` runs `hyperframes lint` + `check` and writes `output/review/sheet.jpg`. Read every `error`; read `warning`s and decide (an intentional fly-in from off-screen is fine; a number under the captions is not).
