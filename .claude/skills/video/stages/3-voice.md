# ③ Voice and timing

```bash
node pipeline/voice.mjs <p>              # every line, with studio.json's provider; unchanged lines are reused
node pipeline/timing.mjs <p>             # cut lengths from the voice + every word's time (local Whisper)
node pipeline/timing.mjs <p> --show      # the words with their times inside each cut — your choreography sheet
```

(`node pipeline/build.mjs <p>` runs these and the ④ plumbing in one go once frames exist.)

- `voice.mjs` never re-buys an unchanged line: it re-synthesizes a cut only when its text, speaker, voice, speed or provider changed. To force one: `--only 03-why`. `--status` shows what is current.
- `timing.mjs` trims silence, applies `voice.tempo`, levels the voice, and sets each cut's `start`/`dur` = lead-in + spoken length + 0.3 s tail + `hold`. Run it again after any line or `hold` change; then re-run `audio.mjs`, `captions.mjs`, `assemble.mjs` (frames keep working — their length is updated for you).
- Word times come from transcribing the narration and lining it up with the script. If transcription is unavailable, words are spread by length (`captions.words: "estimate"`) — fine for captions, rougher for choreography.

Check before moving on:
- The hook keyword is heard by about 2 s (`--show`, cut 1). If it's later, shorten the words before it.
- Cut 1 ends around 3–4 s. If it's long, the throw has too many words.
- Listen-proxy: read the `--show` list — a word that landed in the wrong place usually means the voice mispronounced or skipped it. Rewrite the line (spell numbers and names the way they're said) and re-run.

Paid voices (ElevenLabs): synthesis spends credits. `voice.mjs` only spends on new or changed lines; don't run `--only … ` on lines that haven't changed.

Update README "Status": stage ④ next.
