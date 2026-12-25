#!/usr/bin/env node
// ④ Assemble — wire cuts, voice, music, effects and captions into hyperframes/index.html. Safe to run any time.
//   node pipeline/assemble.mjs <p>
//
// - writes the block between <!-- tracks:start --> and <!-- tracks:end --> (everything else in index.html is yours)
// - sets each frame file's data-duration to its cut's length, so re-timing never leaves a frame too short or too long
// - creates a labelled placeholder for any cut whose frame file does not exist yet (check.mjs reports placeholders)
//
// A frame is hyperframes/compositions/frames/<cut id>.html — times inside a frame start at 0 = the cut's start.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { config, project, loadCuts, readJSON, die, rel, r3, cutText, scriptJSON } from './lib/core.mjs';

const p = project(process.argv[2], 'usage: node pipeline/assemble.mjs <project>');
const cfg = config(p);
const J = loadCuts(p);
if (!J.timing?.total) die(`no timing yet — run node pipeline/timing.mjs ${p.name}`);
const total = J.timing.total;
const { width: WD, height: HT } = cfg.format;
const A = readJSON(path.join(p.hf, 'audio.json'), { bgm: null, sfx: [] });
const indexFile = path.join(p.hf, 'index.html');
if (!existsSync(indexFile)) die(`${rel(indexFile)} is missing — was this project made with pipeline/new.mjs?`);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const framesDir = path.join(p.hf, 'compositions', 'frames');
mkdirSync(framesDir, { recursive: true });

const placeholder = (c) => `<template>
<style>
#f-${c.id}{position:absolute;inset:0;width:${WD}px;height:${HT}px;overflow:hidden}
#f-${c.id}-bg{position:absolute;inset:0;background:var(--bg,#111)}
#f-${c.id} .ph{position:absolute;left:80px;right:80px;top:420px;color:var(--ink,#eee);font-family:inherit}
#f-${c.id} .ph b{display:block;font-size:44px;letter-spacing:.08em;color:var(--alert,#f55);margin-bottom:28px}
#f-${c.id} .ph p{font-size:52px;line-height:1.25;font-weight:700;margin:0 0 28px}
#f-${c.id} .ph i{display:block;font-size:36px;line-height:1.3;color:var(--muted,#999);font-style:normal}
</style>
<div id="f-${c.id}" data-composition-id="${c.id}" data-start="0" data-duration="${c.dur}" data-width="${WD}" data-height="${HT}" data-placeholder="1">
  <div id="f-${c.id}-bg"></div>
  <div class="ph"><b>PLACEHOLDER · ${esc(c.id)}</b><p>${esc(c.visual || 'No visual described yet.')}</p><i>${esc(cutText(c))}</i></div>
</div>
<script>(()=>{const tl=gsap.timeline({paused:true});tl.set({}, {}, ${c.dur});window.__timelines=window.__timelines||{};window.__timelines[${JSON.stringify(c.id)}]=tl;})();</script>
</template>
`;

const lines = [];
let made = 0, synced = 0;
for (const c of J.cuts) {
  const f = path.join(framesDir, `${c.id}.html`);
  if (!existsSync(f)) { writeFileSync(f, placeholder(c)); made++; }
  else {
    // keep the frame root's data-duration equal to the cut length
    const src = readFileSync(f, 'utf8');
    const re = new RegExp(`(data-composition-id="${c.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*?data-duration=")([\\d.]+)(")`);
    const next = src.replace(re, (_, a, d, b) => (Math.abs(+d - c.dur) > 1e-6 ? (synced++, `${a}${c.dur}${b}`) : _));
    if (next !== src) writeFileSync(f, next);
  }
  lines.push(`    <div id="el-${c.id}" class="scene clip" data-composition-id="${c.id}" data-composition-src="compositions/frames/${c.id}.html" data-start="${c.start}" data-duration="${c.dur}" data-track-index="1"></div>`);
}
for (const c of J.cuts) if (c.voiceDur) lines.push(`    <audio id="el-${c.id}-voice" src="assets/voice/${c.id}.wav" data-start="${r3(c.start + c.voiceAt)}" data-duration="${c.voiceDur}" data-track-index="10"></audio>`);
if (A.bgm) lines.push(`    <audio id="el-bgm" src="${A.bgm.file}" data-start="0" data-duration="${total}" data-volume="${A.bgm.volume ?? 1}" data-track-index="11"></audio>`);
A.sfx.forEach((s, i) => lines.push(`    <audio id="el-sfx-${s.id}" src="${s.file}" data-start="${s.t}" data-duration="${s.dur}" data-volume="${s.volume}" data-track-index="${20 + i}"></audio>`));
const capFile = path.join(p.hf, 'compositions', 'captions.html');
if (existsSync(capFile)) lines.push(`    <div id="el-captions" class="clip" data-track-kind="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${total}" data-track-index="5" style="position:absolute;inset:0;z-index:9000;pointer-events:none"></div>`);
else console.log(`  · no captions yet — run node pipeline/captions.mjs ${p.name}`);

let html = readFileSync(indexFile, 'utf8');
// word times for frames: window.__at("<cut id>", "<word>"[, nth]) → seconds inside that cut; window.__dur("<cut id>") → the cut's length (docs/frames.md)
const W = readJSON(path.join(p.hf, 'words.json'), { cuts: {} });
const local = Object.fromEntries(J.cuts.map((c) => [c.id, (W.cuts[c.id] || []).map((w) => [w.w, r3(w.s - c.start)])]));
const durs = Object.fromEntries(J.cuts.map((c) => [c.id, c.dur]));
const wordsScript = `<script id="nt-words">window.__words=${scriptJSON(local)};window.__cuts=${scriptJSON(durs)};window.__dur=function(cut){return (window.__cuts||{})[cut]||0;};window.__at=function(cut,word,nth){var l=(window.__words||{})[cut]||[],n=nth||1,f=function(s){return String(s).toLowerCase().normalize('NFKD').replace(/[^\\p{L}\\p{N}]/gu,'')};for(var i=0;i<l.length;i++)if(f(l[i][0])===f(word)&&--n===0)return l[i][1];console.error('[__at] no word "'+word+'" in '+cut);return 0;};</script>`;
html = /<script id="nt-words">[\s\S]*?<\/script>/.test(html) ? html.replace(/<script id="nt-words">[\s\S]*?<\/script>/, () => wordsScript) : html.replace(/(<script src="assets\/vendor\/gsap\.min\.js"><\/script>)/, (m) => `${m}\n  ${wordsScript}`);
const start = html.indexOf('<!-- tracks:start'), end = html.indexOf('<!-- tracks:end -->');
if (start < 0 || end < 0) die(`${rel(indexFile)} lost its <!-- tracks:start --> / <!-- tracks:end --> markers`);
const head = html.slice(0, html.indexOf('-->', start) + 3);
html = `${head}\n${lines.join('\n')}\n    ${html.slice(end)}`;
html = html.replace(/(<div id="root"[^>]*?data-duration=")[\d.]+(")/, `$1${total}$2`);
writeFileSync(indexFile, html);
console.log(`✓ ${J.cuts.length} cuts · ${J.cuts.filter((c) => c.voiceDur).length} voice · ${A.bgm ? 'music · ' : ''}${A.sfx.length} effects · ${total}s → ${rel(indexFile)}${made ? `\n  · ${made} placeholder frame(s) created — replace them before rendering` : ''}${synced ? `\n  · ${synced} frame duration(s) updated to the new timing` : ''}`);
