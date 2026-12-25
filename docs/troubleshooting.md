# Troubleshooting

Start with `bash setup.sh --doctor` (works without Node) or `node pipeline/doctor.mjs --full` (adds HyperFrames' own render checks).

| Symptom | Cause and fix |
|---|---|
| `node: command not found` right after setup | setup installed Node into `.tools/`; open a new terminal, or run `export PATH="$PWD/.tools/bin:$PATH"` |
| `setup.sh`: curl / unzip / xz missing (Linux) | `sudo apt install curl unzip xz-utils`, then `bash setup.sh` again |
| Remove the tools setup installed | delete the `.tools/` folder and the line marked `# NoTimeline tools` in `~/.zshrc`, `~/.bashrc`, `~/.profile` |
| `Kokoro needs Python 3.10 or newer` | `bash setup.sh --voice kokoro` installs uv (with its own Python) into `.tools/` when neither exists |
| `kokoro-onnx did not install` | Linux may need build tools: `sudo apt install python3-venv python3-dev build-essential`; retry `setup.mjs --install` |
| Kokoro speaks non-English text badly | non-English Kokoro voices need `espeak-ng` installed system-wide (`brew install espeak-ng` / `sudo apt install espeak-ng`) |
| `transcription failed — spreading words by length` | the first `hyperframes transcribe` builds whisper.cpp (needs Homebrew on macOS, or git + cmake on Linux). Captions still work from estimated times; fix the build or set `captions.words` to `"estimate"` in `studio.json` |
| `HyperFrames … did not start` | `npx` needs the internet once to download the pinned version; check your connection or proxy |
| Render stops at browser download / GPU errors | `npx -y hyperframes@<version> doctor` shows missing system libraries (Linux Chrome needs e.g. `libnss3`, `libgbm1`); `npx -y hyperframes@<version> browser` manages the render browser |
| `vendor/gsap.min.js is missing` | `node pipeline/setup.mjs --install` |
| `"<name>" matches 001-hello, 002-hello` | name the project by its full folder name or number |
| Placeholder frames in the video | `check.mjs` lists them — write `hyperframes/compositions/frames/<cut id>.html` (`docs/frames.md`) |
| A frame lasts the wrong length after a script change | run `timing.mjs` then `assemble.mjs` — it updates every frame's `data-duration` |
| Effect cue error `the word "x" is not spoken in this cut` | the cue's word must be one of that cut's spoken words (case and punctuation are ignored); for a repeated word add `"nth": 2`; check `timing.mjs --show` |
| `README "Concept": write it as …` / `README payoff …` | fill "Concept and payoff" in the project README (/video skill, ② step 2); a project made with an older version needs the section copied from `templates/project/README.md` |
| `the photo sites are not answering right now` | Openverse stops after 10 anonymous searches a day and Commons search is sometimes overloaded — wait a little and run the same command, or put your own photo in `hyperframes/assets/images/` |
| `…_API_KEY is empty` | you chose a paid service and its key isn't in `.env.local` yet — the message says where to make it and where to paste it. To go back to free: `node pipeline/setup.mjs --voice none --images none` |
| `… said no (401)` / `(402)` / `(403)` | 401: the key is wrong or has a space in it — copy it again. 402: no credit, or the plan doesn't include it. 403: the key isn't allowed to do this (for Typecast often an old key, or a website plan instead of an API plan) |
| `no picture generator is switched on` | that is the default. Use a free photo or your own, or switch one on (`docs/providers.md`) |
| `could not read … HEIC` | export the iPhone photo as JPEG (on the phone: Settings → Camera → Formats → Most Compatible) and use that file |
| An effect line starts with `!` in `audio.mjs` | it lands on a loud syllable and would be masked — move it 0.1–0.2 s with `"offset"`, or pick a softer sound |
| Black rectangles flash in the MP4 but not in the stills | a `backdrop-filter` on an element with `clip-path` — blur a copy of the picture instead |
| Captions hide part of the picture | key content belongs above y 1248 (`docs/safe-zones.md`) |
| Text renders in a fallback font | use the fonts set up in `index.html` (Inter / Pretendard) or add the font file to `hyperframes/fonts/` with an `@font-face` |
| Same time renders differently twice | a frame uses `Math.random`, `Date.now`, timers or `repeat:-1` — replace with fixed values and finite repeats |
| Windows | run everything inside WSL (Ubuntu): the scripts use `.venv/bin/python` and Unix tools |
| Codex: `ENOTFOUND`, `ENOTCACHED`, `EPERM`, `Operation not permitted` during setup or render | Codex's default sandbox blocks network and writes outside the folder (npm/model caches, the render browser). Start it with `codex --sandbox danger-full-access` for setup and rendering, or approve the escalation when it asks |
| Gemini CLI refuses to answer on a free, Google AI Pro or Ultra account | it stopped serving those accounts on June 18, 2026 — use Antigravity CLI (`agy`) in the same folder; it reads the same `GEMINI.md`, `AGENTS.md` and `.agents/skills/` |
| Gemini CLI (paid API key or company licence) doesn't see `/setup`, `/video` or the skills | trust the folder (`/trust`) and restart; check `/skills list` |
| The agent says it checked a sheet but its tool can't show images | it must say so; open `projects/<p>/output/review/*.jpg` yourself |
