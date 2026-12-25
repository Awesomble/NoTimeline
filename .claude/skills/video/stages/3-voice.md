# ③ Voice and timing

```bash
node pipeline/voice.mjs <p>              # every line, with studio.json's provider; unchanged lines are reused
node pipeline/timing.mjs <p>             # cut lengths from the voice + every word's time (local Whisper)
node pipeline/timing.mjs <p> --show      # the words with their times inside each cut — your choreography sheet
```

(`node pipeline/build.mjs <p>` runs these and the ④ plumbing in one go once frames exist.)

- `voice.mjs` keeps every unchanged line: the same text comes out a little different each time it is synthesized, which would shift the timing. It re-synthesizes a cut only when its text, speaker, voice, speed or provider changed. To force one: `--only 03-why`. `--status` shows what is current.
- Paid voices (ElevenLabs, Typecast) are billed by the character. Settle the script first, and don't force a line that hasn't changed. The user asks for a voice by name ("use Olivia")? `node pipeline/voice.mjs --voices --find olivia` gives its id, then `node pipeline/setup.mjs --voice typecast --narrator <id>`. If a key is missing the script says where it is made and which file it goes in: pass that on in plain words and wait — the user pastes it, never into the chat.
- `timing.mjs` trims silence, applies `voice.tempo`, levels the voice, and sets each cut's `start`/`dur` = lead-in + spoken length + 0.3 s tail + `hold`. Run it again after any line or `hold` change; then re-run `audio.mjs`, `captions.mjs`, `assemble.mjs` (frames keep working — their length is updated for you).
- Word times come from transcribing the narration and lining it up with the script. If transcription is unavailable, words are spread by length (`captions.words: "estimate"`) — fine for captions, rougher for choreography.

Check before moving on:
- The hook keyword is heard by about 2 s (`--show`, cut 1). If it's later, shorten the words before it.
- Cut 1 ends around 3–4 s. If it's long, the throw has too many words.
- Cuts are as long as their line needs. If the total feels long, look for a line that pays nothing — don't speed the voice up or drop the why.
- Listen-proxy: read the `--show` list — a word that landed in the wrong place usually means the voice mispronounced or skipped it. Rewrite the line (spell numbers and names the way they're said) and re-run.

Update README "Status": stage ④ next.
