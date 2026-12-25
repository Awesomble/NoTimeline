# Safe zones (1080 × 1920)

Platform buttons, titles and progress bars cover parts of a vertical video. HyperFrames' `check` knows each platform's clear area and reports `outside_safe_zone` as a warning.

| Area | Where | What goes there |
|---|---|---|
| Key text and numbers | x 120–888 · y 288–1248 | the hook, titles, values, labels you must be able to read |
| …lower half | below y 840, keep left of x 780 | TikTok's like/comment/share column sits on the right |
| Captions | y 1330–1500, x 90–990 (`studio.json` `captions.top`) | burned-in captions, one or two short lines; with a second language line the band is y 1310–1520 |
| Bleed | the whole 1080 × 1920 | backgrounds, photos, clips, decorative motion, entrances from off-screen |

Clear areas used by `hyperframes check` (converted to 1080 × 1920): TikTok x 120–960 · y 240–840 then x 120–780 · y 840–1260; Instagram Reels x 65–1015 · y 269–1248; YouTube Shorts x 48–888 · y 288–1248.

The caption band sits **below** those clear areas — a choice, not a measured guarantee: it keeps captions off the picture, and it is where many creators put captions. Because of it, `hyperframes check` warns `outside_safe_zone` for `#el-captions` on every video. Watch the first upload on a phone; if a platform's title or buttons cover the captions, set `"captions": {"top": 1180}` (or another value) in `studio.json`, keep key content above the new band, and re-run `captions.mjs` and `assemble.mjs`.
