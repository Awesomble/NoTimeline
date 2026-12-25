#!/usr/bin/env node
// ① New project — one video = one folder: projects/NNN-<slug>/
//   node pipeline/new.mjs <slug> ["Working title"]
//   node pipeline/new.mjs <slug> --from examples/<name>     start from an example (copies its script, frames and assets)
//
// Creates cuts.json, README.md and a HyperFrames project (index.html with the brand from studio.json, fonts, GSAP).
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, cpSync, copyFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { ROOT, PROJECTS, RESOURCES, config, die, rel, noLinks } from './lib/core.mjs';

const args = process.argv.slice(2);
const fromI = args.indexOf('--from');
const from = fromI >= 0 ? path.resolve(ROOT, args[fromI + 1] || '') : null;
const rest = args.filter((a, i) => !a.startsWith('--') && (fromI < 0 || i !== fromI + 1));
const slug = rest[0];
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) die('usage: node pipeline/new.mjs <slug> ["Working title"] [--from examples/<name>]   (slug: lowercase letters, digits, dashes)');
if (from && !existsSync(path.join(from, 'cuts.json'))) die(`${rel(from)} has no cuts.json`);
if (from) noLinks(from);
const title = rest[1] || slug.replace(/-/g, ' ').replace(/^./, (m) => m.toUpperCase());
const cfg = config(from ? path.join(from, 'cuts.json') : undefined);
const gsap = path.join(ROOT, 'vendor', 'gsap.min.js');
if (!existsSync(gsap)) die('vendor/gsap.min.js is missing — run setup first: node pipeline/setup.mjs --defaults');

mkdirSync(PROJECTS, { recursive: true });
// number: next free NNN; claim the folder first so two sessions never get the same number
let n = Math.max(0, ...readdirSync(PROJECTS).map((d) => +d.split('-')[0]).filter(Number.isFinite)) + 1;
let dir;
for (;; n++) { dir = path.join(PROJECTS, `${String(n).padStart(3, '0')}-${slug}`); try { mkdirSync(dir); break; } catch { if (n > 9999) die('could not claim a project number'); } }
const hfDir = path.join(dir, 'hyperframes');
for (const d of ['voice', 'output', 'hyperframes/compositions/frames', 'hyperframes/assets/vendor', 'hyperframes/assets/images', 'hyperframes/assets/icons', 'hyperframes/assets/clips', 'hyperframes/assets/sfx', 'hyperframes/fonts']) mkdirSync(path.join(dir, d), { recursive: true });

// brand → CSS
const C = cfg.brand.colors;
const fonts = [[cfg.brand.font, cfg.brand.fontFamily], [cfg.brand.cjkFont, cfg.brand.cjkFontFamily]].filter(([f]) => f && existsSync(path.join(RESOURCES, 'fonts', f)));
const faces = fonts.map(([f, fam]) => {
  copyFileSync(path.join(RESOURCES, 'fonts', f), path.join(hfDir, 'fonts', f));
  const fmt = f.endsWith('.woff2') ? 'woff2' : f.endsWith('.otf') ? 'opentype' : 'truetype';
  const weight = /Variable/i.test(f) ? '100 900' : /Black/i.test(f) ? '900' : /ExtraBold/i.test(f) ? '800' : /Bold/i.test(f) ? '700' : '400';
  return `    @font-face{font-family:${fam};src:url('fonts/${f}') format('${fmt}');font-weight:${weight};font-style:normal;font-display:block}`;
}).join('\n');
for (const lic of readdirSync(path.join(RESOURCES, 'fonts')).filter((f) => f.startsWith('LICENSE'))) copyFileSync(path.join(RESOURCES, 'fonts', lic), path.join(hfDir, 'fonts', lic));
// the page font follows the script language; captions pick their own per language, and both fonts are always declared
const cjk = ['ko', 'ja', 'zh'].includes(cfg.language);
const family = cjk ? `${cfg.brand.cjkFontFamily},${cfg.brand.fontFamily}` : cfg.brand.fontFamily;
const vars = Object.entries(C).map(([k, v]) => `--${k}:${v}`).join(';');
const fill = (s) => s.replaceAll('{{WIDTH}}', cfg.format.width).replaceAll('{{HEIGHT}}', cfg.format.height).replaceAll('{{TITLE}}', title.replace(/</g, '&lt;'))
  .replaceAll('{{FONT_FACES}}', faces).replaceAll('{{VARS}}', vars).replaceAll('{{FAMILY}}', family).replaceAll('{{DURATION}}', '1').replaceAll('{{LANG}}', cfg.language);
writeFileSync(path.join(hfDir, 'index.html'), fill(readFileSync(path.join(ROOT, 'templates', 'hyperframes', 'index.html'), 'utf8')));
copyFileSync(gsap, path.join(hfDir, 'assets', 'vendor', 'gsap.min.js'));

if (from) {
  // an example: its script, README, upload copy, cards, frames and assets (never its voice or output)
  for (const f of ['cuts.json', 'README.md', 'publish.md', 'publish-carousel.md']) if (existsSync(path.join(from, f))) copyFileSync(path.join(from, f), path.join(dir, f));
  if (existsSync(path.join(from, 'cards'))) cpSync(path.join(from, 'cards'), path.join(dir, 'cards'), { recursive: true });
  for (const sub of ['compositions', 'assets']) { const s = path.join(from, 'hyperframes', sub); if (existsSync(s) && statSync(s).isDirectory()) cpSync(s, path.join(hfDir, sub), { recursive: true }); }
} else {
  writeFileSync(path.join(dir, 'cuts.json'), readFileSync(path.join(ROOT, 'templates', 'project', 'cuts.json'), 'utf8').replaceAll('{{TITLE}}', title.replace(/"/g, '\\"')));
  writeFileSync(path.join(dir, 'README.md'), readFileSync(path.join(ROOT, 'templates', 'project', 'README.md'), 'utf8').replaceAll('{{TITLE}}', title));
}
console.log(`✓ ${rel(dir)}  (project number ${String(n).padStart(3, "0")})\n  ${from ? `copied from ${rel(from)} — next: node pipeline/voice.mjs ${path.basename(dir)}` : 'next: research the facts into README.md, then write cuts.json (see the /video skill)'}`);
