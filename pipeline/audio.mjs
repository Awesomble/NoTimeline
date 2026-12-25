#!/usr/bin/env node
// ④ Sound — background music and sound effects. Run after timing.mjs, and again after you change cue lists.
//   node pipeline/audio.mjs --list              the sound library (CC0): effects by category, music by mood
//   node pipeline/audio.mjs <p>                 pick/cut the music, place every effect cue from cuts.json → hyperframes/audio.json
//   node pipeline/audio.mjs <p> --bgm <id|none> use this track (catalog id, a file in the project, or none)
//
// Effect cues live on each cut in cuts.json:
//   "sfx": [ { "sound": "whoosh-quick", "at": 0.15 },               seconds from the cut's start
//            { "sound": "impact-punch", "word": "never", "offset": -0.03 },     on a spoken word (or a word shown on screen)
//            { "sound": "typing", "word": "lines", "level": -6 } ]              6 dB quieter than the voice, on purpose
// "sound" is a catalog id (resources/sfx/catalog.json) or a file you put in projects/<p>/hyperframes/assets/sfx/ (CC0/your own only).
// Music: cuts.json "mood" (e.g. "upbeat", "calm", "tension", "playful", "serious", "emotional") or "bgm": "<track id>".
// Levels are measured and set against the voice, not typed (lib/mix.mjs): music 17 LU under it, effects as loud as it, the sum under
// −2 dBFS. Change them in studio.json "audio", or per cue with "level" (dB). "volume": 0–1 on a cue skips the measuring.
import { existsSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { config, project, loadCuts, readJSON, writeJSON, duration, ffmpeg, run, die, rel, r3, hash, RESOURCES, norm } from './lib/core.mjs';
import { addAssetRow } from './lib/readme.mjs';
import { SR, loudness, stereo, hit, speechLevel, voiceNear, fitPeaks } from './lib/mix.mjs';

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
// the voice is the reference for every other level (with no narration: where the voice would have been)
const narration = path.join(p.out, 'narration.wav');
const voice = J.cuts.some((c) => c.voiceDur) && existsSync(narration) ? stereo(narration) : null;
const typical = (voice && speechLevel(voice[0])) ?? cfg.audio.voiceLufs - 3;

// ── music ──
const bgmArg = (() => { const i = args.indexOf('--bgm'); return i >= 0 ? args[i + 1] : null; })();
const want = bgmArg ?? J.bgm ?? null;
const bgmDir = path.join(p.hf, 'assets', 'bgm');
if (want !== 'none') {
  let track = want && MUSIC.tracks.find((m) => m.id === want);
  let src = track ? path.join(RESOURCES, 'music', track.file) : want && path.resolve(p.hf, want).startsWith(p.hf + path.sep) && existsSync(path.join(p.hf, want)) ? path.join(p.hf, want) : null;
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
  const out = path.join(bgmDir, 'bgm.mp3'), cut = path.join(p.out, 'bgm-cut.wav');
  const loop = len - start < need ? ['-stream_loop', '-1'] : [];
  ffmpeg([...loop, '-ss', String(start), '-i', src, '-t', String(need), '-af', `afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, need - 1.8).toFixed(2)}:d=1.8`, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', cut]);
  // one steady gain (the track keeps its own dynamics), never past −3 dBFS
  const m = loudness(cut), target = voice ? loudness(narration).lufs - cfg.audio.bgmBelowVoice : cfg.audio.bgmAloneLufs;
  const gain = Math.min(target - m.lufs, -3 - m.peak);
  ffmpeg(['-i', cut, '-af', `volume=${gain.toFixed(2)}dB`, '-c:a', 'libmp3lame', '-b:a', '160k', out]);
  rmSync(cut, { force: true });
  meta.bgm = { file: 'assets/bgm/bgm.mp3', track: track?.id || path.basename(src), title: track?.title, from: r3(start), lufs: r3(m.lufs + gain), volume: J.bgmVolume ?? 1, license: track ? 'CC0-1.0' : 'see project README' };
  console.log(`  ♪ music: ${meta.bgm.track} from ${meta.bgm.from}s (mood "${J.mood || 'upbeat'}") at ${meta.bgm.lufs.toFixed(1)} LUFS${voice ? ` — ${cfg.audio.bgmBelowVoice} LU under the voice` : ' — no narration over it'}`);
}

// ── effects ──
const sfxDir = path.join(p.hf, 'assets', 'sfx');
mkdirSync(sfxDir, { recursive: true });
const local = new Set(existsSync(sfxDir) ? readdirSync(sfxDir) : []);
const sounds = new Map(), sound = (f) => sounds.get(f) ?? (sounds.set(f, stereo(f)), sounds.get(f));
const cues = [];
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
    const ch = sound(path.join(sfxDir, file)), h = hit(ch);
    const ref = (voice && voiceNear(voice[0], tt + h.at, typical)) ?? typical;
    const vol = q.volume ?? Math.min(3.9, 10 ** ((ref + (q.level ?? 0) - h.db) / 20));   // the renderer's own limit is +12 dB
    cues.push({ start: Math.round(tt * SR), ch, vol });
    meta.sfx.push({ id: `${c.id}-${k + 1}`, file: `assets/sfx/${file}`, t: r3(tt), dur: r3(Math.min(d, total - tt)), volume: vol, note: q.note || '' });
  }
}
// voice + music + effects together stay under the ceiling
const len = Math.ceil(total * SR), base = [new Float32Array(len), new Float32Array(len)];
const music = meta.bgm ? stereo(path.join(p.hf, meta.bgm.file)) : null;
for (let k = 0; k < 2; k++) for (let i = 0; i < len; i++) base[k][i] = (voice?.[k][i] ?? 0) + (music?.[k][i] ?? 0) * (meta.bgm?.volume ?? 0);
let fit = fitPeaks(base, cues, cfg.audio.peakDb);
// a cue on top of a loud syllable would be lowered until nobody hears it: past 6 dB it may use the last of the headroom instead
if (fit.vol.some((v, i) => v < cues[i].vol / 2)) fit = fitPeaks(base, cues.map((c, i) => ({ ...c, vol: Math.max(fit.vol[i], c.vol / 2) })), -0.3);
meta.sfx.forEach((s, i) => { s.volume = +fit.vol[i].toFixed(3); });
meta.peakDb = +fit.after.toFixed(1);
writeJSON(path.join(p.hf, 'audio.json'), meta);
// sources into the README "Assets and sources" table (library files only — rows for your own files are yours to write)
if (meta.bgm && MUSIC.tracks.some((m) => m.id === meta.bgm.track)) { const m = MUSIC.tracks.find((x) => x.id === meta.bgm.track); addAssetRow(p.dir, ['assets/bgm/bgm.mp3', `music: ${m.title} — ${m.composer}`, 'CC0', m.url]); }
for (const f of new Set(meta.sfx.map((x) => path.basename(x.file)))) { const s = SFX.sounds.find((x) => x.file === f); if (s) addAssetRow(p.dir, [`assets/sfx/${f}`, `sound effect: ${s.use}`, 'CC0', s.source.url]); }
for (const [i, s] of meta.sfx.entries()) { const drop = 20 * Math.log10(cues[i].vol / Math.max(1e-6, fit.vol[i])); console.log(`  ${s.t.toFixed(2).padStart(6)}s  ${path.basename(s.file, '.wav').padEnd(22)} ×${s.volume.toFixed(2)}${drop > 0.5 ? `  (${drop.toFixed(1)} dB lower than the voice level, to keep the mix from clipping)` : ''}${drop > 9 ? '\n          ! this one will hardly be heard — move it 0.1–0.2 s ("offset"), or choose a sound with a softer attack' : ''}`); }
if (fit.after > 0) console.log(`  ! the mix peaks at ${fit.after.toFixed(1)} dBFS — the renderer will turn the voice down there; lower a cue ("level") or the music`);
console.log(`✓ ${meta.sfx.length} effect cue(s)${meta.bgm ? ' + music' : ''} → ${rel(path.join(p.hf, 'audio.json'))}\n  next: node pipeline/captions.mjs ${p.name} && node pipeline/assemble.mjs ${p.name}`);
