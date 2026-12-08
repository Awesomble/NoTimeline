#!/usr/bin/env node
// ⑥ Upload copy check — projects/<p>/publish.md against pipeline/lib/platforms.json (the /review skill's format).
//   node pipeline/publish-check.mjs <p>
// Hard (✗): a platform section missing · over a platform's limit · Instagram over its hashtag cap.
// Warnings (!): hashtag counts outside the usual range · promises the facts may not support (superlatives, guarantees,
//   urgency, engagement bait, clickbait words) · a first comment with hashtags · a title that is a question the video doesn't answer.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, project, readJSON, die } from './lib/core.mjs';

const p = project(process.argv[2], 'usage: node pipeline/publish-check.mjs <project>');
const file = path.join(p.dir, 'publish.md');
if (!existsSync(file)) die(`no ${path.relative(process.cwd(), file)} — write it with the /review skill`);
const L = readJSON(path.join(ROOT, 'pipeline', 'lib', 'platforms.json'));
const md = readFileSync(file, 'utf8');
const hard = [], soft = [];

// sections: "## youtube", "## tiktok", "## instagram", "## threads", "## x", "## first comment", "## carousel" …
const sections = {};
for (const part of md.split(/^## /m).slice(1)) { const [head, ...rest] = part.split('\n'); sections[head.trim().toLowerCase()] = rest.join('\n').trim(); }
const tags = (s) => (s.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;
const strip = (s) => s.replace(/^```\w*\n?|```$/gm, '').trim();
const field = (body, name) => { const m = body.match(new RegExp(`^${name}:\\s*(.*)$`, 'im')); return m ? m[1].trim() : null; };
const xlen = (s) => { const w = L.platforms.x.weights; let n = 0; const urls = s.match(/https?:\/\/\S+/g) || []; let t = s; for (const u of urls) { n += w.url; t = t.replace(u, ''); } for (const ch of [...t]) n += /[ᄀ-ᇿ　-鿿가-힯＀-￯]/.test(ch) ? w.cjk : /\p{Extended_Pictographic}/u.test(ch) ? w.emoji : 1; return n; };
const len = (s) => [...s].length;
const checkTags = (name, text, rule) => {
  const n = tags(text);
  if (rule.hashtags_max != null && n > rule.hashtags_max) hard.push(`${name}: ${n} hashtags — the cap is ${rule.hashtags_max}`);
  else if (rule.hashtags_best && (n < rule.hashtags_best[0] || n > rule.hashtags_best[1])) soft.push(`${name}: ${n} hashtags — ${rule.hashtags_best[0]}–${rule.hashtags_best[1]} specific ones usually work best`);
};

const need = ['youtube', 'tiktok', 'instagram'];
for (const s of need) if (!sections[s]) hard.push(`missing "## ${s}" section`);

if (sections.youtube) {
  const y = L.platforms.youtube, title = field(sections.youtube, 'Title') || '';
  if (!title) hard.push('youtube: no "Title:" line');
  else if (len(title) > y.title_max) hard.push(`youtube: title is ${len(title)} characters (max ${y.title_max})`);
  if (/\?\s*$/.test(title)) soft.push('youtube: the title is a question — make sure the video answers it plainly');
  const desc = sections.youtube;
  if (len(desc) > y.description_max) hard.push(`youtube: description is ${len(desc)} characters (max ${y.description_max})`);
  checkTags('youtube', desc, y);
}
for (const k of ['tiktok', 'instagram', 'carousel']) if (sections[k]) {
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

for (const b of L.banned) {
  const re = new RegExp(b.pattern, b.flags.includes('g') ? b.flags : `${b.flags}g`);
  const hits = [...new Set((md.match(re) || []).map((x) => x.toLowerCase()))];
  if (hits.length) soft.push(`${b.label}: ${hits.map((h) => `"${h}"`).join(', ')}`);
}

for (const m of hard) console.log(`✗ ${m}`);
for (const m of soft) console.log(`! ${m}`);
console.log(hard.length ? `\n${hard.length} problem(s) to fix in publish.md` : `\n✓ publish.md passes${soft.length ? ` — ${soft.length} note(s) to judge` : ''} (limits checked ${L.checked})`);
process.exit(hard.length ? 1 : 0);
