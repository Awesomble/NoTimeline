#!/usr/bin/env node
// ⑥ Upload copy check — projects/<p>/publish.md, and publish-carousel.md when the project has cards, against pipeline/lib/platforms.json
//   (formats: the /review skill for the video, the /cards skill for the card post).
//   node pipeline/publish-check.mjs <p>
// Hard (✗): a platform section missing · over a platform's limit · Instagram over its hashtag cap.
// Warnings (!): hashtag counts outside the usual range · promises the facts may not support (superlatives, guarantees,
//   urgency, engagement bait, clickbait words) · a first comment with hashtags · a title that is a question the video doesn't answer ·
//   a title that says "this" without naming the thing. Voice: a macOS "say" voice is hard (its licence forbids publishing).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, project, readJSON, config, die } from './lib/core.mjs';

const p = project(process.argv[2], 'usage: node pipeline/publish-check.mjs <project>');
const file = path.join(p.dir, 'publish.md');
if (!existsSync(file)) die(`no ${path.relative(process.cwd(), file)} — write it with the /review skill`);
const L = readJSON(path.join(ROOT, 'pipeline', 'lib', 'platforms.json'));
const md = readFileSync(file, 'utf8');
const hard = [], soft = [];

// sections: "## youtube", "## tiktok", "## instagram", "## threads", "## x", "## first comment" …
const split = (text) => { const o = {}; for (const part of text.split(/^## /m).slice(1)) { const [head, ...rest] = part.split('\n'); o[head.trim().toLowerCase()] = rest.join('\n').trim(); } return o; };
const sections = split(md);
const tags = (s) => (s.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
const strip = (s) => s.replace(/^```\w*\n?|```$/gm, '').trim();
const field = (body, name) => { const m = body.match(new RegExp(`^${name}:\\s*(.*)$`, 'im')); return m ? m[1].trim() : null; };
const xlen = (s) => { const w = L.platforms.x.weights; let n = 0; const urls = s.match(/https?:\/\/\S+/g) || []; let t = s; for (const u of urls) { n += w.url; t = t.replace(u, ''); } for (const ch of [...t]) n += /[ᄀ-ᇿ　-鿿가-힯＀-￯]/.test(ch) ? w.cjk : /\p{Extended_Pictographic}/u.test(ch) ? w.emoji : 1; return n; };
const len = (s) => [...s].length;
const checkTags = (name, text, rule) => {
  const n = tags(text);
  if (rule.hashtags_max != null && n > rule.hashtags_max) hard.push(`${name}: ${n} hashtags — the cap is ${rule.hashtags_max}`);
  else if (rule.hashtags_best && (n < rule.hashtags_best[0] || n > rule.hashtags_best[1])) soft.push(`${name}: ${n} hashtags — ${[...new Set(rule.hashtags_best)].join('–')} specific ones usually work best`);
};

const need = ['youtube', 'tiktok', 'instagram'];
for (const s of need) if (!sections[s]) hard.push(`missing "## ${s}" section`);

if (sections.youtube) {
  const y = L.platforms.youtube, title = field(sections.youtube, 'Title') || '';
  if (!title) hard.push('youtube: no "Title:" line');
  else if (len(title) > y.title_max) hard.push(`youtube: title is ${len(title)} characters (max ${y.title_max})`);
  if (/\?\s*$/.test(title)) soft.push('youtube: the title is a question — make sure the video answers it plainly');
  if (/^(this|these|it)\b/i.test(title)) soft.push('youtube: the title starts with "this/it" — a title is read without the picture; name the thing');
  const desc = sections.youtube;
  if (len(desc) > y.description_max) hard.push(`youtube: description is ${len(desc)} characters (max ${y.description_max})`);
  checkTags('youtube', desc, y);
}
for (const k of ['tiktok', 'instagram']) if (sections[k]) {
  const r = L.platforms[k], body = strip(sections[k]);
  if (len(body) > r.caption_max) hard.push(`${k}: caption is ${len(body)} characters (max ${r.caption_max})`);
  checkTags(k, body, r);
  if (k === 'instagram' && len(body.split('\n')[0]) > 125) soft.push('instagram: the first line is past ~125 characters — the hook gets cut by "more"');
}
if (sections.threads) { const r = L.platforms.threads, b = strip(sections.threads); if (len(b) > r.text_max) hard.push(`threads: ${len(b)} characters (max ${r.text_max})`); checkTags('threads', b, r); }
if (sections.x) { const r = L.platforms.x, b = strip(sections.x); if (xlen(b) > r.text_max) hard.push(`x: ${xlen(b)} weighted characters (max ${r.text_max})`); checkTags('x', b, r); }
const comment = sections['first comment'];
if (!comment) soft.push('no "## first comment" — a question that invites a real answer, or the one detail people will ask about');
else { if (tags(comment)) soft.push('first comment: no hashtags in comments'); if (len(strip(comment)) > L.platforms.tiktok.comment_max) soft.push(`first comment: ${len(strip(comment))} characters — TikTok comments stop at ${L.platforms.tiktok.comment_max}`); }

// the card post: one copy for every platform, in its own file
const cardsDir = path.join(p.dir, 'cards'), cardFile = path.join(p.dir, 'publish-carousel.md');
const hasCards = existsSync(cardsDir) && readdirSync(cardsDir).some((f) => /^\d+-.*\.html$/.test(f));
let cardMd = '';
if (existsSync(cardFile)) {
  cardMd = readFileSync(cardFile, 'utf8');
  const r = L.platforms.carousel, c = split(cardMd);
  for (const k of ['title', 'body', 'comment']) if (!strip(c[k] || '')) hard.push(`publish-carousel.md: missing "## ${k}"`);
  const t = strip(c.title || ''), b = strip(c.body || ''), m = strip(c.comment || '');
  if (len(t) > r.title_max) hard.push(`card title: ${len(t)} characters (max ${r.title_max}, spaces included)`);
  if (tags(t) || /https?:\/\//.test(t)) hard.push('card title: no hashtags or links');
  if (xlen(b) > r.text_max) hard.push(`card body: ${xlen(b)} weighted characters (max ${r.text_max}, hashtags included)`);
  checkTags('card body', b, r);
  if (xlen(m) > r.comment_max) hard.push(`card comment: ${xlen(m)} weighted characters (max ${r.comment_max})`);
  if (tags(m)) soft.push('card comment: no hashtags in comments');
  if (sections.carousel) soft.push('publish.md still has "## carousel" — publish-carousel.md is the one that counts; delete the old section');
} else if (hasCards) (sections.carousel ? soft : hard).push(`this project has cards but no publish-carousel.md — title, body and one comment (the /cards skill, step 8)${sections.carousel ? '; the "## carousel" text in publish.md is not checked any more' : ''}`);

// the narrator's licence: what may be published depends on the voice that spoke the lines (voice/manifest.json), not on today's setting
const spoken = config(p).voice.provider === 'none' ? {} : readJSON(path.join(p.dir, 'voice', 'manifest.json'), {});
const cutIds = new Set((readJSON(p.cutsFile, {}).cuts || []).map((c) => c.id));
const linesBy = (name) => Object.entries(spoken).filter(([id, v]) => cutIds.has(id) && v.provider === name).map(([id]) => id);
if (linesBy('say').length) hard.push(`voice: ${linesBy('say').join(', ')} spoken by a macOS voice — private drafts only, Apple's licence does not allow publishing them. Use another voice or none (docs/providers.md)`);
for (const s of ['elevenlabs', 'typecast']) if (linesBy(s).length) soft.push(`voice: ${s} — a free plan's voice can't be used in a video that earns money; check that yours is a paid plan`);

for (const b of L.banned) {
  const re = new RegExp(b.pattern, b.flags.includes('g') ? b.flags : `${b.flags}g`);
  const hits = [...new Set((`${md}\n${cardMd}`.match(re) || []).map((x) => x.toLowerCase()))];
  if (hits.length) soft.push(`${b.label}: ${hits.map((h) => `"${h}"`).join(', ')}`);
}

for (const m of hard) console.log(`✗ ${m}`);
for (const m of soft) console.log(`! ${m}`);
console.log(hard.length ? `\n${hard.length} problem(s) to fix in the upload copy` : `\n✓ ${cardMd ? 'publish.md and publish-carousel.md pass' : 'publish.md passes'}${soft.length ? ` — ${soft.length} note(s) to judge` : ''} (limits checked ${L.checked})`);
process.exit(hard.length ? 1 : 0);
