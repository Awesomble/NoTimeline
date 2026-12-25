#!/usr/bin/env node
// ③ Voice — synthesize every cut's line with the provider in studio.json.
//   node pipeline/voice.mjs <p>                 make missing or out-of-date lines (unchanged lines are reused)
//   node pipeline/voice.mjs <p> --only 03-why   remake just these cut ids (comma separated)
//   node pipeline/voice.mjs <p> --status        show which lines are current, stale or missing — makes nothing
//   node pipeline/voice.mjs --voices [elevenlabs|typecast] [--find <word>]   list a paid service's voices with their ids (free)
//
// Output: projects/<p>/voice/<cut id>.wav (raw, as the provider spoke it) + voice/manifest.json.
// A line is reused while its text, speaker, provider, voice and speed are unchanged — a paid line is bought once.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { config, project, loadCuts, readJSON, writeJSON, hash, duration, ffmpeg, die, rel, cutText, requireKey } from './lib/core.mjs';
import { synth, listVoices, voiceHelp, PAID } from './providers/voice.mjs';

const args = process.argv.slice(2);
if (args.includes('--voices')) {
  const c = config(), asked = args[args.indexOf('--voices') + 1], service = PAID[asked] ? asked : c.voice.provider;
  if (!PAID[service]) die('--voices lists a paid service: node pipeline/voice.mjs --voices elevenlabs (or typecast). Kokoro\'s voices are in docs/providers.md; macOS voices: say -v "?"');
  const word = args.includes('--find') ? String(args[args.indexOf('--find') + 1] || '').toLowerCase() : '';
  const hit = new RegExp(`(?<![a-z])${word.replace(/[^\p{L}\p{N} ]/gu, '.')}`);      // "male" is not a hit in "female"
  const list = (await listVoices(service, c)).filter((v) => hit.test(`${v.name} ${v.about}`.toLowerCase()));
  for (const v of list.slice(0, 40)) console.log(`${v.id}  ${v.name}${v.about ? `  (${v.about})` : ''}`);
  console.log(`${list.length ? `✓ ${list.length} voice(s)${list.length > 40 ? ' — the first 40 are shown; narrow them with --find <word>, e.g. --find female' : ''}` : '· no voice matches'}\n  listen: ${PAID[service].voices}\n  use one: node pipeline/setup.mjs --voice ${service} --narrator <voice id>`);
  process.exit(0);
}
const p = project(args.find((a) => !a.startsWith('--')), 'usage: node pipeline/voice.mjs <project> [--only id,id] [--status]');
const only = (() => { const i = args.indexOf('--only'); return i >= 0 ? args[i + 1]?.split(',') : null; })();
const cfg = config(p);
if (cfg.voice.provider === 'none') { console.log(`· no narration (studio.json voice.provider = "none") — nothing to synthesize; next: node pipeline/timing.mjs ${p.name}`); process.exit(0); }
const J = loadCuts(p);
const dir = path.join(p.dir, 'voice');
mkdirSync(dir, { recursive: true });
const manFile = path.join(dir, 'manifest.json');
const man = readJSON(manFile, {});

// a line's fingerprint: its words, who says them with which voice, and how — changing one speaker's voice never re-makes the other speaker's lines
const voiceOf = (who) => cfg.voice.cast?.[who || 'narrator'] ?? cfg.voice.cast?.narrator ?? '';
const keyOf = (c) => hash({ turns: (c.turns?.length ? c.turns : [{ speaker: c.speaker, say: c.say }]).map((t) => [voiceOf(t.speaker), t.say]), provider: cfg.voice.provider, speed: cfg.voice.speed, model: cfg.voice[cfg.voice.provider]?.model, emotion: cfg.voice[cfg.voice.provider]?.emotion });      // the last two exist only for paid voices
const cuts = J.cuts.filter((c) => cutText(c).trim());
if (only) for (const id of only) if (!cuts.some((c) => c.id === id)) die(`no cut "${id}" with a line in cuts.json`);
const state = (c) => { const f = path.join(dir, `${c.id}.wav`); return !existsSync(f) ? 'missing' : man[c.id]?.key === keyOf(c) ? 'current' : 'stale'; };

if (args.includes('--status')) {
  for (const c of cuts) console.log(`${state(c).padEnd(8)} ${c.id}  ${cutText(c).slice(0, 70)}`);
  process.exit(0);
}

const todo = cuts.filter((c) => (only ? only.includes(c.id) : state(c) !== 'current'));
const paid = PAID[cfg.voice.provider];
if (todo.length && paid) {
  requireKey(paid.key);
  if (todo.some((c) => (c.turns?.length ? c.turns : [c]).some((t) => !voiceOf(t.speaker)))) die(voiceHelp(cfg.voice.provider));
  console.log(`· sending ${todo.length} line(s), ${todo.reduce((n, c) => n + [...cutText(c)].length, 0)} characters, to ${paid.name} — billed by the character; finished lines are kept and not sent again`);
}
let made = 0;
for (const c of cuts) {
  const st = state(c);
  if (only ? !only.includes(c.id) : st === 'current') continue;
  const out = path.join(dir, `${c.id}.wav`);
  process.stdout.write(`· ${c.id} (${st}) … `);
  let info;
  if (c.turns?.length) {
    // several speakers in one cut: one file per turn, joined with a short breath
    const tmp = mkdtempSync(path.join(os.tmpdir(), 'nt-turns-'));
    try {
      const parts = [];
      for (const [i, t] of c.turns.entries()) { const f = path.join(tmp, `${i}.wav`); info = await synth(cfg, { text: t.say, speaker: t.speaker, out: f }); parts.push(f); }
      const gap = path.join(tmp, 'gap.wav');
      ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', '0.12', '-c:a', 'pcm_s16le', gap]);
      const list = path.join(tmp, 'list.txt');
      writeFileSync(list, parts.flatMap((f, i) => (i ? [gap, f] : [f])).map((f) => `file '${f}'`).join('\n'));
      ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'pcm_s16le', out]);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  } else info = await synth(cfg, { text: c.say, speaker: c.speaker, out });
  man[c.id] = { key: keyOf(c), provider: info.provider, voice: info.voice, seconds: +duration(out).toFixed(3) };
  writeJSON(manFile, man);
  console.log(`${man[c.id].seconds}s`);
  made++;
}
console.log(made ? `✓ ${made} line(s) synthesized into ${rel(dir)} — next: node pipeline/timing.mjs ${p.name}` : '✓ every line is current — nothing to synthesize');
