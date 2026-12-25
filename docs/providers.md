# Voice, languages, pictures and sound

## What you can switch on, and what it costs

Nothing below is needed. With the defaults everything is free, with no account and no key. Switch on one thing at a time, when a video misses it.

| Switch on | What your video gets | Money | What you do |
|---|---|---|---|
| **nothing** (default) | graphics and motion drawn in code, free photos, word-by-word text, music, sound effects | **free** | — |
| your own photo or clip | the real thing, filmed by you | **free** | give the file to your AI, or `images.mjs <p> --as <name> --from <file> --kind own` |
| a voice on your computer (Kokoro) | narration in English and seven more languages — not Korean | **free** | `setup.mjs --voice kokoro` — one download, no account |
| pictures you make in the ChatGPT or Gemini app | any picture you can describe | **inside the plan you have** | make it there, save it, bring it in with `--from <file> --kind ai` |
| pictures your AI makes through Codex | the same, without leaving the video | **inside a ChatGPT plan** (not the Free plan); a picture uses up the plan's Codex allowance 3–5 times faster than a normal turn | install Codex, `codex login`, `setup.mjs --images codex` |
| an ElevenLabs or Typecast voice | a more natural voice, more languages | **you pay for what you use**: by the character, from a monthly plan | a key and a voice — "Paid services" below |
| Gemini or OpenAI pictures | pictures without a ChatGPT plan | **you pay for what you use**: about $0.04–0.05 a picture | a key — "Paid services" below |

**A free plan's voice can't go in a video that earns money.** ElevenLabs and Typecast both allow commercial use only from a paid plan (Typecast's free plan also asks for credit). Kokoro has no such limit. The voices built into macOS (`say`) are for trying things out only: Apple's macOS licence allows them for personal, non-commercial projects and rules out sharing the result publicly.

`studio.json` holds your choices. `node pipeline/setup.mjs` writes it; `node pipeline/doctor.mjs` checks it.

## Paid services: a key, a file, a voice

An API key is like a payment card on file: whoever has it can order in your name. So it lives in one file on your computer, `.env.local`, which git ignores. Never paste it into a chat, a video or GitHub. The scripts send a key only to the service it belongs to, never print it, and don't pass it to the other programs they start. The same goes for a key you set in the shell. A video's own settings can't switch a paid service on; only `studio.json` can.

1. Choose the service: `node pipeline/setup.mjs --voice elevenlabs` (or `--voice typecast`, `--images gemini`, `--images openai`). It makes `.env.local` and says where to get the key.
2. Make the key on their site and paste it in `.env.local`, right after the `=` sign. On a Mac, `open -e .env.local` opens the file.
3. For a voice, choose one: `node pipeline/voice.mjs --voices typecast --find female` lists names and ids for free, and you can listen on their site. Then `node pipeline/setup.mjs --voice typecast --narrator <voice id>`. Or tell your AI the voice's name and let it do this step.

After that `/video <topic>` makes the narration by itself. A finished line is kept and never bought twice; only a line whose words, voice or model changed is sent again.

| Service | Key name in `.env.local` | Price (their pages, 2026-12-25 — look again before you buy) |
|---|---|---|
| ElevenLabs | `ELEVENLABS_API_KEY` — https://elevenlabs.io/app/api/api-keys | $0.04–0.08 per 1,000 characters depending on the model; commercial use from Starter, $6 a month — https://elevenlabs.io/pricing/api |
| Typecast | `TYPECAST_API_KEY` — https://studio.typecast.ai/developers/api | commercial use from Lite, $15 a month with 200,000 credits. The API has its own plan: a Typecast website plan doesn't include it — https://typecast.ai/pricing/api/ |
| Gemini API | `GEMINI_API_KEY` — https://aistudio.google.com/apikey | about $0.05 per 2K picture, no free pictures — https://ai.google.dev/gemini-api/docs/pricing |
| OpenAI API | `OPENAI_API_KEY` — https://platform.openai.com/api-keys | about $0.04 per 1024×1536 picture at `high`, a little more at this size; OpenAI may ask you to verify your account first — https://developers.openai.com/api/docs/guides/image-generation |

A one-minute script is roughly 1,000 characters.

## Voice — `voice.provider`

| Provider | Cost | Languages | Setup | Status |
|---|---|---|---|---|
| `kokoro` | free, runs on your computer | English (US/UK), Spanish, French, Hindi, Italian, Japanese, Portuguese, Mandarin — **no Korean** | `setup` creates `.venv` with `kokoro-onnx` (Python 3.10+ or `uv`); the model (~340 MB) downloads on first use | tested |
| `say` | free, macOS only | whatever voices macOS has (System Settings → Accessibility → Spoken Content), including Korean ("Yuna") | nothing | tested. **Drafts only** — Apple's macOS licence (section 2F, https://www.apple.com/legal/sla/) limits these voices to personal, non-commercial use and forbids public sharing, so don't upload a video that uses one |
| `elevenlabs` | paid, by the character | 29 languages incl. Korean with the default model (`voice.elevenlabs.model`: `eleven_multilingual_v2`) | key + voice id | written from the official API docs; not run with a real key |
| `typecast` | paid, by the character | 35+ languages incl. Korean (`voice.typecast.model`: `ssfm-v30`; `ssfm-v31` is newer, but only with a voice that lists it). `voice.typecast.emotion`: normal, happy, sad, angry, whisper, toneup, tonedown | key + voice id | tested 2026-12-25 with a real key: one line, `ssfm-v30` |
| `none` (default) | — | — | nothing | tested: no narration; each line is on-screen text timed by reading length, with music and effects |

## Languages

`language` is the spoken language (or the on-screen language with no narration). `captions.language` ("" = same) and `captions.second` ("" = off) choose the caption lines; a caption language different from the spoken one uses each cut's `sub` text. Set them with `setup.mjs --language <code> --captions same|<code> --captions2 none|<code>`, or per video in `cuts.json` `"settings"`. Fonts: Inter (Latin) and Pretendard (Korean) are bundled; Japanese and Chinese need an OFL font added (`resources/fonts/README.md`). Word timing uses Whisper `small.en` for English and the multilingual `small` model (another ~460 MB download) for other languages.

`voice.cast` maps speaker names to voices: `{"narrator": "af_heart", "second": "am_michael"}`. A cut with `"speaker": "second"` uses the second voice; a cut with `"turns": [{"speaker": "narrator", "say": "…"}, {"speaker": "second", "say": "…"}]` is a two-person exchange. Kokoro voice ids: `af_heart af_nova af_sky am_adam am_michael bf_emma bf_isabella bm_george` (English) — full list: `npx hyperframes tts --list` and https://github.com/thewh1teagle/kokoro-onnx.

`voice.speed` is the synthesis speed; `voice.tempo` speeds the finished line up without changing pitch (1.1 by default — shorts read better a little fast).

## Pictures

| Source | How |
|---|---|
| Code | graphics, charts, interfaces and the icon set (`resources/icons/`), drawn in the frame |
| Free photos | `node pipeline/photos.mjs <p> search "<thing>"` — CC0 and public domain from Openverse and Wikimedia Commons, licence recorded. Openverse allows 10 anonymous searches a day; when it is used up, Commons still answers |
| Your photos, or a picture you saved from an AI app | `node pipeline/images.mjs <p> --as street --from ~/Downloads/IMG_1234.HEIC --kind own` — turns it upright, removes its GPS data, says how it fits the vertical screen, writes its source. `--kind own` (you took or made it), `ai` (an AI made it), `free` (CC0 or public domain, with `--source <page>`) |
| Your clips | MP4s in `projects/<p>/hyperframes/assets/clips/` — filmed or licensed by you (`docs/frames.md` "Clips") |

### Picture generators — `images.provider`

`node pipeline/images.mjs <p> --as <name> --prompt "<English prompt>" [--ref <photo>]…` makes one vertical picture and writes its source row.

| `images.provider` | Uses | Status |
|---|---|---|
| `none` (default) | no generator | tested |
| `codex` | your ChatGPT plan, through the Codex CLI's own picture tool (`npm install -g @openai/codex`, then `codex login`). Pictures came out 941×1672: filling the screen enlarges them 1.15× — fine as a background, don't zoom in | tested 2026-12-25 with codex-cli 0.166 |
| `gemini` | the Gemini API (`images.gemini.model`: `gemini-nano-banana-3`, 2K) | written from the official API docs; not run with a real key |
| `openai` | the OpenAI API (`images.openai.model`: `gpt-image-2.6-flare`, 1088×1920) | written from the official API docs; not run with a real key |

Real things — a real place, product, dish, vehicle — are shown as actual photos: `photos.mjs` or your own first. Generate what no photo shows, attach real photos of the subject with `--ref` (up to 5), and compare the result with them. If a video uses AI-made pictures or clips, turn on the platform's AI-content label when you upload.

There is no button for making clips: video generators change fast. Make one in any service (or film it), put the MP4 in `assets/clips/`, and note in the README what made it.

## Sound

`audio.mjs` measures instead of guessing (`studio.json` `audio`):

| Setting | Default | Meaning |
|---|---|---|
| `voiceLufs` | −16 | target for the narration file; its few sharpest peaks are then limited to −5 dBFS so effects have room, which leaves the file near −17. On both speakers the finished MP4 measured −14.3 LUFS with the Kokoro voice |
| `bgmBelowVoice` | 17 | the music sits this many LU under the narration |
| `bgmAloneLufs` | −20 | loudness of the music when there is no narration |
| `peakDb` | −2 | effects are lowered where the mix would go above this. One that would have to drop more than 6 dB may use the room up to −0.3 instead, so that it can still be heard |

Each effect is set so its loudest moment is as loud as the voice; `"level": -6` on a cue makes that one quieter.

## Adding a voice or a picture generator

Voice: add a function to `pipeline/providers/voice.mjs` with the signature `async ({text, voice, speed, out, cfg}) => void` that writes a 48 kHz mono WAV to `out`, add it to `PROVIDERS`, teach `setup.mjs`/`doctor.mjs` its name, and add a row above. Mark it "not run" until it has made a real video. Pictures: add a branch to `pipeline/images.mjs` that writes the picture to `raw`.
