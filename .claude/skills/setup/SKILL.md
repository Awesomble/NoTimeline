---
name: setup
description: Set this repository up on a new computer — ask the user which caption and narration languages they want, whether they want a voice, and where extra pictures come from (or take the free defaults), install what that needs, check it, and render the example video as proof. Use for "set this up", "install", "get started", "세팅해줘", "설치해줘", the first message in a fresh clone, or when doctor.mjs reports a problem.
---

# Setup

Goal: the user ends this conversation with a working pipeline and a rendered example MP4. Ask the four questions below, in one message, and treat silence, "default", "defaults", "whatever", "you choose", "기본으로" as **the default** — then ask nothing more and finish. The defaults are free and need no account or key. Never ask for an API key in chat.

## 1. Look first

```bash
bash setup.sh --doctor
```

This works even when Node.js is not installed. If everything is ✓ and `studio.json` already holds the user's choices, skip to step 4. Missing Node.js or ffmpeg is not a reason to stop — step 3 installs them.

## 2. Ask (one message, with the defaults stated)

Use your tool's question feature if it has one (Claude Code: AskUserQuestion — the four questions in one call, default first and marked "(Recommended)"); otherwise ask all four in one plain message with the defaults written next to each, and take the defaults for anything not answered.

1. **Caption language** — the burned-in subtitles. Default **English**. Options: Korean · two lines (e.g. Korean on top, English underneath — "Other" lets them name the pair) · any other language.
2. **Narration** — default **none: videos are made right away with music, sound effects and word-by-word on-screen text — nothing extra to install**. Options: a free voice on this computer (Kokoro, no account; installs a Python package and a ~340 MB model — no Korean voice) · ElevenLabs (paid by the character) · Typecast (paid by the character). Say with the two paid ones: needs a key from their site, and their free plans don't allow videos that earn money.
3. **Narration language** — default **same as the captions**. Options: English · Korean · another language. Ignored when there is no narration.
4. **Extra pictures** — default **none needed: graphics drawn in code, free CC0/public-domain photos the agent finds, and any photo or MP4 clip the user hands over**. Options: Codex (inside a paid ChatGPT plan, no extra bill) · Gemini API (paid per picture, needs a key) · OpenAI API (paid per picture, needs a key).

Also note, without asking: any of this can be changed later by saying so; a picture saved from the ChatGPT or Gemini app works with every setting; output is vertical 1080×1920 at 60 fps; `--fps 30` halves render time if they say speed matters more. Research works out of the box (page reading, autocomplete, Wikipedia, your own web search); the research add-on for web/Reddit/YouTube search is installed later by the research skill when a task needs it (`bash setup.sh --research`) — or now, if the user asks.

## 3. Apply

Turn the answers into flags:

| Answers | Flags |
|---|---|
| all defaults | `--defaults` (English on-screen text and captions, no narration, no picture generator) |
| captions X, narration language same | `--language X --captions same` (captions follow the voice word by word) |
| captions X, narration language Y ≠ X | `--language Y --captions X` (the script is written and spoken in Y; each cut also gets a subtitle `sub` in X) |
| two lines A (top) + B (under) | `--language <narration language, default A> --captions A --captions2 B` (if A is the narration language the top line is word by word; the second line comes from `sub`) |
| no narration (default), captions X | `--voice none --language X` (each cut's line is on-screen text, timed by reading length) |
| Kokoro, captions X | `--voice kokoro --language X` |
| Kokoro + a language it lacks (Korean) | say so in one line: a Korean voice that may be uploaded is a paid one (ElevenLabs or Typecast); free is Korean on-screen text without narration — take that if they don't answer. `--voice say` (macOS, Yuna) only for a private draft: Apple's licence forbids publishing it |
| ElevenLabs / Typecast | `--voice elevenlabs` / `--voice typecast`, then the voice: `--narrator <voice id>` |
| Codex / Gemini / OpenAI pictures | `--images codex` / `--images gemini` / `--images openai` |

```bash
bash setup.sh --defaults                                                  # English, no narration
bash setup.sh --voice kokoro                                              # English with the free Kokoro voice
bash setup.sh --language ko --voice say                                   # private drafts only (macOS voice Yuna) — not for upload
bash setup.sh --language en --captions ko                                 # English narration, Korean subtitles
bash setup.sh --language en --captions same --captions2 ko                # English word-by-word captions + a Korean second line
bash setup.sh --language ko --voice none                                  # no narration, Korean on-screen text
bash setup.sh --voice typecast                                            # a paid voice: makes .env.local and says where the key goes
bash setup.sh --images codex                                              # pictures inside a ChatGPT plan
```

`setup.sh` first makes sure Node.js 22+ and ffmpeg exist — if not, it downloads Node.js 24 (nodejs.org) and static ffmpeg/ffprobe (Homebrew on a Mac that has it, else ffmpeg.martin-riedl.de) into `.tools/`, compares each download with the checksum its site publishes (Homebrew checks its own), and adds `.tools/bin` to PATH in the shell profile — then runs `node pipeline/setup.mjs` with the same options. No admin password is needed. **After it installed Node into `.tools/`, start every later command in this session with `export PATH="$PWD/.tools/bin:$PATH";`** (the agent's shell was started before the profile changed).

`setup.mjs` writes `studio.json`, downloads GSAP into `vendor/`, warms the pinned HyperFrames CLI, and for Kokoro builds `.venv` (uses Python 3.10+ or uv; if neither exists it installs uv into `.tools/`, which brings its own Python; a few minutes) and tests the voice. It ends by running `doctor.mjs`.

**Sandboxed agents** (Codex by default): if `setup.mjs` fails with `ENOTFOUND`, `ENOTCACHED`, `EPERM`, `Operation not permitted` or a network error, stop and tell the user to restart the agent with network access and permission to write outside the folder (Codex: `codex --sandbox danger-full-access`), then run setup again. Don't try to work around the sandbox.

**Paid services** (only if the user chose one). `setup.mjs` makes `.env.local` and its last check says, with a ✗, what is still missing:
1. *The key.* Tell the user in one or two plain sentences where to make it and which line of `.env.local` to paste it after (`open -e .env.local` opens the file on a Mac). They paste it themselves; don't read the file back, print it, or take a key in the chat. While you wait, prove the setup with the free example: add `"voice": {"provider": "none"}` to `"settings"` in the example's `cuts.json`.
2. *The voice.* `node pipeline/voice.mjs --voices typecast --find <word>` lists names and ids for free. Offer three or four that fit, with the page where they can be heard, then run `setup.mjs --voice typecast --narrator <id>`.
3. `node pipeline/doctor.mjs` until every line is ✓.

**Codex pictures**: the user runs `npm install -g @openai/codex` and `codex login` themselves (it opens a browser; sign in with ChatGPT, not with a key).

If `setup.sh` itself fails (no `curl`, no `unzip`/`xz` on Linux, no internet), say exactly which command failed and what to install (Ubuntu: `sudo apt install curl unzip xz-utils`) — that one needs the user. Windows: use WSL (Ubuntu) — the scripts expect a Unix shell.

## 4. Prove it — render the example

```bash
node pipeline/new.mjs hello --from examples/hello      # prints the new folder and its number <n>, e.g. projects/001-hello
node pipeline/build.mjs <n> --render                  # voice → timing → audio → captions → assemble → check → render → review
```

If an earlier `NNN-hello` already rendered fine and nothing changed since, you may show that MP4 instead of making another.

With the defaults the first run downloads only the renderer and a headless Chrome (~200 MB); with a voice, also its model (Kokoro ~340 MB; nothing for a paid voice, which costs a few cents for the example) and a Whisper model for word timing (~490 MB) — tell the user before it starts. The example then takes about a minute.

Open `projects/<n>-hello/output/review/sheet.jpg` and look at it, then report:
- the MP4 path (`projects/<n>-hello/output/hello-v1.mp4`) and that they should watch it with sound,
- what was set (caption language(s) · narration language and voice, or no narration · pictures),
- anything that failed and the exact command that failed,
- how to start: "Ask me to make a video about <topic>" (the `/video` skill).

The example is in English and works with or without narration (its motion follows the words). If they chose another language, still render it as the proof of setup (it shows the English example with their settings where they apply) — or skip the voice by saying so — and tell them their own videos will use their languages. 
