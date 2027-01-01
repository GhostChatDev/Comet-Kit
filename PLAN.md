# Math Sound and Music Machine — Plan

> An older working note. For where the studio goes now, see `ROADMAP.md`.

One small JSON recipe in, one 16-bit PCM WAV file out. Pure math only: no samples, recordings, AI services, paid tools or libraries.
Same recipe and seed always give the exact same WAV bytes (seeded PRNG only; never `Math.random` or `Date`).
Plain `.mjs` ES modules that run the same in the browser and in Node 22 with no build step and no `package.json`.

## 1. Building blocks
- Oscillators: sine, square (with duty cycle), saw (polyBLEP anti-aliased), seeded white noise and pink noise.
- Volume curves: ADSR envelope (attack, decay, sustain level, release) plus a one-shot decay curve for short SFX.
- Filters: biquad low-pass, high-pass and band-pass with cutoff and resonance (Q), plus cutoff sweeps over time.
- Pitch slides: linear or exponential glide from pitch A to pitch B over T seconds (jump, gun, laser sweep).
- Plucked string: Karplus-Strong (short noise burst in a feedback delay line with a damping average and decay factor).
- Echo: feedback delay with delay time, feedback amount, mix level and optional ping-pong L/R offset.
- Reverb: stereo Schroeder network (4 parallel feedback comb filters + 2 series allpass filters per side): room size, decay, mix.
- Stereo: constant-power pan (-1 left to +1 right), stereo width via Haas delay / mid-side spread, mono-safe sum.
- Soft limiter: tanh soft saturation after a pre-gain, then peak normalise to -1 dBFS (0.89) so nothing ever clips.

## 2. Sound effects (12 kinds; every one also accepts optional `length` in seconds)
| kind | 3 to 5 simple settings (ranges) |
|---|---|
| sword | `weight`: light / medium / heavy (swing pitch & ring size); `material`: rusty / steel / magic (metal partials, grit); `swing`: 0.2-1 (speed); `ring`: 0-1 (after-ring tail) |
| gun | `power`: 0.2-1 (low boom); `punch`: 0.1-1 (attack snap); `decay`: 0.05-2 s (tail); `echo`: 0-1 (tail echo) |
| coin | `pitch`: 0.5-2 (base note multiplier); `sparkle`: 0-1 (bell overtone level); `ring`: 0.1-2 s (decay) |
| footstep | `surface`: grass / stone / wood / metal (filter & ring); `weight`: 0.2-1 (thud depth); `grit`: 0-1 (noise crunch) |
| jump | `pitch`: 150-800 Hz (start pitch); `slide`: 1.2-4 (end pitch ratio); `spring`: 0-1 (boing wobble) |
| explosion | `size`: 0.2-1 (sub-bass rumble depth); `length`: 0.5-5 s (boom length); `rumble`: 0-1 (lowpass cutoff & debris noise) |
| magic | `sparkle`: 0-1 (bell arpeggio density); `whoosh`: 0-1 (filtered noise sweep); `tone`: 200-1200 Hz (root pitch) |
| button | `click`: 0.1-1 (noise snap); `pitch`: 300-2000 Hz (blip); `length`: 0.02-0.2 s |
| door | `creak`: 0-1 (stick-slip squeak); `weight`: heavy / light (thud); `close`: 0-1 (slam level) |
| rain | `intensity`: 0-1 (drop density); `drop`: 0-1 (plink level vs hiss); `length`: 1-15 s |
| wind | `strength`: 0-1 (level & gust rate); `whistle`: 0-1 (bandpass Q and peak); `length`: 1-15 s |
| thunder | `crack`: 0-1 (initial strike sharpness); `rumble`: 0-1 (rolling low noise); `length`: 1-8 s |

## 3. Music (synthwave first)
- Recipe fields: `bpm` (60-180, default 112), `key` (root note e.g. "A2" or MIDI number) + `scale` (`minor`, `dorian`, `major`, `pentatonic`), `chords` (list of root+type per bar or Roman numerals, default synthwave i-VI-III-VII = Am-F-C-G), `bass` (`wave` saw/square, 16-step `pattern`, `cutoff` Hz, `slide`), `drums` (16-step patterns for `kick`, `snare`, `hat`, `clap`, each with level and tone), `melody` (list of `[beatOffset, midiNote, duration]` notes, or a seeded scale walk when omitted), `sections` (ordered list of `{ name: intro/build/drop/outro, bars, tracks: [...] }`), `reverb` (0-1), `echo` (0-1), `seed`.
- Synthwave sounds: detuned-saw chord pad with lowpass filter, driving 8th/16th-note octave bass, punchy sine-sweep kick, noise snare with body, highpass metallic hats, bright arpeggio lead, all on a sample-accurate step clock (`secondsPerStep = 60 / bpm / 4`).

## 4. Small files (each under ~150 lines) and how each is tested
- `audio/prng.mjs` — mulberry32 seeded PRNG, white and pink noise. Test: same seed gives identical samples, different seeds differ, mean near 0.
- `audio/dsp.mjs` — sine/square/saw oscillators, ADSR, biquad filters, pitch slide, Karplus-Strong pluck. Test: measured zero-crossing frequency within 1% of target, ADSR stages follow times, low-pass cuts high-frequency RMS by >10 dB, pluck decays smoothly.
- `audio/fx.mjs` — echo, reverb, stereo pan/width, soft limiter, WAV encoder. Test: echo peak lands at delay sample index with smaller amplitude, reverb tail decays, limiter keeps every sample within [-1, 1], WAV header fields and byte count exact.
- `audio/sfx.mjs` — all 12 sound-effect recipes and their setting validation. Test: every kind at min/default/max of every setting returns non-silent finite samples, peak <= 0.89, identical WAV bytes on two runs, and each setting changes RMS or spectrum.
- `audio/music.mjs` — step clock, chords, synthwave bass/pad/drums/melody, sections. Test: total duration matches sum of section bars at bpm within 1 ms, kick onsets align to beat sample indices, two runs give byte-identical WAV.
- `audio/render.mjs` — `render(recipe)` (SFX or music -> WAV `Uint8Array`) plus `toWav`. Test: parses back as `RIFF`/`WAVE` 16-bit PCM with correct rate/channels, and `{"kind":"sword","weight":"heavy","material":"rusty","seed":7}` twice is byte-for-byte equal. All tests run with `node --test tests/audio_*.test.mjs` in `tests/audio.test.mjs`.

## 5. Recipe rules
| field | type | rule |
|---|---|---|
| `kind` | string | required: one of the 12 SFX names, or `"music"` |
| `seed` | integer >= 0 | optional, default 0; every random call draws from one PRNG created per render in fixed recipe order |
| `sampleRate` | integer | optional: 22050 or 44100 (default 44100) |
| `channels` | integer | optional: 1 or 2 (default 2) |
| `length` | number | optional SFX length in seconds, 0.02-15 s (music length comes from `sections` and `bpm`) |
| SFX settings | string / number | checked against the allowed values in section 2; out-of-range or wrong type returns a clear error message |
| unknown fields | any | rejected with an error naming the field so typos are caught early |
| WAV output | bytes | 16-bit PCM little-endian, finite samples only, peak normalised to 0.89 (-1 dBFS) |
