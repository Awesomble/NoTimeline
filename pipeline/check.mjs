#!/usr/bin/env node
// ⑤ Check — before every render. Hard failures (✗) block render.mjs; warnings (!) are for you to judge.
//   node pipeline/check.mjs <p>            project rules + HyperFrames lint/check + a still sheet output/review/sheet.jpg
//   node pipeline/check.mjs <p> --quick    project rules + lint only (no browser)
//   node pipeline/check.mjs <p> --at 0,1.2 also snapshot these times (seconds) into the sheet
//   node pipeline/check.mjs <p> --sheet [--at …]  stills only (0–3.5 s by default), even while other cuts are placeholders
//
// The sheet shows 0, 0.5 … 3 s (the hook) and the start / middle / end of every cut. Look at it before rendering:
// is frame 0 a poster? does every cut show the thing being said? is anything cut off or covered by captions?
// Next to it: poster.jpg (frame 0) and poster-notext.jpg (the same frame with all text made invisible) — the cold read (④, step 1).
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, copyFileSync, cpSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { config, project, loadCuts, readJSON, hf, ffmpeg, rel, r3, norm, cutText, die } from './lib/core.mjs';

const args = process.argv.slice(2);
const p = project(args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--at'), 'usage: node pipeline/check.mjs <project> [--quick] [--at t1,t2]');
const quick = args.includes('--quick');
const cfg = config(p);
const J = loadCuts(p);
const hard = [], soft = [];
// --sheet: stills only, no rules — works while other cuts are still placeholders (④: lock the hook first)
if (args.includes('--sheet')) {
  if (!J.timing?.total) die(`no timing yet — run node pipeline/timing.mjs ${p.name}`);
  const at = (() => { const i = args.indexOf('--at'); return i >= 0 ? args[i + 1].split(',').map(Number).filter(Number.isFinite) : null; })();
  makeSheet(at || [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.5]);
  process.exit(0);
}
const H = (m) => hard.push(m), S = (m) => soft.push(m);

// ── script ──
const ids = J.cuts.map((c) => c.id);
for (const id of ids) if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) H(`cut id "${id}": use lowercase letters, digits and dashes`);
if (new Set(ids).size !== ids.length) H('two cuts share an id');
const first = cutText(J.cuts[0] || {}).trim();
if (!first) H('cut 1 has no line');
else {
  if (/\?\s*$/.test(first)) H(`the first line ends with a question — open with a statement that throws the stakes ("${first.slice(0, 60)}")`);
  if (J.hook?.throw && !first.startsWith(J.hook.throw.trim().slice(0, 20))) S('cuts[0].say does not start with hook.throw');
}
for (const c of J.cuts) if (!cutText(c).trim() && !c.hold) S(`${c.id}: no line and no "hold" — it will last 2 s`);
const capMain = cfg.captions.language || cfg.language;
if (capMain !== cfg.language || cfg.captions.second) for (const c of J.cuts) if (cutText(c).trim() && !String(c.sub || '').trim()) H(`${c.id}: needs "sub" — the line as a ${capMain !== cfg.language ? capMain : cfg.captions.second} subtitle (studio.json captions)`);

// ── timing / words ──
const W = readJSON(path.join(p.hf, 'words.json'), null);
if (!J.timing?.total) H(`no timing — run node pipeline/timing.mjs ${p.name}`);
else {
  for (const c of J.cuts) if (c.voiceDur && !existsSync(path.join(p.hf, 'assets', 'voice', `${c.id}.wav`))) H(`${c.id}: processed voice missing — run timing.mjs`);
  const man = readJSON(path.join(p.dir, 'voice', 'manifest.json'), {});
  if (cfg.voice.provider !== 'none') for (const c of J.cuts) if (cutText(c).trim() && !man[c.id]) H(`${c.id}: no voice — run node pipeline/voice.mjs ${p.name}`);
  const key = J.hook?.keyword && W?.cuts?.[J.cuts[0].id]?.find((w) => norm(w.w) === norm(String(J.hook.keyword).split(/\s+/)[0]));
  if (J.hook?.keyword && !key) S(`hook keyword "${J.hook.keyword}" is not spoken in cut 1`);
  else if (key && key.s > 3) S(`hook keyword "${J.hook.keyword}" is heard at ${key.s}s — aim for ~2 s`);
  if (J.cuts[0]?.dur > 4.5) S(`cut 1 lasts ${J.cuts[0].dur}s — the screen should change around 3 s`);
}

// ── frames / assembly ──
const framesDir = path.join(p.hf, 'compositions', 'frames');
const index = existsSync(path.join(p.hf, 'index.html')) ? readFileSync(path.join(p.hf, 'index.html'), 'utf8') : '';
for (const c of J.cuts) {
  const f = path.join(framesDir, `${c.id}.html`);
  if (!existsSync(f)) { H(`${c.id}: no frame — run assemble.mjs, then write ${rel(f)}`); continue; }
  const src = readFileSync(f, 'utf8');
  if (src.includes('data-placeholder')) H(`${c.id}: still a placeholder frame`);
  if (!src.includes(`window.__timelines[${JSON.stringify(c.id)}]`) && !src.includes(`window.__timelines['${c.id}']`)) H(`${c.id}: frame does not register window.__timelines["${c.id}"]`);
  const d = src.match(new RegExp(`data-composition-id="${c.id}"[^>]*?data-duration="([\\d.]+)"`))?.[1];
  if (J.timing && d && Math.abs(+d - c.dur) > 0.002) H(`${c.id}: frame lasts ${d}s but the cut is ${c.dur}s — run assemble.mjs`);
  // at('word'[, n]) anchors must name words this cut actually says (otherwise the motion fires at 0 s)
  const said = (W?.cuts?.[c.id] || []).map((w) => norm(w.w));
  for (const m of src.matchAll(/\bat\(\s*['"]([^'"]+)['"]\s*(?:,\s*(\d+))?\s*\)/g)) {
    const hits = said.filter((x) => x === norm(m[1])).length;
    if (hits < (+m[2] || 1)) H(`${c.id}: frame anchors motion on at('${m[1]}'${m[2] ? `, ${m[2]}` : ''}) but this cut ${hits ? `says it only ${hits}×` : 'never says that word'} — check timing.mjs --show`);
  }
  if (/Math\.random|Date\.now|performance\.now|requestAnimationFrame|setTimeout|setInterval/.test(src)) H(`${c.id}: uses randomness or wall-clock timers — renders must be the same at every seek (use a seeded value or the timeline)`);
  if (!index.includes(`id="el-${c.id}"`)) H(`${c.id}: not in index.html — run assemble.mjs`);
}
if (J.timing && !existsSync(path.join(p.hf, 'compositions', 'captions.html'))) H(`no captions — run node pipeline/captions.mjs ${p.name}`);
if (J.timing && !index.includes(`data-duration="${J.timing.total}"`)) H('index.html length differs from the timing — run assemble.mjs');
// poster: the biggest text on frame 0
const f1 = path.join(framesDir, `${J.cuts[0]?.id}.html`);
if (existsSync(f1)) {
  const sizes = [...readFileSync(f1, 'utf8').matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => +m[1]);
  const min = 110 * (cfg.format.width / 1080);
  if (!sizes.length || Math.max(...sizes) < min) S(`frame 0's source has no font-size of ${Math.round(min)}px or more — the opening frame is the poster (title + hook over the key visual). This scans the source only: judge the real size on the sheet`);
}

// ── audio + assets ──
const A = readJSON(path.join(p.hf, 'audio.json'), null);
if (J.timing && !A) S(`no audio.json — run node pipeline/audio.mjs ${p.name} (music and effects)`);
for (const s of A?.sfx || []) if (!existsSync(path.join(p.hf, s.file))) H(`effect file missing: ${s.file}`);
if (A?.bgm && !existsSync(path.join(p.hf, A.bgm.file))) H('music file missing — run audio.mjs');
if (A && !(A.sfx || []).length) S('no sound effects — give visual events (entrances, impacts, reveals) a sound');
const readme = existsSync(path.join(p.dir, 'README.md')) ? readFileSync(path.join(p.dir, 'README.md'), 'utf8') : '';
const facts = readme.split('## Facts')[1]?.split('\n## ')[0] || '';
// the plan's promises (README "Concept and payoff", ② plan): one device for the whole video, and where each part of the answer is paid
const plan = readme.split('## Concept and payoff')[1]?.split('\n## ')[0];
if (plan == null) S('README has no "## Concept and payoff" section — copy it from templates/project/README.md and fill it in');
else {
  const line = (name) => (plan.match(new RegExp(`^- ${name}[^:\\n]*:[ \\t]*(.*)$`, 'mi'))?.[1] || '').trim();
  if (!/→|->/.test(line('Concept'))) H('README "Concept": write it as "<fact> → <device that shows it>"');
  for (const k of ['Answer', 'Why', 'Action', 'Condition']) {
    const v = line(k);
    if (!v) H(`README payoff "${k}": name the cut that pays it, or "none — <reason>"`);
    else if (!/^none\b/i.test(v) && !ids.some((id) => v.includes(id))) H(`README payoff "${k}": "${v.slice(0, 50)}" names no cut of this video (${ids.join(', ')})`);
    else if (/^none\W*$/i.test(v)) H(`README payoff "${k}": "none" needs a reason`);
  }
  const cold = (readme.match(/^- Cold read[^:\n]*:[ \t]*(.*)$/mi)?.[1] || '').trim();
  if (J.timing && !cold) S('README "Cold read" is empty — show poster-notext.jpg, then poster.jpg, to someone who has not read the script (④, step 1)');
  else if (/picture:\s*(none|nothing|opposite)/i.test(cold)) H('README "Cold read": the picture does not show what the hook points at — change the picture, not the words, and read it again');
}
if (!/^\|(?!\s*Claim|\s*-)/m.test(facts)) S('README "Facts" has no rows — every on-screen claim needs a checked source');
for (const sub of ['images', 'clips']) {
  const d = path.join(p.hf, 'assets', sub);
  for (const f of existsSync(d) ? readdirSync(d).filter((x) => !x.startsWith('.')) : []) if (!readme.includes(f)) S(`assets/${sub}/${f} is not listed under README "Assets and sources" (licence + source)`);
}

const print = () => {
  for (const m of hard) console.log(`✗ ${m}`);
  for (const m of soft) console.log(`! ${m}`);
};
print();
if (hard.length) { console.log(`\n${hard.length} hard failure(s) — fix them before rendering.`); process.exit(1); }

// ── HyperFrames lint / check / stills ──
console.log('\n· hyperframes lint');
const lint = hf(['lint', p.hf], { allowFail: true });
if (lint.status !== 0) { console.log('✗ lint failed — fix the errors above'); process.exit(1); }
if (quick) { console.log(`\n✓ quick check passed${soft.length ? ` with ${soft.length} warning(s)` : ''}`); process.exit(0); }

console.log('\n· hyperframes check (runtime, layout, motion, contrast)');
const chk = hf(['check', p.hf, '--no-cache'], { capture: true, allowFail: true });
const chkOut = `${chk.stdout || ''}${chk.stderr || ''}`;
console.log(chkOut.split('\n').filter((l) => !/check: [a-z]+ \d+\/\d+/i.test(l) && l.trim()).join('\n'));
const chkErrors = [...chkOut.matchAll(/(\d+) error\(s\)/g)].reduce((a, m) => a + +m[1], 0);
if (chkErrors) H(`hyperframes check found ${chkErrors} error(s) (above) — overlapping or unreadable text; fix them`);
else if (chk.status !== 0) S('hyperframes check reported warnings (above) — read each: off-safe-zone text, contrast, lines on screen too briefly');

makeSheet(null);
print();
if (hard.length) { console.log(`\n${hard.length} hard failure(s) — fix them before rendering.`); process.exit(1); }
console.log(`\n✓ ready to render${soft.length ? ` — ${soft.length} warning(s) to judge first` : ''}: node pipeline/render.mjs ${p.name}`);

/** Stills at the given times (default: 0–3 s every 0.5 s + start/middle/end of every cut + --at) → output/review/sheet.jpg */
function makeSheet(only) {
const extra = (() => { const i = args.indexOf('--at'); return i >= 0 ? args[i + 1].split(',').map(Number).filter(Number.isFinite) : []; })();
const total = J.timing.total;
const times = [...new Set((only || [0, 0.5, 1, 1.5, 2, 2.5, 3, ...J.cuts.flatMap((c) => [c.start + 0.35, c.start + c.dur / 2, c.start + c.dur - 0.25]), ...extra])
  .filter((t) => t >= 0 && t < total).map((t) => r3(t)))].sort((a, b) => a - b);
const snapDir = path.join(p.out, 'review', 'snap');
rmSync(snapDir, { recursive: true, force: true }); mkdirSync(snapDir, { recursive: true });
console.log(`\n· snapshot ${times.length} stills`);
const snap = hf(['snapshot', p.hf, '--at', times.join(','), '--no-end', '--output', snapDir, '--json'], { capture: true, allowFail: true });
const pngs = readdirSync(snapDir).filter((f) => f.endsWith('.png'));
if (snap.status !== 0 || !pngs.length) { console.log(`! snapshots failed\n${(snap.stderr || snap.stdout || '').trim().split('\n').slice(-6).join('\n')}`); }
else {
  const at = (f) => +(f.match(/([\d.]+)s?\.png$/)?.[1] ?? NaN);
  const seq = path.join(p.out, 'review', 'seq');
  rmSync(seq, { recursive: true, force: true }); mkdirSync(seq, { recursive: true });
  const ordered = pngs.map((f) => ({ f, t: at(f) })).sort((a, b) => a.t - b.t);
  ordered.forEach((x, i) => copyFileSync(path.join(snapDir, x.f), path.join(seq, `${String(i + 1).padStart(4, '0')}.png`)));
  const cols = 6, rows = Math.ceil(ordered.length / cols);
  const sheet = path.join(p.out, 'review', 'sheet.jpg');
  ffmpeg(['-framerate', '1', '-i', path.join(seq, '%04d.png'), '-vf', `scale=270:-2,pad=280:490:5:5:white,tile=${cols}x${rows}:color=white`, '-frames:v', '1', '-q:v', '3', sheet]);
  rmSync(seq, { recursive: true, force: true });
  console.log(`  sheet → ${rel(sheet)}  (left→right, top→bottom; times: ${ordered.map((x) => x.t).join(', ')})`);
  if (ordered[0].t === 0) poster(path.join(snapDir, ordered[0].f));
}
}

/** Frame 0 alone, and frame 0 with every letter invisible (made from a throwaway copy — the project is not touched). */
function poster(png) {
  const dir = path.join(p.out, 'review'), tmp = path.join(os.tmpdir(), `nt-notext-${process.pid}`), shots = path.join(tmp, 'shots');
  ffmpeg(['-i', png, '-q:v', '2', path.join(dir, 'poster.jpg')]);
  try {
    cpSync(p.hf, path.join(tmp, 'hf'), { recursive: true });
    const NOTEXT = '<style>*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important}svg text,svg tspan{fill:transparent!important;stroke:transparent!important}</style>';
    const index = path.join(tmp, 'hf', 'index.html');
    writeFileSync(index, readFileSync(index, 'utf8').replace('</head>', `${NOTEXT}</head>`));
    hf(['snapshot', path.join(tmp, 'hf'), '--at', '0', '--no-end', '--output', shots, '--json'], { capture: true, allowFail: true });
    const shot = existsSync(shots) ? readdirSync(shots).find((f) => f.endsWith('.png')) : null;
    if (!shot) { console.log('! could not make poster-notext.jpg'); return; }
    ffmpeg(['-i', path.join(shots, shot), '-q:v', '2', path.join(dir, 'poster-notext.jpg')]);
    console.log(`  poster → ${rel(path.join(dir, 'poster.jpg'))} · without its text: ${rel(path.join(dir, 'poster-notext.jpg'))}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
