// Shared helpers for every pipeline script. No npm dependencies — Node 22+ only.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, statSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PROJECTS = path.join(ROOT, 'projects');
export const RESOURCES = path.join(ROOT, 'resources');
export const VENV_PY = path.join(ROOT, '.venv', 'bin', 'python');
export const TOOLS_BIN = path.join(ROOT, '.tools', 'bin');
// tools that setup.sh installed into .tools/ (Node, ffmpeg, uv) come first for every command these scripts run
if (existsSync(TOOLS_BIN) && !(process.env.PATH || '').split(path.delimiter).includes(TOOLS_BIN)) process.env.PATH = `${TOOLS_BIN}${path.delimiter}${process.env.PATH || ''}`;

export const DEFAULTS = {
  language: 'en',
  format: { width: 1080, height: 1920, fps: 60 },
  voice: {
    provider: 'none',
    cast: { narrator: 'af_heart' },
    speed: 1.0,
    tempo: 1.1,
    elevenlabs: { model: 'eleven_multilingual_v2' },
  },
  images: { provider: 'none', codex: { model: '' }, openai: { model: 'gpt-image-2', size: '1088x1920', quality: 'high' }, gemini: { model: 'gemini-3.1-flash-image', imageSize: '2K' } },
  clips: { provider: 'none' },
  captions: { language: '', second: '', words: 'transcribe', maxWords: 4, maxChars: 24, top: 1330 },
  brand: {
    colors: { bg: '#0E1116', ink: '#F7F4EC', accent: '#FFD23F', accent2: '#3A86FF', alert: '#FF5964', muted: '#9AA3AF' },
    font: 'InterVariable.woff2',
    fontFamily: 'Inter',
    cjkFont: 'Pretendard-Black.otf',
    cjkFontFamily: 'Pretendard',
  },
  audio: { voiceLufs: -16, bgmLufs: -31, sfxVolume: 0.6 },
  research: { addon: false, agentReach: '1.6.1' },
  hyperframes: '0.9.68',
  gsap: '3.15.1',
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function merge(base, over) {
  if (!isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = isObj(v) && isObj(base?.[k]) ? merge(base[k], v) : v;
  return out;
}

export const readJSON = (file, fallback) => {
  if (!existsSync(file)) { if (fallback !== undefined) return fallback; throw new Error(`missing file: ${rel(file)}`); }
  return JSON.parse(readFileSync(file, 'utf8'));
};
export const writeJSON = (file, data) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); };
export const rel = (p) => path.relative(ROOT, p) || '.';
export const hash = (v) => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex').slice(0, 16);
export const fileHash = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16);
export const r3 = (x) => Math.round(x * 1000) / 1000;

/** studio.json merged over the defaults; with a project (or its cuts.json path), that video's cuts.json "settings" go on top.
 *  "settings" can set anything in studio.json for one video (e.g. {"language": "ko", "captions": {"second": "en"}});
 *  "settings.voiceCast" picks the cast by voice provider: {"kokoro": {"narrator": "af_heart"}, "say": {"narrator": "Samantha"}}. */
export function config(p) {
  let c = merge(DEFAULTS, readJSON(path.join(ROOT, 'studio.json'), {}));
  const file = typeof p === 'string' ? p : p?.cutsFile;
  const s = file ? readJSON(file, {}).settings : null;
  if (s) {
    const { voiceCast, ...rest } = s;
    c = merge(c, rest);
    if (voiceCast?.[c.voice.provider]) c.voice.cast = voiceCast[c.voice.provider];
  }
  return c;
}

/** Load .env.local into process.env (never printed). */
export function loadEnv() {
  const f = path.join(ROOT, '.env.local');
  if (!existsSync(f)) return;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
loadEnv();

/** Sandboxed agents (e.g. Codex's default sandbox) may not write to the user's caches. Probe once; if blocked, keep every
 *  cache inside the repo (.cache/, git-ignored) so setup, voice, transcription and rendering still work there. */
let cacheEnvMemo;
export function cacheEnv() {
  if (cacheEnvMemo) return cacheEnvMemo;
  const writable = (dir) => { try { mkdirSync(dir, { recursive: true }); const f = path.join(dir, `.nt-probe-${process.pid}`); writeFileSync(f, ''); rmSync(f); return true; } catch { return false; } };
  const npmCache = process.env.npm_config_cache || (() => { const r = spawnSync('npm', ['config', 'get', 'cache'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : path.join(os.homedir(), '.npm'); })();
  const home = path.join(os.homedir(), '.cache');
  if (process.env.NT_LOCAL_CACHE !== '1' && writable(path.join(npmCache, '_cacache')) && writable(path.join(home, 'hyperframes'))) return (cacheEnvMemo = {});
  const c = path.join(ROOT, '.cache');
  if (!process.env.__NT_CACHE_NOTE) { console.log(`  · the user's cache folders are not writable here (a sandbox?) — using ${path.relative(process.cwd(), c) || c}/ instead`); process.env.__NT_CACHE_NOTE = '1'; }
  return (cacheEnvMemo = { npm_config_cache: path.join(c, 'npm'), HYPERFRAMES_CACHE_DIR: path.join(c, 'hyperframes'), UV_CACHE_DIR: path.join(c, 'uv'), UV_PYTHON_INSTALL_DIR: path.join(c, 'uv-python'), PIP_CACHE_DIR: path.join(c, 'pip'), XDG_CACHE_HOME: c });
}

export function die(msg, code = 1) { console.error(`✗ ${msg}`); process.exit(code); }

/** Resolve a project by number (7, 007) or folder name. */
export function project(arg, usage) {
  if (!arg) die(usage || 'name a project: its number (e.g. 1) or folder name');
  const all = existsSync(PROJECTS) ? readdirSync(PROJECTS).filter((d) => statSync(path.join(PROJECTS, d)).isDirectory()) : [];
  let hit = all.filter((d) => d === arg);
  if (!hit.length && /^\d+$/.test(arg)) hit = all.filter((d) => d.split('-')[0] === String(+arg).padStart(3, '0'));
  if (!hit.length) hit = all.filter((d) => d.includes(arg));
  if (hit.length !== 1) die(hit.length ? `"${arg}" matches ${hit.join(', ')} — use the full folder name` : `no project "${arg}" in projects/`);
  const dir = path.join(PROJECTS, hit[0]);
  return { name: hit[0], dir, hf: path.join(dir, 'hyperframes'), out: path.join(dir, 'output'), cutsFile: path.join(dir, 'cuts.json') };
}

export function run(cmd, args, { cwd = ROOT, capture = false, env = {}, allowFail = false, input } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ...cacheEnv(), ...env }, stdio: capture ? ['ignore', 'pipe', 'pipe'] : (input ? ['pipe', 'inherit', 'inherit'] : ['ignore', 'inherit', 'inherit']), input, maxBuffer: 1 << 28 });
  if (r.error) { if (allowFail) return r; die(`${cmd} could not start: ${r.error.message}`); }
  if (r.status !== 0 && !allowFail) die(`${cmd} ${args.slice(0, 3).join(' ')} … exited ${r.status}${capture ? `\n${(r.stderr || r.stdout || '').trim().split('\n').slice(-12).join('\n')}` : ''}`);
  return r;
}

export const has = (cmd) => spawnSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' }).status === 0;

/** Run the pinned HyperFrames CLI. Always from the repo root, never from inside a project folder. */
export function hf(args, opts = {}) {
  const env = { HYPERFRAMES_NO_UPDATE_CHECK: '1', ...(existsSync(VENV_PY) && !process.env.HYPERFRAMES_PYTHON ? { HYPERFRAMES_PYTHON: VENV_PY } : {}), ...(opts.env || {}) };
  return run('npx', ['-y', `hyperframes@${config().hyperframes}`, ...args], { ...opts, cwd: ROOT, env });
}

export function duration(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { capture: true });
  return +r.stdout.trim();
}

export function ffmpeg(args) { return run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { capture: true }); }

/** cuts.json helpers */
export const loadCuts = (p) => readJSON(p.cutsFile);
export const saveCuts = (p, j) => writeJSON(p.cutsFile, j);

/** Words of a line, the way captions and alignment both split them. */
export const tokens = (s) => String(s).replace(/[—–]/g, ' — ').split(/\s+/).filter((w) => w && w !== '—');
export const norm = (w) => String(w).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/** The text a cut speaks: `say`, or the joined `turns`. */
export const cutText = (c) => (c.turns?.length ? c.turns.map((t) => t.say).join(' ') : c.say || '');
