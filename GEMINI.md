# Gemini CLI

The rules for every agent are in AGENTS.md (loaded too — see .gemini/settings.json). Notes for Gemini CLI:

- Trust this folder when Gemini asks (or run `/trust` and restart): workspace skills and settings load only in a trusted folder.
- `/setup`, `/video`, `/research`, `/review`, `/cards`, `/reply` and `/ss` are custom commands (.gemini/commands/) that load the same guides as the skills in `.gemini/skills/` (`/skills list`).
- Look at review sheets (`output/review/*.jpg`) with read_file — it shows images. Judge them yourself before reporting.
- Run each pipeline command as one shell call from the repo root; renders and the first setup take minutes, so wait for them to finish.
