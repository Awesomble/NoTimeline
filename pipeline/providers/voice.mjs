// Voice providers. Each one turns a line of text into a 48 kHz mono WAV.
//   kokoro      free, runs on this computer (Kokoro-82M through `hyperframes tts`)
//   say         macOS built-in voices — no install, robotic, Mac only; private drafts only (Apple's licence: personal, non-commercial, no public sharing)
//   elevenlabs  paid service, billed by the character (ELEVENLABS_API_KEY in .env.local)
//   typecast    paid service, billed by the character (TYPECAST_API_KEY in .env.local)
// (studio.json voice.provider "none" — the default — makes no narration and never calls these.)
// To add a provider: export a function with the same signature and add it to PROVIDERS (see docs/providers.md).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hf, run, ffmpeg, die, has, requireKey, refused } from '../lib/core.mjs';

const toWav = (src, out) => ffmpeg(['-i', src, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', out]);

// Kokoro voice prefixes: a/b English (US/UK), e Spanish, f French, h Hindi, i Italian, j Japanese, p Portuguese (BR), z Mandarin.
export const KOKORO_LANGS = { a: 'en', b: 'en', e: 'es', f: 'fr', h: 'hi', i: 'it', j: 'ja', p: 'pt', z: 'zh' };

async function kokoro({ text, voice, speed, out }) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'nt-kokoro-'));
  try {
    const raw = path.join(tmp, 'raw.wav');
    const line = path.join(tmp, 'line.txt');      // from a file, so a line can't be taken for an option or a file name
    writeFileSync(line, text);
    hf(['tts', '--text-file', line, '--voice', voice || 'af_heart', '--speed', String(speed || 1), '--output', raw, '--json'], { capture: true });
    toWav(raw, out);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

async function say({ text, voice, speed, out }) {
  if (!has('say')) die('the "say" voice only exists on macOS — pick kokoro, a paid voice, or none in studio.json');
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'nt-say-'));
  try {
    const raw = path.join(tmp, 'raw.aiff'), line = path.join(tmp, 'line.txt');
    writeFileSync(line, text);
    run('say', [...(voice ? ['-v', voice] : []), '-r', String(Math.round(175 * (speed || 1))), '-o', raw, '-f', line], { capture: true });
    toWav(raw, out);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

// The two paid services. PAID holds what the other scripts need to know about them.
export const PAID = {
  elevenlabs: { name: 'ElevenLabs', key: 'ELEVENLABS_API_KEY', voices: 'https://elevenlabs.io/app/voice-library' },
  typecast: { name: 'Typecast', key: 'TYPECAST_API_KEY', voices: 'https://studio.typecast.ai/developers/api/voices' },
};
export const voiceHelp = (provider) => `choose a voice: node pipeline/voice.mjs --voices ${provider} lists them (listen at ${PAID[provider].voices}), then node pipeline/setup.mjs --voice ${provider} --narrator <voice id>`;

/** POST, waiting and trying again when the service is briefly busy. A refused request is not billed. */
async function ask(provider, url, headers, body) {
  for (let k = 0; ; k++) {
    let res;
    try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) }); }
    catch (e) { die(`${PAID[provider].name} did not answer (${e.cause?.code || e.message}) — check the internet connection and run this again; finished lines are kept`); }
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (k < 2 && (res.status === 429 || res.status >= 500)) { await new Promise((done) => setTimeout(done, 5000 * (k + 1))); continue; }
    await refused(PAID[provider].name, PAID[provider].key, res);
  }
}
function keep(bytes, ext, out) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'nt-paid-'));
  try { const raw = path.join(tmp, `raw.${ext}`); writeFileSync(raw, bytes); toWav(raw, out); } finally { rmSync(tmp, { recursive: true, force: true }); }
}

// https://elevenlabs.io/docs/api-reference/text-to-speech/convert
async function elevenlabs({ text, voice, speed, out, cfg }) {
  const key = requireKey(PAID.elevenlabs.key);
  if (!voice) die(voiceHelp('elevenlabs'));
  const body = { text, model_id: cfg.voice.elevenlabs?.model || 'eleven_multilingual_v2', ...(speed && speed !== 1 ? { voice_settings: { speed } } : {}) };
  keep(await ask('elevenlabs', `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, { 'xi-api-key': key, Accept: 'audio/mpeg' }, body), 'mp3', out);
}

// https://typecast.ai/docs/api-reference/text-to-speech/text-to-speech — language is ISO 639-3; a code that is not in the list is left out and detected from the text
const ISO3 = { ar: 'ara', bn: 'ben', bg: 'bul', zh: 'zho', hr: 'hrv', cs: 'ces', da: 'dan', nl: 'nld', en: 'eng', fi: 'fin', fr: 'fra', de: 'deu', el: 'ell', hi: 'hin', hu: 'hun', id: 'ind', it: 'ita', ja: 'jpn', ko: 'kor', ms: 'msa', no: 'nor', pl: 'pol', pt: 'por', pa: 'pan', ro: 'ron', ru: 'rus', sk: 'slk', es: 'spa', sv: 'swe', tl: 'tgl', ta: 'tam', th: 'tha', tr: 'tur', uk: 'ukr', vi: 'vie' };
async function typecast({ text, voice, speed, out, cfg }) {
  const key = requireKey(PAID.typecast.key);
  if (!voice) die(voiceHelp('typecast'));
  if ([...text].length > 2000) die('Typecast reads at most 2,000 characters at a time — split this cut into two');
  const t = cfg.voice.typecast || {}, language = ISO3[String(cfg.language || '').split('-')[0]];
  const body = {
    voice_id: voice, text, model: t.model || 'ssfm-v30', ...(language ? { language } : {}),
    prompt: { emotion_type: 'preset', emotion_preset: t.emotion || 'normal' },
    output: { audio_format: 'wav', ...(speed && speed !== 1 ? { audio_tempo: speed } : {}) },
  };
  keep(await ask('typecast', 'https://api.typecast.ai/v1/text-to-speech', { 'X-API-KEY': key }, body), 'wav', out);
}

/** The voices a paid service offers for this key: [{ id, name, about }]. Listing is free. */
export async function listVoices(provider, cfg) {
  const { name, key: keyName } = PAID[provider], key = requireKey(keyName);
  const get = async (url, headers) => {
    let res;
    try { res = await fetch(url, { headers, signal: AbortSignal.timeout(60000) }); } catch (e) { die(`${name} did not answer (${e.cause?.code || e.message}) — check the internet connection`); }
    return res.ok ? res.json() : refused(name, keyName, res);
  };
  if (provider === 'typecast') {
    const list = await get(`https://api.typecast.ai/v3/voices?model=${encodeURIComponent(cfg.voice.typecast?.model || 'ssfm-v30')}`, { 'X-API-KEY': key });
    return list.map((v) => ({ id: v.voice_id, name: [...new Set([v.voice_name?.eng, v.voice_name?.kor].filter(Boolean))].join(' / '), about: [v.gender, v.age, ...(v.use_cases || [])].filter(Boolean).join(', ') }));
  }
  const all = [];
  for (let token = ''; ;) {
    const page = await get(`https://api.elevenlabs.io/v2/voices?page_size=100${token ? `&next_page_token=${encodeURIComponent(token)}` : ''}`, { 'xi-api-key': key });
    all.push(...page.voices);
    token = page.has_more ? page.next_page_token : '';
    if (!token) break;
  }
  return all.map((v) => ({ id: v.voice_id, name: v.name || '', about: [...Object.values(v.labels || {}), v.category].filter(Boolean).join(', ') }));
}

export const PROVIDERS = { kokoro, say, elevenlabs, typecast };

export async function synth(cfg, { text, speaker, out }) {
  const name = cfg.voice.provider;
  const fn = PROVIDERS[name];
  if (!fn) die(`unknown voice provider "${name}" — one of: ${Object.keys(PROVIDERS).join(', ')}`);
  const voice = cfg.voice.cast?.[speaker || 'narrator'] ?? cfg.voice.cast?.narrator;
  await fn({ text, voice, speed: cfg.voice.speed, out, cfg });
  return { provider: name, voice };
}
