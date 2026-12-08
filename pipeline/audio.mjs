#!/usr/bin/env node
// ④ Sound — background music and sound effects. Run after timing.mjs, and again after you change cue lists.
//   node pipeline/audio.mjs --list              the sound library (CC0): effects by category, music by mood
//   node pipeline/audio.mjs <p>                 pick/cut the music, place every effect cue from cuts.json → hyperframes/audio.json
//   node pipeline/audio.mjs <p> --bgm <id|none> use this track (catalog id, a file in the project, or none)
//
// Effect cues live on each cut in cuts.json:
//   "sfx": [ { "sound": "whoosh-quick", "at": 0.15 },               seconds from the cut's start
//            { "sound": "impact-punch", "word": "never", "offset": -0.03, "volume": 0.8 } ]   on a spoken word
// "sound" is a catalog id (resources/sfx/catalog.json) or a file you put in projects/<p>/hyperframes/assets/sfx/ (CC0/your own only).
// Music: cuts.json "mood" (e.g. "upbeat", "calm", "tension", "playful", "serious", "emotional") or "bgm": "<track id>".
import { existsSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { config, project, loadCuts, readJSON, writeJSON, duration, ffmpeg, run, die, rel, r3, hash, RESOURCES, norm } from './lib/core.mjs';
import { addAssetRow } from './lib/readme.mjs';

const args = process.argv.slice(2);
const SFX = readJSON(path.join(RESOURCES, 'sfx', 'catalog.json'));
const MUSIC = readJSON(path.join(RESOURCES, 'music', 'catalog.json'));

if (args.includes('--list')) {
  const byCat = {};
  for (const s of SFX.sounds) (byCat[s.category] ||= []).push(s);
  console.log('SOUND EFFECTS (resources/sfx — CC0)');
  for (const [k, list] of Object.entries(byCat)) console.log(`  ${k}\n${list.map((s) => `    ${s.id.padEnd(22)} ${String(s.duration).padStart(5)}s  ${s.use}`).join('\n')}`);
  console.log('\nMUSIC (resources/music — CC0)');
  for (const m of MUSIC.tracks) console.log(`  ${m.id.padEnd(22)} energy ${m.energy}  ${m.moods.join(', ')}`);
  process.exit(0);
}

const p = project(args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--bgm'), 'usage: node pipeline/audio.mjs <project> [--bgm <id|none>] | --list');
const cfg = config(p);
const J = loadCuts(p);
if (!J.timing?.total) die(`no timing yet — run node pipeline/timing.mjs ${p.name}`);
const total = J.timing.total;
const W = readJSON(path.join(p.hf, 'words.json'), { cuts: {} });
const meta = { bgm: null, sfx: [] };

// ── music ──
const bgmArg = (() => { const i = args.indexOf('--bgm'); return i >= 0 ? args[i + 1] : null; })();
const want = bgmArg ?? J.bgm ?? null;
const bgmDir = path.join(p.hf, 'assets', 'bgm');
if (want !== 'none') {
  let track = want && MUSIC.tracks.find((m) => m.id === want);
  let src = track ? path.join(RESOURCES, 'music', track.file) : want && existsSync(path.join(p.hf, want)) ? path.join(p.hf, want) : null;
  if (want && !src) die(`--bgm "${want}" is neither a catalog id (node pipeline/audio.mjs --list) nor a file inside ${rel(p.hf)}`);
  if (!src) {
    const mood = norm(J.mood || 'upbeat');
    const fits = MUSIC.tracks.filter((m) => m.moods.some((x) => norm(x) === mood));
    const pool = fits.length ? fits : MUSIC.tracks;
    track = pool[parseInt(hash(p.name), 16) % pool.length];
    src = path.join(RESOURCES, 'music', track.file);
    if (!fits.length) console.log(`  · no track tagged "${J.mood}" — using ${track.id}; set "bgm" in cuts.json to choose`);
  }
  // skip a quiet intro: start at the first second whose level is near the track's typical level
  const len = duration(src);
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-af', 'asetnsamples=n=44100,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level', '-f', 'null', '-'], { capture: true, allowFail: true });
  const rms = [...(r.stderr || '').matchAll(/RMS_level=(-?[\d.]+|-inf)/g)].map((m) => (m[1] === '-inf' ? -120 : +m[1]));
  const sorted = [...rms].sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)] ?? -20;
  let start = J.bgmStart ?? Math.max(0, rms.findIndex((v) => v >= median - 3));
  if (start + total + 1 > len) start = Math.max(0, len - total - 1);
  const need = total + 0.2;
  mkdirSync(bgmDir, { recursive: true });
  const out = path.join(bgmDir, 'bgm.mp3');
  const loop = len - start < need ? ['-stream_loop', '-1'] : [];
  ffmpeg([...loop, '-ss', String(start), '-i', src, '-t', String(need), '-af', `afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, need - 1.8).toFixed(2)}:d=1.8,loudnorm=I=${cfg.audio.bgmLufs}:TP=-3:LRA=11`, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '160k', out]);
  meta.bgm = { file: 'assets/bgm/bgm.mp3', track: track?.id || path.basename(src), title: track?.title, from: r3(start), lufs: cfg.audio.bgmLufs, volume: J.bgmVolume ?? 1, license: track ? 'CC0-1.0' : 'see project README' };
  console.log(`  ♪ music: ${meta.bgm.track} from ${meta.bgm.from}s (mood "${J.mood || 'upbeat'}")`);
}

// ── effects ──
const sfxDir = path.join(p.hf, 'assets', 'sfx');
mkdirSync(sfxDir, { recursive: true });
const local = new Set(existsSync(sfxDir) ? readdirSync(sfxDir) : []);
let n = 0;
for (const c of J.cuts) {
  for (const [k, q] of (c.sfx || []).entries()) {
    const cat = SFX.sounds.find((s) => s.id === q.sound || s.file === q.sound);
    const file = cat ? cat.file : local.has(q.sound) ? q.sound : null;
    if (!file) die(`${c.id} sfx #${k + 1}: "${q.sound}" is not in the library (node pipeline/audio.mjs --list) or in ${rel(sfxDir)}`);
    if (cat) copyFileSync(path.join(RESOURCES, 'sfx', cat.file), path.join(sfxDir, cat.file));
    let tt;
    if (q.word != null) {
      const words = W.cuts[c.id] || [];
      const hits = words.filter((w) => norm(w.w) === norm(q.word));
      const w = hits[q.nth ? q.nth - 1 : 0];
      if (!w) die(`${c.id} sfx #${k + 1}: the word "${q.word}" is not spoken in this cut`);
      tt = w.s + (q.offset ?? 0);
    } else tt = c.start + (q.at ?? 0);
    tt = Math.max(0, Math.min(total - 0.05, tt));
    const d = cat ? cat.duration : duration(path.join(sfxDir, file));
    meta.sfx.push({ id: `${c.id}-${k + 1}`, file: `assets/sfx/${file}`, t: r3(tt), dur: r3(Math.min(d, total - tt)), volume: q.volume ?? cfg.audio.sfxVolume, note: q.note || '' });
    n++;
  }
}
writeJSON(path.join(p.hf, 'audio.json'), meta);
// sources into the README "Assets and sources" table (library files only — rows for your own files are yours to write)
if (meta.bgm && MUSIC.tracks.some((m) => m.id === meta.bgm.track)) { const m = MUSIC.tracks.find((x) => x.id === meta.bgm.track); addAssetRow(p.dir, ['assets/bgm/bgm.mp3', `music: ${m.title} — ${m.composer}`, 'CC0', m.url]); }
for (const f of new Set(meta.sfx.map((x) => path.basename(x.file)))) { const s = SFX.sounds.find((x) => x.file === f); if (s) addAssetRow(p.dir, [`assets/sfx/${f}`, `sound effect: ${s.use}`, 'CC0', s.source.url]); }
console.log(`✓ ${n} effect cue(s)${meta.bgm ? ' + music' : ''} → ${rel(path.join(p.hf, 'audio.json'))}\n  next: node pipeline/captions.mjs ${p.name} && node pipeline/assemble.mjs ${p.name}`);
