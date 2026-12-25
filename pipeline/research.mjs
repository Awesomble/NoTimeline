#!/usr/bin/env node
// ① Research — find and read sources, see what people search, avoid repeating your own topics. Public pages only.
//   node pipeline/research.mjs read <url> [--full]                     a page as plain text (judged by its content, not the status code)
//   node pipeline/research.mjs search "<query>" [--on web|reddit|youtube|wikipedia] [--limit 8]
//   node pipeline/research.mjs suggest "<seed>" [--youtube] [--expand]  what people actually type (Google / YouTube autocomplete)
//   node pipeline/research.mjs dupe "<topic>"                          your projects that already cover something close
//   node pipeline/research.mjs doctor                                  which routes work on this computer right now
//
// Works with no keys and no install: read (Jina Reader → direct fetch), suggest, wikipedia search, dupe.
// The research add-on (Agent Reach, MIT, installed into .tools/ by `bash setup.sh --research`) adds web, Reddit and YouTube
// search and reads pages the plain routes can't. Your AI agent's own web search works alongside all of this.
// Rules: public pages only (addresses go to the reading services) · what couldn't be read is "unconfirmed", not "absent" ·
// never get around a login wall · quote only what you read at that address, with its date.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { config, PROJECTS, TOOLS_BIN, die, norm } from './lib/core.mjs';

const args = process.argv.slice(2);
const cmd = args[0];
const val = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const positional = args.slice(1).filter((a, i, all) => !a.startsWith('--') && !['--on', '--limit'].includes(all[i - 1]));
const cfg = config();
const lang = (cfg.captions?.language || cfg.language || 'en').split('-')[0];
const UA = 'Mozilla/5.0 (compatible; NoTimeline-research/1.0)';
const today = new Date().toISOString().slice(0, 10);

// ── Agent Reach (optional add-on) ──
const arBin = () => [process.env.AGENT_REACH, path.join(TOOLS_BIN, 'agent-reach'), path.join(os.homedir(), '.local', 'bin', 'agent-reach')].filter(Boolean).find((p) => existsSync(p)) || (spawnSync('sh', ['-c', 'command -v agent-reach'], { encoding: 'utf8' }).stdout.trim() || null);
function agentReach(a) {
  const bin = arBin();
  if (!bin) return { ok: false, missing: true, items: [] };
  const r = spawnSync(bin, a, { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 26 });
  try {
    const j = JSON.parse(r.stdout);
    const limited = /429|rate.?limit|cooldown/i.test(JSON.stringify(j.error || '')) ;
    return { ok: !!j.ok && (j.items || []).length > 0, items: j.items || [], backend: j.backend, err: j.error?.message, limited };
  } catch { return { ok: false, items: [], err: (r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' ') }; }
}

// ── content judgement: a login wall or an error page often arrives with status 200 ──
const WALL = /(log ?in|sign ?in|sign up) (to|and) (continue|see|view)|enable javascript|are you a robot|verify you are human|captcha|access denied|request blocked|unusual traffic/i;
function judge(text) {
  const t = String(text || '').trim();
  if (t.length < 300) return { ok: false, why: `only ${t.length} characters came back` };
  if (t.length < 2500 && WALL.test(t)) return { ok: false, why: 'it looks like a login wall or a bot check' };
  return { ok: true };
}
const htmlToText = (h) => h.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();

async function getText(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, ...headers }, redirect: 'follow', signal: AbortSignal.timeout(45000) });
  return { status: res.status, text: await res.text(), type: res.headers.get('content-type') || '' };
}

// Public web pages only: no password in the address, and the name must not lead to this computer or a private network.
const PRIVATE = /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.|^(::1?$|f[cd]|fe[89ab]|::ffff:)/i;
async function isPublic(url) {
  const u = new URL(url), host = u.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (isIP(host) && PRIVATE.test(host)) || !/[.:]/.test(host) || /\.(localhost|local|internal|lan|home)$/i.test(host)) return false;
  const found = await lookup(host, { all: true }).catch(() => []);
  return !found.some((x) => PRIVATE.test(x.address));
}
/** The page itself, following at most five redirects, each one checked the same way. */
async function direct(url) {
  for (let hop = 0; hop < 6; hop++) {
    if (!await isPublic(url)) throw new Error('it leads to an address that is not public');
    const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(45000) });
    const to = res.status >= 300 && res.status < 400 && res.headers.get('location');
    if (!to) return { status: res.status, text: await res.text(), type: res.headers.get('content-type') || '' };
    url = new URL(to, url).href;
  }
  throw new Error('too many redirects');
}

async function read(url) {
  try { new URL(url); } catch { die('read needs a full address: https://…'); }
  if (!await isPublic(url)) die('read opens public web pages only — not an address on this computer or a private network, and none with a password in it');
  const tried = [];
  // 1. Jina Reader (keyless, rate-limited) 2. the add-on 3. the page itself
  try {
    const r = await getText(`https://r.jina.ai/${url}`, { Accept: 'text/plain' });
    const j = r.status === 200 ? judge(r.text) : { ok: false, why: `status ${r.status}` };
    if (j.ok) return { route: 'jina', text: r.text };
    tried.push(`jina: ${j.why}`);
  } catch (e) { tried.push(`jina: ${e.message}`); }
  const ar = agentReach(['read', url]);
  if (ar.ok) { const t = ar.items.map((x) => [x.title, x.text].filter(Boolean).join('\n\n')).join('\n\n---\n\n'); const j = judge(t); if (j.ok) return { route: `agent-reach/${ar.backend}`, text: t }; tried.push(`agent-reach: ${j.why}`); }
  else tried.push(ar.missing ? 'agent-reach: not installed (bash setup.sh --research)' : `agent-reach: ${ar.err || 'nothing came back'}${ar.limited ? ' — rate-limited: wait an hour, don\'t retry' : ''}`);
  try {
    const r = await direct(url);
    const t = /html/i.test(r.type) ? htmlToText(r.text) : r.text;
    const j = r.status === 200 ? judge(t) : { ok: false, why: `status ${r.status}` };
    if (j.ok) return { route: 'direct', text: t };
    tried.push(`direct: ${j.why}`);
  } catch (e) { tried.push(`direct: ${e.message}`); }
  return { route: null, tried };
}

async function wikipedia(q, limit) {
  const api = `https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({ action: 'query', list: 'search', format: 'json', srlimit: String(limit), srsearch: q });
  const r = await getText(api);
  const j = JSON.parse(r.text);
  return (j.query?.search || []).map((s) => ({ title: s.title, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}`, text: htmlToText(s.snippet) }));
}

async function suggest(seed, youtube) {
  const r = await getText('https://suggestqueries.google.com/complete/search?' + new URLSearchParams({ client: 'firefox', hl: lang, q: seed, ...(youtube ? { ds: 'yt' } : {}) }));
  try { return JSON.parse(r.text)[1] || []; } catch { return []; }
}

const STOP = new Set('a an the of to in on for and or is are was be it this that with how why what when where who your you my do does can at by from as into about vs'.split(' '));
const words = (s) => new Set(String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).map((w) => norm(w)).filter((w) => w.length > 1 && !STOP.has(w)));

if (cmd === 'read') {
  const url = positional[0];
  if (!url) die('usage: node pipeline/research.mjs read <url> [--full]');
  const r = await read(url);
  if (!r.route) { console.log(`✗ couldn't read ${url}\n  ${r.tried.join('\n  ')}\n  → treat it as unconfirmed; find the same fact at another address (search), or ask the user to open it`); process.exit(1); }
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'nt-read-')), 'page.txt');
  writeFileSync(file, r.text);
  const full = args.includes('--full');
  console.log(`✓ read via ${r.route} · ${r.text.length} characters · ${today} · full text: ${file}\n`);
  console.log(full ? r.text : r.text.slice(0, 6000) + (r.text.length > 6000 ? `\n\n… (${r.text.length - 6000} more characters — --full or open the file)` : ''));
} else if (cmd === 'search') {
  const q = positional[0], on = val('--on', 'web'), limit = +val('--limit', 8);
  if (!q) die('usage: node pipeline/research.mjs search "<query>" [--on web|reddit|youtube|wikipedia] [--limit 8]');
  let rows = [], route;
  if (on === 'wikipedia') { rows = await wikipedia(q, limit); route = `wikipedia (${lang})`; }
  else {
    const ar = agentReach(on === 'web' ? ['web', 'search', q] : [on, 'search', q]);
    if (ar.ok) { rows = ar.items; route = `agent-reach/${ar.backend || on}`; }
    else {
      console.log(ar.missing
        ? `· ${on} search needs the research add-on — install it once with: bash setup.sh --research\n  meanwhile use your agent's own web search (Claude: WebSearch · Codex: web search · Gemini: google_web_search). Wikipedia:`
        : `· ${on} search failed: ${ar.err || 'no results'}${ar.limited ? ' — rate-limited for about an hour; use your agent\'s own web search' : ''}. Wikipedia:`);
      rows = await wikipedia(q, limit); route = `wikipedia (${lang})`;
    }
  }
  rows = rows.slice(0, limit);
  console.log(`${rows.length ? '✓' : '✗'} ${rows.length} result(s) for "${q}" via ${route} · ${today}`);
  rows.forEach((x, i) => console.log(`\n${i + 1}. ${x.title || '(untitled)'}\n   ${x.url || ''}${x.published_at ? `  · ${String(x.published_at).slice(0, 10)}` : ''}\n   ${String(x.text || '').replace(/\s+/g, ' ').slice(0, 220)}`));
} else if (cmd === 'suggest') {
  const seed = positional[0];
  if (!seed) die('usage: node pipeline/research.mjs suggest "<seed>" [--youtube] [--expand]');
  const yt = args.includes('--youtube');
  const seeds = args.includes('--expand') ? [seed, ...'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => `${seed} ${c}`)] : [seed];
  const seen = new Set();
  for (const s of seeds) { for (const x of await suggest(s, yt)) seen.add(x); if (seeds.length > 1) await new Promise((r) => setTimeout(r, 250)); }
  console.log(`${yt ? 'YouTube' : 'Google'} autocomplete (${lang}) for "${seed}" · ${today} — what people type, not how many:`);
  for (const x of seen) console.log(`  ${x}`);
} else if (cmd === 'dupe') {
  const topic = positional[0];
  if (!topic) die('usage: node pipeline/research.mjs dupe "<topic in a few words>"');
  const want = words(topic);
  const rows = (existsSync(PROJECTS) ? readdirSync(PROJECTS) : []).filter((d) => existsSync(path.join(PROJECTS, d, 'cuts.json'))).map((d) => {
    const J = JSON.parse(readFileSync(path.join(PROJECTS, d, 'cuts.json'), 'utf8'));
    const readme = existsSync(path.join(PROJECTS, d, 'README.md')) ? readFileSync(path.join(PROJECTS, d, 'README.md'), 'utf8').split('## Facts')[0] : '';
    const have = words([J.title, J.hook?.throw, ...(J.cuts || []).map((c) => c.say), readme].join(' '));
    const hit = [...want].filter((w) => have.has(w));
    return { d, score: want.size ? hit.length / want.size : 0, hit };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);
  if (!rows.length) console.log(`✓ no project in projects/ mentions "${topic}"`);
  else { console.log(`projects that share words with "${topic}" (share of your words found):`); for (const r of rows) console.log(`  ${Math.round(r.score * 100).toString().padStart(3)}%  ${r.d}  (${r.hit.join(', ')})`); console.log('  ≥60% usually means the same topic — ask the user: fix that one or make a new one?'); }
} else if (cmd === 'doctor') {
  const row = (ok, m) => console.log(`${ok ? '✓' : '✗'} ${m}`);
  const page = 'https://en.wikipedia.org/wiki/Rayleigh_scattering';
  try { const r = await getText(`https://r.jina.ai/${page}`, { Accept: 'text/plain' }); row(r.status === 200 && judge(r.text).ok, `read via Jina Reader (keyless) — status ${r.status}`); } catch (e) { row(false, `read via Jina Reader — ${e.message}`); }
  try { row((await suggest('why is the sky', false)).length > 0, 'suggest (Google autocomplete)'); } catch (e) { row(false, `suggest — ${e.message}`); }
  try { row((await wikipedia('Rayleigh scattering', 1)).length > 0, `search --on wikipedia (${lang})`); } catch (e) { row(false, `wikipedia — ${e.message}`); }
  const bin = arBin();
  row(!!bin, bin ? `research add-on: Agent Reach (${bin}) — web, Reddit, YouTube search` : 'research add-on not installed — web/Reddit/YouTube search need it: bash setup.sh --research');
  console.log("\nYour AI agent's own web search also works for finding; open what it finds with `read`.");
} else die('usage: node pipeline/research.mjs read <url> | search "<query>" [--on web|reddit|youtube|wikipedia] | suggest "<seed>" [--youtube] [--expand] | dupe "<topic>" | doctor');
