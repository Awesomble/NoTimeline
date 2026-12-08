# ⑥ Upload copy — publish.md

Follow the review skill: `.claude/skills/review/SKILL.md` (format, rules, AI label). Then:

```bash
node pipeline/publish-check.mjs <p>
```

Fix every ✗, judge every !. The user uploads; you never post.

Final report: see `SKILL.md` "Report at the end". Update README "Status": delivered.
