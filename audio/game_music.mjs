// Step 3 game music: jazz, calm and boss, each in quiet / fight / last_phase.
// Separate from the synthwave path in music.mjs so old songs render byte-for-byte
// the same. Pure ES module, no samples, deterministic from the seed.
import { rng, mixSeed } from "./prng.mjs";
import { midiHz } from "./music_theory.mjs";
import { applyEcho, applyReverb, toWav } from "./fx.mjs";
import { Biquad } from "./dsp.mjs";

export const GAME_STYLES = ["jazz", "calm", "boss"];
export const INTENSITIES = ["quiet", "fight", "last_phase"];
const SR = 44100, TAU = Math.PI * 2;

// name, bass root midi, chord tones (voicing), scale pitch classes for melody walk
const PROGS = {
  jazz: [
    { name: "Dm9", bass: 38, tones: [62, 65, 69, 72, 76] },
    { name: "G13", bass: 43, tones: [59, 65, 69, 72, 76] },
    { name: "Cmaj9", bass: 36, tones: [64, 67, 71, 74, 79] },
    { name: "Am9", bass: 45, tones: [60, 64, 67, 71, 76] },
  ],
  calm: [
    { name: "Cmaj9", bass: 36, tones: [60, 64, 67, 71, 74] },
    { name: "Am9", bass: 45, tones: [60, 64, 67, 71, 76] },
    { name: "Fmaj9", bass: 41, tones: [65, 69, 72, 76, 79] },
    { name: "Gadd9", bass: 43, tones: [62, 67, 71, 74, 78] },
  ],
  boss: [
    { name: "Em", bass: 40, tones: [64, 67, 71, 76, 79] },
    { name: "F", bass: 41, tones: [65, 69, 72, 77, 81] },
    { name: "C", bass: 36, tones: [60, 64, 67, 72, 76] },
    { name: "D", bass: 38, tones: [62, 66, 69, 74, 78] },
  ],
};
const TEMPO = {
  jazz: { quiet: 84, fight: 112, last_phase: 126 },
  calm: { quiet: 72, fight: 96, last_phase: 108 },
  boss: { quiet: 96, fight: 132, last_phase: 148 },
};
export function gameMusicPreset(style, intensity) {
  return { style, intensity, tempo: TEMPO[style]?.[intensity] };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Compose a plan: events carry exact seconds; beats are sample-accurate. */
export function composeGameMusic(recipe = {}) {
  const style = GAME_STYLES.includes(recipe.style) ? recipe.style : "jazz";
  const intensity = INTENSITIES.includes(recipe.intensity) ? recipe.intensity : "fight";
  const bpm = recipe.tempo ?? recipe.bpm ?? TEMPO[style][intensity];
  const seed = recipe.seed ?? 0;
  const beatSec = 60 / bpm, barSec = beatSec * 4;
  const bars = recipe.bars ?? Math.max(1, Math.round((recipe.length ?? 8 * barSec) / barSec));
  const duration = bars * barSec;
  const prog = PROGS[style];
  const r = rng(mixSeed(seed, 777001));
  const q = intensity === "quiet", f = intensity === "fight", last = intensity === "last_phase";
  const bass = [], lead = [], comp = [], kick = [], snare = [], hat = [], brush = [];
  let walkIdx = 2; // position in the melody pool, walks by steps

  for (let bar = 0; bar < bars; bar += 1) {
    const ch = prog[bar % prog.length], t0 = bar * barSec;
    const nextBass = prog[(bar + 1) % prog.length].bass;
    // Bass: one onset per beat at minimum, so every beat is audible in the WAV.
    if (style === "boss" && !q) {
      for (let e = 0; e < 8; e += 1) bass.push({ time: t0 + e * beatSec / 2, dur: beatSec * 0.42, midi: ch.bass + (e % 2 ? 12 : 0), vel: f ? 0.9 : 1 });
    } else if (style === "jazz" && !q) {
      const third = ch.tones.some((m) => (m - ch.bass + 120) % 12 === 3) ? 3 : 4;
      const walk = [0, 7, third, (nextBass - ch.bass + 24) % 12 - 12 + 12];
      for (let b = 0; b < 4; b += 1) bass.push({ time: t0 + b * beatSec, dur: beatSec * 0.92, midi: ch.bass + walk[b], vel: 0.85 });
    } else if (q) {
      for (const b of [0, 2]) bass.push({ time: t0 + b * beatSec, dur: beatSec * 1.9, midi: ch.bass, vel: 0.7 });
      bass.push({ time: t0 + 1 * beatSec, dur: beatSec * 0.9, midi: ch.bass + 7, vel: 0.55 });
      bass.push({ time: t0 + 3 * beatSec, dur: beatSec * 0.9, midi: ch.bass + 7, vel: 0.55 });
    } else { // calm fight/last
      for (let b = 0; b < 4; b += 1) bass.push({ time: t0 + b * beatSec, dur: beatSec * 0.92, midi: ch.bass + (b % 2 ? 7 : 0), vel: 0.8 });
    }
    // Comping / pad chords.
    if (style === "calm") {
      comp.push({ time: t0, dur: barSec * 0.98, notes: ch.tones, vel: q ? 0.5 : 0.65, long: true });
    } else if (q) {
      comp.push({ time: t0, dur: beatSec * 1.8, notes: ch.tones, vel: 0.45, long: false });
      comp.push({ time: t0 + 2 * beatSec, dur: beatSec * 1.8, notes: ch.tones, vel: 0.4, long: false });
    } else if (style === "jazz") {
      for (const b of [0.5, 1.5, 2.5, 3.5]) comp.push({ time: t0 + b * beatSec, dur: beatSec * 0.55, notes: ch.tones, vel: f ? 0.55 : 0.65, long: false });
    } else { // boss stabs
      const slots = last ? [0, 1, 2, 3, 3.5] : [0, 2, 3];
      for (const b of slots) comp.push({ time: t0 + b * beatSec, dur: beatSec * 0.5, notes: ch.tones, vel: f ? 0.6 : 0.7, long: last });
    }
    // Drums: no synthetic beep or test-only tick anywhere.
    // Jazz: brushed cymbal marks every beat (plus swung skip notes on fight/last).
    // Boss: heavy low war drum marks every beat.
    // Calm: soft warm felt drum marks every beat.
    const kickVel = style === "jazz"
      ? (q ? [0.42, 0.25, 0.38, 0.25] : last ? [0.75, 0.55, 0.72, 0.58] : [0.65, 0.42, 0.62, 0.45])
      : style === "boss"
        ? (q ? [0.95, 0.72, 0.9, 0.75] : last ? [1.2, 1.0, 1.18, 1.05] : [1.1, 0.85, 1.05, 0.88])
        : (q ? [0.72, 0.52, 0.68, 0.52] : last ? [0.95, 0.8, 0.92, 0.82] : [0.85, 0.68, 0.82, 0.68]);
    for (let b = 0; b < 4; b += 1) {
      kick.push({ time: t0 + b * beatSec, vel: kickVel[b], low: style === "boss", soft: style === "calm" });
    }
    if (!q || style === "boss") for (const b of [1, 3]) snare.push({ time: t0 + b * beatSec, vel: q ? 0.35 : style === "jazz" ? 0.5 : 0.85, brush: style === "jazz" });
    if (style === "jazz") {
      // Brushed cymbal keeps every beat with crisp attack; adds swung off-beat tap when louder.
      const brVel = q ? [0.92, 0.74, 0.88, 0.74] : last ? [1.15, 0.95, 1.1, 0.98] : [1.05, 0.86, 1.0, 0.88];
      for (let b = 0; b < 4; b += 1) brush.push({ time: t0 + b * beatSec, vel: brVel[b], dur: q ? 0.22 : 0.19 });
      if (!q) for (const b of [1, 3]) brush.push({ time: t0 + (b + 2 / 3) * beatSec, vel: last ? 0.42 : 0.34, dur: 0.1 });
    }
    const hatVel = q ? 0.28 : 0.48;
    for (let e = 0; e < 8; e += 1) {
      if (style === "jazz") continue; // jazz uses brushed cymbal instead of crisp hats
      if (q && e % 2) continue; // quiet: hats only on beats
      hat.push({ time: t0 + e * beatSec / 2, vel: hatVel * (e % 2 ? 0.65 : 1.05) });
    }
    // Lead: seeded walk over chord tones (+octave). Sparser when quiet.
    const pool = [...ch.tones, ...ch.tones.map((m) => m + 12)].filter((m) => m >= 58 && m <= 91);
    const onP = q ? 0.34 : f ? 0.58 : 0.74;
    for (let e = 0; e < 8; e += 1) {
      const strong = e % 2 === 0;
      if (r.next() > onP + (strong ? 0.18 : 0)) continue;
      walkIdx = clamp(walkIdx + r.int(-2, 2), 0, pool.length - 1);
      if (walkIdx === 0) walkIdx = 1;
      const at = t0 + e * beatSec / 2 + (style === "jazz" && e % 2 ? beatSec * 0.09 : 0);
      lead.push({ time: at, dur: beatSec * (r.next() < 0.3 ? 0.95 : 0.45), midi: pool[walkIdx], vel: (q ? 0.7 : 0.95) * (strong ? 1 : 0.85) });
    }
  }
  const plan = { bpm, tempo: bpm, style, intensity, seed, duration, beatSec, barSec, bars, prog, bass, lead, comp, kick, snare, hat, brush };
  plan.beatMap = beatMapForPlan(plan);
  return plan;
}

/** Sample-accurate beat list: beats[] and bars[] for game sync. */
export function beatMapForPlan(plan) {
  const beats = [];
  const total = Math.round(plan.bars * 4);
  for (let i = 0; i < total; i += 1) {
    const time = i * plan.beatSec;
    beats.push({ index: i, bar: Math.floor(i / 4), beatInBar: i % 4, time, sample: Math.round(time * SR) });
  }
  const bars = [];
  for (let b = 0; b < plan.bars; b += 1) {
    const time = b * plan.barSec;
    bars.push({ index: b, time, sample: Math.round(time * SR), chord: plan.prog[b % plan.prog.length].name });
  }
  return { bpm: plan.bpm, style: plan.style, intensity: plan.intensity, sampleRate: SR, durationSec: plan.duration, beats, bars };
}

// ---- synthesis: every note starts and ends at zero, so there are no clicks ----
const env = (t, dur) => {
  const a = 0.004, rel = Math.min(0.03, dur * 0.45);
  if (t < a) return t / a;
  if (t > dur - rel) return Math.max(0, 1 - (t - (dur - rel)) / rel);
  return 1;
};
function span(L, startSec, durSec) {
  const start = Math.round(startSec * SR);
  if (start >= L.length) return null;
  const len = Math.min(L.length - start, Math.round(durSec * SR));
  return len > 4 ? { start, len } : null;
}
function addTone(L, R, at, dur, midi, vel, pans, kind, r) {
  const sp = span(L, at, dur); if (!sp) return;
  const f = midiHz(midi), pan = pans && r.next() < 0.35 ? (r.next() * 0.5 - 0.25) : 0;
  const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
  let ph = r.next() * TAU, ph2 = r.next() * TAU;
  for (let i = 0; i < sp.len; i += 1) {
    const t = i / SR, e = env(t, dur);
    let v;
    if (kind === "bass") v = (Math.sin(ph) + 0.35 * Math.sin(ph * 2)) * e * vel;
    else if (kind === "lead") v = (Math.sin(ph) * 0.8 + Math.sin(ph2) * 0.2) * e * vel;
    else { // comp chord tone: fundamental + fifth shimmer, still click-free
      v = (Math.sin(ph) * 0.72 + Math.sin(ph * 1.5) * 0.18 + Math.sin(ph2) * 0.1) * e * vel;
    }
    ph += TAU * f / SR; ph2 += TAU * f * 2.001 / SR;
    const idx = sp.start + i;
    L[idx] += v * gl * 0.7; R[idx] += v * gr * 0.7;
  }
}
function addKick(G, at, vel, opts = {}) {
  const dur = opts.low ? 0.42 : opts.soft ? 0.30 : 0.34;
  const sp = span(G.L, at, dur); if (!sp) return;
  let ph = 0;
  // Boss low drum: deeper pitch sweep (115 -> 40 Hz), punchier body, longer decay.
  // Calm soft drum: warm felt thump (115 -> 46 Hz), reaches below bass notes (65+ Hz).
  const fStart = opts.low ? 115 : opts.soft ? 115 : 140;
  const fDrop = opts.low ? 75 : opts.soft ? 69 : 90;
  const tau = opts.low ? 0.095 : opts.soft ? 0.08 : 0.06;
  const gain = opts.low ? 1.45 : opts.soft ? 1.2 : 1.1;
  for (let i = 0; i < sp.len; i += 1) {
    const t = i / SR, f = fStart - fDrop * Math.min(1, t / 0.07);
    ph += TAU * f / SR;
    const attack = Math.min(1, t / (opts.low ? 0.0015 : 0.002));
    const endFade = t > dur - 0.03 ? Math.max(0, (dur - t) / 0.03) : 1;
    const v = Math.sin(ph) * attack * Math.exp(-t / tau) * endFade * gain * vel;
    G.L[sp.start + i] += v; G.R[sp.start + i] += v;
  }
}
function addBrushCymbal(G, at, vel, dur, r) {
  const sp = span(G.L, at, dur); if (!sp) return;
  const hp = new Biquad(SR); hp.set("hp", 3600, 0.7);
  const bp = new Biquad(SR); bp.set("bp", 7800, 0.9);
  for (let i = 0; i < sp.len; i += 1) {
    const t = i / SR, white = r.next() * 2 - 1;
    // Crisp stick-on-brush attack followed by silky swish tail.
    const attack = Math.min(1, t / 0.0012);
    const decay = Math.exp(-t / 0.042) * 0.72 + Math.exp(-t / (dur * 0.55)) * 0.28;
    const sig = (hp.process(white) * 0.55 + bp.process(white) * 0.85) * attack * decay * vel * 0.75;
    const endFade = t > dur - 0.015 ? Math.max(0, (dur - t) / 0.015) : 1;
    const v = sig * endFade;
    G.L[sp.start + i] += v * 0.82; G.R[sp.start + i] += v * 1.12;
  }
}
function addNoise(G, at, dur, vel, hp, r, brush) {
  const sp = span(G.L, at, dur); if (!sp) return;
  let lp = 0;
  for (let i = 0; i < sp.len; i += 1) {
    const t = i / SR, white = r.next() * 2 - 1;
    lp += 0.28 * (white - lp); // soft lowpass = brush/hat body
    const raw = hp ? (white - lp) : lp;
    const decay = brush ? Math.exp(-t / 0.11) * 0.55 : Math.exp(-t / (dur * 0.45));
    const v = raw * decay * vel * (brush ? 0.55 : 0.8) * env(t, dur);
    const pan = brush ? 0.15 : 0;
    G.L[sp.start + i] += v * (1 - pan); G.R[sp.start + i] += v * (1 + pan);
  }
}

/** Render a game-music plan to { wav, L, R, beatMap }. Peak normalised to 0.85, ends fade to zero. */
export function renderGameMusic(recipe = {}) {
  const plan = composeGameMusic(recipe);
  const sr = SR, r = rng(mixSeed(plan.seed, 424200));
  const loopMode = recipe.loop === true;
  const baseN = Math.round(plan.duration * SR);
  const tail = loopMode ? Math.round(sr * 0.9) : 0; // loop: render extra tail, fold it into the start below
  const N = baseN + tail;
  const L = new Float32Array(N), R = new Float32Array(N);
  const last = plan.intensity === "last_phase";
  for (const b of plan.bass) addTone(L, R, b.time, b.dur, b.midi, 0.30 * (b.vel ?? 1), true, "bass", r);
  for (const c of plan.comp) for (const m of c.notes) addTone(L, R, c.time, c.dur, m, 0.085 * c.vel * (last ? 1.35 : 1), false, "comp", r);

  const leadL = new Float32Array(N), leadR = new Float32Array(N);
  const tmp = { L: leadL, R: leadR };
  for (const n of plan.lead) addTone(tmp.L, tmp.R, n.time, n.dur, n.midi, 0.30 * n.vel, true, "lead", r);
  applyEcho(tmp, sr, plan.beatSec * 0.75, plan.intensity === "quiet" ? 0.26 : 0.34, 0.28, true);
  applyReverb(tmp, sr, 0.35, 0.26, plan.intensity === "quiet" ? 0.5 : 0.34);
  for (let i = 0; i < N; i += 1) { L[i] += leadL[i]; R[i] += leadR[i]; }

  // Real instruments mark every beat: no 1200 Hz beep or test-only tick.
  // Jazz: brushed cymbal. Boss: low war drum. Calm: soft felt drum.
  for (const k of plan.kick) addKick({ L, R }, k.time, k.vel * (plan.intensity === "quiet" ? 0.92 : 1.1), { low: k.low, soft: k.soft });
  for (const br of plan.brush ?? []) addBrushCymbal({ L, R }, br.time, br.vel, br.dur, r);
  for (const s of plan.snare) addNoise({ L, R }, s.time, 0.28, 0.42 * s.vel, true, r, s.brush);
  for (const h of plan.hat) addNoise({ L, R }, h.time, 0.1, 0.30 * h.vel, true, r, false);

  // Optional grit in last_phase only: soft waveshape, still under the limiter.
  if (last) for (let i = 0; i < N; i += 1) { L[i] = Math.tanh(L[i] * 1.15); R[i] = Math.tanh(R[i] * 1.15); }

  // Normalise: peak exactly to 0.85 full scale. No clipping, no quiet file.
  let peak = 0;
  for (let i = 0; i < N; i += 1) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak > 1e-9 ? 0.85 / peak : 1;
  for (let i = 0; i < N; i += 1) { L[i] *= g; R[i] *= g; }

  if (loopMode) {
    // Loop: fold the tail FORWARD into the start, in time order, so the file is
    // exactly plan.duration long (same trick as the synthwave looper). The tail
    // sound after the end is the start of the next pass, so sample baseN + j
    // belongs at position j. Nothing is written backwards.
    const oL = L.slice(0, baseN), oR = R.slice(0, baseN);
    const fold = Math.min(tail, baseN);
    for (let j = 0; j < fold; j += 1) { oL[j] += L[baseN + j] * 0.9; oR[j] += R[baseN + j] * 0.9; }
    // Re-check the peak after folding: the tail can land on a loud hit.
    // Scale the whole file back to 0.85 if needed, so a loop can never clip.
    let peak2 = 0;
    for (let i = 0; i < baseN; i += 1) peak2 = Math.max(peak2, Math.abs(oL[i]), Math.abs(oR[i]));
    if (peak2 > 0.85) { const g2 = 0.85 / peak2; for (let i = 0; i < baseN; i += 1) { oL[i] *= g2; oR[i] *= g2; } }
    // 2 ms crossfade across the seam (like the synthwave looper): the head
    // starts on the final sample and fades to its own content, so the wrap
    // from last sample to first has no jump. Beat 0 still rises within 5 ms.
    const xf = Math.round(0.002 * sr);
    const endL = oL[baseN - 1], endR = oR[baseN - 1];
    const headL = oL.slice(0, xf), headR = oR.slice(0, xf);
    for (let k = 0; k < xf; k += 1) {
      const w = (k + 1) / (xf + 1);
      oL[k] = endL * (1 - w) + headL[k] * w;
      oR[k] = endR * (1 - w) + headR[k] * w;
    }
    oL[0] = endL; oR[0] = endR;
    L.set(oL); R.set(oR);
    return { wav: toWav({ L: oL, R: oR }, sr), L: oL, R: oR, sampleRate: sr, duration: oL.length / sr, frames: oL.length, plan, beatMap: plan.beatMap };
  }
  // Non-loop: short 50 ms end fade only. No start fade, so beat 0 is sharp
  // at sample 0; each voice already starts from zero (env attack 4 ms).
  const fadeN = Math.min(Math.round(sr * 0.05), N);
  const fadeStart = N - fadeN;
  for (let i = 0; i < fadeN; i += 1) {
    const w = 0.5 + 0.5 * Math.cos(Math.PI * i / fadeN);
    L[fadeStart + i] *= w; R[fadeStart + i] *= w;
  }
  if (N > 1) { L[N - 1] = 0; R[N - 1] = 0; }
  return { wav: toWav({ L, R }, sr), L, R, sampleRate: sr, duration: N / sr, frames: N, plan, beatMap: plan.beatMap };
}
