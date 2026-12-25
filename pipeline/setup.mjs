#!/usr/bin/env node
// Setup — write studio.json from your answers (or the defaults) and install what those answers need.
//   node pipeline/setup.mjs --defaults
//   node pipeline/setup.mjs [--language en] [--captions same|<code>] [--captions2 none|<code>]
//                           [--voice none|kokoro|say|elevenlabs|typecast] [--narrator <voice id>] [--voice2 <voice id>]
//                           [--images none|codex|gemini|openai] [--fps 60|30]
//
//   --language   the spoken language (what the narrator says and the script is written in); with --voice none, the on-screen text language
//   --captions   main caption line: "same" (word by word, the default) or another language (subtitles you write per cut as "sub")
//   --captions2  an optional smaller second caption line in another language (also from "sub"), or none
//   --voice none no narration: music, effects and on-screen text only
//   --images     none (default): code-drawn graphics, free photos, your own pictures · codex: inside your ChatGPT plan · gemini, openai: billed per picture
//   node pipeline/setup.mjs --install          install for the current studio.json without changing it
//   node pipeline/setup.mjs --research         also install the research add-on (Agent Reach) into .tools/ — web, Reddit, YouTube search
//
// Defaults: English · no narration (on-screen text, music and effects) · no picture generator · 1080×1920 @ 60 fps — free, no account, no key.
// Installs: vendor/gsap.min.js (downloaded from npm, not shipped) · the pinned HyperFrames CLI · for Kokoro a local .venv.
// Paid services are off until you choose one. Their keys go into .env.local by hand; this script never asks for, prints or stores a key.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ROOT, VENV_PY, TOOLS_BIN, DEFAULTS, config, readJSON, writeJSON, run, has, hf, die, merge, ensureEnvFile } from './lib/core.mjs';
import { KOKORO_LANGS, PROVIDERS, PAID } from './providers/voice.mjs';

const args = process.argv.slice(2);
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const file = path.join(ROOT, 'studio.json');
const known = new Set(['--defaults', '--install', '--research', '--language', '--captions', '--captions2', '--voice', '--narrator', '--voice2', '--images', '--fps']);
for (const a of args) if (a.startsWith('--') && !known.has(a)) die(`unknown option ${a}`);

// 1. studio.json
if (!args.includes('--install')) {
  let s = args.includes('--defaults') ? structuredClone(DEFAULTS) : merge(DEFAULTS, readJSON(file, {}));
  // settings from older versions: the clip switch and typed-in volumes no longer exist; OpenAI retires gpt-image-2 on 2027-02-10
  delete s.clips; delete s.audio.bgmLufs; delete s.audio.sfxVolume;
  if (s.images.openai.model === 'gpt-image-2') s.images.openai.model = DEFAULTS.images.openai.model;
  const lang = val('--language'), voice = val('--voice'), images = val('--images'), fps = val('--fps');
  const code = (x, flag) => { if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/i.test(x)) die(`${flag} takes a language code such as en, ko, ja, es`); return x.toLowerCase(); };
  if (lang && code(lang, '--language') !== s.language) { s.language = lang.toLowerCase(); if (s.voice.provider === 'say' && !val('--narrator')) s.voice.cast = {}; }
  const cap = val('--captions'), cap2 = val('--captions2');
  if (cap) s.captions.language = cap === 'same' ? '' : code(cap, '--captions');
  if (cap2) s.captions.second = cap2 === 'none' ? '' : code(cap2, '--captions2');
  if (s.captions.language === s.language) s.captions.language = '';
  if (s.captions.second && s.captions.second === (s.captions.language || s.language)) s.captions.second = '';
  if (voice) {
    if (voice !== 'none' && !PROVIDERS[voice]) die('--voice must be none, kokoro, say, elevenlabs or typecast');
    if (voice !== s.voice.provider) s.voice.cast = {};
    s.voice.provider = voice;
  }
  if (val('--narrator')) s.voice.cast = { ...s.voice.cast, narrator: val('--narrator') };
  if (val('--voice2')) s.voice.cast = { ...s.voice.cast, second: val('--voice2') };
  if (s.voice.provider === 'kokoro') {
    const pick = { en: ['af_heart', 'am_michael'], es: ['ef_dora', 'em_alex'], fr: ['ff_siwis', 'ff_siwis'], ja: ['jf_alpha', 'jm_kumo'], zh: ['zf_xiaobei', 'zm_yunxi'], hi: ['hf_alpha', 'hm_omega'], it: ['if_sara', 'im_nicola'], pt: ['pf_dora', 'pm_alex'] }[s.language];
    if (!pick) die(`Kokoro has no ${s.language} voice — use --voice none (on-screen text, free) or a paid voice (--voice elevenlabs or typecast). --voice say (macOS) is for private drafts only`);
    if (!s.voice.cast.narrator || KOKORO_LANGS[s.voice.cast.narrator[0]] !== s.language) s.voice.cast.narrator = pick[0];
    if (s.voice.cast.second && KOKORO_LANGS[s.voice.cast.second[0]] !== s.language) s.voice.cast.second = pick[1];
  }
  if (s.voice.provider === 'say' && !s.voice.cast.narrator) s.voice.cast.narrator = { ko: 'Yuna', ja: 'Kyoko', zh: 'Tingting', fr: 'Thomas', de: 'Anna', it: 'Alice', pt: 'Luciana' }[s.language] || '';
  if (images) { if (!['none', 'codex', 'gemini', 'openai'].includes(images)) die('--images must be none, codex, gemini or openai'); s.images.provider = images; }
  if (fps) s.format.fps = +fps;
  writeJSON(file, s);
  const capsLine = `${s.captions.language || s.language}${s.captions.language ? ' subtitles' : ' word by word'}${s.captions.second ? ` + ${s.captions.second} second line` : ''}`;
  console.log(`✓ studio.json — ${s.voice.provider === 'none' ? `no narration · on-screen language ${s.language}` : `narration ${s.language} · voice ${s.voice.provider} (${Object.entries(s.voice.cast).map(([k, v]) => `${k}: ${v || 'system default'}`).join(', ') || 'no voice chosen yet'})`} · captions ${capsLine} · pictures ${s.images.provider === 'none' ? 'drawn in code, free photos, your own' : `+ ${s.images.provider}`} · ${s.format.width}×${s.format.height} @ ${s.format.fps} fps`);
}
const cfg = config();
if (PAID[cfg.voice.provider] || ['openai', 'gemini'].includes(cfg.images.provider)) ensureEnvFile();

// 2. tools
if (!has('ffmpeg') || !has('ffprobe')) die('ffmpeg is missing — run: bash setup.sh (it installs ffmpeg into .tools/ without admin rights)');

// Downloads that are not packages with their own integrity check: compared with the SHA-256 of the file this version was tested with.
const TESTED = {
  'GSAP 3.15.1': '3d1bea374ab1b703cc5c4105358eec63c4465efdc573931dc116e34a0a190c1b',
  'uv installer 0.14.0': '1cf969be5fcc047c827961e3d01261692caa370a456a3c422cdb1e8baed247f3',      // it checks the uv program it downloads the same way
  'Agent Reach 1.6.1': '6a1085cae53118c5f1271ab24041e55ec17c509932612b919208f04d10183acb',
};
async function download(what, url) {
  let res;
  try { res = await fetch(url); } catch (e) { die(`could not download ${what} (${e.cause?.code || e.message}) — check the internet connection`); }
  if (!res.ok) die(`could not download ${what} (${res.status})`);
  const b = Buffer.from(await res.arrayBuffer()), want = TESTED[what];
  if (!want) console.log(`  ! ${what} is not the version this repository was tested with — its checksum could not be compared`);
  else if (createHash('sha256').update(b).digest('hex') !== want) die(`${what}: the downloaded file is not the one this repository was tested with, so it was not used — try again; if it happens again, please open an issue`);
  return b;
}

// GSAP — downloaded into vendor/ (not shipped in this repo; GSAP has its own licence: https://gsap.com/standard-license)
const gsap = path.join(ROOT, 'vendor', 'gsap.min.js');
if (!existsSync(gsap) || !readFileSync(gsap, 'utf8').includes(`GSAP ${cfg.gsap}`)) {
  process.stdout.write(`· downloading GSAP ${cfg.gsap} … `);
  const js = await download(`GSAP ${cfg.gsap}`, `https://cdn.jsdelivr.net/npm/gsap@${cfg.gsap}/dist/gsap.min.js`);
  mkdirSync(path.dirname(gsap), { recursive: true });
  writeFileSync(gsap, js);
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
  const sh = (await download('uv installer 0.14.0', 'https://astral.sh/uv/0.14.0/install.sh')).toString('utf8');
  // the installer compares its download with a checksum only when there is a "sha256sum" command; older Macs have the same tool as "shasum"
  const helper = mkdtempSync(path.join(os.tmpdir(), 'nt-sum-'));
  if (!has('sha256sum') && has('shasum')) writeFileSync(path.join(helper, 'sha256sum'), '#!/bin/sh\nexec shasum -a 256 "$@"\n', { mode: 0o755 });
  run('sh', ['-s'], { input: sh, env: { PATH: `${process.env.PATH}${path.delimiter}${helper}`, UV_INSTALL_DIR: TOOLS_BIN, UV_NO_MODIFY_PATH: '1', INSTALLER_NO_MODIFY_PATH: '1' } });
  rmSync(helper, { recursive: true, force: true });
  if (!has('uv')) die('uv did not install — install Python 3.10+ or uv (https://docs.astral.sh/uv/) and run setup again');
}

// research add-on: Agent Reach (MIT, github.com/Panniantong/Agent-Reach) — web, Reddit and YouTube search for pipeline/research.mjs
if (args.includes('--research') || (cfg.research?.addon && !existsSync(path.join(TOOLS_BIN, 'agent-reach')))) {
  {
    const v = cfg.research?.agentReach || '1.6.1';
    console.log(`· installing the research add-on (Agent Reach ${v}) into .tools/ …`);
    await ensureUv();
    mkdirSync(TOOLS_BIN, { recursive: true });
    const wheel = path.join(ROOT, '.tools', `agent_reach-${v}-py3-none-any.whl`);
    writeFileSync(wheel, await download(`Agent Reach ${v}`, `https://github.com/Panniantong/Agent-Reach/releases/download/v${v}/agent_reach-${v}-py3-none-any.whl`));
    run('uv', ['tool', 'install', '--quiet', '--force', '--python', '3.12', wheel],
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
      if (!py) die('Kokoro needs Python 3.10 or newer — run bash setup.sh again, or choose --voice none or a paid voice');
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
