// Voice providers. Each one turns a line of text into a 48 kHz mono WAV.
//   kokoro      free, runs on this computer (Kokoro-82M through `hyperframes tts`) — the default
//   say         macOS built-in voices — no install, robotic, Mac only
//   elevenlabs  paid API (ELEVENLABS_API_KEY in .env.local) — many languages, voice cloning
// To add a provider: export a function with the same signature and add it to PROVIDERS (see docs/providers.md).
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hf, run, ffmpeg, die, has } from '../lib/core.mjs';

const toWav = (src, out) => ffmpeg(['-i', src, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', out]);

// Kokoro voice prefixes: a/b English (US/UK), e Spanish, f French, h Hindi, i Italian, j Japanese, p Portuguese (BR), z Mandarin.
export const KOKORO_LANGS = { a: 'en', b: 'en', e: 'es', f: 'fr', h: 'hi', i: 'it', j: 'ja', p: 'pt', z: 'zh' };

async function kokoro({ text, voice, speed, out }) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'nt-kokoro-'));
  try {
    const raw = path.join(tmp, 'raw.wav');
    hf(['tts', text, '--voice', voice || 'af_heart', '--speed', String(speed || 1), '--output', raw, '--json'], { capture: true });
    toWav(raw, out);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

async function say({ text, voice, speed, out }) {
  if (!has('say')) die('the "say" voice only exists on macOS — pick kokoro or elevenlabs in studio.json');
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'nt-say-'));
  try {
    const raw = path.join(tmp, 'raw.aiff');
    run('say', [...(voice ? ['-v', voice] : []), '-r', String(Math.round(175 * (speed || 1))), '-o', raw, text], { capture: true });
    toWav(raw, out);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

async function elevenlabs({ text, voice, speed, out, cfg }) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) die('ELEVENLABS_API_KEY is not set — add it to .env.local (see .env.example)');
  if (!voice) die('set a voice_id for this speaker in studio.json voice.cast');
  const body = { text, model_id: cfg.voice.elevenlabs?.model || 'eleven_multilingual_v2' };
  if (speed && speed !== 1) body.voice_settings = { speed };
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, body: JSON.stringify(body),
  });
  if (!res.ok) die(`ElevenLabs answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'nt-11l-'));
  try {
    const raw = path.join(tmp, 'raw.mp3');
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
    toWav(raw, out);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

export const PROVIDERS = { kokoro, say, elevenlabs };

export async function synth(cfg, { text, speaker, out }) {
  const name = cfg.voice.provider;
  const fn = PROVIDERS[name];
  if (!fn) die(`unknown voice provider "${name}" — one of: ${Object.keys(PROVIDERS).join(', ')}`);
  const voice = cfg.voice.cast?.[speaker || 'narrator'] ?? cfg.voice.cast?.narrator;
  await fn({ text, voice, speed: cfg.voice.speed, out, cfg });
  return { provider: name, voice };
}
