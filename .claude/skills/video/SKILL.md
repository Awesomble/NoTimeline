---
name: video
description: Make a short vertical video (Shorts / Reels / TikTok) from a topic, a link, notes or images — research, script, voice, motion graphics, captions, sound, MP4 and upload copy, with no editing app. Use for "make a video about …", "/video", "$video", "영상 만들어줘", "shorts about …", continuing a project by number, or fixing a made video. Not for setting up the repo (that is /setup).
---

# Make a video

One request runs **① → ⑥ without stopping**: research, plan, voice, design, render, upload copy. Report what you did at the end. Stop and ask only when:

1. a fact the video depends on can't be confirmed from a trustworthy source,
2. the only usable picture or sound needs a licence you don't have (no CC0/public domain/own/generated option works),
3. there is a choice with no sensible default (e.g. a project on the same topic already exists — fix it or make a new one?).

Everything else (voice, music, colours, layout, which photo) you decide, and say what you decided in the report. "Stop", "script only", "just the plan" from the user always win.

`node pipeline/doctor.mjs` must pass first — if it doesn't, run the `/setup` skill. Commands run from the repo root; a project is named by its number (`3`, `003`) or folder name.

## The first three seconds — the most important rule

Viewers decide in the first seconds. The opening carries the strongest moment of the whole video and gets the most design, motion and sound.

| Moment | What must be true |
|---|---|
| **0.0 s — the poster** | One still frame already shows the **topic title**, the **hook** (biggest text) and the **key visual** filling the screen. Seen alone, muted, small, it says what the video is about and why to watch. Text sits on the picture — no solid band or panel behind the text. Smallest text ≥ 110 px. |
| **0–1 s — first movement** | The subject that was on screen at 0.0 moves at once (comes closer, slides, falls, opens). The text does **not** move or appear in this second. |
| **~2 s — the keyword** | The first line is a **throw, not a question**: situation + what happens if you don't know (or what you get) + "this". Its keyword is heard (or, with no narration, shown) by ~2 s, and at that moment the subject visibly changes, the caption highlights it and a sound hits. |
| **~3 s — change, answer withheld** | The stakes are visible, the answer is not. Around 3 s the screen changes; the next sentence starts paying the answer. |

**The throw.** "Ride a bus in a new city? Miss this beep, and you haven't paid." "Renting your first flat? Check this before you sign." "Still editing shorts on a timeline? This one never touched an editor." A short situational question in front is fine; the sentence ends as a statement. Use only real consequences from your facts — no invented risk, no fake deadline.

**Rejected openings:** empty background, fade-in, logo or greeting first · the subject arriving late · a big number and nothing else · a title made only of a category name, with the reason to watch small · tiny grids, static info boards, word-by-word title reveals · a first line that is a question · a hook that answers itself in the first 3 s · the same screen still at 4 s.

`node pipeline/check.mjs` fails a first line ending in "?", and warns when the keyword comes after 3 s (aim for ~2 s), when cut 1 runs past 4.5 s, or when frame 0's source has no text ≥ 110 px. `output/review/hook-sheet.jpg` (from `review.mjs`) shows 0–3 s every 0.25 s — judge the four rows on it.

## Quality for the rest of the video

- **One message.** Every cut moves the viewer toward the answer the hook promised. Cut what doesn't.
- **Show the thing, then what happens to it.** Big subjects, bold colour fields, short labels and values. Cause → action → result, in that order. A value changes *after* the action that changes it.
- **Every key word gets a picture change, a caption highlight and a sound at the same moment.** A cut whose screen doesn't change while its point is being said is a slide, not a video.
- **No static boards.** Text-only cards, small icon grids and bullet lists read as a presentation. If you need a list, reveal one item per spoken item, each as a thing that arrives.
- **Read-time.** Whatever the viewer must read stays ≥ 0.5 s + 0.3 s per word.
- **The end pays off.** The last cut lands the answer or the action, then holds a beat (`"hold": 0.6`). No "like and subscribe" padding.
- **Length = the story.** As long as the hook's answer needs and no longer. No seconds target.
- **Passing checks is not the same as being good.** Judge the stills and the MP4 with your eyes.

## Steps

| Step | Read | Do | Commands |
|---|---|---|---|
| ① research | `stages/1-research.md` | facts with sources into the project README | `node pipeline/new.mjs <slug> "Title"` |
| ② plan | `stages/2-plan.md` | hook, script, cuts.json, visuals, assets | `photos.mjs` · `images.mjs` |
| ③ voice | `stages/3-voice.md` | synthesize, time every cut and word | `voice.mjs` · `timing.mjs` (or `build.mjs`) |
| ④ design | `stages/4-design.md` + `docs/frames.md` | frames, sound, captions, assembly | `audio.mjs` · `captions.mjs` · `assemble.mjs` · `check.mjs` |
| ⑤ render | `stages/5-render.md` | MP4, look, listen, fix | `render.mjs` · `review.mjs` (or `build.mjs --from render`) |

`node pipeline/build.mjs <p>` runs voice → timing → audio → captions → assemble → check in one command (`--render` adds render + review; `--from <step>` restarts at a step) and prints the one command to re-run when a step fails. Use it whenever you would run those steps in a row.
| ⑥ publish | `stages/6-publish.md` → the `review` skill | upload copy | `publish.md` · `publish-check.mjs` |

Read only the stage file you are in. Project state lives in the project's `README.md` ("Status" at the top) — update it at each stage so another session can continue.

## Assets — choose by what looks best

| Path | When |
|---|---|
| Code (HTML/CSS/SVG + GSAP) | numbers, charts, diagrams, typography, shapes that change, icons (`resources/icons/`) |
| Real photos | real places, products, food, vehicles, documents — `node pipeline/photos.mjs <p> search "<thing>"` (CC0/public domain), or the user's own photos |
| Generated images | scenes no free photo shows, when `studio.json` has an image provider (Codex, OpenAI or Gemini) — `node pipeline/images.mjs`; for real things, attach real photos as `--ref` and compare the result with them |
| Clips | only with `clips.provider = "files"` — the user's MP4s in `assets/clips/` |

Only use material that needs **no on-screen credit**: CC0, public domain, the user's own, generated, or the CC0 library in `resources/`. Record every file's licence and source in the README "Assets and sources" table (the scripts do this for photos and generated images). Never put credits or watermarks on screen.

## Languages

`studio.json` (or one video's `cuts.json` `"settings"`) decides three things:

| Setting | Means | You write |
|---|---|---|
| `language` | the spoken language — the script `say` is written **directly** in it (never translated into it). With `voice.provider: "none"` it is the on-screen text language | `say` |
| `captions.language` (`""` = same) | main caption line. Same as `language` → word by word from `say`. Different → subtitles | `sub` per cut, in that language |
| `captions.second` (`""` = off) | a smaller second caption line in another language | `sub` per cut, in that language |

A subtitle (`sub`) is not a word-for-word copy: write it as a good subtitle writer would — natural in its language, shorter than the line, the same facts and the same keyword (`subKeywords` highlights it). No narration (`voice.provider: "none"`): each cut's `say` is shown as captions and the cut lasts as long as it takes to read; music and effects carry the sound, so give every visual event an effect.

One video in another language without changing `studio.json`: `"settings": {"language": "ko", "captions": {"second": "en"}}` in its `cuts.json`.

## Technical contract

- Vertical 1080×1920, 60 fps (`studio.json`), HyperFrames HTML → MP4. Same time = same picture (no randomness, no clocks).
- Timing comes from the voice: `cuts.json` holds each cut's `start`/`dur`; never type durations by hand — change the line or `hold`, then re-run `timing.mjs`.
- Captions are burned in (`captions.mjs`), not a separate file — an `.srt` is also delivered for platforms that want one.
- Music: CC0 library, picked by `cuts.json` `"mood"`; effects: CC0 library (`node pipeline/audio.mjs --list`).

## Fix requests — all at once

When the user (or your own review) finds problems: list **all** of them first, ask "how many cuts have this same problem?" for each, fix every instance, then re-run from the earliest affected step and render **once**. Don't render after each small fix. Re-synthesize voice only for lines whose text changed (`voice.mjs` does this by itself — unchanged lines are reused).

## Report at the end

The MP4 path, the `.srt` and `cover.jpg`, `publish.md`; what you decided (voice, music, photos, generated images); what you checked yourself (sheets, transcript) and what you could not (you can't hear — say "sound not listened to by a human"); what the user still has to do (watch it, upload it).
