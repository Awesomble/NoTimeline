#!/usr/bin/env node
// ② Generated images — only when studio.json images.provider is "codex" or "openai".
//   node pipeline/images.mjs <p> --as <name> --prompt "<English prompt>" [--ref <image file>]... [--size 1088x1920]
//   → hyperframes/assets/images/<name>.png + a README "Assets and sources" row with the prompt
//
//   codex   your ChatGPT plan through the Codex CLI's built-in image tool (codex login first) — --ref files are attached
//   openai  the Images API (OPENAI_API_KEY in .env.local, billed per image) — text prompt only
//   gemini  the Gemini API image models (GEMINI_API_KEY in .env.local) — --ref files are attached
//
// Prompt tips (docs/visual-style.md): say what the camera sees (subject, place, light, lens, time of day), not adjectives like
// "ultra-detailed 8k masterpiece". Quote any lettering that must appear ("EXIT"). Ask for no other text.
// Real things (a real place, product, dish) should come from a real photo first: pipeline/photos.mjs.
import { existsSync, mkdirSync, readdirSync, statSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { config, project, run, has, die, rel } from './lib/core.mjs';
import { addAssetRow } from './lib/readme.mjs';

const args = process.argv.slice(2);
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const all = (f) => args.flatMap((a, i) => (a === f ? [args[i + 1]] : []));
const p = project(args.find((a, i) => !a.startsWith('--') && !['--as', '--prompt', '--ref', '--size'].includes(args[i - 1])), 'usage: node pipeline/images.mjs <project> --as <name> --prompt "<prompt>" [--ref <file>] [--size WxH]');
const cfg = config();
const name = val('--as'), prompt = val('--prompt'), refs = all('--ref').map((f) => path.resolve(f));
if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name) || !prompt) die('need --as <name> (lowercase, digits, dashes) and --prompt "<prompt>"');
for (const r of refs) if (!existsSync(r)) die(`--ref ${r} does not exist`);
const provider = cfg.images.provider;
const outDir = path.join(p.hf, 'assets', 'images');
mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `${name}.png`);
const portrait = cfg.format.height > cfg.format.width;

if (provider === 'none') die('no image generator is set (studio.json images.provider = "none"). Use pipeline/photos.mjs for real photos or draw it in code — or run setup with --images codex|openai|gemini');

if (provider === 'codex') {
  if (!has('codex')) die('Codex CLI not found — npm install -g @openai/codex, then codex login');
  const st = run('codex', ['login', 'status'], { capture: true, allowFail: true });
  if (!/ChatGPT/i.test(`${st.stdout}${st.stderr}`)) die('Codex CLI is not signed in with a ChatGPT plan — run: codex login');
  const instruction = `${refs.length ? `The ${refs.length} attached image(s) are references (Image 1${refs.length > 1 ? `–${refs.length}` : ''}): use them for the subject's real shape, colour and details, not for framing. ` : ''}`
    + `Use the built-in image_gen tool exactly once to generate ONE new image from the prompt below, used verbatim${refs.length ? ', passing the attached images to the tool' : ''}. `
    + `Aspect ratio ${portrait ? '9:16 portrait' : cfg.format.width === cfg.format.height ? '1:1' : '16:9 landscape'}. Any quoted string in the prompt is lettering to render exactly, once; add no other readable text. `
    + `Do not run any shell commands and do not create or edit any files. When the image is generated, reply only with the word DONE.\n\nPROMPT:\n${prompt}`;
  const cargs = ['exec', '--ephemeral', '--sandbox', 'read-only', '--skip-git-repo-check', '--color', 'never', ...(cfg.images.codex?.model ? ['-m', cfg.images.codex.model] : []), ...refs.map((r) => `--image=${r}`), instruction];
  console.log(`· generating ${name} with Codex (a minute or two) …`);
  // stdin must be closed or codex exec waits for more input
  const res = await new Promise((resolve) => {
    const child = spawn('codex', cargs, { stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    child.stdout.on('data', (d) => (log += d)); child.stderr.on('data', (d) => (log += d));
    const timer = setTimeout(() => child.kill('SIGTERM'), 15 * 60 * 1000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, log }); });
  });
  const sid = res.log.match(/session id:\s*([0-9a-f-]{16,})/i)?.[1];
  const folder = sid && path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'generated_images', sid);
  const png = folder && existsSync(folder) ? readdirSync(folder).filter((f) => /\.png$/i.test(f)).map((f) => path.join(folder, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] : null;
  if (res.code !== 0 || !png) die(`Codex did not produce an image (exit ${res.code}).\n${res.log.trim().split('\n').slice(-8).join('\n')}`);
  copyFileSync(png, out);
} else if (provider === 'openai') {
  const key = process.env.OPENAI_API_KEY;
  if (!key) die('OPENAI_API_KEY is not set — add it to .env.local');
  if (refs.length) console.log('  · --ref is ignored by the openai provider (text prompt only)');
  const o = cfg.images.openai;
  const size = val('--size') || (portrait ? o.size : cfg.format.width === cfg.format.height ? '1024x1024' : '1920x1088');
  console.log(`· generating ${name} with ${o.model} ${size} …`);
  const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: o.model, prompt, size, quality: o.quality, n: 1 }) });
  if (!r.ok) die(`OpenAI answered ${r.status}: ${(await r.text()).slice(0, 400)}`);
  const b64 = (await r.json()).data?.[0]?.b64_json;
  if (!b64) die('OpenAI returned no image');
  writeFileSync(out, Buffer.from(b64, 'base64'));
} else if (provider === 'gemini') {
  const key = process.env.GEMINI_API_KEY;
  if (!key) die('GEMINI_API_KEY is not set — add it to .env.local (a key from Google AI Studio)');
  const g = cfg.images.gemini;
  const mime = (f) => (/\.png$/i.test(f) ? 'image/png' : /\.webp$/i.test(f) ? 'image/webp' : 'image/jpeg');
  const parts = [...refs.map((f) => ({ inlineData: { mimeType: mime(f), data: readFileSync(f).toString('base64') } })), { text: `${refs.length ? 'The attached images are references for the real subject (shape, colour, details) — not for framing. ' : ''}${prompt}` }];
  const ratio = portrait ? '9:16' : cfg.format.width === cfg.format.height ? '1:1' : '16:9';
  console.log(`· generating ${name} with ${g.model} (${ratio}) …`);
  const r = await fetch(`https://generativelanguage.googleapis.com/v1/models/${g.model}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio, ...(g.imageSize ? { imageSize: g.imageSize } : {}) } } }) });
  if (!r.ok) die(`Gemini answered ${r.status}: ${(await r.text()).slice(0, 400)}`);
  const img = (await r.json()).candidates?.[0]?.content?.parts?.find((x) => x.inlineData?.data)?.inlineData;
  if (!img) die('Gemini returned no image (the prompt may have been refused — rephrase it)');
  writeFileSync(out, Buffer.from(img.data, 'base64'));
} else die(`unknown images.provider "${provider}"`);

addAssetRow(p.dir, [`assets/images/${name}.png`, `generated: ${prompt}`, `AI-generated (${provider}) — no licence needed; disclose AI where the platform asks`, refs.length ? `refs: ${refs.map((r) => path.basename(r)).join(', ')}` : '—']);
console.log(`✓ ${rel(out)} — open it at full size before using it; prompt recorded in README "Assets and sources"`);
