---
name: ss
description: Show the video's still frames as a numbered sheet, with the script, for review — before rendering (from the source) or after (from the MP4). Use for "/ss 3", "show me the stills", "show the frames", "let me see the cuts", "시안 보여줘", "정지 화면", "검수 시트". It reports and goes on; it does not wait for approval unless the user asked to.
---

# Still sheets

```bash
node pipeline/check.mjs <p> --sheet [--at 0,1.5,…]   # before rendering: 0–3.5 s (the hook) — works while other cuts are still placeholders
node pipeline/check.mjs <p>                          # before rendering: the full check + 0–3 s and the start/middle/end of every cut → output/review/sheet.jpg (+ poster.jpg, poster-notext.jpg)
node pipeline/review.mjs <p>                         # after rendering, from the MP4: output/review/hook-sheet.jpg (0–3 s every 0.25 s) + final-sheet.jpg (every cut) + seam-sheet.jpg (around each cut) + detail-sheet.jpg (1:1 crops)
```

Show the image to the user (open it with your image tool so it appears in the conversation; if you can't display images, give the path). Under it, list the stills by number with their time and what is said at that moment (`node pipeline/timing.mjs <p> --show`), so the user can point at "#7".

Then give your own judgement in a few lines, using the /video skill's rules: frame 0 is a poster (title + hook biggest + key visual) and the thing the hook points at is in the picture; the subject moves in 0–1 s; the keyword moment changes the picture; the screen changes around 3 s; every cut shows what its line says, with something acting on the stage; photo cuts change inside the photo from start to end; nothing important cut off or under the captions.

If this was requested in the middle of making a video, continue with the next step after showing it — unless the user said to wait. When the user marks numbers to fix, collect all of them, fix them together, and show a new sheet.
