#!/usr/bin/env node
// Setup — write studio.json from your answers (or the defaults) and install what those answers need.
//   node pipeline/setup.mjs --defaults
//   node pipeline/setup.mjs [--language en] [--captions same|<code>] [--captions2 none|<code>]
//                           [--voice kokoro|say|elevenlabs|none] [--narrator <voice id>] [--voice2 <voice id>]
//                           [--images none|codex|openai|gemini] [--clips none|files] [--fps 60|30]
//
//   --language   the spoken language (what the narrator says and the script is written in); with --voice none, the on-screen text language
//   --captions   main caption line: "same" (word by word, the default) or another language (subtitles you write per cut as "sub")
//   --captions2  an optional smaller second caption line in another language (also from "sub"), or none
//   --voice none no narration: music, effects and on-screen text only
//   node pipeline/setup.mjs --install          install for the current studio.json without changing it
//   node pipeline/setup.mjs --research         also install the research add-on (Agent Reach) into .tools/ — web, Reddit, YouTube search
//
// Defaults: English · Kokoro (free, on this computer) · no image generator (code-drawn graphics + free CC0/public-domain photos)
//           · no generated clips (stills get camera moves) · 1080×1920 @ 60 fps.
// Installs: vendor/gsap.min.js (downloaded from npm, not shipped) · the pinned HyperFrames CLI · for Kokoro a local .venv.
// Never prints or stores API keys — those go in .env.local by hand (see .env.example).
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, VENV_PY, TOOLS_BIN, DEFAULTS, config, readJSON, writeJSON, run, has, hf, die, merge } from './lib/core.mjs';
import { KOKORO_LANGS } from './providers/voice.mjs';

const args = process.argv.slice(2);
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const file = path.join(ROOT, 'studio.json');
const known = new Set(['--defaults', '--install', '--research', '--language', '--captions', '--captions2', '--voice', '--narrator', '--voice2', '--images', '--clips', '--fps']);
for (const a of args) if (a.startsWith('--') && !known.has(a)) die(`unknown option ${a}`);

// 1. studio.json
if (!args.includes('--install')) {
  let s = args.includes('--defaults') ? structuredClone(DEFAULTS) : merge(DEFAULTS, readJSON(file, {}));
  const lang = val('--language'), voice = val('--voice'), images = val('--images'), clips = val('--clips'), fps = val('--fps');
  const code = (x, flag) => { if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(x)) die(`${flag} takes a language code such as en, ko, ja, es`); return x.toLowerCase(); };
  if (lang && code(lang, '--language') !== s.language) { s.language = lang.toLowerCase(); if (s.voice.provider === 'say' && !val('--narrator')) s.voice.cast = {}; }
  const cap = val('--captions'), cap2 = val('--captions2');
  if (cap) s.captions.language = cap === 'same' ? '' : code(cap, '--captions');
  if (cap2) s.captions.second = cap2 === 'none' ? '' : code(cap2, '--captions2');
  if (s.captions.language === s.language) s.captions.language = '';
  if (s.captions.second && s.captions.second === (s.captions.language || s.language)) s.captions.second = '';
  if (voice) {
    if (!['kokoro', 'say', 'elevenlabs', 'none'].includes(voice)) die('--voice must be kokoro, say, elevenlabs or none');
    if (voice !== s.voice.provider) s.voice.cast = {};
    s.voice.provider = voice;
  }
  if (val('--narrator')) s.voice.cast = { ...s.voice.cast, narrator: val('--narrator') };
  if (val('--voice2')) s.voice.cast = { ...s.voice.cast, second: val('--voice2') };
  if (s.voice.provider === 'kokoro') {
    const pick = { en: ['af_heart', 'am_michael'], es: ['ef_dora', 'em_alex'], fr: ['ff_siwis', 'ff_siwis'], ja: ['jf_alpha', 'jm_kumo'], zh: ['zf_xiaobei', 'zm_yunxi'], hi: ['hf_alpha', 'hm_omega'], it: ['if_sara', 'im_nicola'], pt: ['pf_dora', 'pm_alex'] }[s.language];
    if (!pick) die(`Kokoro has no ${s.language} voice — use --voice elevenlabs${s.language === 'ko' ? ' or --voice say (macOS has a Korean voice)' : ''}`);
    if (!s.voice.cast.narrator || KOKORO_LANGS[s.voice.cast.narrator[0]] !== s.language) s.voice.cast.narrator = pick[0];
    if (s.voice.cast.second && KOKORO_LANGS[s.voice.cast.second[0]] !== s.language) s.voice.cast.second = pick[1];
  }
  if (s.voice.provider === 'say' && !s.voice.cast.narrator) s.voice.cast.narrator = { ko: 'Yuna', ja: 'Kyoko', zh: 'Tingting', fr: 'Thomas', de: 'Anna', it: 'Alice', pt: 'Luciana' }[s.language] || '';
  if (images) { if (!['none', 'codex', 'openai', 'gemini'].includes(images)) die('--images must be none, codex, openai or gemini'); s.images.provider = images; }
  if (clips) { if (!['none', 'files'].includes(clips)) die('--clips must be none or files'); s.clips.provider = clips; }
  if (fps) s.format.fps = +fps;
  writeJSON(file, s);
  const capsLine = `${s.captions.language || s.language}${s.captions.language ? ' subtitles' : ' word by word'}${s.captions.second ? ` + ${s.captions.second} second line` : ''}`;
  console.log(`✓ studio.json — ${s.voice.provider === 'none' ? `no narration · on-screen language ${s.language}` : `narration ${s.language} · voice ${s.voice.provider} (${Object.entries(s.voice.cast).map(([k, v]) => `${k}: ${v || 'system default'}`).join(', ')})`} · captions ${capsLine} · images ${s.images.provider} · clips ${s.clips.provider} · ${s.format.width}×${s.format.height} @ ${s.format.fps} fps`);
}
const cfg = config();

// 2. tools
if (!has('ffmpeg') || !has('ffprobe')) die('ffmpeg is missing — run: bash setup.sh (it installs ffmpeg into .tools/ without admin rights)');

// GSAP — downloaded into vendor/ (not shipped in this repo; GSAP has its own licence: https://gsap.com/standard-license)
const gsap = path.join(ROOT, 'vendor', 'gsap.min.js');
if (!existsSync(gsap) || !readFileSync(gsap, 'utf8').includes(`GSAP ${cfg.gsap}`)) {
  process.stdout.write(`· downloading GSAP ${cfg.gsap} … `);
  const res = await fetch(`https://cdn.jsdelivr.net/npm/gsap@${cfg.gsap}/dist/gsap.min.js`);
  if (!res.ok) die(`could not download GSAP (${res.status})`);
  mkdirSync(path.dirname(gsap), { recursive: true });
  writeFileSync(gsap, await res.text());
  console.log('done');
}

console.log(`· HyperFrames ${cfg.hyperframes} …`);
hf(['--version'], { capture: true });

// uv (Astral's official installer) into .tools/bin when it is missing — no admin rights, no profile edits; it brings its own Python
async function ensureUv() {
  if (has('uv')) return;
  console.log('  · installing uv into .tools/ (it brings its own Python) …');
  mkdirSync(TOOLS_BIN, { recursive: true });
  if (!process.env.PATH.split(path.delimiter).includes(TOOLS_BIN)) process.env.PATH = `${TOOLS_BIN}${path.delimiter}${process.env.PATH}`;
  const sh = await (await fetch('https://astral.sh/uv/install.sh')).text();
  run('sh', ['-s'], { input: sh, env: { UV_INSTALL_DIR: TOOLS_BIN, UV_NO_MODIFY_PATH: '1', INSTALLER_NO_MODIFY_PATH: '1' } });
  if (!has('uv')) die('uv did not install — install Python 3.10+ or uv (https://docs.astral.sh/uv/) and run setup again');
}

// research add-on: Agent Reach (MIT, github.com/Panniantong/Agent-Reach) — web, Reddit and YouTube search for pipeline/research.mjs
if (args.includes('--research') || (cfg.research?.addon && !existsSync(path.join(TOOLS_BIN, 'agent-reach')))) {
  {
    const v = cfg.research?.agentReach || '1.6.1';
    console.log(`· installing the research add-on (Agent Reach ${v}) into .tools/ …`);
    await ensureUv();
    run('uv', ['tool', 'install', '--quiet', '--force', '--python', '3.12', `https://github.com/Panniantong/Agent-Reach/releases/download/v${v}/agent_reach-${v}-py3-none-any.whl`],
      { env: { UV_TOOL_DIR: path.join(ROOT, '.tools', 'uv-tools'), UV_TOOL_BIN_DIR: TOOLS_BIN, UV_PYTHON_INSTALL_DIR: path.join(ROOT, '.tools', 'python') } });
    if (!existsSync(path.join(TOOLS_BIN, 'agent-reach'))) die('Agent Reach did not install — see the output above');
    const s = readJSON(file, {}); s.research = { ...(s.research || {}), addon: true, agentReach: v }; writeJSON(file, s);
    console.log('  ✓ research add-on ready — node pipeline/research.mjs doctor');
  }
}

// Kokoro needs Python 3.10+ with kokoro-onnx and soundfile, in a private .venv
if (cfg.voice.provider === 'kokoro') {
  const ok = () => existsSync(VENV_PY) && run(VENV_PY, ['-c', 'import kokoro_onnx, soundfile'], { capture: true, allowFail: true }).status === 0;
  if (!ok()) {
    console.log('· installing the Kokoro voice into .venv (a few minutes) …');
    const py310 = ['python3.13', 'python3.12', 'python3.11', 'python3.10', 'python3'].some((c) => has(c) && run(c, ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'], { capture: true, allowFail: true }).status === 0);
    if (!py310) await ensureUv();
    if (has('uv')) {
      run('uv', ['venv', path.join(ROOT, '.venv'), '--python', '3.12', '--quiet']);
      run('uv', ['pip', 'install', '--quiet', '--python', VENV_PY, 'kokoro-onnx', 'soundfile']);
    } else {
      const py = ['python3.13', 'python3.12', 'python3.11', 'python3.10', 'python3'].find((c) => has(c) && run(c, ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'], { capture: true, allowFail: true }).status === 0);
      if (!py) die('Kokoro needs Python 3.10 or newer — run bash setup.sh again, or choose --voice none / say (macOS) / elevenlabs');
      run(py, ['-m', 'venv', path.join(ROOT, '.venv')]);
      run(path.join(ROOT, '.venv', 'bin', 'pip'), ['install', '--quiet', 'kokoro-onnx', 'soundfile']);
    }
    if (!ok()) die('kokoro-onnx did not install — see the pip output above');
  }
  console.log('· testing the voice (the first run downloads the Kokoro model, ~340 MB) …');
  const tmp = path.join(ROOT, 'vendor', 'voice-test.wav');
  hf(['tts', 'Setup check. The voice works.', '--voice', cfg.voice.cast.narrator || 'af_heart', '--output', tmp, '--json'], { capture: true });
}

// 3. report
run(process.execPath, [path.join(ROOT, 'pipeline', 'doctor.mjs')], { allowFail: true });
