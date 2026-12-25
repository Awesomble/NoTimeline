#!/usr/bin/env node
// ⑤ Review — stills taken from the rendered MP4 itself (not from the source), for the final look before upload.
//   node pipeline/review.mjs <p> [--mp4 output/<file>.mp4]   → output/review/{hook,final,seam,detail}-sheet.jpg
//
// hook-sheet: 0.0–3.0 s every 0.25 s — the poster, the first movement, the keyword moment, the change at ~3 s.
// final-sheet: the start / middle / end of every cut — for a cut on a photo, compare the three: did something inside it change?
// seam-sheet: the last frame of each cut next to the first frame of the next one — empty starts, leftovers, the same picture twice.
// detail-sheet: a 540 px square at real size from the middle of every cut — blur and jagged edges that small stills hide.
import { existsSync, readdirSync, mkdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { project, loadCuts, ffmpeg, rel, die, r3 } from './lib/core.mjs';

const args = process.argv.slice(2);
const p = project(args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--mp4'), 'usage: node pipeline/review.mjs <project> [--mp4 <file>]');
const J = loadCuts(p);
const i = args.indexOf('--mp4');
const mp4 = i >= 0 ? path.resolve(args[i + 1]) : (() => {
  const list = existsSync(p.out) ? readdirSync(p.out).filter((f) => f.endsWith('.mp4')).map((f) => path.join(p.out, f)) : [];
  return list.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
})();
if (!mp4 || !existsSync(mp4)) die(`no MP4 found — run node pipeline/render.mjs ${p.name}`);
const dir = path.join(p.out, 'review');
mkdirSync(dir, { recursive: true });

function sheet(times, file, cols, vf = 'scale=270:-2', cell = '280:490') {
  const tmp = path.join(dir, 'tmp-frames');
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  times.forEach((t, k) => ffmpeg(['-ss', String(t), '-i', mp4, '-frames:v', '1', '-vf', vf, path.join(tmp, `${String(k + 1).padStart(4, '0')}.png`)]));
  const rows = Math.ceil(times.length / cols);
  ffmpeg(['-framerate', '1', '-i', path.join(tmp, '%04d.png'), '-vf', `pad=${cell}:5:5:white,tile=${cols}x${rows}:color=white`, '-frames:v', '1', '-q:v', '3', file]);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`  ${rel(file)}  (${times.join(', ')})`);
}
const total = J.timing.total;
sheet(Array.from({ length: 13 }, (_, k) => r3(k * 0.25)).filter((t) => t < total), path.join(dir, 'hook-sheet.jpg'), 7);
sheet(J.cuts.flatMap((c) => [c.start + 0.35, c.start + c.dur / 2, c.start + c.dur - 0.25]).filter((t) => t < total).map(r3), path.join(dir, 'final-sheet.jpg'), 6);
const f = 1 / (J.timing.fps || 60);
if (J.cuts.length > 1) sheet(J.cuts.slice(1).flatMap((c) => [r3(c.start - f), r3(c.start + f / 2)]), path.join(dir, 'seam-sheet.jpg'), 8);
sheet(J.cuts.map((c) => r3(c.start + c.dur / 2)), path.join(dir, 'detail-sheet.jpg'), 3, 'crop=540:540:(iw-540)/2:(ih-540)*0.42', '550:550');
console.log(`✓ stills from ${rel(mp4)} — open the four sheets and judge them; then watch the MP4 with sound`);
