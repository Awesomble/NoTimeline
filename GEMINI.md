# Gemini — Antigravity CLI and Gemini CLI

The rules for every agent are in AGENTS.md (loaded too). Notes for the two Gemini tools:

- **Antigravity CLI** (`agy`) is the one for free, Google AI Pro and Ultra accounts — Gemini CLI stopped serving them on June 18, 2026. It reads this file, AGENTS.md and the skills in `.agents/skills/`, so `/setup`, `/video`, `/research`, `/review`, `/cards`, `/reply` and `/ss` come from there.
- **Gemini CLI** (`gemini`) still works with a paid Gemini API key or a company Gemini Code Assist licence. Trust this folder when it asks (or run `/trust` and restart): workspace skills and settings load only in a trusted folder. The same commands are in `.gemini/commands/` and the skills in `.gemini/skills/` (`/skills list`).
- Look at review sheets (`output/review/*.jpg`) with your image-capable file tool. Judge them yourself before reporting; if it cannot show you images, say so.
- Run each pipeline command as one shell call from the repo root; renders and the first setup take minutes, so wait for them to finish.
