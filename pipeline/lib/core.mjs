// Shared helpers for every pipeline script. No npm dependencies — Node 22+ only.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, statSync, lstatSync, rmSync } from 'node:fs';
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
    typecast: { model: 'ssfm-v30', emotion: 'normal' },
  },
  images: { provider: 'none', codex: { model: '' }, openai: { model: 'gpt-image-2.6-flare', size: '1088x1920', quality: 'high' }, gemini: { model: 'gemini-nano-banana-3', imageSize: '2K' } },
  captions: { language: '', second: '', words: 'transcribe', maxWords: 4, maxChars: 24, top: 1330 },
  brand: {
    colors: { bg: '#0E1116', ink: '#F7F4EC', accent: '#FFD23F', accent2: '#3A86FF', alert: '#FF5964', muted: '#9AA3AF' },
    font: 'InterVariable.woff2',
    fontFamily: 'Inter',
    cjkFont: 'Pretendard-Black.otf',
    cjkFontFamily: 'Pretendard',
  },
  audio: { voiceLufs: -16, bgmBelowVoice: 17, bgmAloneLufs: -20, peakDb: -2 },
  research: { addon: false, agentReach: '1.6.1' },
  hyperframes: '0.10.30',
  gsap: '3.15.1',
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function merge(base, over) {
  if (!isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) if (k !== '__proto__') out[k] = isObj(v) && isObj(base?.[k]) ? merge(base[k], v) : v;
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

/** cuts.json, and even studio.json, can come from someone else (a shared project, an example). Their values end up in file names,
 *  ffmpeg commands and pages, so each one has to look like what it is before anything uses it. */
const num = [(v) => Number.isFinite(v), 'a plain number'];
const text = (re, what) => [(v) => v == null || (typeof v === 'string' && re.test(v)), what];
const oneOf = (...list) => [(v) => list.includes(v), `one of: ${list.join(', ')}`];
const SHAPES = [
  [/^(format\.(width|height|fps)|voice\.(speed|tempo)|captions\.(maxWords|maxChars|top)|audio\.[^.]+)$/, num],
  [/^voice\.provider$/, oneOf('none', 'kokoro', 'say', 'elevenlabs', 'typecast')],
  [/^images\.provider$/, oneOf('none', 'codex', 'gemini', 'openai')],
  [/^voice\.cast\./, text(/^([^\p{C}-][^\p{C}]*)?$/u, 'a voice name or id')],
  [/^(language|captions\.(language|second))$/, text(/^([a-z]{2,3}(-[a-z0-9]{2,8})*)?$/i, 'a language code such as en or ko')],
  [/^captions\.(words|model)$/, text(/^(\w[\w.-]*)?$/, 'one plain word')],
  [/^brand\.(font|cjkFont)$/, text(/^([\p{L}\p{N}][\p{L}\p{N} _.,()[\]-]*\.(woff2|otf|ttf))?$/iu, 'the name of a font file in resources/fonts/')],
  [/^brand\.(fontFamily|cjkFontFamily)$/, text(/^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u, 'a font name (letters, digits, spaces)')],
  [/^brand\.colors\.[A-Za-z][\w-]*$/, text(/^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\([\w\s.,%/+-]*\))$/i, 'a colour such as #FFD23F')],
  [/^brand\.colors\./, [() => false, 'under a plain colour name (letters, digits, dashes)']],
  [/^(hyperframes|gsap|research\.agentReach)$/, text(/^\d+\.\d+\.\d+(-[\w.]+)?$/, 'a version number such as 1.2.3')],
];
const shown = (v) => String(JSON.stringify(v)).slice(0, 60);
/** Every value has the kind of its default (a group stays a group, a number a number, a word a word), and then its own shape from SHAPES. */
function checkShapes(c, where, d = DEFAULTS, at = '') {
  for (const [k, v] of Object.entries(c)) {
    const key = at + k, usual = d?.[k];
    const no = (what) => die(`${where}: ${shown(key)} is ${shown(v)} — it has to be ${what}`);
    if (Array.isArray(v)) no('a single value or a group, not a list');
    const rule = SHAPES.find(([re]) => re.test(key))?.[1];
    if (isObj(v)) { if (rule || (usual !== undefined && !isObj(usual))) no(rule ? rule[1] : 'a single value'); checkShapes(v, where, isObj(usual) ? usual : {}, `${key}.`); continue; }
    if (isObj(usual)) no('a group of settings { … }');
    if (rule) { if (!rule[0](v)) no(rule[1]); } else if (usual !== undefined && v != null && typeof v !== typeof usual) no(`a ${typeof usual}`);
  }
  return c;
}
/** The services that cost money. A video's own "settings" can't switch one on: only studio.json, the user's choice, can. */
const COSTS = ['elevenlabs', 'typecast'];

/** studio.json merged over the defaults; with a project (or its cuts.json path), that video's cuts.json "settings" go on top.
 *  "settings" can set anything in studio.json for one video (e.g. {"language": "ko", "captions": {"second": "en"}});
 *  "settings.voiceCast" picks the cast by voice provider: {"kokoro": {"narrator": "af_heart"}, "say": {"narrator": "Samantha"}}. */
export function config(p) {
  let c = checkShapes(merge(DEFAULTS, readJSON(path.join(ROOT, 'studio.json'), {})), 'studio.json');
  const file = typeof p === 'string' ? p : p?.cutsFile;
  const s = file ? readJSON(file, {}).settings : null;
  if (s) {
    const { voiceCast, images: _, ...rest } = s;      // the picture generator is chosen in studio.json only
    const own = c.voice.provider;
    c = merge(c, rest);
    if (isObj(voiceCast) && typeof c.voice?.provider === 'string' && isObj(voiceCast[c.voice.provider])) c.voice.cast = voiceCast[c.voice.provider];
    checkShapes(c, rel(file));
    if (COSTS.includes(c.voice.provider) && c.voice.provider !== own) die(`${rel(file)} asks for the paid voice "${c.voice.provider}", which is not switched on in studio.json — switch it on yourself (node pipeline/setup.mjs --voice ${c.voice.provider}), or take "voice" out of this video's "settings"`);
  }
  // a Kokoro voice id (af_heart) means nothing to another service — left over from the defaults or an earlier choice
  if (!['none', 'kokoro'].includes(c.voice.provider)) c.voice.cast = Object.fromEntries(Object.entries(c.voice.cast || {}).filter(([, id]) => !/^[a-z][fm]_[a-z]+$/.test(id || '')));
  return c;
}

/** Read .env.local. Its *_API_KEY lines stay in this process (apiKey below) — they are never printed and never handed to the tools
 *  the scripts start, so a key is used only by the service it belongs to. Every other line becomes an environment variable. */
const keys = {};
export function loadEnv() {
  const f = path.join(ROOT, '.env.local');
  if (!existsSync(f)) return;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const value = m[2].replace(/^["']|["']$/g, '').trim();
    if (m[1].endsWith('_API_KEY')) keys[m[1]] = value;
    else if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}
loadEnv();

// keys set in the shell get the same care: taken out of the environment every other program inherits, handed only to our own scripts
const shellKeys = {};
for (const name of Object.keys(process.env)) if (name.endsWith('_API_KEY')) { shellKeys[name] = process.env[name]; delete process.env[name]; }
export const ownEnv = () => ({ ...process.env, ...shellKeys });

/** Where each optional service hands out its key. */
const KEY_PAGES = {
  ELEVENLABS_API_KEY: 'https://elevenlabs.io/app/api/api-keys',
  TYPECAST_API_KEY: 'https://studio.typecast.ai/developers/api',
  OPENAI_API_KEY: 'https://platform.openai.com/api-keys',
  GEMINI_API_KEY: 'https://aistudio.google.com/apikey',
};
const ENV_FILE = path.join(ROOT, '.env.local');
/** Make .env.local from .env.example the first time a paid service is chosen, so there is a file to paste the key into. */
export function ensureEnvFile() {
  if (!existsSync(ENV_FILE)) writeFileSync(ENV_FILE, readFileSync(path.join(ROOT, '.env.example'), 'utf8'), { mode: 0o600 });
}
/** One plain sentence: where the key is made and where it goes. */
export function keyHelp(name) {
  const line = existsSync(ENV_FILE) && new RegExp(`^\\s*${name}\\s*=`, 'm').test(readFileSync(ENV_FILE, 'utf8'));
  const open = process.platform === 'darwin' ? `open -e "${ENV_FILE}"` : `nano "${ENV_FILE}"`;
  return `make a key at ${KEY_PAGES[name]}, then open the file .env.local in this folder (${open}), ${line ? `paste the key right after "${name}="` : `add a line ${name}=your-key`}, save, and run this again. Don't paste the key into a chat.`;
}
/** The key from .env.local (or, if that line is empty, from the shell). '' when there is none. */
export const apiKey = (name) => keys[name] || shellKeys[name]?.trim() || '';
export function requireKey(name) {
  const key = apiKey(name);
  if (!key) { ensureEnvFile(); die(`${name} is empty — ${keyHelp(name)}`); }
  if (!/^[\x21-\x7e]+$/.test(key)) die(`${name} in .env.local has a space or an odd character in it — copy the key again and paste only the key`);
  return key;
}
/** Turn a service's refusal into something a person can act on. */
export async function refused(service, name, res) {
  const said = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
  const why = {
    401: `the key was not accepted — copy ${name} again into .env.local, without spaces`,
    402: 'no credit left, or your plan does not include this — check your plan on their site',
    403: `the key is not allowed to do this — check the key's permissions and your account on their site`,
    404: 'the voice or model was not found — check its id',
    429: 'too many requests, or this month\'s allowance is used up — wait a little, or check your plan',
  }[res.status];
  die(`${service} said no (${res.status})${why ? `: ${why}` : ''}\n  their words: ${said || '—'}`);
}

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

/** A symbolic link inside a project can lead any script to a file elsewhere on this computer (read it, or write over it): none allowed. */
export function noLinks(dir) {
  if (lstatSync(dir).isSymbolicLink()) die(`${rel(dir)} is a link to another place on this computer — put the real folder there (projects hold real files only)`);
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isSymbolicLink()) die(`${rel(f)} is a link to another place on this computer — replace it with the file itself (projects hold real files only)`);
    if (e.isDirectory()) noLinks(f);
  }
}

/** Resolve a project by number (7, 007) or folder name. */
export function project(arg, usage) {
  if (!arg) die(usage || 'name a project: its number (e.g. 1) or folder name');
  const all = existsSync(PROJECTS) ? readdirSync(PROJECTS).filter((d) => statSync(path.join(PROJECTS, d), { throwIfNoEntry: false })?.isDirectory()) : [];
  let hit = all.filter((d) => d === arg);
  if (!hit.length && /^\d+$/.test(arg)) hit = all.filter((d) => d.split('-')[0] === String(+arg).padStart(3, '0'));
  if (!hit.length) hit = all.filter((d) => d.includes(arg));
  if (hit.length !== 1) die(hit.length ? `"${arg}" matches ${hit.join(', ')} — use the full folder name` : `no project "${arg}" in projects/`);
  const dir = path.join(PROJECTS, hit[0]);
  noLinks(dir);
  return { name: hit[0], dir, hf: path.join(dir, 'hyperframes'), out: path.join(dir, 'output'), cutsFile: path.join(dir, 'cuts.json') };
}

export function run(cmd, args, { cwd = ROOT, capture = false, env = {}, allowFail = false, input } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...(cmd === process.execPath ? ownEnv() : process.env), ...cacheEnv(), ...env }, stdio: capture ? ['ignore', 'pipe', 'pipe'] : (input ? ['pipe', 'inherit', 'inherit'] : ['ignore', 'inherit', 'inherit']), input, maxBuffer: 1 << 28 });
  if (r.error) { if (allowFail) return r; die(`${cmd} could not start: ${r.error.message}`); }
  if (r.status !== 0 && !allowFail) die(`${cmd} ${args.slice(0, 3).join(' ')} … exited ${r.status}${capture ? `\n${(r.stderr || r.stdout || '').trim().split('\n').slice(-12).join('\n')}` : ''}`);
  return r;
}

export const has = (cmd) => spawnSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' }).status === 0;

/** Run the pinned HyperFrames CLI. Always from the repo root, never from inside a project folder. */
export function hf(args, opts = {}) {
  const env = { HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_NO_TELEMETRY: process.env.HYPERFRAMES_NO_TELEMETRY ?? '1', ...(existsSync(VENV_PY) && !process.env.HYPERFRAMES_PYTHON ? { HYPERFRAMES_PYTHON: VENV_PY } : {}), ...(opts.env || {}) };
  return run('npx', ['-y', `hyperframes@${config().hyperframes}`, ...args], { ...opts, cwd: ROOT, env });
}

export function duration(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { capture: true });
  return +r.stdout.trim();
}

export function ffmpeg(args) { return run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { capture: true }); }

/** cuts.json helpers */
export const CUT_ID = /^[a-z0-9][a-z0-9-]*$/;
const CUT_NUMBERS = ['start', 'dur', 'voiceAt', 'voiceDur', 'textAt', 'textDur', 'tail', 'hold'], SFX_NUMBERS = ['at', 'offset', 'nth', 'volume', 'level'];
/** cuts.json, checked: a cut's id becomes a file name, and its numbers go into commands and pages. */
export function loadCuts(p) {
  const J = readJSON(p.cutsFile), where = rel(p.cutsFile);
  const numbers = (o, names, who) => { for (const n of names) if (o?.[n] != null && !Number.isFinite(o[n])) die(`${where}: ${who} "${n}" is ${shown(o[n])} — it has to be a plain number`); };
  if (!Array.isArray(J.cuts)) die(`${where} has no "cuts" list`);
  for (const c of J.cuts) {
    if (typeof c?.id !== 'string' || !CUT_ID.test(c.id)) die(`${where}: cut id ${shown(c?.id)} — use lowercase letters, digits and dashes`);
    numbers(c, CUT_NUMBERS, c.id);
    for (const q of c.sfx || []) numbers(q, SFX_NUMBERS, `${c.id} sfx`);
  }
  numbers(J, ['bgmStart', 'bgmVolume'], 'the top-level');
  numbers(J.timing, ['total'], 'timing');
  return J;
}
/** JSON for the inside of a <script>: text in it can't close the tag. */
export const scriptJSON = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
export const saveCuts = (p, j) => writeJSON(p.cutsFile, j);

/** Words of a line, the way captions and alignment both split them. */
export const tokens = (s) => String(s).replace(/[—–]/g, ' — ').split(/\s+/).filter((w) => w && w !== '—');
export const norm = (w) => String(w).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/** The text a cut speaks: `say`, or the joined `turns`. */
export const cutText = (c) => (c.turns?.length ? c.turns.map((t) => t.say).join(' ') : c.say || '');
