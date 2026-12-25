---
name: video
description: Make a short vertical video (Shorts / Reels / TikTok) from a topic, a link, notes or images — research, script, voice, motion graphics, captions, sound, MP4 and upload copy, with no editing app. Use for "make a video about …", "/video", "$video", "영상 만들어줘", "shorts about …", continuing a project by number, or fixing a made video. Not for setting up the repo (that is /setup).
---

# Make a video

One request runs **① → ⑥ without stopping**: research, plan, voice, design, render, upload copy. Report what you did at the end. Stop and ask only when:

1. a fact the video depends on can't be confirmed from a trustworthy source,
2. the only usable picture or sound needs a licence you don't have (nothing CC0, public domain or the user's own works),
3. there is a choice with no sensible default (e.g. a project on the same topic already exists — fix it or make a new one?).

Everything else (music, colours, layout, which photo) you decide, and say what you decided in the report. "Stop", "script only", "just the plan" from the user always win.

`node pipeline/doctor.mjs` must pass first — if it doesn't, run the `/setup` skill. Commands run from the repo root; a project is named by its number (`3`, `003`) or folder name.

## The first three seconds — the most important rule

Viewers decide in the first seconds. The opening carries the strongest moment of the whole video and gets the most design, motion and sound. If it is weak, the video is not done, however good the rest is.

| Moment | What must be true |
|---|---|
| **0.0 s — the poster** | One still frame already shows the **topic title**, the **hook** (biggest text) and the **key visual** filling the screen. Seen alone, muted, small, it says what the video is about and why to watch. **The thing the hook points at is in the picture** — "this beep", "this gate", the loss, the comparison is visible as an object or as a mark drawn on it (arrow, circle, strike, dotted outline, two things side by side), not only named in the text. Those two pieces of text and nothing else: no caption, chip or explanation yet. Text sits on the picture — no band or panel behind it. Smallest text ≥ 110 px. |
| **0–1 s — first movement** | The subject that was on screen at 0.0 moves at once (comes closer, slides, falls, opens). The poster text does **not** move in this second and nothing is added to it (the captions may begin). |
| **~2 s — the keyword** | The first line is a **throw, not a question**: situation + what happens if you don't know (or what you get) + "this". Its keyword is heard (or, with no narration, shown) by ~2 s, and at that moment the subject visibly changes, the caption highlights it and a sound hits. |
| **~3 s — change, answer withheld** | The stakes are visible, the answer is not. Around 3 s the screen changes, and the next sentence starts paying the answer — not background, history or a definition. |

**The throw.** "Ride a bus in a new city? Miss this beep, and you haven't paid." "Renting your first flat? Check this before you sign." "Still editing shorts on a timeline? This one never touched an editor." A short situational question in front is fine; the sentence ends as a statement. Vary the sentence shape from video to video. Use only real consequences from your facts — no invented risk, no fake deadline.

**What makes an opening hold:** a situation, not an explanation · the relation (who, what, what's wrong) readable in the first frame · a visible tension — too big, too close, about to fall, the wrong one · every line in the picture leading the eye to one point · a prop that hints at what happens next.

**Rejected openings:** empty background, fade-in, logo or greeting first · the subject arriving late · a photo of the general topic (a street, a dish, a building) with a headline stacked on it · a big number and nothing else · a title made only of a category name, with the reason to watch small · a subject shrunk to make room for the title · tiny grids, static info boards, word-by-word title reveals · a first line that is a question · a hook that answers itself in the first 3 s · the same screen still at 4 s.

`node pipeline/check.mjs` fails a first line ending in "?", and warns when the keyword comes after 3 s (aim for ~2 s), when cut 1 runs past 4.5 s, or when frame 0's source has no text ≥ 110 px. It also writes `poster.jpg` and `poster-notext.jpg` for the cold read (④, step 1). `output/review/hook-sheet.jpg` (from `review.mjs`) shows 0–3 s every 0.25 s — judge the four rows on it.

## Quality for the rest of the video

- **One message, paid in full.** The body pays what the hook promised: the **answer**, the **why**, the **action** and the **condition** — each in a cut you can name (README "Concept and payoff"), or "none" with a reason. Cut what pays nothing.
- **Length = the payoff.** As long as the four need and no longer. No seconds target — and don't shorten a video by dropping the why or the condition.
- **One creative device per video:** `<fact> → <the thing that shows it>`, seen at 0 s, varied in the body, returned to at the end (② plan, step 2). A video whose cuts share no device is a slideshow.
- **The picture is the stage; a device on it explains.** A photo, clip or drawn scene fills the screen, and the explanation is something that *acts*: a button presses itself, a receipt prints out, a gauge lights up, a route draws itself, a screen changes state. It may be big, and the stage behind it may be dimmed or blurred. A picture where only a headline and a chip change is a static board.
- **Show the thing, then what happens to it.** Cause → action → result, in that order. A value changes *after* the action that changes it, and only the part that changes changes.
- **Every key word gets a picture change, a caption highlight and a sound at the same moment.** A cut whose screen doesn't change while its point is being said is a slide, not a video.
- **A still photo must have something moving inside it** — steam, water, light, a door, a layer coming forward. Zooming or sliding the whole photo is not motion (`docs/frames.md` "Photos").
- **Numbers arrive finished.** Show the spoken value on its word; no counting up from 0. The unit and label change on the same beat.
- **Read-time.** Text starts on the *first* word of its phrase, not the last. Once the last text of a cut has landed nothing else changes until it has been read: ≥ 0.5 s + 0.3 s per word. If the cut is too short, add `hold`.
- **The end pays off.** The last cut lands the answer or the action, brings back the device, then holds a beat (`"hold": 0.6`). No "like and subscribe" padding.
- **Passing checks is not the same as being good.** Judge the stills and the MP4 with your eyes. "It looks computer-made" by itself is not a finding — name the visible defect (a cut-off edge, a wrong label, a frozen screen).

## Steps

| Step | Read | Do | Commands |
|---|---|---|---|
| ① research | `stages/1-research.md` | facts with sources into the project README | `node pipeline/new.mjs <slug> "Title"` |
| ② plan | `stages/2-plan.md` | hook, concept, payoff, script, cuts.json, pictures | `photos.mjs` · `images.mjs` |
| ③ voice | `stages/3-voice.md` | synthesize (if there is a voice), time every cut and word | `voice.mjs` · `timing.mjs` (or `build.mjs`) |
| ④ design | `stages/4-design.md` + `docs/frames.md` | frames, sound, captions, assembly | `audio.mjs` · `captions.mjs` · `assemble.mjs` · `check.mjs` |
| ⑤ render | `stages/5-render.md` | MP4, look, listen, fix | `render.mjs` · `review.mjs` (or `build.mjs --from render`) |
| ⑥ publish | `stages/6-publish.md` → the `review` skill | upload copy | `publish.md` · `publish-check.mjs` |

`node pipeline/build.mjs <p>` runs voice → timing → audio → captions → assemble → check in one command (`--render` adds render + review; `--from <step>` restarts at a step) and prints the one command to re-run when a step fails. Use it whenever you would run those steps in a row.

Read only the stage file you are in. Project state lives in the project's `README.md` ("Status" at the top) — update it at each stage so another session can continue.

## Assets — choose by what looks best

| Path | When |
|---|---|
| Code (HTML/CSS/SVG + GSAP) | the devices that explain; numbers, charts, diagrams, typography, shapes that change, icons (`resources/icons/`) |
| Real photos | real places, buildings, machines, products, food, vehicles, documents — `node pipeline/photos.mjs <p> search "<thing>"` (CC0/public domain), or the user's own photos (`images.mjs <p> --as <name> --from <file> --kind own`) |
| Generated pictures | scenes no photo shows, when `studio.json` `images.provider` is set — `node pipeline/images.mjs <p> --as <name> --prompt "…"`; for a real subject attach real photos with `--ref` and compare the result with them. Not set? Work without it; don't ask the user to pay for one |
| Clips | MP4s the user gives you, in `hyperframes/assets/clips/` — a moving stage beats a still one where people or vehicles act |

- **Real things are shown as they really are.** A place, building, machine or product is its actual photo — recolour, crop or cut it out, but never redraw it or change what it has. A name goes only on a picture that really is that thing. Drawn interfaces and devices keep the real layout, labels and buttons; don't invent a function. No usable photo? Change the scene so the thing isn't needed on screen, or ask the user for one.
- **Tickets, cards, receipts, IDs** are drawn like the real thing with obviously made-up personal values — never a real person's.
- Only use material that needs **no on-screen credit**: CC0, public domain, the user's own, pictures generated for this video, or the CC0 library in `resources/`. A picture from an ordinary web search is someone else's. Record every file's licence and source in the README "Assets and sources" table (`photos.mjs`, `images.mjs` and `audio.mjs` do it for you). Never put credits or watermarks on screen. A brand's own logo stays exactly as it is.
- Don't show a picture larger than its pixels (`images.mjs` says how each one fits; a full-screen background may go up to 1.25×, without zooming in).

## Languages

`studio.json` (or one video's `cuts.json` `"settings"`) decides three things:

| Setting | Means | You write |
|---|---|---|
| `language` | the spoken language — the script `say` is written **directly** in it (never translated into it). With `voice.provider: "none"` it is the on-screen text language | `say` |
| `captions.language` (`""` = same) | main caption line. Same as `language` → word by word from `say`. Different → subtitles | `sub` per cut, in that language |
| `captions.second` (`""` = off) | a smaller second caption line in another language | `sub` per cut, in that language |

A subtitle (`sub`) is not a word-for-word copy: write it as a good subtitle writer would — natural in its language, shorter than the line, the same facts and the same keyword (`subKeywords` highlights it). No narration (`voice.provider: "none"`): each cut's `say` is shown as captions and the cut lasts as long as it takes to read; music and effects carry the sound, so give every visual event an effect.

One video in another language without changing `studio.json`: `"settings": {"language": "ko", "captions": {"second": "en"}}` in its `cuts.json`. A paid voice and the picture generator are the exceptions: they are switched on in `studio.json` only, so a video someone shares can't spend the user's money.

## Technical contract

- Vertical 1080×1920, 60 fps (`studio.json`), HyperFrames HTML → MP4. Same time = same picture (no randomness, no clocks).
- `cuts.json` holds each cut's `start`/`dur`, set by the voice or the reading time; never type durations by hand — change the line or `hold`, then re-run `timing.mjs`.
- Captions are burned in (`captions.mjs`), not a separate file — an `.srt` is also delivered for platforms that want one.
- Music: CC0 library, picked by `cuts.json` `"mood"`; effects: CC0 library (`node pipeline/audio.mjs --list`). Levels are measured against the voice by `audio.mjs`, not typed.

## Fix requests — all at once

When the user (or your own review) finds problems: list **all** of them first, ask "how many cuts have this same problem?" for each, fix every instance, then re-run from the earliest affected step and render **once**. Don't render after each small fix. Keep three kinds apart: a defect (fix it), an improvement you can justify (fix it in the same pass), a matter of taste (leave it, or offer it). Re-synthesize voice only for lines whose text changed (`voice.mjs` does this by itself — unchanged lines are reused).

## Working with other agents

If your tool can start sub-agents, use them for two things only: **fresh eyes** (the cold reads in ② and ④ and the review in ⑤ — someone who has not seen your reasoning) and **several frames at once** after cut 1 is locked. Give a frame worker: the goal of the cut and what must be readable at its end · `docs/frames.md` · the line, its word times (`timing.mjs --show`) and the facts and values that may not change · stills of the neighbouring cuts' last and first moment · which files it owns. Leave *how* open: the plan's device is the floor, not the ceiling, and the first version is a draft it should look at and improve. Ask it to report contradictions instead of guessing. A fix order says what the frame shows now, what it must show, and what must stay as it is.

No sub-agents? Do the same reads yourself: open only the picture, and answer before you look at the script again.

## Report at the end

The MP4 path, the `.srt` and `cover.jpg`, `publish.md`; what you decided (voice, music, photos, generated pictures); what you checked yourself (sheets, transcript) and what you could not (you can't hear — say "sound not listened to by a human"); what the user still has to do (watch it, upload it).
