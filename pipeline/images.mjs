#!/usr/bin/env node
// ② Pictures — bring in one you already have, or generate one when studio.json has a generator.
//
//   node pipeline/images.mjs <p> --as <name> --from <file> --kind own|ai|free [--source "<where it came from>"]
//       a photo from your phone, or a picture you saved from the ChatGPT or Gemini app. Works with every setting and costs nothing.
//       own = you took or made it · ai = an AI made it · free = CC0 or public domain (--source: the page it came from)
//   node pipeline/images.mjs <p> --as <name> --prompt "<English prompt>" [--ref <image file>]... [--size 1088x1920]
//       codex   inside your ChatGPT plan, through the Codex CLI (codex login first)
//       gemini  the Gemini API, billed per picture (GEMINI_API_KEY in .env.local)
//       openai  the OpenAI API, billed per picture (OPENAI_API_KEY in .env.local)
//   --force     replace a picture that already has this name
//
//   → hyperframes/assets/images/<name>.png or .jpg + its row in the README "Assets and sources" table + whether it fits the screen
//
// Prompts: say what a camera sees (subject, place, light, lens, time of day); quote any lettering that must appear, and ask for no other text.
// Real things — a place, product, dish — come from a real photo first (photos.mjs, or your own); attach real photos with --ref.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { config, project, run, has, die, rel, requireKey, refused } from './lib/core.mjs';
import { addAssetRow } from './lib/readme.mjs';

const args = process.argv.slice(2);
const FLAGS = ['--as', '--from', '--kind', '--source', '--prompt', '--ref', '--size'];
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const all = (f) => args.flatMap((a, i) => (a === f ? [args[i + 1]] : []));
const p = project(args.find((a, i) => !a.startsWith('--') && !FLAGS.includes(args[i - 1])), 'usage: node pipeline/images.mjs <project> --as <name> --from <file> --kind own|ai|free   |   --as <name> --prompt "<prompt>" [--ref <file>]');
const cfg = config(p), { width: W, height: H } = cfg.format;
const name = val('--as'), from = val('--from'), prompt = val('--prompt');
if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) die('name the picture: --as <name> (lowercase letters, digits, dashes)');
if (!from === !prompt) die('give either --from <file> (a picture you have) or --prompt "<prompt>" (generate one)');

const dir = path.join(p.hf, 'assets', 'images');
mkdirSync(dir, { recursive: true });
const taken = ['png', 'jpg', 'webp'].map((x) => path.join(dir, `${name}.${x}`)).filter(existsSync);
if (taken.length && !args.includes('--force')) die(`${rel(taken[0])} already exists — choose another --as name, or add --force to replace it`);

const size = (f) => run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { capture: true }).stdout.trim().split('\n')[0].split(',').map(Number);
/** Say in plain words how this picture fills the video's screen. */
/** A PNG without its notes (EXIF with GPS, text, time): ffmpeg carries a PNG's EXIF over even when told to drop metadata. */
function barePNG(b) {
  const keep = [b.subarray(0, 8)];
  for (let at = 8; at + 12 <= b.length;) {
    const end = at + 12 + b.readUInt32BE(at);
    if (!['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'].includes(b.toString('latin1', at + 4, at + 8))) keep.push(b.subarray(at, end));
    at = end;
  }
  return Buffer.concat(keep);
}
function fit(file) {
  const [w, h] = size(file), k = Math.max(W / w, H / h), wide = Math.round((W / (w * k)) * 100), tall = Math.round((H / (h * k)) * 100);
  const cut = wide < 97 ? `filling the screen keeps ${wide}% of its width — the sides are cut off` : tall < 97 ? `filling the screen keeps ${tall}% of its height — top and bottom are cut off` : 'it has the shape of the screen';
  const sharp = k <= 1 ? 'sharp at full screen' : k <= 1.25 ? `enlarged ${k.toFixed(2)}× at full screen: fine as a background, but don't zoom in on it` : `too small for full screen (it would be enlarged ${k.toFixed(1)}×) — show it at ${w}×${h} or smaller, or find a bigger one`;
  return `${w}×${h}: ${cut}; ${sharp}`;
}
/** Move the finished file into the project under its real type and write its README row. */
function adopt(tmp, row) {
  const head = readFileSync(tmp).subarray(0, 12), ext = head[0] === 0x89 ? 'png' : head[0] === 0xff ? 'jpg' : head.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
  if (!ext) die('that is not a picture this can use (PNG, JPEG or WebP)');
  const out = path.join(dir, `${name}.${ext}`);
  for (const f of taken) rmSync(f);
  copyFileSync(tmp, out);
  addAssetRow(p.dir, [`assets/images/${name}.${ext}`, ...row]);
  console.log(`✓ ${rel(out)}\n  ${fit(out)}\n  its source is written in README "Assets and sources". Open the picture and look at it before you use it.`);
}

const work = mkdtempSync(path.join(os.tmpdir(), 'nt-image-'));
process.on('exit', () => rmSync(work, { recursive: true, force: true }));
const raw = path.join(work, 'raw');

if (from) {
  // ── a picture you already have ──
  const file = path.resolve(from.replace(/^~(?=\/)/, os.homedir())), kind = val('--kind'), source = val('--source');
  if (!existsSync(file) || !statSync(file).isFile()) die(`there is no file ${file} — drag the picture into the terminal to get its path`);
  if (!['own', 'ai', 'free'].includes(kind)) die('say whose picture it is: --kind own (you took or made it), --kind ai (an AI made it) or --kind free (CC0 or public domain). Someone else\'s picture from a web search is none of these — don\'t use it');
  if (kind === 'free' && !/^https?:\/\//.test(source || '')) die('--kind free needs --source <the page that says it is CC0 or public domain>');
  const heic = /\.(heic|heif)$/i.test(file);
  let src = file;
  if (heic && has('sips')) { src = path.join(work, 'phone.jpg'); run('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '95', file, '--out', src], { capture: true }); }      // macOS reads every iPhone photo
  const alpha = /\.(png|webp|avif)$/i.test(file) && /rgba|bgra|argb|abgr|yuva|^ya|pal8|gbrap/.test(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt', '-of', 'csv=p=0', src], { capture: true, allowFail: true }).stdout || '');
  const made = path.join(work, alpha ? 'in.png' : 'in.jpg');
  // upright (phones store a rotation), without the photo's GPS data, and no larger than a 1080×1920 crop can use
  const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-map_metadata', '-1', '-vf', "scale='trunc(iw*min(1,2400/min(iw,ih))/2)*2':'trunc(ih*min(1,2400/min(iw,ih))/2)*2'", '-frames:v', '1', '-update', '1', ...(alpha ? [] : ['-q:v', '2']), made], { capture: true, allowFail: true });
  if (r.status !== 0 || !existsSync(made) || (heic && src === file && Math.max(...size(made)) <= 512)) die(`could not read ${path.basename(file)}${heic ? ' — this computer can\'t open iPhone HEIC photos: export it as JPEG first'  : ' — it does not look like a picture. Open it: if it shows, save it again as JPEG or PNG'}`);
  if (alpha) writeFileSync(made, barePNG(readFileSync(made)));
  adopt(made, {
    own: [source || path.basename(file), 'my own picture', 'mine'],
    ai: [source || path.basename(file), 'AI-made — switch on the platform\'s AI label when you upload', source || 'made in an AI app'],
    free: [path.basename(file), 'CC0 or public domain, as its page says', source],
  }[kind]);
  process.exit(0);
}

// ── generate one ──
const provider = cfg.images.provider, refs = all('--ref').map((f) => path.resolve(f));
if (provider === 'none') die('no picture generator is switched on. Free ways: photos.mjs (free real photos), --from <file> (your own photo, or one you saved from the ChatGPT or Gemini app), or draw it in code. To switch one on: node pipeline/setup.mjs --images codex (inside a ChatGPT plan), gemini or openai (billed per picture)');
for (const r of refs) if (!existsSync(r)) die(`--ref ${r} does not exist`);
if (refs.length > 5) die('attach at most 5 --ref pictures');
const ratio = H > W ? '9:16' : W === H ? '1:1' : '16:9';
const mime = (f) => (/\.png$/i.test(f) ? 'image/png' : /\.webp$/i.test(f) ? 'image/webp' : 'image/jpeg');
const shape = ratio === '9:16' ? 'Tall vertical 9:16 portrait picture. ' : ratio === '1:1' ? 'Square 1:1 picture. ' : 'Wide 16:9 landscape picture. ';      // Codex passes only the prompt on to the image model
const about = refs.length ? 'The attached pictures are references for the real subject (shape, colour, details), not for the framing. ' : '';
const post = async (service, keyName, url, init) => {
  let res;
  try { res = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(300000), ...init }); } catch (e) { die(`${service} did not answer (${e.cause?.code || e.message}) — check the internet connection and run this again`); }
  return res.ok ? res.json() : refused(service, keyName, res);
};

if (provider === 'codex') {
  if (!has('codex')) die('Codex is not installed — npm install -g @openai/codex, then: codex login (sign in with your ChatGPT account)');
  const st = run('codex', ['login', 'status'], { capture: true, allowFail: true });
  if (!/ChatGPT/i.test(`${st.stdout}${st.stderr}`)) die('Codex is not signed in with a ChatGPT plan — run: codex login');
  const instruction = `${refs.length ? `The ${refs.length} attached image(s) are references (Image 1${refs.length > 1 ? `–${refs.length}` : ''}): use them for the subject's real shape, colour and details, not for framing. ` : ''}`
    + `Use the built-in image_gen tool exactly once to generate ONE new image from the prompt below, used verbatim${refs.length ? ', passing the attached images to the tool' : ''}. `
    + `Any quoted string in the prompt is lettering to render exactly, once; add no other readable text. `
    + `Do not run any shell commands and do not create or edit any files. When the image is generated, reply only with the word DONE.\n\nPROMPT:\n${shape}${prompt}`;
  const cargs = ['exec', '--ephemeral', '--sandbox', 'read-only', '--skip-git-repo-check', '--color', 'never', ...(cfg.images.codex?.model ? ['-m', cfg.images.codex.model] : []), ...refs.map((r) => `--image=${r}`), instruction];
  const env = { ...process.env };
  delete env.OPENAI_API_KEY; delete env.CODEX_API_KEY;      // with a key in reach Codex could bill the API instead of using the plan
  console.log(`· generating ${name} with Codex — inside your ChatGPT plan, a minute or two …`);
  // stdin must be closed or codex exec waits for more input
  const res = await new Promise((resolve) => {
    const child = spawn('codex', cargs, { stdio: ['ignore', 'pipe', 'pipe'], env, cwd: work });
    let log = '';
    child.stdout.on('data', (d) => (log += d)); child.stderr.on('data', (d) => (log += d));
    const timer = setTimeout(() => child.kill('SIGTERM'), 15 * 60 * 1000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, log }); });
  });
  const sid = res.log.match(/session id:\s*([0-9a-f-]{16,})/i)?.[1];
  const folder = sid && path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'generated_images', sid);
  const png = folder && existsSync(folder) ? readdirSync(folder).filter((f) => /\.png$/i.test(f)).map((f) => path.join(folder, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] : null;
  if (res.code !== 0 || !png) die(`Codex did not make a picture (exit ${res.code}). If it mentions a limit, wait for your plan's limit to reset, or make the picture in the ChatGPT app and bring it in with --from.\n${res.log.trim().split('\n').slice(-8).join('\n')}`);
  copyFileSync(png, raw);
} else if (provider === 'openai') {
  // https://developers.openai.com/api/docs/guides/image-generation
  const key = requireKey('OPENAI_API_KEY'), o = cfg.images.openai;
  const px = val('--size') || (ratio === '9:16' ? o.size : ratio === '1:1' ? '1024x1024' : '1920x1088');
  console.log(`· generating ${name} with ${o.model} ${px} — billed to your OpenAI account …`);
  let init;
  if (refs.length) {
    const form = new FormData();
    for (const [k, v] of Object.entries({ model: o.model, prompt: about + prompt, size: px, quality: o.quality })) form.append(k, v);
    for (const f of refs) form.append('image[]', new Blob([readFileSync(f)], { type: mime(f) }), path.basename(f));
    init = { headers: { Authorization: `Bearer ${key}` }, body: form };
  } else init = { headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: o.model, prompt, size: px, quality: o.quality, n: 1 }) };
  const b64 = (await post('OpenAI', 'OPENAI_API_KEY', `https://api.openai.com/v1/images/${refs.length ? 'edits' : 'generations'}`, init)).data?.[0]?.b64_json;
  if (!b64) die('OpenAI returned no picture — change the prompt and try again');
  writeFileSync(raw, Buffer.from(b64, 'base64'));
} else if (provider === 'gemini') {
  // https://ai.google.dev/gemini-api/docs/image-generation (Interactions API)
  const key = requireKey('GEMINI_API_KEY'), g = cfg.images.gemini;
  console.log(`· generating ${name} with ${g.model} (${ratio}${g.imageSize ? `, ${g.imageSize}` : ''}) — billed to your Google account …`);
  const body = {
    model: g.model,
    input: [{ type: 'text', text: about + prompt }, ...refs.map((f) => ({ type: 'image', mime_type: mime(f), data: readFileSync(f).toString('base64') }))],
    response_format: { type: 'image', mime_type: 'image/png', aspect_ratio: ratio, ...(g.imageSize ? { image_size: g.imageSize } : {}) },
  };
  const j = await post('Gemini', 'GEMINI_API_KEY', 'https://generativelanguage.googleapis.com/v1beta/interactions', { headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' }, body: JSON.stringify(body) });
  const img = (j.steps || []).filter((s) => s.type === 'model_output').flatMap((s) => s.content || []).filter((c) => c.type === 'image' && c.data).pop();
  if (!img) die('Gemini returned no picture — the prompt may have been refused; change it and try again');
  writeFileSync(raw, Buffer.from(img.data, 'base64'));
} else die(`unknown images.provider "${provider}" in studio.json — none, codex, gemini or openai`);

adopt(raw, [`generated: ${prompt}`, `AI-made (${provider}) — switch on the platform's AI label when you upload`, refs.length ? `references: ${refs.map((r) => path.basename(r)).join(', ')}` : '—']);
