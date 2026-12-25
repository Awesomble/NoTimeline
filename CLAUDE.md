@AGENTS.md

# Claude Code

- Skills (in `.claude/skills/`): `/setup` (first run, install) · `/video` (make or fix a video) · `/research` (sources, topic ideas) · `/review` (upload copy) · `/cards` (carousel / image posts) · `/reply` (comment replies) · `/ss` (still sheets).
- In `/setup`, ask the four questions with the AskUserQuestion tool (default first, marked "(Recommended)"); an unanswered question means the default.
- Long renders and transcriptions: run them in the foreground with a generous timeout, or in the background and wait for the completion notice — don't poll.
- Subagents: for fresh eyes (cold reads, the final review) and for several frames at once after cut 1 is locked — what to hand them is in the /video skill, "Working with other agents".
