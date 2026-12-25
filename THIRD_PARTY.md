# Third-party software and assets

These files and tools are not covered by the NoTimeline License; their own licences apply.

## Bundled in this repository

| What | Where | Licence |
|---|---|---|
| 51 sound effects — Kenney asset packs and Freesound uploads | `resources/sfx/` | CC0 1.0 — per-file sources in `resources/sfx/CREDITS.md`; Kenney licence files in `resources/sfx/licenses/` |
| 10 music tracks — Kevin MacLeod, Bryan Teoh (FreePD), Zane Little Music (OpenGameArt) | `resources/music/` | CC0 1.0 — sources in `resources/music/CREDITS.md` |
| Inter 4.1 | `resources/fonts/InterVariable.woff2` | SIL Open Font License 1.1 — `resources/fonts/LICENSE-Inter.txt` |
| Pretendard | `resources/fonts/Pretendard-*.otf` | SIL Open Font License 1.1 — `resources/fonts/LICENSE-Pretendard.txt` |
| Material Symbols (Google) | `resources/icons/*.svg` | Apache License 2.0 — `resources/icons/LICENSE-Apache-2.0.txt` |

## Downloaded at setup or first use (not redistributed here)

| What | How | Licence |
|---|---|---|
| Node.js (only if missing) | `setup.sh` downloads the official build from nodejs.org into `.tools/` | MIT and the licences in its LICENSE file |
| ffmpeg + ffprobe (only if missing) | `setup.sh`: Homebrew, or static builds from ffmpeg.martin-riedl.de into `.tools/` | GPL/LGPL — https://ffmpeg.org/legal.html |
| uv (only if Python 3.10+ is missing, or for the research add-on) | Astral's installer, into `.tools/` | MIT or Apache License 2.0 |
| HyperFrames CLI (HeyGen) | `npx hyperframes@<version>` | Apache License 2.0 |
| GSAP (GreenSock) | `pipeline/setup.mjs` downloads `gsap.min.js` from npm into `vendor/` | GSAP Standard License — https://gsap.com/standard-license |
| Kokoro-82M voice model + kokoro-onnx | `pipeline/setup.mjs` (pip into `.venv`), model fetched by `hyperframes tts` | model: Apache License 2.0 per upstream (hexgrad/Kokoro-82M) · kokoro-onnx: MIT (licence file in the package) |
| Whisper model + whisper.cpp | fetched by `hyperframes transcribe` on first use | MIT per upstream (openai/whisper, ggml-org/whisper.cpp) |
| Headless Chrome for rendering | fetched by HyperFrames on first render | Chromium licences |
| Agent Reach (research add-on, optional) | `bash setup.sh --research` installs the pinned release into `.tools/` with uv | MIT — github.com/Panniantong/Agent-Reach |
| Jina Reader, Google/YouTube autocomplete, Wikipedia API | called by `pipeline/research.mjs` over the internet (public pages only) | their terms of service |

Nothing above needs a paid service or an account. ElevenLabs, Typecast, OpenAI, Codex and the Gemini API are called only if you choose them; their terms apply to what you make with them.
