#!/usr/bin/env node
// Card posts — a finished video retold as swipeable image cards (Instagram/Threads/Facebook carousel, YouTube image post).
//   node pipeline/cards.mjs <p> --init      cards/cards.css (brand + fonts from the project) and cards/01-cover.html from the hook — then write the rest
//   node pipeline/cards.mjs <p>             cards/NN-*.html (1080×1350) → output/cards/NN.jpg + sheet.jpg
//   node pipeline/cards.mjs <p> --square    cards/square/NN-*.html (1080×1080, for YouTube) → output/cards/square/NN.jpg + sheet.jpg
//
// Each card is rendered and checked in the browser HyperFrames uses (text measured as ink — lib/card-probe.js; contrast measured on a
// second render with all text made transparent, so the pixels really under the text are compared). Hard problems stop the JPEGs:
//   text off the card · text blocks overlapping · a line broken mid-word · text across a picture's edge or a boundary inside it ·
//   text nearly invisible on what is under it (< 1.5:1) · card 1 text within 40 px of the edge (profile grid crop) · a font that
//   failed · a remote (http) asset · cards out of range (2–20; square ≤ 10)
// Warnings: contrast under 3:1 · text near an edge · Instagram's 1/N corner · a one-word last line · text overflowing its box · no <h1>.
// Hierarchy and "is it worth swiping" are judged by eye on sheet.jpg — see the /cards skill.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, project, loadCuts, hf, ffmpeg, die, rel } from './lib/core.mjs';

const args = process.argv.slice(2);
const p = project(args.find((a) => !a.startsWith('--')), 'usage: node pipeline/cards.mjs <project> [--init | --square]');
const cfg = config(p);
const SQ = args.includes('--square');
const W = 1080, H = SQ ? 1080 : 1350, MAX = SQ ? 10 : 20, EDGE = 40;
const srcDir = path.join(p.dir, 'cards', ...(SQ ? ['square'] : []));
const outDir = path.join(p.out, 'cards', ...(SQ ? ['square'] : []));

if (args.includes('--init')) {
  const dir = path.join(p.dir, 'cards');
  mkdirSync(path.join(dir, 'square'), { recursive: true });
  const C = cfg.brand.colors;
  const fonts = [[cfg.brand.font, cfg.brand.fontFamily], [cfg.brand.cjkFont, cfg.brand.cjkFontFamily]].filter(([f]) => f && existsSync(path.join(p.hf, 'fonts', f)))
    .map(([f, fam]) => `@font-face{font-family:${fam};src:url('../hyperframes/fonts/${f}');font-weight:${/Variable/i.test(f) ? '100 900' : /Black/i.test(f) ? 900 : 700};font-display:block}`).join('\n');
  const css = `/* shared look for every card — paths are relative to this file (cards/) */
${fonts}
:root{${Object.entries(C).map(([k, v]) => `--${k}:${v}`).join(';')}}
*{box-sizing:border-box}
html,body{margin:0;width:1080px;height:1350px;overflow:hidden;background:var(--bg)}
html.sq,html.sq body,html.sq .card{height:1080px}
.card{position:relative;width:1080px;height:1350px;overflow:hidden;font-family:${cfg.brand.fontFamily},${cfg.brand.cjkFontFamily},sans-serif;color:var(--ink)}
.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.72) 0%,rgba(0,0,0,.15) 50%,rgba(0,0,0,.75) 100%)}
.label{position:absolute;left:72px;top:96px;margin:0;font-weight:750;font-size:34px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
h1{position:absolute;left:72px;right:72px;top:160px;margin:0;font-weight:900;font-size:120px;line-height:.95;letter-spacing:-.04em}
.detail{position:absolute;left:72px;right:72px;bottom:120px;margin:0;font-weight:600;font-size:44px;line-height:1.25}
.next{position:absolute;right:64px;bottom:64px;width:88px;height:88px;border-radius:50%;background:var(--accent)}
:lang(ko){word-break:keep-all}
`;
  if (!existsSync(path.join(dir, 'cards.css'))) writeFileSync(path.join(dir, 'cards.css'), css);
  const J = loadCuts(p), img = readdirSync(path.join(p.hf, 'assets', 'images')).find((f) => /\.(jpe?g|png|webp)$/i.test(f));
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  if (!existsSync(path.join(dir, '01-cover.html'))) writeFileSync(path.join(dir, '01-cover.html'), `<!doctype html>
<html lang="${cfg.captions.language || cfg.language}">
<head><meta charset="utf-8"><link rel="stylesheet" href="cards.css"></head>
<body><div class="card">
  ${img ? `<img class="bg" src="../hyperframes/assets/images/${encodeURIComponent(img)}" alt="">\n  <div class="shade"></div>` : '<!-- key visual: an image from ../hyperframes/assets/images/, or draw it with HTML/SVG -->'}
  <p class="label">${esc(J.hook?.posterTitle || J.title)}</p>
  <h1>${esc(J.hook?.posterHook || J.title)}</h1>
  <i class="next"></i>
</div></body>
</html>
`);
  console.log(`✓ ${rel(dir)}/cards.css + 01-cover.html — now write 02…NN (one point per card), then: node pipeline/cards.mjs ${p.name}`);
  process.exit(0);
}

if (!existsSync(srcDir)) die(`no ${rel(srcDir)} — start with: node pipeline/cards.mjs ${p.name} --init`);
const files = readdirSync(srcDir).filter((f) => /^\d\d-.*\.html$/.test(f)).sort();
if (files.length < 2 || files.length > MAX) die(`${files.length} card(s) in ${rel(srcDir)} — ${SQ ? 'the square set takes 2–10' : 'a carousel takes 2–20'}`);
files.forEach((f, i) => { if (+f.slice(0, 2) !== i + 1) die(`card numbers must run 01, 02, … without gaps (found ${f})`); });

const br = hf(['browser', 'path'], { capture: true, allowFail: true });
let chrome = (br.stdout || '').trim().split('\n').pop();
if (!chrome || !existsSync(chrome)) { hf(['browser', 'ensure'], { capture: true }); chrome = hf(['browser', 'path'], { capture: true }).stdout.trim().split('\n').pop(); }
if (!chrome || !existsSync(chrome)) die('could not find the render browser — run: npx -y hyperframes@' + cfg.hyperframes + ' browser ensure');
// A card is a web page, maybe someone else's. It is opened from a small server on this computer that hands out only this project's cards/ and
// hyperframes/ folders, in a browser that reaches nothing else: no internet, no other address, no file:// — so not .env.local either.
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.otf': 'font/otf', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let f = '';
  try { f = path.join(p.dir, decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { /* not an address: 404 below */ }
  const ours = ['cards', 'hyperframes'].some((d) => f.startsWith(path.join(p.dir, d) + path.sep));
  if (!ours || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const HOST = `127.0.0.1:${server.address().port}`;
const CLOSED = ['--proxy-server=http://127.0.0.1:9', `--proxy-bypass-list=<-loopback>;${HOST}`, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'];
/** Open a card and return what the browser prints. */
const browse = (extra, file) => new Promise((done) => {
  const url = `http://${HOST}/${path.relative(p.dir, file).split(path.sep).map(encodeURIComponent).join('/')}`;
  const child = spawn(chrome, ['--headless', '--hide-scrollbars', '--disable-gpu', ...CLOSED, '--virtual-time-budget=5000', `--window-size=${W},${H}`, ...extra, url], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 90000 });
  let out = '';
  child.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
  child.on('error', () => done('')).on('close', () => done(out));
});
// a sibling copy of the card (so relative paths still work) with something injected — removed right after use
const withInjected = async (src, head, body, fn) => {
  const tmp = path.join(path.dirname(src), `.nt-${process.pid}-${path.basename(src)}`);
  let html = readFileSync(src, 'utf8');
  if (head) html = html.includes('</head>') ? html.replace('</head>', `${head}</head>`) : head + html;
  if (body) html = html.includes('</body>') ? html.replace('</body>', `${body}</body>`) : html + body;
  writeFileSync(tmp, html);
  try { return await fn(tmp); } finally { rmSync(tmp, { force: true }); }
};
const PROBE = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'lib', 'card-probe.js'), 'utf8');
const PROBE_TAG = `<script>${PROBE}
window.addEventListener('load', async () => { await document.fonts.ready; await Promise.all([...document.images].map((im) => im.decode().catch(() => {})));
  const pre = document.createElement('pre'); pre.id = 'nt-probe'; pre.style.display = 'none'; pre.textContent = JSON.stringify(cardProbe(${W}, ${H})); document.body.appendChild(pre); });</script>`;
const NOTEXT = '<style>*{color:transparent!important;text-shadow:none!important;-webkit-text-stroke:0!important}</style>';

const lum = ([r, g, b]) => { const c = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b); };
const rgb = (s) => (String(s).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
const inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
// the background under a piece of text splits into two clearly different colours (a paper edge, a band) — 2-means on the bare render
function splitBackground(raw, r) {
  const px = [];
  for (let y = Math.max(0, Math.round(r.y)); y < Math.min(H, r.y + r.h); y += 2) for (let x = Math.max(0, Math.round(r.x)); x < Math.min(W, r.x + r.w); x += 2) { const o = (y * W + x) * 3; px.push([raw[o], raw[o + 1], raw[o + 2]]); }
  if (px.length < 20) return false;
  const L = (q) => q[0] * 0.299 + q[1] * 0.587 + q[2] * 0.114;
  let c = [px.reduce((a, q) => (L(q) < L(a) ? q : a)), px.reduce((a, q) => (L(q) > L(a) ? q : a))].map((q) => [...q]); let n = [0, 0];
  for (let it = 0; it < 6; it++) {
    const sum = [[0, 0, 0], [0, 0, 0]]; n = [0, 0];
    for (const q of px) { const k = (q[0] - c[0][0]) ** 2 + (q[1] - c[0][1]) ** 2 + (q[2] - c[0][2]) ** 2 <= (q[0] - c[1][0]) ** 2 + (q[1] - c[1][1]) ** 2 + (q[2] - c[1][2]) ** 2 ? 0 : 1; n[k]++; for (let j = 0; j < 3; j++) sum[k][j] += q[j]; }
    c = c.map((cc, k) => (n[k] ? sum[k].map((v) => v / n[k]) : cc));
  }
  return Math.min(...n) / px.length >= 0.08 && Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1], c[0][2] - c[1][2]) >= 70;
}

mkdirSync(outDir, { recursive: true });
const report = [];
let hardCount = 0;
for (const [i, f] of files.entries()) {
  const src = path.join(srcDir, f), png = path.join(outDir, `${f.slice(0, 2)}.png`), bare = path.join(outDir, `.${f.slice(0, 2)}-bare.png`);
  const hard = [], soft = [];
  const dom = await withInjected(src, '', PROBE_TAG, (tmp) => browse(['--dump-dom'], tmp));
  const raw0 = dom.match(/<pre id="nt-probe"[^>]*>([\s\S]*?)<\/pre>/)?.[1];
  const m = raw0 ? JSON.parse(raw0.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null;
  await browse([`--screenshot=${png}`], src);
  if (!m) hard.push('the page did not finish loading (a script error or a missing file?)');
  else {
    await withInjected(src, NOTEXT, '', (tmp) => browse([`--screenshot=${bare}`], tmp));
    const raw = existsSync(bare) ? spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', bare, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024, stdio: ['ignore', 'pipe', 'ignore'] }).stdout : null;
    rmSync(bare, { force: true });
    for (const fam of m.fonts) hard.push(`font "${fam}" did not load — check the @font-face path and name in cards.css`);
    for (const u of m.remote) hard.push(`remote asset ${u} — copy it into the project (licensed) and use a relative path`);
    for (const b of m.blocks) if (b.rects.some((r) => r.x < -1 || r.y < -1 || r.x + r.w > W + 1 || r.y + r.h > H + 1)) hard.push(`"${b.text}" runs off the card`);
    for (let a = 0; a < m.blocks.length; a++) for (let c = a + 1; c < m.blocks.length; c++)
      if (m.blocks[a].rects.some((ra) => m.blocks[c].rects.some((rc) => inter(ra, rc) > 0.15 * Math.min(ra.w * ra.h, rc.w * rc.h)))) hard.push(`"${m.blocks[a].text}" and "${m.blocks[c].text}" overlap`);
    for (const x of m.breaks) hard.push(`a line breaks in the middle of a word "${x.text}" (…${x.around}…) — set line breaks with <br> or font size (Korean: word-break:keep-all)`);
    for (const b of m.blocks) {
      if (b.rects.some((r) => r.x < EDGE || r.x + r.w > W - EDGE || r.y < EDGE || r.y + r.h > H - EDGE)) (i === 0 && !SQ ? hard : soft).push(`"${b.text}" is within ${EDGE}px of the edge${i === 0 && !SQ ? ' — the profile grid crops card 1' : ''}`);
      if (!SQ && b.rects.some((r) => r.x + r.w > W - 180 && r.y < 120)) soft.push(`"${b.text}" sits where Instagram shows the 1/N counter (top right)`);
      if (b.orphan) soft.push(`"${b.text}" ends with "${b.orphan}" alone on its last line — rebalance the line breaks`);
      if (b.overflow) soft.push(`"${b.text}" overflows its own box (${b.overflow.sw}>${b.overflow.cw}px)`);
    }
    if (f === files[0] && !SQ) {                                      // the promise decided in the plan is the one on card 1
      const plain = (t) => t.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
      const readme = path.join(p.dir, 'README.md'), want = existsSync(readme) ? readFileSync(readme, 'utf8').match(/^Card hook:[ \t]*(\S.*)$/m)?.[1] : '';
      const h1 = readFileSync(path.join(srcDir, f), 'utf8').match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '';
      if (!want) soft.push('README "## Cards" has no "Card hook:" line — decide card 1\'s promise there first');
      else if (plain(want) !== plain(h1)) soft.push(`card 1's <h1> is not the README's "Card hook: ${want}"`);
    }
    if (!m.h1) soft.push('no <h1> — the card\'s biggest text (its point) should be the h1');
    if (raw) {
      // text across the edge of a picture, or over a split background inside one (not full-card backgrounds; text that passes behind a picture is intended)
      const props = m.imgs.filter((im) => im.w * im.h < 0.6 * W * H);
      for (const b of m.blocks) {
        let edge = false, split = false;
        for (const r of b.rects) for (const im of props) { const s = inter(r, im); if (r.under || s <= 0.2 * r.w * r.h) continue; if (s < 0.95 * r.w * r.h) edge = true; else if (splitBackground(raw, r)) split = true; }
        if (edge) hard.push(`"${b.text}" straddles the edge of a picture — put it fully inside or outside`);
        if (split) hard.push(`"${b.text}" sits across a boundary inside a picture (an edge, a band) — move it onto one even area`);
      }
      // contrast: text colour vs the background right under its ink, worst 10 %
      for (const b of m.blocks) {
        const cc = rgb(b.color); if (cc.length < 3 || /rgba\([^)]*,\s*0(\.0+)?\)/.test(b.color)) continue;
        const lt = lum(cc), cs = [];
        for (const r of b.rects) for (let y = Math.max(0, Math.round(r.y)); y < Math.min(H, r.y + r.h); y += 3) for (let x = Math.max(0, Math.round(r.x)); x < Math.min(W, r.x + r.w); x += 3) { const o = (y * W + x) * 3, lb = lum([raw[o], raw[o + 1], raw[o + 2]]); cs.push((Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05)); }
        if (!cs.length) continue;
        cs.sort((a, c) => a - c);
        const worst = cs[Math.floor(cs.length * 0.1)];
        if (worst < 1.5) hard.push(`"${b.text}" is nearly invisible where it sits (contrast ${worst.toFixed(1)}:1) — move it or change its colour`);
        else if (worst < 3) soft.push(`"${b.text}" has low contrast with what is under it (${worst.toFixed(1)}:1, aim for 3:1+) — darken the gradient, or move or recolour the text`);
      }
    }
  }
  if (hard.length) rmSync(png, { force: true });
  hardCount += hard.length;
  report.push({ f, hard: [...new Set(hard)], soft: [...new Set(soft)] });
}
server.close();
for (const r of report) {
  console.log(`${r.hard.length ? '✗' : '✓'} ${r.f}`);
  for (const m of r.hard) console.log(`    ✗ ${m}`);
  for (const m of r.soft) console.log(`    ! ${m}`);
}
if (hardCount) { console.log(`\n${hardCount} hard problem(s) — fix them all, then run again (no JPEGs were kept for those cards)`); process.exitCode = 1; }
else {
const pngs = files.map((f) => path.join(outDir, `${f.slice(0, 2)}.png`));
for (const png of pngs) { ffmpeg(['-i', png, '-q:v', '2', png.replace(/\.png$/, '.jpg')]); rmSync(png); }
const cols = Math.min(5, files.length), rows = Math.ceil(files.length / cols);
ffmpeg(['-framerate', '1', '-i', path.join(outDir, '%02d.jpg'), '-vf', `scale=324:-2,pad=334:${Math.round(H * 0.3) + 10}:5:5:white,tile=${cols}x${rows}:color=white`, '-frames:v', '1', '-q:v', '3', path.join(outDir, 'sheet.jpg')]);
console.log(`\n✓ ${files.length} card(s) → ${rel(outDir)}/01.jpg … + sheet.jpg — open the sheet and judge it (the /cards skill, step 5)`);
}
