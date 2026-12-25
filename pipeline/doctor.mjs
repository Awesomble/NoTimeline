#!/usr/bin/env node
// Doctor — is this computer ready to make a video with the current studio.json?
//   node pipeline/doctor.mjs           fast checks (no browser)
//   node pipeline/doctor.mjs --full    also runs `hyperframes doctor` (Chrome, GPU, render dependencies)
// Exit 1 when something needed is missing. Says whether a key is there, never what it is.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, VENV_PY, RESOURCES, DEFAULTS, config, run, has, hf, apiKey, keyHelp } from './lib/core.mjs';
const DEFAULT_CJK = DEFAULTS.brand.cjkFont;
import { KOKORO_LANGS, PAID, voiceHelp } from './providers/voice.mjs';

const cfg = config();
const rows = [];
const ok = (m) => rows.push(['✓', m]), bad = (m, fix) => rows.push(['✗', `${m}${fix ? `\n    → ${fix}` : ''}`]), info = (m) => rows.push(['·', m]);

const major = +process.versions.node.split('.')[0];
major >= 22 ? ok(`Node ${process.versions.node}`) : bad(`Node ${process.versions.node} — 22 or newer is needed`, 'bash setup.sh (installs Node 24 into .tools/, no admin rights)');
has('ffmpeg') && has('ffprobe') ? ok('ffmpeg + ffprobe') : bad('ffmpeg is missing', 'bash setup.sh (installs ffmpeg into .tools/, no admin rights)');
existsSync(path.join(ROOT, 'studio.json')) ? ok('studio.json') : info('no studio.json yet — the defaults are in use (run setup to choose)');
const gsap = path.join(ROOT, 'vendor', 'gsap.min.js');
existsSync(gsap) && readFileSync(gsap, 'utf8').includes(`GSAP ${cfg.gsap}`) ? ok(`GSAP ${cfg.gsap} (vendor/)`) : bad('GSAP not downloaded', 'node pipeline/setup.mjs --install');
const hv = hf(['--version'], { capture: true, allowFail: true });
hv.status === 0 ? ok(`HyperFrames ${cfg.hyperframes}`) : bad(`HyperFrames ${cfg.hyperframes} did not start`, 'check your internet connection once (npx downloads it), then run setup again');

// voice
const v = cfg.voice;
if (v.provider === 'kokoro') {
  const py = existsSync(VENV_PY) && run(VENV_PY, ['-c', 'import kokoro_onnx, soundfile'], { capture: true, allowFail: true }).status === 0;
  py ? ok('voice: Kokoro (local, free)') : bad('voice: Kokoro is not installed', 'node pipeline/setup.mjs --install');
  for (const [who, id] of Object.entries(v.cast || {})) if (id && KOKORO_LANGS[id[0]] !== cfg.language) bad(`voice: ${who} = ${id} does not speak "${cfg.language}"`, `pick a ${cfg.language} Kokoro voice, or run setup --language ${cfg.language}`);
  if (!KOKORO_LANGS || !Object.values(KOKORO_LANGS).includes(cfg.language)) bad(`voice: Kokoro has no "${cfg.language}" voice`, 'use none (on-screen text, free) or a paid voice (elevenlabs, typecast)');
} else if (v.provider === 'say') {
  has('say') ? ok(`voice: macOS say (${v.cast?.narrator || 'system voice'}) — private drafts only: Apple's licence does not allow publishing these voices`) : bad('voice: "say" exists only on macOS', 'node pipeline/setup.mjs --voice kokoro');
} else if (PAID[v.provider]) {
  const { name, key } = PAID[v.provider];
  apiKey(key) ? ok(`voice: ${name} key is in place (billed by the character)`) : bad(`voice: ${name} has no key yet`, keyHelp(key));
  const cast = Object.entries(v.cast || {}).filter(([, id]) => id);
  cast.length ? ok(`voice: ${cast.map(([who, id]) => `${who} = ${id}`).join(', ')}`) : bad(`voice: no ${name} voice chosen yet`, voiceHelp(v.provider));
} else if (v.provider === 'none') ok(`voice: none — music, effects and on-screen text in ${cfg.language}`);
else bad(`voice: unknown provider "${v.provider}"`, 'node pipeline/setup.mjs --voice none (or kokoro, say, elevenlabs, typecast)');
const capMain = cfg.captions.language || cfg.language;
ok(`captions: ${capMain}${capMain === cfg.language ? ' (word by word)' : ' (subtitles from each cut\'s "sub")'}${cfg.captions.second ? ` + ${cfg.captions.second} second line (from "sub")` : ''}`);
for (const l of [capMain, cfg.captions.second].filter(Boolean)) if (['ja', 'zh'].includes(l) && cfg.brand.cjkFont === DEFAULT_CJK) bad(`captions: the bundled CJK font (Pretendard) covers Korean, not ${l === 'ja' ? 'Japanese' : 'Chinese'}`, 'add an OFL font for it to resources/fonts and set brand.cjkFont / cjkFontFamily (resources/fonts/README.md)');

// pictures
const im = cfg.images.provider, KEYS = { openai: ['OpenAI', 'OPENAI_API_KEY'], gemini: ['Gemini', 'GEMINI_API_KEY'] };
if (im === 'none') ok('pictures: drawn in code, free CC0/public-domain photos (photos.mjs), and your own files (images.mjs --from)');
else if (im === 'codex') {
  if (!has('codex')) bad('pictures: Codex is not installed', 'npm install -g @openai/codex, then: codex login (sign in with your ChatGPT account)');
  else { const s = run('codex', ['login', 'status'], { capture: true, allowFail: true }); /ChatGPT/i.test(`${s.stdout}${s.stderr}`) ? ok('pictures: Codex is signed in with ChatGPT (counts toward your plan\'s limits)') : bad('pictures: Codex is not signed in with ChatGPT', 'run: codex login'); }
} else if (KEYS[im]) apiKey(KEYS[im][1]) ? ok(`pictures: ${KEYS[im][0]} key is in place (${cfg.images[im].model}, billed per picture)`) : bad(`pictures: ${KEYS[im][0]} has no key yet`, keyHelp(KEYS[im][1]));
else bad(`pictures: unknown generator "${im}"`, 'node pipeline/setup.mjs --images none (or codex, gemini, openai)');

// library
existsSync(path.join(RESOURCES, 'sfx', 'catalog.json')) && existsSync(path.join(RESOURCES, 'music', 'catalog.json')) ? ok('sound library (CC0 effects + music)') : bad('resources/sfx or resources/music catalog missing — re-clone the repo');

if (process.argv.includes('--full')) { console.log('· hyperframes doctor'); hf(['doctor'], { allowFail: true }); }
for (const [m, t] of rows) console.log(`${m} ${t}`);
const fails = rows.filter((r) => r[0] === '✗').length;
console.log(fails ? `\n${fails} problem(s) — fix them, then run node pipeline/doctor.mjs again.` : '\n✓ ready. Ask your AI for a video (the /video skill), or render the example: node pipeline/new.mjs hello --from examples/hello');
process.exit(fails ? 1 : 0);
