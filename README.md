# NoTimeline

**Script in, MP4 out — short vertical videos made by your AI agent, with no editing app.**

You tell your AI coding agent — **Claude Code, Codex CLI (GPT) or Antigravity CLI (Gemini)** — *"make a video about …"*. It researches the facts, writes the script, records the voice, designs every frame as HTML + GSAP motion graphics, adds burned-in captions, music and sound effects, renders a 1080×1920 MP4, and writes the upload copy. Everything runs from this folder; nothing needs a timeline.

```
① research → ② plan (hook, script, pictures) → ③ voice + timing → ④ frames, sound, captions → ⑤ render + review → ⑥ upload copy
```

What you get per video: `output/<slug>-v1.mp4` (1080×1920, 60 fps, music + effects + captions, voice if you chose one), `.srt`, `cover.jpg`, `publish.md` (titles, captions, hashtags for YouTube Shorts, TikTok, Instagram, Threads/Facebook, X). On request: a card post (carousel images), replies to comments.

## Install — paste this into your AI agent

Start Claude Code (`claude`), Codex (`codex --sandbox danger-full-access`) or Antigravity CLI (Gemini, `agy`) in any folder and paste:

```text
Install NoTimeline for me: https://github.com/Awesomble/NoTimeline
1. Get it with: git clone https://github.com/Awesomble/NoTimeline.git
   If git isn't available: curl -fsSL https://github.com/Awesomble/NoTimeline/archive/refs/heads/main.tar.gz | tar -xz && mv NoTimeline-main NoTimeline
2. Go into the NoTimeline folder, read AGENTS.md, then follow .claude/skills/setup/SKILL.md step by step.
3. Ask me the setup questions in one message; use the defaults for anything I don't answer.
4. Install whatever is missing yourself (bash setup.sh installs Node.js and ffmpeg without admin rights). Never ask me to paste API keys into the chat.
5. Finish by rendering the example video, then tell me where the MP4 is and how to start my first video.
```

Then open your agent **inside the `NoTimeline` folder** (so it loads the skills) and say *"make a video about …"*. Windows: do all of this inside WSL (Ubuntu).

## Quick start (step by step)

1. Clone this repository (or download the ZIP) and open the folder in your AI agent (see the table below). Nothing else to install first: if Node.js or ffmpeg is missing, setup downloads them into `.tools/` inside the folder — no admin password. Windows: use WSL (Ubuntu).
2. Say **"set this up"** (or `/setup`, `$setup` in Codex). The agent asks four questions — caption language, narration (engine or none), narration language, extra picture sources — and uses the free defaults for anything you skip. It installs what's needed and renders the example video to prove it works.
3. Say **"make a video about \<your topic\>"**.

Without an agent:

```bash
bash setup.sh                                          # installs Node/ffmpeg into .tools/ if missing, then the defaults
node pipeline/new.mjs hello --from examples/hello      # prints its number, e.g. 001
node pipeline/build.mjs 001 --render
```

(If setup installed Node into `.tools/`, open a new terminal first, or run `export PATH="$PWD/.tools/bin:$PATH"`.) With the defaults the first run downloads Node.js and ffmpeg only if missing (~150 MB), the HyperFrames renderer and a headless Chrome (~200 MB); the example renders in under a minute. Choosing a voice adds its model (Kokoro ~340 MB) and a Whisper model for word timing (~490 MB).

## Use it with your AI

| Agent | Start it in this folder | Then |
|---|---|---|
| **Claude Code** | `claude` | `/setup`, then `/video <topic>` — or just say it |
| **Codex CLI** (GPT) | `codex --sandbox danger-full-access` — rendering starts a local Chrome, which Codex's default macOS sandbox stops (tested); setup also needs network | `$setup`, then `$video <topic>` — or just say it |
| **Antigravity CLI** (Gemini) | `agy` — trust the folder if it asks | `/setup`, then `/video <topic>` — or just say it. Gemini CLI (`gemini`) stopped serving free, Google AI Pro and Ultra accounts on June 18, 2026; it still works with a paid Gemini API key or a company Gemini Code Assist licence |
| Cursor, Copilot, Windsurf… | open the folder | "Read AGENTS.md and set this up" |

All of them read the same instructions (`AGENTS.md`, plus `CLAUDE.md` / `GEMINI.md`) and the same seven skills (setup, video, research, review, cards, reply, ss). The scripts don't depend on any model.

## Defaults and options

| | Default (free, no account) | Options |
|---|---|---|
| Captions | English, word by word, keyword highlights | any language · subtitles in a different language from the voice · a second caption line (e.g. English + Korean) |
| Narration | **none** — music, sound effects and word-by-word on-screen text; nothing to install | **Kokoro-82M** (free, on your computer) · **ElevenLabs** (API key) · **macOS say** |
| Narration language | same as the captions | any language the voice supports (Korean: macOS `say` or ElevenLabs) |
| Images | **none** — code-drawn graphics + CC0/public-domain photos found by `pipeline/photos.mjs` | **Codex CLI** with a ChatGPT plan · **OpenAI Images API** (key) · **Gemini API** image models (key) |
| Clips | **none** — graphics and stills move with camera motion | **your own MP4s** (camera, stock you licensed, any generator) |
| Research | page reading, autocomplete, Wikipedia, your agent's own web search | **research add-on** (Agent Reach): web, Reddit, YouTube search — `bash setup.sh --research`, no admin rights |
| Format | 1080×1920 · 60 fps | `--fps 30`; size and brand colours in `studio.json` |

Details, keys and how to add a provider: [docs/providers.md](docs/providers.md). Keys go in `.env.local` (copy [.env.example](.env.example)); it is git-ignored.

## How the agent works

The agent follows two skills in this repo:

- [`.claude/skills/setup`](.claude/skills/setup/SKILL.md) — the four questions (caption language, narration, narration language, pictures), install, doctor, example render.
- [`.claude/skills/research`](.claude/skills/research/SKILL.md) — finding and reading sources, what people search, topic cards ("give me 5 video ideas about …").
- [`.claude/skills/review`](.claude/skills/review/SKILL.md) — upload copy for YouTube Shorts, TikTok, Instagram, Threads/Facebook and X, checked against each platform's limits.
- [`.claude/skills/cards`](.claude/skills/cards/SKILL.md) — the video retold as a card post (4:5 carousel + 1:1 set), every card rendered and layout-checked.
- [`.claude/skills/reply`](.claude/skills/reply/SKILL.md) — replies to comments, inside the video's checked facts.
- [`.claude/skills/ss`](.claude/skills/ss/SKILL.md) — numbered still sheets with the script, for review.
- [`.claude/skills/video`](.claude/skills/video/SKILL.md) — the six steps, with the craft rules that matter most: **the first frame is a poster** (title + hook over a full-screen key visual), **the first line throws the stakes instead of asking a question**, the keyword lands at ~2 s with a visual change, a caption highlight and a sound, and every later key word gets the same treatment.

Codex and Antigravity CLI find them in `.agents/skills/`, Gemini CLI in `.gemini/skills/` (also as `/setup` and `/video` commands) — all links to the same files — and every agent reads [AGENTS.md](AGENTS.md).

The agent writes one HTML file per cut ([docs/frames.md](docs/frames.md)); the scripts in `pipeline/` do the deterministic parts:

| Command | Does |
|---|---|
| `bash setup.sh` | first step: installs Node.js 24 and ffmpeg into `.tools/` when missing (checksums verified, no admin rights), then runs `setup.mjs` |
| `setup.mjs` · `doctor.mjs` | choose providers and install · check this computer |
| `build.mjs <p> [--render]` | voice → timing → audio → captions → assemble → check (→ render → review) in one command |
| `new.mjs <slug> [--from examples/<x>]` | a project folder: `cuts.json`, `README.md`, HyperFrames skeleton with your brand |
| `research.mjs read <url>` · `search` · `suggest` · `dupe` | read pages as text, search (web/Reddit/YouTube with the add-on; Wikipedia always), what people type, your past topics |
| `photos.mjs <p> search "<thing>"` · `adopt` | CC0 / public-domain photos (Openverse + Wikimedia Commons), licence recorded |
| `images.mjs <p> --as <name> --prompt "…"` | generated images (Codex, OpenAI or Gemini), prompt recorded |
| `voice.mjs <p>` | synthesize each line; unchanged lines are never re-made |
| `timing.mjs <p> [--show]` | cut lengths from the voice; every word's time (local Whisper) |
| `audio.mjs <p> [--list]` | music by mood + sound-effect cues placed on spoken words |
| `captions.mjs <p>` | word-by-word burned-in captions with keyword highlights |
| `assemble.mjs <p>` | wire frames, voice, music, effects, captions into one composition |
| `check.mjs <p>` | project rules + HyperFrames lint/check + a still sheet |
| `render.mjs <p>` · `review.mjs <p>` | MP4 + SRT + cover, verified · stills from the MP4 for the final look |
| `publish-check.mjs <p>` | upload copy against each platform's limits (`pipeline/lib/platforms.json`) and risky wording |
| `cards.mjs <p> [--init \| --square]` | card posts: render every card and check text (off-card, overlap, mid-word breaks, contrast measured under the text) |

Rendering is done by [HyperFrames](https://hyperframes.heygen.com) (HTML → video, pinned in `studio.json`), animation by [GSAP](https://gsap.com).

## Folders

```
.claude/skills/   setup + video skills (the agent's instructions)
pipeline/         the scripts above (Node, no npm install)
templates/        project skeleton and composition template
examples/hello/   a complete 19 s example — script and five hand-written frames
resources/        CC0 sound effects (51) and music (10), fonts (Inter, Pretendard), icons (Material Symbols)
docs/             frames contract, safe zones, providers, troubleshooting
projects/         your videos, one folder each (git-ignored)
studio.json       your choices: language, voice, images, clips, brand, versions
```

## Licences

**NoTimeline License** ([LICENSE](LICENSE)) — source-available, not open source:

- ✅ Use it for anything, including commercial work. The videos and projects you make with it are yours.
- ✅ Change it for your own use (you or your organization).
- ✅ Share exact, unmodified copies for free, or link to this repository.
- ❌ Publish or distribute a modified version, sell the tool itself, or run it as a service for others.
- Pull requests are welcome through a GitHub fork.

Bundled assets keep their own licences — all usable in videos without on-screen credit: sound effects and music CC0 ([resources/sfx/CREDITS.md](resources/sfx/CREDITS.md), [resources/music/CREDITS.md](resources/music/CREDITS.md)), fonts SIL OFL 1.1, icons Apache 2.0. HyperFrames, GSAP, Kokoro and Whisper are downloaded at setup under their own licences — see [THIRD_PARTY.md](THIRD_PARTY.md).

You are responsible for the facts, pictures and sounds you add to your videos. The pipeline only adopts photos marked CC0 or public domain and records the source of every file in each project's README.

## Limits

- macOS and Linux. Windows through WSL.
- Kokoro has no Korean voice (use macOS `say` or ElevenLabs). Word-by-word captions need a language that separates words with spaces; Japanese and Chinese need a font added and work best as subtitles (`sub`).
- Tested end to end: Kokoro voice, macOS `say` voice (English and Korean), Korean captions with an English second line, no narration, photo search, rendering; driven by Claude Code and by Codex CLI. Neither Antigravity CLI nor Gemini CLI was run (their files follow Google's documentation). The ElevenLabs, Codex image, OpenAI Images and Gemini image paths were written from their official documentation but not run when this was published — run one line or one image first.
- The agent judges pictures from still sheets and checks sound by measurement and transcription; a person should still watch and listen before uploading.

Troubleshooting: [docs/troubleshooting.md](docs/troubleshooting.md).
