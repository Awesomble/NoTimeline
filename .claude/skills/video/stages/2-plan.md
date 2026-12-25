# ② Plan — hook, concept, script, cuts, pictures

## 1. Choose the hook (write three, keep one)

Write three candidate throws from the facts. Each: situation + the real consequence (or gain) + "this". Pick the one whose stakes are most concrete and whose answer the body can prove. Fill README "Hook — first 3 seconds" and `cuts.json` `"hook"`:

```json
"hook": {
  "throw": "Ride a bus in a new city? Miss this beep, and you haven't paid.",
  "keyword": "beep",
  "posterTitle": "CITY BUS",
  "posterHook": "MISS THE BEEP, YOU HAVEN'T PAID",
  "keyVisual": "A card reader on a bus pole, a hand holding a card just short of it"
}
```

Plan the poster from the most striking moment of the whole video — the opening is the strongest image, not the weakest. Write these README lines before any picture:

- **What "this" is, in the picture** — the object, loss, comparison or mark that shows what the hook points at. If the answer is "the text says it", the picture isn't chosen yet. Ways to put it there: the moment just before it goes wrong · the wrong and the right one side by side · an arrow, circle, strike or dotted outline on the thing itself · something missing where it should be · the thing at an unexpected size next to something familiar.
- **Three colours** — one wide background, one for the title and subject, one accent used in a single place (the hook's key word and the mark on the subject share it).
- **First movement** — which way the subject moves in the first second, and what that already tells.

The hook text is the biggest text and names the stakes or the surprise — **not the answer** ("THE AIR STEALS BLUE" explains the red sunset before the video starts). The title names the topic. If the thing's plain name is what people search for, use that name.

## 2. Decide the concept and the payoff

Fill README "Concept and payoff" — `check.mjs` won't pass without it.

- **Concept** — one line, `<the fact> → <the thing that shows it>`. One device for the whole video, visible at 0 s, varied in the body, returned to at the end. Ways to find one: a stand-in (the fee is a coin the gate swallows) · push the physics, never the value · demonstrate it live on screen · put two things side by side that nobody puts side by side · start from the result and go back · show what happens without it · let the thing itself do the explaining (the receipt prints the story). If your line describes a layout ("title, then three icons"), it isn't a concept.
- **Answer · Why · Action · Condition** — name the cut that pays each (`02-why`, `04-tap`), or `none — <reason>`. A missing "why" or "condition" is the usual cause of a video that feels thin; more words on the same point is not a fix.

## 3. Write the script in the video's language

- Write `say` directly in the spoken language (`studio.json` `language`, or this video's `settings`). **Never translate** a script from another language — translated lines are the clearest sign of a machine-made video.
- Captions in another language, or a second caption line: add `sub` to every cut with a line — a natural, shortened subtitle in that language with the same facts and keyword (`SKILL.md` "Languages").
- No narration (`voice.provider: "none"`): `say` becomes on-screen text — keep each line short enough to read in a few seconds.
- Plain, friendly, specific. Short sentences. One idea per sentence. Numbers only when they help; say units out loud the way people do.
- Cut 1 = the throw (plus at most a few words). Cut 2's first sentence starts the answer — the reason or the thing itself, not background or history.
- Each later cut: one step of cause → action → result. The end delivers the answer or the action and stops.
- Say the thing's everyday name — the one people type into a search box (`research.mjs suggest`) — once in the script and once on screen, early.
- **Cold read.** Give only the lines (no facts, no plan) to someone who hasn't seen your reasoning — a sub-agent if you have one. Ask: what is it about, what will I do differently, which line did you have to read twice, which sounds like an advert or a machine? Rewrite those lines before ③.

## 4. cuts.json

```json
{
  "title": "…", "mood": "upbeat",
  "hook": { … },
  "cuts": [
    { "id": "01-hook", "say": "…", "keywords": ["beep"], "visual": "the reader flashes red and the card bounces off → NOT PAID is read",
      "sfx": [ {"sound": "whoosh-quick", "at": 0.1}, {"sound": "impact-punch", "word": "beep"} ] },
    { "id": "02-why", "say": "…", "keywords": ["…"], "visual": "…", "sfx": [] },
    { "id": "06-end", "say": "…", "keywords": ["…"], "visual": "…", "hold": 0.6, "sfx": [] }
  ]
}
```

| Field | Meaning |
|---|---|
| `id` | `NN-word`, lowercase — also the frame file name |
| `say` | the spoken line. Two speakers in one cut: `"turns": [{"speaker":"narrator","say":"…"},{"speaker":"second","say":"…"}]` (speakers are `studio.json` `voice.cast` names) |
| `speaker` | which cast voice says `say` (default `narrator`) |
| `sub` / `subKeywords` | the line as a subtitle in the caption language when it differs from the spoken one, or for the second caption line; the highlighted word(s) in it |
| `keywords` | words (or phrases) the captions highlight — the word each cut is about |
| `visual` | your plan for the frame, written as **what acts → what the viewer reads from it**: "the receipt prints line by line → the fee is the third line". "Photo of a bus with a title" is not a plan |
| `sfx` | sound cues: `{"sound": "<library id>", "at": <s from cut start> }` or `{"sound": "…", "word": "<spoken word>", "offset": -0.03}`; `"level"` in dB makes one cue quieter or louder than its measured level (−6 = clearly quieter) |
| `hold` | extra seconds after the line (reading time, a beat at the end) |
| `settings` | (top level, optional) overrides `studio.json` for this video — e.g. `{"language": "ko", "captions": {"second": "en"}}` |
| `mood` | music mood (don't repeat the last video's track): `upbeat`, `calm`, `tension`, `playful`, `serious`, `emotional`, `lofi`, `tech`… — or `"bgm": "<track id>"`, or `"bgm": "none"` |

Cut length is never typed — the voice decides it in ③.

## 5. Pictures (decide per cut, mix freely)

Go cut by cut: what is the stage, what acts on it, and which path shows it best? (`SKILL.md` "Assets".) Neighbouring cuts of the same scene can share one stage — only the device changes. Don't return to the same crop of the same photo in several cuts.

```bash
node pipeline/photos.mjs <p> search "city bus card reader"        # CC0 / public domain only → output/refs/<query>/sheet.jpg
node pipeline/photos.mjs <p> adopt city-bus-card-reader/03 --as reader
node pipeline/images.mjs <p> --as street --from ~/Downloads/IMG_1234.HEIC --kind own      # the user's photo, or --kind ai for one they saved from an AI app
node pipeline/images.mjs <p> --as platform --prompt "…" [--ref <real photo>]              # only when studio.json has a picture generator
```

- Look at the sheet before adopting: is it really the thing in the script, in the right place and era? Wrong-looking "real" photos break trust faster than a clean graphic. For things you will draw, look at a few real photos first — count the buttons, read the labels, note which way it opens.
- Between two correct photos take the better one: good light, clean, the subject big and in action.
- A photo that fills the screen must be at least 1080×1920 worth of pixels after cropping; otherwise use it smaller (a card, a cut-out) or find another.
- For every photo cut write **what moves inside the photo** into `visual` (`docs/frames.md` "Photos"). If nothing can, choose another photo or draw the scene.
- The user's own photos come in through `images.mjs --from` (upright, sized, source written); their MP4s go in `hyperframes/assets/clips/`. Note in `visual` which cut uses which.
- Prompts for generated pictures: what a camera sees — subject, setting, light, time of day, lens, framing — and "no text" unless you quote exact lettering. "Ultra-detailed, 8k, masterpiece, cinematic" make the glossy AI look. The vertical shape is added for you. Make the one you need, look at it at full size, then make the next.
- Settle the poster's key visual first; it sets the look for the rest.

Update README "Status": stage ③ next. Then go straight on — don't wait for approval.
