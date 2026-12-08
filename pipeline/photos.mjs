#!/usr/bin/env node
// ② Photos — real photos that need no credit: CC0 and public domain only (Openverse + Wikimedia Commons). No key needed.
//   node pipeline/photos.mjs <p> search "<what, in English>" [--n 12]   → output/refs/<query>/NN.jpg + sheet.jpg + refs.json
//   node pipeline/photos.mjs <p> adopt <query>/<NN> --as <name>         → hyperframes/assets/images/<name>.jpg + a README sources row
//   node pipeline/photos.mjs <p> list                                   → what has been searched
//
// Look at sheet.jpg before adopting: is it really the thing in the script? Photos from other sites (Pexels, Pixabay, Unsplash, your own)
// can be dropped into hyperframes/assets/images/ by hand — add their row to the README "Assets and sources" table yourself.
import { existsSync, mkdirSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { project, readJSON, writeJSON, ffmpeg, run, die, rel } from './lib/core.mjs';
import { addAssetRow } from './lib/readme.mjs';

const args = process.argv.slice(2);
const [arg, cmd, what] = args.filter((a, i) => !a.startsWith('--') && !['--n', '--as'].includes(args[i - 1]));
const p = project(arg, 'usage: node pipeline/photos.mjs <project> search "<query>" | adopt <query>/<NN> --as <name> | list');
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const UA = 'NoTimeline-photo-search/1.0 (video pipeline; CC0/public-domain images only)';
const refsRoot = path.join(p.out, 'refs');
const slug = (q) => q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'photos';
const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function openverse(q, n) {
  const res = await fetch('https://api.openverse.org/v1/images/?' + new URLSearchParams({ q, license: 'cc0,pdm', page_size: String(Math.min(20, n)), mature: 'false' }), { headers: { 'User-Agent': UA } });
  if (!res.ok) { console.log(`  · Openverse answered ${res.status} — using Commons only`); return []; }
  return ((await res.json()).results || []).filter((r) => (r.width || 0) >= 800 && /\.(jpe?g|png|webp)(?:[?#]|$)/i.test(r.url || ''))
    .map((r) => ({ source: `Openverse/${r.provider || r.source}`, url: r.url, original: r.url, width: r.width, height: r.height, title: r.title, page: r.foreign_landing_url, license: r.license === 'pdm' ? 'Public domain' : 'CC0 1.0', author: r.creator || '' }));
}
async function commons(q, n) {
  const res = await fetch('https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: q, gsrnamespace: '6', gsrlimit: String(n * 3), prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiextmetadatafilter: 'LicenseShortName|AttributionRequired|Artist', iiurlwidth: '1600' }), { headers: { 'User-Agent': UA } });
  if (!res.ok) { console.log(`  · Commons answered ${res.status}`); return []; }
  return Object.values((await res.json()).query?.pages || {}).sort((a, b) => a.index - b.index).map((pg) => {
    const i = pg.imageinfo?.[0] || {}, m = i.extmetadata || {};
    const lic = strip(m.LicenseShortName?.value);
    const free = /^(cc0|public domain|pd)/i.test(lic) && String(m.AttributionRequired?.value) !== 'true';
    return free && /image\/(jpeg|png|webp)/.test(i.mime || '') && (i.width || 0) >= 800
      ? { source: 'Wikimedia Commons', url: i.thumburl || i.url, original: i.url, width: i.width, height: i.height, title: pg.title.replace(/^File:/, ''), page: i.descriptionurl, license: lic, author: strip(m.Artist?.value) } : null;
  }).filter(Boolean).slice(0, n);
}
async function download(url, file) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

if (cmd === 'search') {
  if (!what) die('search needs a query, e.g. search "city bus interior"');
  const n = +(val('--n') || 12);
  const dir = path.join(refsRoot, slug(what));
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const found = [...await openverse(what, n), ...await commons(what, n)].slice(0, n);
  if (!found.length) die(`nothing CC0/public-domain for "${what}" — try other words, or use code-drawn graphics or a generated image`);
  const kept = [];
  for (const r of found) {
    const nn = String(kept.length + 1).padStart(2, '0');
    const raw = path.join(dir, `${nn}.src`), jpg = path.join(dir, `${nn}.jpg`);
    try { await download(r.url, raw); ffmpeg(['-i', raw, '-vf', 'scale=1000:1000:force_original_aspect_ratio=decrease', '-q:v', '3', jpg]); rmSync(raw); kept.push({ n: nn, ...r }); }
    catch (e) { rmSync(raw, { force: true }); console.log(`  · skipped one (${e.message})`); }
  }
  writeJSON(path.join(dir, 'refs.json'), { query: what, results: kept });
  const cols = 4, rows = Math.ceil(kept.length / cols);
  ffmpeg(['-framerate', '1', '-i', path.join(dir, '%02d.jpg'), '-vf', `scale=300:300:force_original_aspect_ratio=decrease,pad=310:310:(ow-iw)/2:(oh-ih)/2:white,tile=${cols}x${rows}:color=white`, '-frames:v', '1', '-q:v', '3', path.join(dir, 'sheet.jpg')]);
  for (const r of kept) console.log(`  ${r.n}  ${r.width}×${r.height}  ${r.license.padEnd(14)} ${r.title.slice(0, 60)}`);
  console.log(`✓ ${kept.length} photo(s) → ${rel(dir)}/sheet.jpg (numbered left→right, top→bottom)\n  adopt one: node pipeline/photos.mjs ${p.name} adopt ${slug(what)}/<NN> --as <name>`);
} else if (cmd === 'adopt') {
  const [q, nn] = String(what || '').split('/');
  const as = val('--as');
  if (!q || !nn || !as || !/^[a-z0-9][a-z0-9-]*$/.test(as)) die('usage: adopt <query>/<NN> --as <name>   (name: lowercase, digits, dashes)');
  const R = readJSON(path.join(refsRoot, q, 'refs.json'));
  const r = R.results.find((x) => x.n === nn.padStart(2, '0'));
  if (!r) die(`no photo ${nn} in ${q}`);
  const dir = path.join(p.hf, 'assets', 'images');
  mkdirSync(dir, { recursive: true });
  const raw = path.join(dir, `${as}.src`), out = path.join(dir, `${as}.jpg`);
  await download(r.original, raw);
  // keep enough pixels to fill a 1080×1920 frame from any crop: only shrink when the SHORT side is over 2400 px
  const [w, h] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', raw], { capture: true }).stdout.trim().split(',').map(Number);
  const f = Math.min(1, 2400 / Math.min(w, h));
  ffmpeg(['-i', raw, '-vf', `scale=${Math.round((w * f) / 2) * 2}:${Math.round((h * f) / 2) * 2}`, '-q:v', '2', out]);
  rmSync(raw);
  addAssetRow(p.dir, [`assets/images/${as}.jpg`, r.title, r.license, r.page]);
  console.log(`✓ ${rel(out)} (${r.license}) — source recorded in README "Assets and sources"`);
} else if (cmd === 'list') {
  for (const d of existsSync(refsRoot) ? readdirSync(refsRoot) : []) { const R = readJSON(path.join(refsRoot, d, 'refs.json'), null); if (R) console.log(`  ${d}  (${R.results.length})  "${R.query}"`); }
} else die('usage: node pipeline/photos.mjs <project> search "<query>" | adopt <query>/<NN> --as <name> | list');
