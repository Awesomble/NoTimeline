# ① Research — facts before script

```bash
node pipeline/new.mjs <slug> "Working title"      # projects/NNN-<slug>/ with README.md, cuts.json, hyperframes/
```

If the user gave no topic, ask for one — don't invent a topic. If `projects/` already has a video on the same topic, ask whether to fix that one or make a new one.

## What to find

1. **The one thing the viewer should know or do after watching.** Write it under README "Brief".
2. **Every fact the video will show or say**: the value, its condition (who, where, when it applies), the date it was true, and where it comes from. One row per claim in README "Facts".
3. **The surprising part** — the detail that makes the hook. It must be true; the hook is built on it.
4. **What it looks like** — the real objects, places and actions the screen will show. Note which need a real photo.

## Tools

Find and read with your own web search plus `node pipeline/research.mjs` (read · search · suggest · dupe) — how to use them and their rules: `.claude/skills/research/SKILL.md` "1. Find and read". Before starting, `node pipeline/research.mjs dupe "<topic>"`.

## Sources

- Primary first: the official page, the rule itself, the maker's spec, the operator's notice, the dataset. Then reputable reporting. Forums, blogs and videos are leads, not sources.
- Check numbers twice from two places when you can. Note units and currency. Prices, rules and schedules change — record the date you checked.
- If a page won't load, find another source. If a fact can't be confirmed, drop it or say it plainly as unconfirmed — and if the video can't stand without it, stop and tell the user (one of the three reasons to stop).

## Never

- Invent urgency ("ends soon", "last chance") unless there is a real, dated deadline.
- Stretch a fact: "up to 30%" is not "30%"; "in some cities" is not "everywhere".
- Copy someone else's video, script, characters or artwork. Learn the fact, then make your own way of showing it.

Update README "Status": stage ② next.
