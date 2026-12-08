# ② Plan — hook, script, cuts, pictures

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

Poster: the hook text is the biggest text; the title names the topic; the key visual fills the screen and already shows the stakes (and a hint of what the video will show). Plan the poster from the most striking moment of the whole video — the opening should be the strongest image, not the weakest.

## 2. Write the script in the video's language

- Write `say` directly in the spoken language (`studio.json` `language`, or this video's `settings`). **Never translate** a script from another language — translated lines are the clearest sign of a machine-made video.
- Captions in another language, or a second caption line: add `sub` to every cut with a line — a natural, shortened subtitle in that language with the same facts and keyword (`SKILL.md` "Languages").
- No narration (`voice.provider: "none"`): `say` becomes on-screen text — keep each line short enough to read in a few seconds.
- Plain, friendly, specific. Short sentences. One idea per sentence. Numbers only when they help; say units out loud the way people do.
- Cut 1 = the throw (plus at most a few words). Cut 2's first sentence starts the answer — the reason or the thing itself, not background or history.
- Each later cut: one step of cause → action → result. The end delivers the answer or the action and stops.
- Read it aloud in your head at speed. Anything you'd stumble on, rewrite.

## 3. cuts.json

```json
{
  "title": "…", "mood": "upbeat",
  "hook": { … },
  "cuts": [
    { "id": "01-hook", "say": "…", "keywords": ["beep"], "visual": "what the screen shows and what changes on the keyword",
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
| `visual` | your plan for the frame: subject, what it does, what changes on the keyword |
| `sfx` | sound cues: `{"sound": "<library id>", "at": <s from cut start> }` or `{"sound": "…", "word": "<spoken word>", "offset": -0.03}`; `volume` 0–1 |
| `hold` | extra seconds after the line (reading time, a beat at the end) |
| `settings` | (top level, optional) overrides `studio.json` for this video — e.g. `{"language": "ko", "captions": {"second": "en"}}` |
| `mood` | music mood: `upbeat`, `calm`, `tension`, `playful`, `serious`, `emotional`, `lofi`, `tech`… — or `"bgm": "<track id>"`, or `"bgm": "none"` |

Cut length is never typed — the voice decides it in ③.

## 4. Pictures (decide per cut, mix freely)

Go cut by cut: what is the subject, and which path shows it best? (`SKILL.md` "Assets".)

```bash
node pipeline/photos.mjs <p> search "city bus card reader"        # CC0 / public domain only → output/refs/<query>/sheet.jpg
node pipeline/photos.mjs <p> adopt city-bus-card-reader/03 --as reader
node pipeline/images.mjs <p> --as street --prompt "…" [--ref hyperframes/assets/images/reader.jpg]   # only if an image provider is set
```

- Look at the photo sheet before adopting: is it really the thing in the script, in the right place and era? Wrong-looking "real" photos break trust faster than a clean graphic.
- A photo that fills the screen must be at least 1080×1920 worth of pixels after cropping; otherwise use it smaller (a card, a cut-out) or find another.
- Prompts for generated images: describe what a camera sees — subject, setting, light, time of day, lens, framing — and say "no text" unless you quote exact lettering. Avoid "ultra-detailed, 8k, masterpiece, cinematic" — they produce the glossy AI look.
- Generate the poster's key visual first; it sets the look for the rest.
- With `clips.provider = "files"`, note in `visual` which cuts use which clip.

Update README "Status": stage ③ next. Then go straight on — don't wait for approval.
