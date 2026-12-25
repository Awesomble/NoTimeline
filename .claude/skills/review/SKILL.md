---
name: review
description: Write the upload copy for a finished video (or card post) — titles, captions, hashtags and a first comment for YouTube Shorts, TikTok, Instagram Reels, Threads/Facebook and X — into projects/<p>/publish.md, then check it with publish-check. Use for "/review 3", "write the upload copy", "titles and hashtags", "caption for Instagram", "what do I post with this", "업로드 문안", "제목이랑 해시태그". Not code review. The /video skill runs this as its step ⑥.
---

# Upload copy — publish.md

The user uploads; you never post. Write in the language of the video's captions (`studio.json` `captions.language`, or `language`). If there is a second caption line, you may add one line in that language at the end of each caption.

## Read first

- The project README: "Brief", "Facts" (the only facts you may use), "Hook" (the throw, keyword, poster title).
- `cuts.json`: the lines as spoken, the keywords.
- The video itself if you can (`output/review/final-sheet.jpg`): copy must not promise more than the video shows.

## Rules for every platform

- **Search words first.** Put the thing's common name — what people type (`node pipeline/research.mjs suggest "<thing>"`) — early in the title and the first caption line.
- **Same facts as the video.** No new claims, no bigger numbers, no "breaking", no deadline that isn't in the Facts table. Conditions stay attached to benefits ("up to", "for residents", the date).
- **Each platform gets its own text.** Readers and limits differ; don't paste one caption five times.
- **Hashtags: few and specific** (the topic, the place/object, the audience), not #fyp #viral #trending.
- **No begging for engagement** ("save this", "share this", "tag a friend", "follow for more") — platforms demote it. Give a reason to save instead (a checklist, the numbers, the steps).
- **No sources, credits or links needed** for CC0/public-domain/own material — they're in the README.
- **A title is read without the picture.** Replace the throw's "this" and "it" with the thing's name.
- **Questions grow out of the video.** A closing question or first comment points at one moment in it ("Did you catch which light came on first?"), can be answered in a few words, and is different on each platform. "What do you think?" fits any video, so it fits none.
- **AI disclosure:** code-drawn graphics and real photos need no label. If the video uses AI-made pictures or clips (README "Assets and sources" says `AI-made`), add a line under "## upload settings" telling the user to switch on the platform's AI label (YouTube "Altered or synthetic content", TikTok "AI-generated content", Instagram "AI info").

## Format — publish.md

Write exactly these sections (publish-check reads them):

```markdown
# <working title>

## youtube
Title: <≤ 100 characters — the promise of the throw in plain words, search name near the front>
<description: 2–4 short lines — what the viewer learns, the key fact with its condition, one line of context>
#<tag> #<tag> #<tag>

## tiktok
<1–2 lines that restate the throw differently + 2–4 hashtags>

## instagram
<first line ≤ 125 characters = the hook in words (it is all most people see), then 2–3 short lines of payoff, then 3–5 hashtags>

## threads
<≤ 500 characters, conversational, one topic tag — also used for a Facebook post>

## x
<≤ 280 weighted characters (CJK and emoji count double, links 23) + 1–2 hashtags>

## first comment
<one comment to pin everywhere: a question that invites a real answer, or the one extra detail people will ask about — no hashtags, ≤ 150 characters so TikTok takes it>

## upload settings
- Cover: output/cover.jpg (frame 0 — the poster)
- Captions file: output/<slug>-vN.srt (YouTube: Subtitles → upload) · second-line language file if there is one
- AI label: <on, because … (only when the video uses AI-made pictures or clips) / not needed>
```

A card post has its own file, `publish-carousel.md` — format in the /cards skill, step 8. publish-check reads both.

## Check

```bash
node pipeline/publish-check.mjs <p>
```

Fix every ✗ (missing section, over a limit, too many Instagram hashtags). Read every ! and decide: a superlative or "guaranteed" stays only if the Facts table proves it; urgency only with a real dated deadline. Limits live in `pipeline/lib/platforms.json` (date at the top) — platforms change them; if one is wrong, fix it there.

Report: the path to publish.md, the YouTube title, and anything the user must do by hand (AI label, cover, captions file).
