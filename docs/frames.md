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
| Never tween `display`/`visibility`/`autoAlpha`; use `opacity` | the framework owns visibility (on a `.clip` element it is a lint error and stops the render) |
| No `<br>` in text — use block `<span>`s; transformed elements are blocks with a size | line breaks and inline transforms measure wrong |
| Fonts: the root's `Inter` (or `Pretendard` for Korean), or files you add to `hyperframes/fonts/` | system fonts differ between computers |
| Media: `<img src="assets/images/…">`, `<video id="f03-clip" src="assets/clips/…" muted playsinline class="clip" data-start="0" data-duration="…" data-track-index="0">`, written in the markup — never added by a script | the framework finds media before scripts run and seeks video itself; clip sound is never used |

Brand variables and type roles come from `index.html` (written from `studio.json`): `var(--bg) --ink --accent --accent2 --alert --muted` and the classes `.t-poster .t-head .t-body .t-num .t-label`.

**Text in a box** (a chip, a button, a stamp, a label): use the class `t-box`. It trims the empty space a font keeps above and below its letters, so the four gaps around the *drawn letters* come out equal; plain `padding` leaves the text sitting low. Lowercase words with tails (g, y, p) and Korean look slightly different — check them on the sheet.

## Choreography: the word is the cue

1. Run `node pipeline/timing.mjs <p> --show`. Each line's key word has a time (spoken, or — with no narration — when it is shown).
2. The thing the word names **changes at that time** (`at('word')`, never a typed number) — it lands, splits, fills, swaps, counts, stamps. Put the tween's peak on the word (start a fast `power4.in` slam ~0.06 s before it).
3. Give the same moment a sound (`cuts.json` → `"sfx": [{"sound": "impact-punch", "word": "never"}]`) and a caption highlight (`"keywords": ["never"]`).
4. Before the word, the subject is already on screen and already moving a little (water, steam, a playhead, a sway). A cut never starts empty: whatever the cut is about is visible at its first frame.
5. Hold the result long enough to read: about 0.5 s + 0.3 s per word on screen (`hyperframes check` reports `line_unread` when a line leaves too soon).

Good motion is cause → reaction → result, in that order, pointing at one place. A value changes after the action that changes it, never before.

- **The device acts by itself.** A button goes down, *then* the screen lights; the slot opens, *then* the receipt comes out. Don't animate hand cut-outs — the object moves alone.
- **Numbers arrive finished** on their word — no counting up from 0. When a value changes, only the digits that differ change, with the unit and label on the same beat.
- **A headline starts on the first word of its phrase.** After the last text has landed, nothing else changes until it is read.
- **Things move the way they face.** A vehicle, animal or person travels along the line it points at in the picture; its shadow and speed lines follow the same line. A cut-out whose edge was cropped by the photo must run off the screen on that side — never float with a cut edge.

## Photos

A photo that only grows or slides is a frozen picture on a moving camera. **Something inside it moves for the whole cut.** Start with what the line is about and combine:

- **Depth** — a second copy of the same photo, clipped to the foreground (`clip-path`) or a cut-out PNG, moving a different amount from the back. Keep the shift small enough that the same object behind doesn't peek out.
- **Surface and air** — water, steam, rain, dust, light, a reflection, only where it is in the photo.
- **Parts** — a door, lid, button, needle or display lifted onto its own layer and moved the way the real one moves. No function it doesn't have.
- **Light and lines attached to the object** — an outline drawing itself around it, a highlight passing over it. These support the other three; alone they make a static board.

Water, and in the same way flags, foliage, heat haze — bend just that region of the photo with noise that travels:

```html
<img class="f02-photo" src="assets/images/river.jpg" alt="">
<svg width="0" height="0" style="position:absolute"><filter id="f02-wave" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.01 0.04" numOctaves="1" seed="4"/>
  <feOffset id="f02-flow" dx="0" dy="0" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="24" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
<div id="f02-water"><img class="f02-photo" src="assets/images/river.jpg" alt=""></div>
```
```css
.f02-photo{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover}
#f02-water{position:absolute;inset:0;clip-path:polygon(0 50%,100% 50%,100% 80%,0 78%);filter:url(#f02-wave)}   /* only the water */
```
```js
tl.fromTo('#f02-flow', {attr:{dx:0, dy:0}}, {attr:{dx:-50, dy:140}, duration:D, ease:'none'}, 0);   // the way the water runs
```

`scale` is how far the pixels move, `baseFrequency` how fine the waves are (across, down). Too fine or too strong and the water looks like wavy glass: look at a 1:1 crop, then lower one of them. Keep the `dx`/`dy` travel under 20 % of the frame (the filter's margin), and buildings, boats and lettering outside the region. A copy of what stands in front (trees, railing, a boat), clipped along its outline, goes on top so the water ends behind it; clip any light you add to the same region.

Anything drawn onto an object in the photo — a ring, a glow, a patch — takes its position from the object's real pixels. Shifted by a little, the viewer sees two of it: check at 1:1.

- The photo's own shape, lettering and colour stay as they are. Display size ≤ pixel size — a full screen needs 1080×1920 of real pixels, and zooming a small photo blurs it.
- When a device or text leads, dim or blur the photo behind it; put the shade only where the text sits.
- **Judge it on the sheet:** put the cut's start, middle and end side by side and say what changed inside the photo.

## Clips

MP4s you were given go in `hyperframes/assets/clips/`, one `<video>` per frame as in the table above.

- The clip runs from the cut's first frame to its last: `data-duration` is how long it is *visible* (the cut's length), not the file's length. Shorter, and the background shows through; longer than the footage, and it freezes on the last picture.
- `data-media-start` chooses where in the clip to begin — skip the still beginning and use the part where the action happens. Two neighbouring cuts on one take: the second starts at the first one's `data-media-start` + its `data-duration` × its playback rate.
- `data-playback-rate` slows it down. Walking, vehicles and hands stay at 1 — people know their speed. Below 0.3 any clip turns into a slide show.
- Don't enlarge a sharp clip or add a camera move on top of it. Blurred or dimmed as a background, it can be any size.
- 30 or 60 fps clips play evenly at 60 fps; 24 fps judders a little.
- A clip in which nothing moves counts as a photo.

## Placement

Key text and numbers inside **x 120–888 · y 288–1248** (clear on TikTok, Reels and Shorts — `docs/safe-zones.md`). Below y 840 keep them left of x 780 (TikTok's buttons). Captions own y 1330–1500 (1310–1520 with a second line). Backgrounds, photos and motion may use the whole 1080×1920 and cross the edges.

## Check

`node pipeline/check.mjs <p>` runs `hyperframes lint` + `check` and writes `output/review/sheet.jpg`. Read every `error`; read `warning`s and decide (an intentional fly-in from off-screen is fine; a number under the captions is not).
