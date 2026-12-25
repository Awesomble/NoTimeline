#!/usr/bin/env node
// ③ Timing — the voice decides how long every cut is. Run after voice.mjs and whenever a line changes.
//   node pipeline/timing.mjs <p>            process the voice, set every cut's start/dur, find each word's time
//   node pipeline/timing.mjs <p> --show     print each cut's words with their time inside the cut (for choreography)
//
// What it does
//   1. voice/<id>.wav → hyperframes/assets/voice/<id>.wav: trims silence, speeds up by studio.json voice.tempo, levels to voice LUFS
//      (voice.provider "none": no narration — each cut lasts as long as its line takes to read, plus hold)
//   2. cut.dur = voiceAt (lead-in) + spoken length + tail (default 0.3 s) + hold (extra reading time you set per cut)
//   3. word times: transcribes the narration once (`hyperframes transcribe`, local Whisper) and lines the words up with the script;
//      if transcription is off or fails, spreads the words over each line by length (captions.words = "estimate")
// Writes start/dur/voiceAt/voiceDur into cuts.json, hyperframes/words.json and output/narration.wav.
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { config, project, loadCuts, saveCuts, readJSON, writeJSON, duration, ffmpeg, hf, die, rel, r3, tokens, norm, cutText } from './lib/core.mjs';

const args = process.argv.slice(2);
const p = project(args.find((a) => !a.startsWith('--')), 'usage: node pipeline/timing.mjs <project> [--show]');
const cfg = config(p);
const fps = cfg.format.fps;
const J = loadCuts(p);
const wordsFile = path.join(p.hf, 'words.json');

if (args.includes('--show')) {
  const W = readJSON(wordsFile);
  for (const c of J.cuts) {
    const a0 = c.voiceAt ?? c.textAt, sp = c.voiceDur ?? c.textDur;
    console.log(`\n${c.id}  start ${c.start}s  dur ${c.dur}s  ${c.voiceDur ? 'voice' : 'text'} ${a0 != null ? `${a0}→${r3(a0 + sp)}s` : '—'} (times below are inside the cut — use them as at('word') in the frame)`);
    for (const w of W.cuts[c.id] || []) console.log(`  ${(w.s - c.start).toFixed(2).padStart(6)}  ${w.w}`);
  }
  process.exit(0);
}

const tempo = cfg.voice.tempo || 1;
const noVoice = cfg.voice.provider === 'none';
const readTime = (line) => (['ja', 'zh'].includes(cfg.language) ? 0.12 * [...line.replace(/\s/g, '')].length : 0.28 * tokens(line).length) + 0.5;
const atempo = (t) => { const f = []; let x = t; while (x > 2) { f.push('atempo=2'); x /= 2; } while (x < 0.5) { f.push('atempo=0.5'); x /= 0.5; } f.push(`atempo=${x.toFixed(4)}`); return f.join(','); };
const VOICE_PEAK = 0.56;   // −5 dBFS: speech has a few sharp peaks (well under 1 % of it) that would leave no room for a sound effect on the same word
const voiceOut = path.join(p.hf, 'assets', 'voice');
mkdirSync(voiceOut, { recursive: true });

// 1–2. process each line and lay the cuts end to end
let t = 0;
for (const [i, c] of J.cuts.entries()) {
  const line = cutText(c).trim();
  if (line && noVoice) {
    // no narration: the line is on-screen text; give it reading time
    delete c.voiceAt; delete c.voiceDur;
    c.textAt = c.textAt ?? 0.15;
    c.textDur = r3(readTime(line));
    c.dur = c.textAt + c.textDur + (c.tail ?? 0.3) + (c.hold ?? 0);
  } else if (line) {
    delete c.textAt; delete c.textDur;
    const raw = path.join(p.dir, 'voice', `${c.id}.wav`);
    if (!existsSync(raw)) die(`${c.id}: no voice yet — run node pipeline/voice.mjs ${p.name}`);
    const out = path.join(voiceOut, `${c.id}.wav`);
    const trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02';
    ffmpeg(['-i', raw, '-af', `${trim},areverse,${trim},areverse,${tempo !== 1 ? atempo(tempo) + ',' : ''}loudnorm=I=${cfg.audio.voiceLufs}:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=${VOICE_PEAK}:level=disabled:attack=3:release=60`, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', out]);
    c.voiceDur = r3(duration(out));
    c.voiceAt = c.voiceAt ?? (i === 0 ? 0.05 : 0.1);
    c.dur = c.voiceAt + c.voiceDur + (c.tail ?? 0.3) + (c.hold ?? 0);
  } else {
    delete c.voiceAt; delete c.voiceDur; delete c.textAt; delete c.textDur;
    c.dur = c.hold ?? c.dur ?? 2;
  }
  c.dur = r3(Math.ceil(c.dur * fps - 1e-6) / fps);
  c.start = r3(t);
  t += c.dur;
}
const total = r3(t);

// narration track (all lines at their real times) — used for transcription and level checks
mkdirSync(p.out, { recursive: true });
const narr = path.join(p.out, 'narration.wav');
const spoken = J.cuts.filter((c) => c.voiceDur);
if (spoken.length) {
  const inputs = spoken.flatMap((c) => ['-i', path.join(voiceOut, `${c.id}.wav`)]);
  const chains = spoken.map((c, i) => `[${i}:a]adelay=${Math.round((c.start + c.voiceAt) * 1000)}:all=1[a${i}]`);
  const mix = `${spoken.map((_, i) => `[a${i}]`).join('')}amix=inputs=${spoken.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total}[out]`;
  ffmpeg([...inputs, '-filter_complex', `${chains.join(';')};${mix}`, '-map', '[out]', '-t', String(total), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', narr]);
}

// 3. word times
const estimate = (c) => {
  const words = tokens(cutText(c));
  const weight = (w) => w.length + 2 + (/[,;:]$/.test(w) ? 4 : /[.!?]$/.test(w) ? 7 : 0);
  const sum = words.reduce((a, w) => a + weight(w), 0);
  const at = c.voiceAt ?? c.textAt, span = c.voiceDur ?? c.textDur;
  const s0 = c.start + at; let acc = 0;
  return words.map((w) => { const s = s0 + (acc / sum) * span; acc += weight(w); return { w, s: r3(s), e: r3(s0 + (acc / sum) * span) }; });
};

/** Line up script words with transcribed words (edit-distance alignment); unmatched words are interpolated. */
function align(c, heard) {
  const words = tokens(cutText(c));
  const a = c.start + c.voiceAt - 0.25, b = c.start + c.voiceAt + c.voiceDur + 0.25;
  const T = heard.filter((h) => h.end >= a && h.start <= b);
  if (!T.length) return estimate(c);
  const S = words.map(norm), H = T.map((h) => norm(h.text));
  const same = (x, y) => x && y && (x === y || (x.length >= 4 && y.length >= 4 && x.slice(0, 4) === y.slice(0, 4)));
  const n = S.length, m = H.length;
  const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + (same(S[i - 1], H[j - 1]) ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
  const at = new Array(n).fill(null);
  for (let i = n, j = m; i > 0 && j > 0;) {
    const diag = D[i - 1][j - 1] + (same(S[i - 1], H[j - 1]) ? 0 : 1);
    if (D[i][j] === diag) { at[i - 1] = T[j - 1]; i--; j--; } else if (D[i][j] === D[i - 1][j] + 1) i--; else j--;
  }
  const est = estimate(c);
  const out = words.map((w, i) => (at[i] ? { w, s: r3(at[i].start), e: r3(at[i].end) } : null));
  // fill gaps between known neighbours, keeping the estimate's proportions
  for (let i = 0; i < n; i++) if (!out[i]) {
    let L = i - 1; while (L >= 0 && !out[L]) L--;
    let R = i + 1; while (R < n && !out[R]) R++;
    const lo = L >= 0 ? out[L].e : est[0].s, hi = R < n ? out[R].s : est[n - 1].e;
    const e0 = L >= 0 ? est[L].e : est[0].s, e1 = R < n ? est[R].s : est[n - 1].e;
    const f = (x) => lo + ((x - e0) / Math.max(1e-6, e1 - e0)) * (hi - lo);
    out[i] = { w: words[i], s: r3(f(est[i].s)), e: r3(f(est[i].e)) };
  }
  // stay inside this cut's own voice (a word matched to the neighbouring cut's audio is pulled back in), and keep order
  const lo = c.start + c.voiceAt - 0.05, hi = c.start + c.voiceAt + c.voiceDur;
  for (const o of out) { o.s = r3(Math.min(Math.max(o.s, lo), hi - 0.05)); o.e = r3(Math.min(Math.max(o.e, o.s + 0.05), hi)); }
  for (let i = 1; i < n; i++) if (out[i].s < out[i - 1].s) out[i].s = out[i - 1].s;
  return out;
}

let method = noVoice ? 'reading time' : cfg.captions.words === 'estimate' ? 'estimate' : 'transcribe';
let heard = [];
if (method === 'transcribe') {
  const tdir = path.join(p.out, 'transcribe');
  rmSync(tdir, { recursive: true, force: true }); mkdirSync(tdir, { recursive: true });
  const lang = cfg.language || 'en';
  const model = cfg.captions.model || (lang === 'en' ? 'small.en' : 'small');
  console.log(`· transcribing the narration (local Whisper ${model} — the first run downloads the model) …`);
  const r = hf(['transcribe', narr, '--dir', tdir, '--model', model, ...(lang === 'en' ? [] : ['--language', lang]), '--json'], { capture: true, allowFail: true });
  const f = path.join(tdir, 'transcript.json');
  if (r.status === 0 && existsSync(f)) heard = readJSON(f);
  else { console.log(`  transcription failed — spreading words by length instead\n  ${(r.stderr || '').trim().split('\n').slice(-2).join(' ')}`); method = 'estimate'; }
}
const W = { method, total, cuts: {} };
for (const c of J.cuts.filter((x) => x.voiceDur || x.textDur)) W.cuts[c.id] = method === 'transcribe' ? align(c, heard) : estimate(c);
writeJSON(wordsFile, W);

J.timing = { total, fps, tempo: noVoice ? null : tempo, words: method };
saveCuts(p, J);
for (const c of J.cuts) console.log(`  ${c.id.padEnd(18)} start ${String(c.start).padStart(7)}  dur ${String(c.dur).padStart(6)}${c.voiceDur ? `  voice ${c.voiceDur}s` : c.textDur ? `  text ${c.textDur}s` : '  (no line)'}`);
console.log(`✓ ${J.cuts.length} cuts, ${total}s total · words by ${method} → ${rel(wordsFile)}\n  next: node pipeline/audio.mjs ${p.name}  (then captions → assemble)`);
