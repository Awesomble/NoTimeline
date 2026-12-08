#!/usr/bin/env node
// ④ Captions — burned-in subtitles. Run after timing.mjs (and again after any line or timing change).
//   node pipeline/captions.mjs <p>    → hyperframes/compositions/captions.html
//
// Languages (studio.json):
//   language            what the script (cuts[].say) is written in — the spoken language, or the on-screen text when there is no narration
//   captions.language   the main caption line ("" = same as language)
//   captions.second     an optional second, smaller line in another language ("" = off)
// Same language as the script → word by word: every word rises in when it is spoken, "keywords" get a highlight box.
// Another language → subtitles from cuts[].sub (written by you in that language): whole phrases, cinema style, timed over the
// cut's spoken span; "subKeywords" get the highlight. The second line always comes from cuts[].sub.
// The band starts at captions.top (default y 1330 of 1920) — docs/safe-zones.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { config, project, loadCuts, readJSON, die, rel, r3, norm, cutText } from './lib/core.mjs';

const p = project(process.argv[2], 'usage: node pipeline/captions.mjs <project>');
const cfg = config(p);
const J = loadCuts(p);
const W = readJSON(path.join(p.hf, 'words.json'));
if (!J.timing?.total) die(`no timing yet — run node pipeline/timing.mjs ${p.name}`);
const { width: WD, height: HT } = cfg.format;
const C = cfg.brand.colors;
const isCjk = (l) => ['ko', 'ja', 'zh'].includes(l);
const noSpaces = (l) => ['ja', 'zh'].includes(l);
const family = (l) => (isCjk(l) ? `${cfg.brand.cjkFontFamily},${cfg.brand.fontFamily}` : cfg.brand.fontFamily);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const script = cfg.language;
const main = cfg.captions.language || script;
const second = cfg.captions.second && cfg.captions.second !== main ? cfg.captions.second : '';
const maxW = cfg.captions.maxWords, maxC = cfg.captions.maxChars;
const k = WD / 1080;
const top = Math.round(HT * ((cfg.captions.top ?? 1330) / 1920));
const band = second ? { top: top - Math.round(20 * k), height: Math.round(140 * k) } : { top, height: Math.round(170 * k) };
const band2 = { top: band.top + band.height + Math.round(6 * k), height: Math.round(64 * k) };
const L = Math.round(90 * k), WW = Math.round(900 * k);

const needSub = main !== script || second;
if (needSub) for (const c of J.cuts) if (cutText(c).trim() && !String(c.sub || '').trim()) die(`${c.id}: captions in ${main !== script ? main : second} need "sub" — the line written in that language (see the /video skill, ② plan)`);

// the spoken (or shown) span of each cut, from words.json
const span = (c) => { const w = W.cuts[c.id]; return w?.length ? { s: w[0].s, e: w.at(-1).e } : null; };

// word-by-word groups (main line, same language as the script)
const wordGroups = [];
if (main === script) for (const c of J.cuts) {
  const words = W.cuts[c.id];
  if (!words?.length) continue;
  const keys = (c.keywords || []).map((x) => String(x).split(/\s+/).map(norm));
  const isKey = words.map(() => false);
  for (const kk of keys) for (let i = 0; i + kk.length <= words.length; i++) if (kk.every((x, j) => norm(words[i + j].w) === x)) for (let j = 0; j < kk.length; j++) isKey[i + j] = true;
  let cur = [];
  const flush = () => { if (cur.length) wordGroups.push({ cut: c, words: cur }); cur = []; };
  words.forEach((w, i) => {
    const chars = cur.reduce((a, x) => a + x.w.length + 1, 0) + w.w.length;
    if (cur.length && (cur.length >= maxW || chars > maxC)) flush();
    cur.push({ ...w, k: isKey[i] });
    if (/[.!?;:,]$/.test(w.w) || /[。！？、，]$/.test(w.w)) flush();
  });
  flush();
}
wordGroups.forEach((g, i) => {
  const next = wordGroups[i + 1];
  g.s = Math.max(g.cut.start, g.words[0].s - 0.04);
  g.e = next && next.cut === g.cut ? next.words[0].s - 0.04 : Math.min(g.cut.start + g.cut.dur, g.words.at(-1).e + 0.35);
  if (next && next.cut !== g.cut) g.e = Math.min(g.e, next.words[0].s - 0.04);
  g.e = Math.max(g.e, g.s + 0.25);
});

// phrase groups from cuts[].sub, spread over the cut's span by length (cinema-style subtitles)
function phraseGroups(lang, limit) {
  const out = [];
  for (const c of J.cuts) {
    const sp = span(c), text = String(c.sub || '').trim();
    if (!sp || !text) continue;
    const len = (s) => (noSpaces(lang) ? [...s.replace(/\s/g, '')].length : s.length);
    let parts = text.match(/[^.!?。！？]+[.!?。！？]*/g)?.map((s) => s.trim()).filter(Boolean) || [text];
    parts = parts.flatMap((s) => (len(s) <= limit ? [s] : s.match(/[^,，、;；]+[,，、;；]*/g).map((x) => x.trim()).filter(Boolean)));
    const merged = [];
    for (const s of parts) { const last = merged.at(-1); if (last && len(last) + len(s) + 1 <= limit) merged[merged.length - 1] = `${last} ${s}`; else merged.push(s); }
    const total = merged.reduce((a, s) => a + len(s), 0);
    const end = Math.min(c.start + c.dur, sp.e + 0.35);
    let acc = 0;
    for (const s of merged) {
      const a = sp.s - 0.04 + (acc / total) * (end - sp.s);
      acc += len(s);
      const b = sp.s - 0.04 + (acc / total) * (end - sp.s);
      out.push({ cut: c, text: s, s: Math.max(c.start, a), e: Math.max(b, a + 0.4), keys: c.subKeywords || [] });
    }
  }
  return out;
}
const lineGroups = main !== script ? phraseGroups(main, isCjk(main) ? 18 : Math.round(maxC * 1.8)) : [];
const secondGroups = second ? phraseGroups(second, isCjk(second) ? 22 : 44) : [];

const wordSpan = (g, w) => `<span class="w" data-t="${r3(w.s - g.s)}">${esc(w.w)}</span>`;
const wordHtml = (g) => {
  const parts = [];
  for (let i = 0; i < g.words.length;) {
    if (!g.words[i].k) { parts.push(wordSpan(g, g.words[i++])); continue; }
    const run = [];
    while (i < g.words.length && g.words[i].k) run.push(g.words[i++]);
    parts.push(`<span class="k">${run.map((w) => wordSpan(g, w)).join(' ')}</span>`);
  }
  return parts.join(' ');
};
const lineHtml = (g) => {
  let h = esc(g.text);
  for (const key of g.keys.filter(Boolean)) {
    const i = h.toLowerCase().indexOf(esc(key).toLowerCase());
    if (i >= 0) h = `${h.slice(0, i)}<span class="k"><span class="w">${h.slice(i, i + esc(key).length)}</span></span>${h.slice(i + esc(key).length)}`;
  }
  return h;
};

const rows = [
  ...wordGroups.map((g) => ({ cls: 'cap', mode: 'words', s: g.s, e: g.e, html: wordHtml(g) })),
  ...lineGroups.map((g) => ({ cls: 'cap', mode: 'line', s: g.s, e: g.e, html: lineHtml(g) })),
  ...secondGroups.map((g) => ({ cls: 'cap2', mode: 'line', s: g.s, e: g.e, html: lineHtml(g) })),
];
const total = J.timing.total;
const doc = `<template>
<style>
  #captions-root{position:absolute;inset:0;width:${WD}px;height:${HT}px;pointer-events:none}
  .cap{position:absolute;left:${L}px;width:${WW}px;top:${band.top}px;height:${band.height}px;display:flex;align-items:center;justify-content:center;text-align:center}
  .cap2{position:absolute;left:${L}px;width:${WW}px;top:${band2.top}px;height:${band2.height}px;display:flex;align-items:flex-start;justify-content:center;text-align:center}
  .line{display:block;font-family:${family(main)},sans-serif;font-weight:800;font-size:${Math.round((second ? 54 : 58) * k)}px;line-height:1.28;letter-spacing:-.01em;text-wrap:balance;color:${C.ink};paint-order:stroke fill;-webkit-text-stroke:${Math.round(9 * k)}px ${C.bg};text-shadow:0 3px 18px rgba(0,0,0,.55)}
  ${main === 'ko' ? '.cap .line{word-break:keep-all}' : ''}
  .cap2 .line{font-family:${family(second || main)},sans-serif;font-weight:700;font-size:${Math.round(38 * k)}px;line-height:1.25;-webkit-text-stroke:${Math.round(7 * k)}px ${C.bg};white-space:nowrap}
  .w{display:inline-block;transform-origin:50% 85%}
  .k{position:relative;display:inline-block;z-index:0;color:${C.bg};font-weight:900;-webkit-text-stroke:0;text-shadow:none;padding:.06em .26em .1em;margin:0 .12em;transform-origin:50% 60%}
  .k .w{position:relative;z-index:1;transform-origin:50% 60%}
  .k .hl{position:absolute;z-index:0;inset:0;border-radius:.16em;background:${C.accent};transform-origin:0 50%;box-shadow:0 0 0 ${Math.round(5 * k)}px ${C.bg},0 8px 20px rgba(0,0,0,.45)}
</style>
<div id="captions-root" data-composition-id="captions" data-start="0" data-duration="${total}" data-width="${WD}" data-height="${HT}">
${rows.map((r, i) => `  <div id="cap-${String(i).padStart(3, '0')}" class="clip ${r.cls}" data-start="${r3(r.s)}" data-duration="${r3(r.e - r.s)}" data-track-index="${r.cls === 'cap' ? 0 : 1}" data-mode="${r.mode}"><span class="line">${r.html}</span></div>`).join('\n')}
</div>
<script>(()=>{
  const tl = gsap.timeline({paused:true});
  try {
    document.querySelectorAll('#captions-root .clip').forEach(function(cap){
      const s = parseFloat(cap.dataset.start);
      cap.querySelectorAll('.k').forEach(function(k){ const hl=document.createElement('span'); hl.className='hl'; k.insertBefore(hl,k.firstChild); });
      if (cap.dataset.mode === 'line') {
        tl.fromTo(cap.querySelector('.line'), {opacity:0, y:${Math.round(14 * k)}}, {opacity:1, y:0, duration:.14, ease:'power2.out'}, s);
        cap.querySelectorAll('.k .hl').forEach(function(hl){ tl.fromTo(hl, {scaleX:0}, {scaleX:1, duration:.16, ease:'power4.out'}, s + .06); });
        return;
      }
      cap.querySelectorAll('.w').forEach(function(w){
        const t = s + parseFloat(w.dataset.t);
        const k = w.closest('.k');
        if (k && k.querySelector('.w') === w) {
          tl.fromTo(k, {opacity:0, scale:1.6, rotation:-6}, {opacity:1, scale:1, rotation:-2, duration:.34, ease:'back.out(2.6)'}, t);
          tl.fromTo(k.querySelector('.hl'), {scaleX:0}, {scaleX:1, duration:.16, ease:'power4.out'}, t);
        } else if (!k) {
          tl.fromTo(w, {opacity:0, y:${Math.round(26 * k)}}, {opacity:1, y:0, duration:.16, ease:'power3.out'}, t);
        }
      });
    });
  } catch (e) { console.error('[captions]', e); tl.clear(); }
  tl.set({}, {}, ${total});
  window.__timelines = window.__timelines || {};
  window.__timelines['captions'] = tl;
})();</script>
</template>
`;
const out = path.join(p.hf, 'compositions', 'captions.html');
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, doc);
console.log(`✓ captions → ${rel(out)} · main ${main}${main === script ? ' (word by word)' : ' (subtitles from "sub")'} ${wordGroups.length + lineGroups.length} groups${second ? ` · second line ${second} ${secondGroups.length} groups` : ''}`);
