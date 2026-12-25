// Levels — how loud the music and the effects are next to the voice. Used by pipeline/audio.mjs.
//
// Files differ a lot in how loud they were made, so a volume number says nothing by itself. Everything is measured and set
// against one reference, the voice:
//   music     audio.bgmBelowVoice LU under the voice (default 17); with no narration nothing sits on top of it → audio.bgmAloneLufs
//   effects   the loudest 0.1 s of the cue as loud as the voice around it (cue "level": dB above/below that, default 0)
//   together  voice + music + effects never peak above audio.peakDb (default −2 dBFS). Past 0 the renderer turns the whole mix
//             down for that moment — the voice too — so cues that would push it over are lowered instead.
// These are measurements, not listening: a person still has to hear the result.
import { spawnSync } from 'node:child_process';
import { die } from './core.mjs';

export const SR = 48000;                       // measure at the render's rate — a lower one hides everything above its half and over-boosts bright sounds
const WIN = SR / 10;
const amp = (db) => 10 ** (db / 20);
const dbfs = (v) => 20 * Math.log10(v + 1e-9);
const dbPow = (p) => 10 * Math.log10(p + 1e-12);

/** Integrated loudness (LUFS) and peak (dBFS) of a file. */
export function loudness(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'aresample=48000,ebur128=peak=sample', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const tail = (r.stderr || '').split('Summary:').pop();
  const I = tail.match(/I:\s*(-?[\d.]+)\s*LUFS/), P = tail.match(/Peak:\s*(-?[\d.]+)\s*dBFS/);
  if (r.status !== 0 || !I) die(`could not measure the loudness of ${file}`);
  return { lufs: +I[1], peak: P ? +P[1] : 0 };
}

/** Decode to [left, right] samples. A mono file plays at its own level on both sides (`-ac 2` / `-ac 1` would change it by 3 dB). */
export function stereo(file) {
  const n = +spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout.trim() || 1;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) die(`could not read ${file}`);
  const a = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.byteLength));
  if (n < 2) return [a, a];
  const len = Math.floor(a.length / n);
  return [0, 1].map((k) => Float32Array.from({ length: len }, (_, i) => a[i * n + k]));
}

const power = (a, s, n) => { let e = 0, k = 0; for (let i = Math.max(0, s); i < Math.min(a.length, s + n); i++, k++) e += a[i] * a[i]; return k ? e / k : 0; };
const louder = (ch) => { const e = (x) => x.reduce((s, v) => s + v * v, 0); return ch[0] === ch[1] || e(ch[0]) >= e(ch[1]) ? ch[0] : ch[1]; };

/** The loudest 0.1 s of a sound: its level (dB) and where it is (seconds into the file). */
export function hit(ch) {
  const x = louder(ch); let best = -Infinity, at = 0;
  for (let s = 0; s + WIN <= Math.max(x.length, WIN); s += WIN / 2) { const v = dbPow(power(x, s, WIN)); if (v > best) { best = v; at = s / SR; } }
  return { db: best, at };
}

/** The voice's typical level: the median of the 0.1 s windows that hold speech. */
export function speechLevel(x) {
  const v = []; for (let s = 0; s + WIN <= x.length; s += WIN) v.push(dbPow(power(x, s, WIN)));
  const on = v.filter((d) => d > -45).sort((a, b) => a - b);
  return on.length ? on[Math.floor(on.length / 2)] : null;
}
/** The voice right around a moment (t seconds), or null when nobody is speaking there. */
export function voiceNear(x, t, typical) {
  const s = Math.round(t * SR), local = Math.max(...[-WIN, 0, WIN].map((d) => dbPow(power(x, s + d, WIN))));
  return local > typical - 10 ? local : null;
}

/** Lower cues (never raise them) until voice + music + cues stay under the ceiling. The cue with the biggest peak gives way first.
 *  base = [left, right] of voice + music · cues = [{start: sample, ch: [left, right], vol}] → {vol: [...], before, after} in dBFS */
export function fitPeaks(base, cues, ceilDb) {
  const ceil = amp(ceilDb), vol = cues.map((c) => c.vol), total = base.map((b) => Float32Array.from(b));
  const top = cues.map((c) => c.ch.reduce((m, x) => { for (const v of x) if (Math.abs(v) > m) m = Math.abs(v); return m; }, 0));
  const each = (c, fn) => c.ch.forEach((x, k) => { const T = total[k], n = Math.min(x.length, T.length - c.start); for (let i = Math.max(0, -c.start); i < n; i++) fn(T, c.start + i, x[i]); });
  const peak = () => total.reduce((m, T) => { for (const v of T) if (Math.abs(v) > m) m = Math.abs(v); return m; }, 0);
  cues.forEach((c, i) => each(c, (T, t, x) => { T[t] += x * vol[i]; }));
  const before = peak();
  for (let pass = 0, moved = before > ceil; pass < 4 && moved; pass++) {
    moved = false;
    for (const i of cues.map((_, k) => k).sort((a, b) => vol[b] * top[b] - vol[a] * top[a])) {
      const v = vol[i]; let most = v;
      each(cues[i], (T, t, x) => {
        if (!x || Math.abs(T[t]) <= ceil) return;
        const rest = T[t] - x * v;                                  // everything but this cue
        if (Math.abs(rest) < ceil) most = Math.min(most, (ceil - Math.sign(x) * rest) / Math.abs(x));
      });
      if (most < v * 0.999) { each(cues[i], (T, t, x) => { T[t] += x * (most - v); }); vol[i] = most; moved = true; }
    }
  }
  return { vol, before: dbfs(before), after: dbfs(peak()) };
}
