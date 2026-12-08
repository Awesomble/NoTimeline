#!/usr/bin/env node
// Doctor — is this computer ready to make a video with the current studio.json?
//   node pipeline/doctor.mjs           fast checks (no browser)
//   node pipeline/doctor.mjs --full    also runs `hyperframes doctor` (Chrome, GPU, render dependencies)
// Exit 1 when something needed is missing. Never prints key values.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, VENV_PY, RESOURCES, DEFAULTS, config, run, has, hf } from './lib/core.mjs';
const DEFAULT_CJK = DEFAULTS.brand.cjkFont;
import { KOKORO_LANGS } from './providers/voice.mjs';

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
  if (!KOKORO_LANGS || !Object.values(KOKORO_LANGS).includes(cfg.language)) bad(`voice: Kokoro has no "${cfg.language}" voice`, 'use elevenlabs (or say on macOS)');
} else if (v.provider === 'say') {
  has('say') ? ok(`voice: macOS say (${v.cast?.narrator || 'system voice'})`) : bad('voice: "say" exists only on macOS', 'node pipeline/setup.mjs --voice kokoro');
} else if (v.provider === 'elevenlabs') {
  process.env.ELEVENLABS_API_KEY ? ok('voice: ElevenLabs key is set') : bad('voice: ELEVENLABS_API_KEY is not set', 'add it to .env.local (copy .env.example)');
  Object.values(v.cast || {}).filter(Boolean).length ? ok(`voice: cast ${Object.entries(v.cast).map(([k, x]) => `${k}=${x}`).join(', ')}`) : bad('voice: no voice_id in studio.json voice.cast', 'node pipeline/setup.mjs --voice elevenlabs --narrator <voice_id>');
} else if (v.provider === 'none') ok(`voice: none — music, effects and on-screen text in ${cfg.language}`);
else bad(`voice: unknown provider "${v.provider}"`);
const capMain = cfg.captions.language || cfg.language;
ok(`captions: ${capMain}${capMain === cfg.language ? ' (word by word)' : ' (subtitles from each cut\'s "sub")'}${cfg.captions.second ? ` + ${cfg.captions.second} second line (from "sub")` : ''}`);
for (const l of [capMain, cfg.captions.second].filter(Boolean)) if (['ja', 'zh'].includes(l) && cfg.brand.cjkFont === DEFAULT_CJK) bad(`captions: the bundled CJK font (Pretendard) covers Korean, not ${l === 'ja' ? 'Japanese' : 'Chinese'}`, 'add an OFL font for it to resources/fonts and set brand.cjkFont / cjkFontFamily (resources/fonts/README.md)');

// images
const im = cfg.images.provider;
if (im === 'none') ok('images: none — code-drawn graphics + free CC0/public-domain photos (pipeline/photos.mjs)');
else if (im === 'codex') {
  if (!has('codex')) bad('images: Codex CLI is not installed', 'npm install -g @openai/codex, then codex login (ChatGPT plan)');
  else { const s = run('codex', ['login', 'status'], { capture: true, allowFail: true }); /ChatGPT/i.test(`${s.stdout}${s.stderr}`) ? ok('images: Codex CLI signed in with ChatGPT') : bad('images: Codex CLI is not signed in with ChatGPT', 'run: codex login'); }
} else if (im === 'openai') process.env.OPENAI_API_KEY ? ok(`images: OpenAI API key is set (${cfg.images.openai.model})`) : bad('images: OPENAI_API_KEY is not set', 'add it to .env.local');
else if (im === 'gemini') process.env.GEMINI_API_KEY ? ok(`images: Gemini API key is set (${cfg.images.gemini.model})`) : bad('images: GEMINI_API_KEY is not set', 'get a key at https://aistudio.google.com and add it to .env.local');
else bad(`images: unknown provider "${im}"`);

// clips
cfg.clips.provider === 'none' ? ok('clips: none — stills move with camera motion') : cfg.clips.provider === 'files' ? ok('clips: your own MP4 files in projects/<p>/hyperframes/assets/clips/') : bad(`clips: unknown provider "${cfg.clips.provider}"`);

// library
existsSync(path.join(RESOURCES, 'sfx', 'catalog.json')) && existsSync(path.join(RESOURCES, 'music', 'catalog.json')) ? ok('sound library (CC0 effects + music)') : bad('resources/sfx or resources/music catalog missing — re-clone the repo');

if (process.argv.includes('--full')) { console.log('· hyperframes doctor'); hf(['doctor'], { allowFail: true }); }
for (const [m, t] of rows) console.log(`${m} ${t}`);
const fails = rows.filter((r) => r[0] === '✗').length;
console.log(fails ? `\n${fails} problem(s) — fix them, then run node pipeline/doctor.mjs again.` : '\n✓ ready. Ask your AI for a video (the /video skill), or render the example: node pipeline/new.mjs hello --from examples/hello');
process.exit(fails ? 1 : 0);
