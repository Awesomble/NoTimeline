#!/usr/bin/env node
// ⑤ Render — the MP4 and its delivery files. Runs the quick check first.
//   node pipeline/render.mjs <p>            output/<slug>-vN.mp4 + .srt + cover.jpg, then verifies the file
//   node pipeline/render.mjs <p> --draft    fast low-quality pass (for motion review only — not for upload)
//
// Verifies: size and frame rate match studio.json, an audio stream exists, the length matches the timing.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, config, project, loadCuts, hf, run, ffmpeg, rel, die } from './lib/core.mjs';

const args = process.argv.slice(2);
const p = project(args.find((a) => !a.startsWith('--')), 'usage: node pipeline/render.mjs <project> [--draft]');
const draft = args.includes('--draft');
const cfg = config(p);
const J = loadCuts(p);

const pre = run(process.execPath, [path.join(ROOT, 'pipeline', 'check.mjs'), p.name, '--quick'], { allowFail: true });
if (pre.status !== 0) die('the quick check failed — fix the ✗ lines above, then render again');

mkdirSync(p.out, { recursive: true });
const slug = p.name.replace(/^\d+-/, '');
const v = 1 + Math.max(0, ...readdirSync(p.out).map((f) => +(f.match(new RegExp(`^${slug}-v(\\d+)\\.mp4$`))?.[1] ?? 0)));
const mp4 = path.join(p.out, `${slug}-v${v}${draft ? '-draft' : ''}.mp4`);
console.log(`\n· rendering ${rel(mp4)} (${cfg.format.width}×${cfg.format.height} @ ${cfg.format.fps} fps${draft ? ', draft' : ''})`);
const t0 = Date.now();
// detached: newer renderers cancel when any parent process ends, which kills renders an agent started in the background
hf(['render', p.hf, '--output', mp4, '--fps', String(cfg.format.fps), '--quality', draft ? 'draft' : 'delivery', '--strict'], { env: { HYPERFRAMES_RENDER_DETACHED: '1' } });
const secs = Math.round((Date.now() - t0) / 1000);

// verify the file
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', mp4], { capture: true }).stdout);
const vs = probe.streams.find((s) => s.codec_type === 'video'), as = probe.streams.find((s) => s.codec_type === 'audio');
const [a, b] = vs.r_frame_rate.split('/').map(Number);
const problems = [];
if (vs.width !== cfg.format.width || vs.height !== cfg.format.height) problems.push(`size ${vs.width}×${vs.height}`);
if (Math.abs(a / b - cfg.format.fps) > 0.01) problems.push(`frame rate ${a / b}`);
if (!as) problems.push('no audio stream');
if (Math.abs(+probe.format.duration - J.timing.total) > 0.25) problems.push(`length ${(+probe.format.duration).toFixed(2)}s vs timing ${J.timing.total}s`);
const vol = run('ffmpeg', ['-hide_banner', '-nostats', '-i', mp4, '-af', 'volumedetect', '-f', 'null', '-'], { capture: true, allowFail: true });
const mean = +(vol.stderr.match(/mean_volume:\s*(-?[\d.]+)/)?.[1] ?? -99);
if (mean < -40) problems.push(`audio is nearly silent (mean ${mean} dB)`);

// subtitles (.srt) from the caption groups, and the cover (frame 0)
const capFile = path.join(p.hf, 'compositions', 'captions.html');
const ts = (x) => { const ms = Math.round(x * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
if (!draft && existsSync(capFile)) {
  const caps = [...readFileSync(capFile, 'utf8').matchAll(/class="clip cap" data-start="([\d.]+)" data-duration="([\d.]+)"[^>]*>(.*?)<\/div>/g)]
    .map((m) => ({ s: +m[1], e: +m[1] + +m[2], text: unesc(m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()) }));
  writeFileSync(path.join(p.out, `${slug}-v${v}.srt`), caps.map((c, i) => `${i + 1}\n${ts(c.s)} --> ${ts(c.e)}\n${c.text}\n`).join('\n'));
  // the optional second caption line gets its own file, named by language (upload it as that language's subtitles)
  const caps2 = [...readFileSync(capFile, 'utf8').matchAll(/class="clip cap2" data-start="([\d.]+)" data-duration="([\d.]+)"[^>]*>(.*?)<\/div>/g)]
    .map((m) => ({ s: +m[1], e: +m[1] + +m[2], text: unesc(m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()) }));
  if (caps2.length) writeFileSync(path.join(p.out, `${slug}-v${v}.${cfg.captions.second}.srt`), caps2.map((c, i) => `${i + 1}\n${ts(c.s)} --> ${ts(c.e)}\n${c.text}\n`).join('\n'));
  ffmpeg(['-ss', '0', '-i', mp4, '-frames:v', '1', '-q:v', '2', path.join(p.out, 'cover.jpg')]);
}

console.log(`\n${problems.length ? '✗' : '✓'} ${rel(mp4)} — ${(+probe.format.duration).toFixed(2)}s, ${vs.width}×${vs.height} @ ${(a / b).toFixed(2)} fps, audio mean ${mean} dB, rendered in ${secs}s`);
if (!draft) console.log(`  + ${rel(path.join(p.out, `${slug}-v${v}.srt`))} · ${rel(path.join(p.out, 'cover.jpg'))}`);
for (const x of problems) console.log(`  ✗ ${x}`);
if (problems.length) process.exit(1);
console.log(`  next: watch it with sound on, then node pipeline/review.mjs ${p.name} (frames from the MP4) and write publish.md`);
