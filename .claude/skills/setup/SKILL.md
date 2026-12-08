---
name: setup
description: Set this repository up on a new computer — ask the user which caption and narration languages they want, how they want voice, images and clips (or take the free defaults), install what that needs, check it, and render the example video as proof. Use for "set this up", "install", "get started", "세팅해줘", "설치해줘", the first message in a fresh clone, or when doctor.mjs reports a problem.
---

# Setup

Goal: the user ends this conversation with a working pipeline and a rendered example MP4. Ask the four questions below, in one message, and treat silence, "default", "whatever", "you choose", "기본으로" as **the default**. Never ask for API keys in chat.

## 1. Look first

```bash
node pipeline/doctor.mjs
```

If everything is ✓ and `studio.json` already holds the user's choices, skip to step 4.

## 2. Ask (one message, with the defaults stated)

Use your tool's question feature if it has one (Claude Code: AskUserQuestion — the four questions in one call, default first and marked "(Recommended)"); otherwise ask all four in one plain message with the defaults written next to each, and take the defaults for anything not answered.

1. **Caption language** — the burned-in subtitles. Default **English**. Options: Korean · two lines (e.g. Korean on top, English underneath — "Other" lets them name the pair) · any other language.
2. **Narration** — default **none: videos are made right away with music, sound effects and word-by-word on-screen text — nothing extra to install**. Options: Kokoro (free, runs on this computer, no account; installs a Python package and a ~340 MB model) · ElevenLabs (paid, best quality, many languages incl. Korean, needs an API key) · macOS `say` (free, robotic, Mac only, has a Korean voice).
3. **Narration language** — default **same as the captions**. Options: English · Korean · another language. Ignored when there is no narration.
4. **Extra picture sources** (multi-select; none selected = default **code-drawn graphics + free CC0/public-domain photos, stills get camera motion**): Codex CLI image generation with a ChatGPT plan · OpenAI Images API (paid, key) · Gemini API image models (key from Google AI Studio) · my own video clips (MP4s they will drop in).

Also note, without asking: output is vertical 1080×1920 at 60 fps; `--fps 30` halves render time if they say speed matters more.

## 3. Apply

Turn the answers into flags:

| Answers | Flags |
|---|---|
| all defaults | `--defaults` (English on-screen text and captions, no narration, no image generator, no clips) |
| captions X, narration language same | `--language X --captions same` (captions follow the voice word by word) |
| captions X, narration language Y ≠ X | `--language Y --captions X` (the script is written and spoken in Y; each cut also gets a subtitle `sub` in X) |
| two lines A (top) + B (under) | `--language <narration language, default A> --captions A --captions2 B` (if A is the narration language the top line is word by word; the second line comes from `sub`) |
| no narration (default), captions X | `--voice none --language X` (each cut's line is on-screen text, timed by reading length) |
| Kokoro, captions X | `--voice kokoro --language X` |
| Kokoro + a language it lacks (Korean) | say so in one line, then use `--voice say` on macOS (Korean voice Yuna) or `--voice elevenlabs`, or no narration — pick `say` on a Mac if they don't answer |
| Codex / OpenAI / Gemini images · own clips | `--images codex` / `--images openai` / `--images gemini` · `--clips files` |

```bash
node pipeline/setup.mjs --defaults                                                  # English, no narration — nothing to install
node pipeline/setup.mjs --voice kokoro                                              # English with the free Kokoro voice
node pipeline/setup.mjs --language ko --voice say                                   # Korean narration (Yuna) + Korean captions, free on a Mac
node pipeline/setup.mjs --language en --captions ko                                 # English narration, Korean subtitles
node pipeline/setup.mjs --language en --captions same --captions2 ko                # English word-by-word captions + a Korean second line
node pipeline/setup.mjs --language ko --voice none                                  # no narration, Korean on-screen text
node pipeline/setup.mjs --voice elevenlabs --narrator <voice_id> --language ko      # paid voice, Korean
node pipeline/setup.mjs --images codex --clips files                                # extra picture sources
```

`setup.mjs` writes `studio.json`, downloads GSAP into `vendor/`, warms the pinned HyperFrames CLI, and for Kokoro builds `.venv` (needs Python 3.10+ or `uv`; a few minutes) and tests the voice. It ends by running `doctor.mjs`.

**Sandboxed agents** (Codex by default): if `setup.mjs` fails with `ENOTFOUND`, `ENOTCACHED`, `EPERM`, `Operation not permitted` or a network error, stop and tell the user to restart the agent with network access and permission to write outside the folder (Codex: `codex --sandbox danger-full-access`), then run setup again. Don't try to work around the sandbox.

**Keys** (ElevenLabs, OpenAI, Gemini): tell the user to run `cp .env.example .env.local` and paste the key into `.env.local` themselves; then run `node pipeline/doctor.mjs` again. Do not read the key back, print `.env.local`, or ask them to paste it into the conversation. **Codex**: they run `npm install -g @openai/codex` and `codex login` themselves (it opens a browser).

Missing tools — say exactly what to install and stop until it's there:
- Node 22+ (https://nodejs.org) · ffmpeg (`brew install ffmpeg` / `sudo apt install ffmpeg`) · Python 3.10+ or uv for Kokoro (`brew install uv` / https://docs.astral.sh/uv/).
- Windows: use WSL (Ubuntu) — the scripts expect a Unix shell and `.venv/bin/python`.

## 4. Prove it — render the example

```bash
node pipeline/new.mjs hello --from examples/hello      # prints the new folder and its number <n>, e.g. projects/001-hello
node pipeline/build.mjs <n> --render                  # voice → timing → audio → captions → assemble → check → render → review
```

If an earlier `NNN-hello` already rendered fine and nothing changed since, you may show that MP4 instead of making another.

With the defaults the first run downloads only the renderer and a headless Chrome (~200 MB); with a voice, also its model (Kokoro ~340 MB) and a Whisper model for word timing (~490 MB) — tell the user before it starts. The example then takes about a minute.

Open `projects/<n>-hello/output/review/sheet.jpg` and look at it, then report:
- the MP4 path (`projects/<n>-hello/output/hello-v1.mp4`) and that they should watch it with sound,
- what was set (caption language(s) · narration language and voice, or no narration · images · clips),
- anything that failed and the exact command that failed,
- how to start: "Ask me to make a video about <topic>" (the `/video` skill).

The example is in English and works with or without narration (its motion follows the words). If they chose another language, still render it as the proof of setup (it shows the English example with their settings where they apply) — or skip the voice by saying so — and tell them their own videos will use their languages. 
