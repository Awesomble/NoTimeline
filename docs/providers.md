# Voice, image and clip providers

`studio.json` says which service does each job. `node pipeline/setup.mjs` writes it; `node pipeline/doctor.mjs` checks it. Keys live only in `.env.local` (git-ignored — copy `.env.example`). Nothing here sends your keys anywhere except the provider's own API.

## Voice — `voice.provider`

| Provider | Cost | Languages | Setup | Status |
|---|---|---|---|---|
| `kokoro` | free, runs on your computer | English (US/UK), Spanish, French, Hindi, Italian, Japanese, Portuguese, Mandarin — **no Korean** | `setup` creates `.venv` with `kokoro-onnx` (Python 3.10+ or `uv`); the model (~340 MB) downloads on first use | tested |
| `say` | free, macOS only | whatever voices macOS has (System Settings → Accessibility → Spoken Content), including Korean ("Yuna") | nothing | tested |
| `elevenlabs` | paid per character | many languages incl. Korean, voice cloning | `ELEVENLABS_API_KEY` in `.env.local`; a `voice_id` per speaker | written from the official API docs; not run here |
| `none` (default) | — | — | nothing | tested: no narration; each line is on-screen text timed by reading length, with music and effects |

## Languages

`language` is the spoken language (or the on-screen language with no narration). `captions.language` ("" = same) and `captions.second` ("" = off) choose the caption lines; a caption language different from the spoken one uses each cut's `sub` text. Set them with `setup.mjs --language <code> --captions same|<code> --captions2 none|<code>`, or per video in `cuts.json` `"settings"`. Fonts: Inter (Latin) and Pretendard (Korean) are bundled; Japanese and Chinese need an OFL font added (`resources/fonts/README.md`). Word timing uses Whisper `small.en` for English and the multilingual `small` model (another ~460 MB download) for other languages.

`voice.cast` maps speaker names to voices: `{"narrator": "af_heart", "second": "am_michael"}`. A cut with `"speaker": "second"` uses the second voice; a cut with `"turns": [{"speaker": "narrator", "say": "…"}, {"speaker": "second", "say": "…"}]` is a two-person exchange. Kokoro voice ids: `af_heart af_nova af_sky am_adam am_michael bf_emma bf_isabella bm_george` (English) — full list: `npx hyperframes tts --list` and https://github.com/thewh1teagle/kokoro-onnx.

`voice.speed` is the synthesis speed; `voice.tempo` speeds the finished line up without changing pitch (1.1 by default — shorts read better a little fast).

OpenAI's speech endpoint is not offered: its TTS models are scheduled to shut down on 2027-01-06.

## Images — `images.provider`

| Provider | Cost | Setup | Status |
|---|---|---|---|
| `none` (default) | free | — | code-drawn graphics, the icon set, and CC0/public-domain photos from `pipeline/photos.mjs` |
| `codex` | included in a ChatGPT plan | `npm install -g @openai/codex`, `codex login` | not run when this was published — run one image first; reference photos can be attached (`--ref`) |
| `openai` | paid per image | `OPENAI_API_KEY`; model in `images.openai.model` (default `gpt-image-2`, 1088×1920) | written from the official API docs; not run here |
| `gemini` | free tier / paid per image | `GEMINI_API_KEY` from Google AI Studio; model in `images.gemini.model` (default `gemini-3.1-flash-image`, 9:16, 2K); `--ref` photos are attached | written from the official API docs; not run here |

Real things — a real place, product, dish, vehicle, ticket — come from a real photo first (`photos.mjs`, or your own). Generate only what no free photo shows, and compare the result with real photos before using it.

## Clips — `clips.provider`

| Provider | What happens |
|---|---|
| `none` (default) | stills move with camera motion (slow zoom, drift, parallax) written in the frame |
| `files` | you drop MP4 clips into `projects/<p>/hyperframes/assets/clips/` (filmed, licensed, or made in any video generator) and the frame plays them |

Video generators change fast; this repo does not wire one in. If you use one, record what made each clip in the README "Assets and sources" table and turn on the platform's AI-content label when you upload.

## Adding a provider

Voice: add a function to `pipeline/providers/voice.mjs` with the signature `async ({text, voice, speed, out, cfg}) => void` that writes a 48 kHz mono WAV to `out`, add it to `PROVIDERS`, teach `setup.mjs`/`doctor.mjs` its name and key, and add a row above. Images: add a branch to `pipeline/images.mjs` that writes `hyperframes/assets/images/<name>.png`. Mark it "not run here" until it has made a real video.
