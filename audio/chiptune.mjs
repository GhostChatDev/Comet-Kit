// The chiptune instruments: the same song as the synthwave plan, played the way old game
// machines did it: pulse waves, a stepped triangle bass, fast arpeggios and crunchy noise.
import { square } from "./dsp.mjs";
import { midiHz } from "./music_theory.mjs";

const steps = (v, n = 15) => Math.round(v * n) / n; // few volume and wave steps, like old sound chips
const triangle = (phase) => { const p = phase - Math.floor(phase); return steps(p < 0.5 ? 4 * p - 1 : 3 - 4 * p, 8); };

function tone(out, sr, start, dur, wave, level, pan = 0) {
  const from = Math.round(start * sr);
  const to = Math.min(out.L.length, from + Math.max(0, Math.round(dur * sr)));
  for (let i = from; i < to; i += 1) {
    const t = (i - from) / sr;
    // 3 ms in and out, so that no note starts or ends with a click.
    const v = wave(t) * level * Math.min(1, t / 0.003, (to - i) / sr / 0.003);
    out.L[i] += v * (1 - pan);
    out.R[i] += v * (1 + pan);
  }
}

/** Noise that keeps each value for a while: lower `hz` sounds rougher. */
function noise(r, sr, hz) {
  let held = 0, next = 0;
  return (t) => {
    if (t >= next) { held = r.next() < 0.5 ? -1 : 1; next += 1 / hz; }
    return held;
  };
}

/** Add the plan's notes to `mix` (the backing) and `lead` (the melody), each { L, R }. */
export function playChiptune(plan, mix, lead, sr, r) {
  for (const n of plan.bass) {
    const f = midiHz(n.midi);
    tone(mix, sr, n.time, n.dur * 0.92, (t) => triangle(f * t), 0.3 * n.accent);
  }
  for (const chord of plan.pad) { // one note at a time, fast, sounds like a chord
    const each = plan.beatSec / 8;
    for (let k = 0; k * each < chord.dur - 1e-6; k += 1) {
      const f = midiHz(chord.notes[k % chord.notes.length]);
      tone(mix, sr, chord.time + k * each, Math.min(each, chord.dur - k * each), (t) => square(f * t, 0.125, f / sr), 0.07 * chord.level, k % 2 ? 0.35 : -0.35);
    }
  }
  for (const n of plan.lead) {
    const f = midiHz(n.midi);
    let phase = 0, last = 0;
    tone(lead, sr, n.time, n.dur, (t) => {
      const wobble = t > 0.16 ? 1 + 0.008 * Math.sin(2 * Math.PI * 6 * t) : 1;
      phase += f * wobble * (t - last);
      last = t;
      return square(phase, 0.25, f / sr) * steps(Math.max(0.55, 1 - t * 1.2));
    }, 0.2 * n.vel);
  }
  for (const k of plan.kick) tone(mix, sr, k.time, 0.1, (t) => triangle(t * (50 + 90 * Math.exp(-t / 0.03))) * steps(Math.exp(-t / 0.05)), 0.6 * k.vel);
  for (const s of plan.snare) {
    const hiss = noise(r, sr, 9000);
    tone(mix, sr, s.time, 0.16, (t) => hiss(t) * steps(Math.exp(-t / 0.05)), 0.22 * s.vel);
  }
  for (const h of plan.hat) {
    const hiss = noise(r, sr, 22000);
    tone(mix, sr, h.time, 0.035, (t) => hiss(t) * steps(Math.exp(-t / 0.012)), 0.09 * h.vel, 0.2);
  }
}
