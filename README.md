# NoTimeline

**Script in, MP4 out — short vertical videos made by your AI agent, with no editing app.**

You tell your AI coding agent — **Claude Code, Codex CLI (GPT) or Antigravity CLI (Gemini)** — *"make a video about …"*. It researches the facts, writes the script, records a voice if you want one, designs every frame as HTML + GSAP motion graphics, adds burned-in captions, music and sound effects, renders a 1080×1920 MP4, and writes the upload copy. The work happens on your computer, in this folder: no timeline, and with the defaults nothing to pay for or sign up to beyond the AI agent you already use.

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
4. Install whatever is missing yourself (bash setup.sh installs Node.js and ffmpeg without admin rights).
5. Finish by rendering the example video, then tell me where the MP4 is and how to start my first video.
```

Then open your agent **inside the `NoTimeline` folder** (so it loads the skills) and say *"make a video about …"*. Windows: do all of this inside WSL (Ubuntu).

## Quick start (step by step)

1. Clone this repository (or download the ZIP) and open the folder in your AI agent (see the table below). Nothing else to install first: if Node.js or ffmpeg is missing, setup downloads them into `.tools/` inside the folder — no admin password. Windows: use WSL (Ubuntu).
2. Say **"set this up"** (or `/setup`, `$setup` in Codex). The agent asks four questions — caption language, narration, narration language, extra pictures. Say **"defaults"** and it asks nothing more: everything stays free. It installs what's needed and renders the example video to prove it works.
3. Say **"make a video about \<your topic\>"**.

Without an agent:

```bash
bash setup.sh                                          # installs Node/ffmpeg into .tools/ if missing, then the defaults
node pipeline/new.mjs hello --from examples/hello      # prints its number, e.g. 001
node pipeline/build.mjs 001 --render
```

(If setup installed Node into `.tools/`, open a new terminal first, or run `export PATH="$PWD/.tools/bin:$PATH"`.) With the defaults the first run downloads Node.js and ffmpeg only if missing (~150 MB), the HyperFrames renderer and a headless Chrome (~200 MB); the example renders in about a minute. Choosing a voice adds its model (Kokoro ~340 MB) and a Whisper model for word timing (~490 MB).

## Safety and privacy

- **What leaves your computer.** The scripts never upload your videos, photos or projects. They do send: search words to Google/YouTube autocomplete, Wikipedia, Openverse and Wikimedia Commons; the address of a page you research to a reading service (Jina Reader; Exa with the research add-on); and, only if you switch on a paid service, the lines or picture prompts (with the photos you attach) to that service. Tools and models are downloaded from their makers. These scripts switch HyperFrames' usage statistics off (a `npx hyperframes` command you type yourself doesn't). Your AI agent is a separate service: it sees what it reads in this folder, under its own privacy terms.
- **Keys** live in one file, `.env.local`. Don't paste one into a chat, and don't send anyone your whole folder while that file is in it. If a key ever gets out, delete it on the service's site and make a new one.
- **Someone else's project is a program.** Frames and cards are code that runs when you build them. Build only projects from people you trust, or ask your agent to look through them first.
- **Full access in Codex** (`--sandbox danger-full-access`) lets the agent reach every file you can. It is needed here for rendering; start Codex the normal way for everything else.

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
| Narration | **none** — music, sound effects and word-by-word on-screen text; nothing to install | **Kokoro-82M** (free, on your computer) · **macOS say** (free, private drafts only — Apple's licence) · **ElevenLabs** or **Typecast** (paid, your own key) |
| Narration language | same as the captions | any language the voice supports (Korean: ElevenLabs, Typecast) |
| Pictures | code-drawn graphics + CC0/public-domain photos found by `pipeline/photos.mjs`, with motion *inside* the photo | **your own photos and MP4 clips** · pictures from the **ChatGPT or Gemini app** you saved · **Codex** (inside a ChatGPT plan) · **Gemini or OpenAI API** (paid per picture, your own key) |
| Research | page reading, autocomplete, Wikipedia, your agent's own web search | **research add-on** (Agent Reach): web, Reddit, YouTube search — `bash setup.sh --research`, no admin rights |
| Format | 1080×1920 · 60 fps | `--fps 30`; size and brand colours in `studio.json` |

### Adding a voice or pictures later

Start with the defaults. When a video misses something, switch on that one thing — by telling your AI, or with the command:

1. **Free** — your own photo (`images.mjs --from`), or a voice on your computer (`setup.mjs --voice kokoro`).
2. **Inside a plan you already pay for** — make a picture in the ChatGPT or Gemini app, save it and hand it over, or let Codex make it (`setup.mjs --images codex`; not on ChatGPT's Free plan).
3. **You pay for what you use** — an ElevenLabs or Typecast voice (by the character), Gemini or OpenAI pictures (about $0.04–0.05 each). Setup tells you where to make the key; you paste it into the file `.env.local`, never into a chat.

**The voices of ElevenLabs' and Typecast's free plans can't be used in videos that earn money.** Kokoro can. The voices built into macOS (`say`) can't be published at all: Apple allows them for personal, non-commercial use only.

What each one gives, costs and needs: [docs/providers.md](docs/providers.md).

## How the agent works

The agent follows the skills in this repo:

- [`.claude/skills/setup`](.claude/skills/setup/SKILL.md) — the four questions (caption language, narration, narration language, extra pictures), install, doctor, example render.
- [`.claude/skills/research`](.claude/skills/research/SKILL.md) — finding and reading sources, what people search, topic cards ("give me 5 video ideas about …").
- [`.claude/skills/review`](.claude/skills/review/SKILL.md) — upload copy for YouTube Shorts, TikTok, Instagram, Threads/Facebook and X, checked against each platform's limits.
- [`.claude/skills/cards`](.claude/skills/cards/SKILL.md) — the video retold as a card post (4:5 carousel + 1:1 set): a first card designed as a post of its own, every card rendered and layout-checked, one short copy file for every platform.
- [`.claude/skills/reply`](.claude/skills/reply/SKILL.md) — replies to comments, inside the video's checked facts.
- [`.claude/skills/ss`](.claude/skills/ss/SKILL.md) — numbered still sheets with the script, for review.
- [`.claude/skills/video`](.claude/skills/video/SKILL.md) — the six steps, with the craft rules that matter most: **the first frame is a poster** whose picture still tells the story with its text removed, **the first line throws the stakes instead of asking a question**, the keyword lands at ~2 s with a visual change, a caption highlight and a sound, **one concept carries the whole video**, the body pays the promise (answer, why, action, condition), and photos move inside instead of just zooming.

Codex and Antigravity CLI find them in `.agents/skills/`, Gemini CLI in `.gemini/skills/` (also as `/setup` and `/video` commands) — all links to the same files — and every agent reads [AGENTS.md](AGENTS.md).

The agent writes one HTML file per cut ([docs/frames.md](docs/frames.md)); the scripts in `pipeline/` do the deterministic parts:

| Command | Does |
|---|---|
| `bash setup.sh` | first step: installs Node.js 24 and ffmpeg into `.tools/` when missing (downloads compared with the checksum their site publishes, no admin rights), then runs `setup.mjs` |
| `setup.mjs` · `doctor.mjs` | save your choices and install · check this computer |
| `build.mjs <p> [--render]` | voice → timing → audio → captions → assemble → check (→ render → review) in one command |
| `new.mjs <slug> [--from examples/<x>]` | a project folder: `cuts.json`, `README.md`, HyperFrames skeleton with your brand |
| `research.mjs read <url>` · `search` · `suggest` · `dupe` | read pages as text, search (web/Reddit/YouTube with the add-on; Wikipedia always), what people type, your past topics |
| `photos.mjs <p> search "<thing>"` · `adopt` | CC0 / public-domain photos (Openverse + Wikimedia Commons), licence recorded |
| `images.mjs <p> --as <name> --from <file>` · `--prompt "…"` | bring in your own photo or a saved AI picture, and hear how it fits the screen · generate one, if a generator is switched on |
| `voice.mjs <p>` · `--voices` | synthesize each line; unchanged lines are never re-made · list a paid service's voices |
| `timing.mjs <p> [--show]` | cut lengths from the voice; every word's time (local Whisper) |
| `audio.mjs <p> [--list]` | music by mood + sound-effect cues placed on spoken words, levels measured against the voice |
| `captions.mjs <p>` | word-by-word burned-in captions with keyword highlights |
| `assemble.mjs <p>` | wire frames, voice, music, effects, captions into one composition |
| `check.mjs <p>` | project rules (hook, concept, payoff, facts, assets) + HyperFrames lint/check + a still sheet and the poster with and without its text |
| `render.mjs <p>` · `review.mjs <p>` | MP4 + SRT + cover, verified · four sheets from the MP4: opening, every cut, cut seams, 1:1 detail |
| `publish-check.mjs <p>` | upload copy against each platform's limits (`pipeline/lib/platforms.json`) and risky wording |
| `cards.mjs <p> [--init \| --square]` | card posts: render every card and check text (off-card, overlap, mid-word breaks, contrast measured under the text) |

Rendering is done by [HyperFrames](https://hyperframes.heygen.com) (HTML → video, pinned in `studio.json`), animation by [GSAP](https://gsap.com).

## Folders

```
.claude/skills/   the seven skills (the agent's instructions)
pipeline/         the scripts above (Node, no npm install)
templates/        project skeleton and composition template
examples/hello/   a complete example (about 20 s) — script, five hand-written frames, five cards
resources/        CC0 sound effects (51) and music (10), fonts (Inter, Pretendard), icons (Material Symbols)
docs/             frames contract, safe zones, voice/pictures/sound, troubleshooting
projects/         your videos, one folder each (git-ignored)
studio.json       your choices: language, voice, brand, sound levels, versions
```

## Licences

**NoTimeline License** ([LICENSE](LICENSE)) — source-available, not open source:

- ✅ Use it for anything, including commercial work. The videos and projects you make with it are yours.
- ✅ Change it for your own use (you or your organization).
- ✅ Share exact, unmodified copies for free, or link to this repository.
- ❌ Publish or distribute a modified version, sell the tool itself, or run it as a service for others.
- Pull requests are welcome through a GitHub fork.

Bundled assets keep their own licences — all usable in videos without on-screen credit: sound effects and music CC0 ([resources/sfx/CREDITS.md](resources/sfx/CREDITS.md), [resources/music/CREDITS.md](resources/music/CREDITS.md)), fonts SIL OFL 1.1, icons Apache 2.0. HyperFrames, GSAP, Kokoro and Whisper are downloaded at setup under their own licences — see [THIRD_PARTY.md](THIRD_PARTY.md).

You are responsible for the facts, pictures and sounds you add to your videos. The photo search only adopts photos marked CC0 or public domain, and the source of every file is recorded in each project's README.

## Limits

- macOS and Linux. Windows through WSL.
- Kokoro has no Korean voice. For a Korean video you will upload, use on-screen text without narration (free) or a paid voice. Word-by-word captions need a language that separates words with spaces; Japanese and Chinese need a font added and work best as subtitles (`sub`).
- Tested on a Mac (Apple silicon) with this version: no narration, the Kokoro voice, the macOS `say` voice (English and Korean), a second caption line (English + Korean), motion inside a photo, a clip in a frame, photo search, bringing in a phone photo, a Codex picture, one Typecast line, cards, rendering — driven by Claude Code. Codex CLI drove an earlier version end to end. Not run by us: the ElevenLabs, Gemini and OpenAI connections with a real key (written from their official API docs), Antigravity CLI and Gemini CLI (their files follow Google's documentation), and rendering on Linux or WSL.
- The agent judges pictures from still sheets and checks sound by measurement and transcription; a person should still watch and listen before uploading.

Troubleshooting: [docs/troubleshooting.md](docs/troubleshooting.md).
