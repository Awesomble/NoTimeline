---
name: cards
description: Turn a finished video into a card post — swipeable 1080×1350 image cards for an Instagram/Threads/Facebook carousel, plus a 1080×1080 set for a YouTube image post — each card a poster, rendered and layout-checked, with the post's caption. Use for "/cards 3", "make a carousel", "card news", "image post", "카드뉴스", "캐러셀 만들어줘". Not for making the video itself (/video).
---

# Card posts — one video, retold as cards

Uses only what the finished project already has: README "Facts" (no new facts), "Hook" (the first card), `cuts.json` (one point per cut), images in `hyperframes/assets/images/`, and code-drawn graphics. Don't screenshot video frames — they carry 9:16 captions and half-finished motion.

## Sizes

| Set | Size | Count | Where it goes |
|---|---|---|---|
| Carousel | 1080×1350 (4:5) JPEG | 2–20 (start from one card per cut) | Instagram, then share to Threads/Facebook from the upload screen |
| Square | 1080×1080 (1:1) JPEG | up to 10 | YouTube image post (4:5 gets cropped there) |

Instagram puts a "1/9" counter top-right — keep that corner clear. The profile grid shows card 1 cropped to the centre 3:4 — keep card 1's text and subject inside it. Keep text 64 px from the edges.

## Every card is a poster; the set is a story

| Card | Job | Rules |
|---|---|---|
| **1 — the reason to swipe** (most effort) | the only card people see in the feed | the video's poster title + hook, recomposed for 4:5. Show *what* is surprising, keep *why/how* for the next cards — if card 1 answers everything, nobody swipes. A small arrow/circle bottom-right is fine; never the word "swipe" |
| **2 — re-hook that stands alone** | some people see card 2 first | restate the promise in other words and give the first answer |
| **3 … last-1 — one point each** | pay the promise | the cut's point as the biggest text (`<h1>`), a small label (place/thing), one or two lines of detail (condition, method, value — from Facts). Same layout system, different subject and framing each time; never the same photo twice in a row |
| **last — the reason to save** | saves and shares | a summary worth coming back to (steps, list, before/after numbers). Its title answers the question. No "save this / share this / follow" — platforms demote begging |

Rejected: a conclusion on card 1 · every card the same photo or composition · text-heavy boards · a logo or channel intro as card 1 · a last card that only says "thanks"/"follow" · credits, URLs or watermarks on a card.

## Steps

1. **Plan.** In the project README add `## Cards` with one table: `| # | job | label | biggest text (h1) | subject / picture |`, and one line on why this many cards.
2. **Start.** `node pipeline/cards.mjs <p> --init` writes `cards/cards.css` (brand, fonts, the label/h1/detail slots) and `cards/01-cover.html` from the hook. `examples/hello/cards/` shows a full set.
3. **Write** `cards/NN-<name>.html` — 01, 02, … no gaps; static HTML 1080×1350 with `<link rel="stylesheet" href="cards.css">` and everything inside `<div class="card">`. The biggest text is the `<h1>`; middle cards may add one `<p class="detail">`. Pictures by relative path (`../hyperframes/assets/images/…`), never `http` links. Crop photos so the subject is big (`object-fit:cover; object-position`), darken the side the text sits on (a gradient, not a solid band).
4. **Render and check.** `node pipeline/cards.mjs <p>` renders every card in the HyperFrames browser and checks layout. Hard problems (text off the card, text overlapping or hidden under another element, a font that failed, a remote asset) stop the JPEGs; fix them all, then run again. Warnings (edge, counter corner, grid crop, no `<h1>`) — fix, or write in the README table why it's intended.
5. **Judge by eye.** Open `output/cards/sheet.jpg` and each full-size `NN.jpg`: does card 1 make you want to swipe, even small? Does card 2 work alone? Is each card's biggest text its point? Does the last card give a reason to save? Any photo edge or seam showing? Two neighbours looking the same? Fix everything you find in one pass, then step 4 again.
6. **Square set.** After the 4:5 set passes, recompose the same cards (same order, same `<h1>` text) as `cards/square/NN-<name>.html` with `<html class="sq">` and `<link rel="stylesheet" href="../cards.css">`, paths `../../hyperframes/…`. Redesign for the square — subject re-cropped big, text beside or over it — don't shrink the 4:5 card or pad it. `node pipeline/cards.mjs <p> --square` → `output/cards/square/`, then step 5 again.
7. **Caption.** Add `## carousel` to `publish.md` (format in the /review skill), then `node pipeline/publish-check.mjs <p>`.
8. **Report** the sheet(s), the card paths, and how to post: Instagram — new post, select the JPEGs in order, caption from `## carousel`, share to Threads/Facebook; YouTube — Create → Post → image, the square JPEGs. The user posts; you never do.
