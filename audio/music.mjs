// Synthwave music synthesis and loop-tail folding.
import { TAU, sine, saw, square, pitchAt, Biquad } from "./dsp.mjs";
import { rng, mixSeed } from "./prng.mjs";
import { applyEcho, applyReverb, softLimit } from "./fx.mjs";
import { midiHz, composeMusic } from "./music_theory.mjs";
import { playChiptune } from "./chiptune.mjs";

export { composeMusic };

function addKick(L, R, sr, start, vel) {
  const sp = voiceSpan(L, start, 0.38, sr);
  if (!sp) return;
  const { len } = sp;
  let ph = 0;
  for (let i = 0; i < len; i += 1) {
    const t = i / sr, f = pitchAt(155, 46, t, 0.09);
    ph += TAU * f / sr;
    const v = (Math.sin(ph) * Math.exp(-t / 0.14) + Math.sin(ph * 2) * Math.exp(-t / 0.02) * 0.25) * 0.85 * vel;
    L[start + i] += v; R[start + i] += v;
  }
}

function addSnare(L, R, sr, start, vel, r) {
  const sp = voiceSpan(L, start, 0.26, sr);
  if (!sp) return;
  const { len } = sp;
  const flt = new Biquad(sr); flt.set("hp", 1100, 0.8);
  let ph = 0;
  for (let i = 0; i < len; i += 1) {
    const t = i / sr;
    ph += TAU * (t < 0.03 ? 195 : 175) / sr;
    const body = (Math.sin(ph) + 0.4 * Math.sin(ph * 1.7)) * Math.exp(-t / 0.055) * 0.45;
    const noise = flt.process(r.next() * 2 - 1) * Math.exp(-t / 0.085) * 1.25;
    const v = (body + noise) * vel;
    L[start + i] += v * 0.96; R[start + i] += v;
  }
}

function addHat(L, R, sr, start, vel, r) {
  const sp = voiceSpan(L, start, 0.06, sr);
  if (!sp) return;
  const { len } = sp;
  const flt = new Biquad(sr); flt.set("hp", 7500, 1.0);
  for (let i = 0; i < len; i += 1) {
    const t = i / sr;
    const v = flt.process(r.next() * 2 - 1) * Math.exp(-t / 0.016) * 0.22 * vel;
    L[start + i] += v * 0.9; R[start + i] += v * 1.1;
  }
}

function addBass(L, R, sr, start, dur, freq, cutoff, r) {
  const len = Math.min(L.length - start, Math.round(dur * sr));
  const flt = new Biquad(sr);
  const phs = [r.next(), r.next()];
  for (let i = 0; i < len; i += 1) {
    const t = i / sr;
    const env = Math.min(1, t / 0.006) * Math.exp(-t / (dur * 0.85)) * Math.min(1, (dur - t) / 0.01 + 0.2);
    phs[0] += freq / sr; phs[1] += freq * 1.004 / sr;
    flt.set("lp", cutoff * (0.55 + 0.45 * Math.exp(-t / 0.09)), 2.4);
    const s = (saw(phs[0], freq / sr) * 0.6 + square(phs[1], 0.25) * 0.4) * 0.5;
    const v = flt.process(s) * env * 0.55;
    L[start + i] += v; R[start + i] += v;
  }
}

function addPad(L, R, sr, start, dur, notes, level, r) {
  const sp = voiceSpan(L, start, dur, sr);
  if (!sp) return;
  const { len } = sp;
  const fltL = new Biquad(sr), fltR = new Biquad(sr);
  const detunes = [-0.009, -0.004, 0.004, 0.009];
  const oscs = notes.map((m) => detunes.map(() => ({ p: r.next(), f: midiHz(m) }))).map((arr) => arr.map((o) => ({ ...o })));
  for (let i = 0; i < len; i += 1) {
    const t = i / sr;
    fltL.set("lp", 1150 + 350 * Math.sin(t * 1.7), 0.7); fltR.set("lp", 1180 + 350 * Math.cos(t * 1.6), 0.7);
    const env = Math.min(1, t / 0.16) * Math.min(1, Math.max(0, (dur - t) / 0.22));
    let sl = 0, sr_ = 0;
    for (let k = 0; k < oscs.length; k += 1) {
      for (let d = 0; d < 4; d += 1) {
        const o = oscs[k][d];
        o.p += (o.f * (1 + detunes[d] * (k % 2 ? 1 : -1))) / sr;
        sl += saw(o.p, o.f / sr) * (d % 2 ? 0.6 : 1);
        sr_ += saw(o.p + 0.37, o.f / sr) * (d % 2 ? 1 : 0.6);
      }
    }
    const n = oscs.length * 4;
    L[start + i] += fltL.process(sl / n) * env * 0.22 * level;
    R[start + i] += fltR.process(sr_ / n) * env * 0.22 * level;
  }
}

function addLead(L, R, sr, start, dur, freq, vel, r) {
  const sp = voiceSpan(L, start, dur + 0.06, sr);
  if (!sp) return;
  const { len } = sp;
  const flt = new Biquad(sr);
  let ph = r.next(), ph2 = ph + 0.5;
  const sub = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    const t = i / sr;
    flt.set("lp", 3800 + 1400 * Math.exp(-t / 0.12), 1.8);
    const vib = t > 0.14 ? 1 + 0.006 * Math.sin(TAU * 5.5 * (t - 0.14)) : 1;
    ph += freq * vib / sr; ph2 += freq * 1.006 * vib / sr;
    const rel = Math.min(1, Math.max(0, (dur + 0.06 - t) / 0.06));
    const a = Math.min(1, t / 0.008) * rel;
    const s = (saw(ph, freq / sr) * 0.55 + square(ph2, 0.35) * 0.35 + sine(ph) * 0.2);
    sub[i] = flt.process(s) * a * 0.25 * vel;
  }
  for (let i = 0; i < len; i += 1) {
    L[start + i] += sub[i] * 0.85;
    R[start + i] += (i >= 9 ? sub[i - 9] : 0) * 1.15;
  }
}

function addBrush(L, R, sr, start, durSec, vel, r) {
  const sp = voiceSpan(L, start, durSec, sr);
  if (!sp) return;
  const { len } = sp;
  const hp = new Biquad(sr); hp.set("hp", 2400, 0.7);
  const lp = new Biquad(sr); lp.set("lp", 7600, 0.8);
  for (let i = 0; i < len; i += 1) {
    const t = i / sr;
    const attack = Math.min(1, t / 0.012);
    const v = lp.process(hp.process(r.next() * 2 - 1)) * attack * Math.exp(-t / (durSec * 0.42)) * 0.42 * vel;
    L[start + i] += v * 0.85; R[start + i] += v * 1.05;
  }
}

function addArp(L, R, sr, start, durSec, notes, beatSec, level, r) {
  const step = beatSec / 4;
  const count = Math.max(1, Math.floor(durSec / step));
  for (let i = 0; i < count; i += 1) {
    const m = notes[i % notes.length];
    const at = start + Math.round(i * step * sr);
    const sp = voiceSpan(L, at, step * 0.78, sr);
    if (!sp) continue;
    const f = midiHz(m);
    let ph = r.next();
    for (let k = 0; k < sp.len; k += 1) {
      const t = k / sr;
      ph += f / sr;
      const env = Math.min(1, t / 0.004) * Math.exp(-t / (step * 0.45));
      const v = square(ph, 0.25) * env * 0.14 * level;
      L[at + k] += v * 0.9; R[at + k] += v * 1.05;
    }
  }
}

/** Render synthwave plan to stereo buffers (no final fade when loop=true; echo tail folds into start). */
function voiceSpan(L, start, durSec, sr) {
  if (start >= L.length) return null;
  const len = Math.min(L.length - start, Math.max(0, Math.round(durSec * sr)));
  return len > 0 ? { start, len } : null;
}

export function synthMusic(plan, seed = 0, tailSec = 1.4) {
  const sr = 44100, r = rng(mixSeed(seed, 4242));
  const loopN = Math.round(plan.duration * sr), tailN = plan.loop ? Math.round(tailSec * sr) : 0;
  const total = loopN + tailN;
  const L = new Float32Array(total), R = new Float32Array(total);

  // Render the melody on its own so its echo can fold cleanly for loops and tests can isolate it.
  const leadL = new Float32Array(total), leadR = new Float32Array(total);
  if (plan.style === "chiptune") {
    playChiptune(plan, { L, R }, { L: leadL, R: leadR }, sr, r);
    applyEcho({ L: leadL, R: leadR }, sr, plan.beatSec * 0.75, 0.2, 0.16, true);
    for (let i = 0; i < total; i += 1) { L[i] += leadL[i]; R[i] += leadR[i]; }
  } else {
    if (plan.mood === "lofi") {
      // Softened warm tone for lofi hip hop: gentler bass/pad filter and light drums.
      for (const k of plan.kick) addKick(L, R, sr, Math.round(k.time * sr), k.vel * 0.85);
      for (const s of plan.snare) addSnare(L, R, sr, Math.round(s.time * sr), s.vel * 0.72, r);
      for (const h of plan.hat) addHat(L, R, sr, Math.round(h.time * sr), h.vel * 0.65, r);
      for (const b of plan.bass) addBass(L, R, sr, Math.round(b.time * sr), b.dur, midiHz(b.midi), 1150 * b.accent, r);
      for (const p of plan.pad) addPad(L, R, sr, Math.round(p.time * sr), p.dur, p.notes, p.level * 0.85, r);
      for (const n of plan.lead) addLead(leadL, leadR, sr, Math.round(n.time * sr), n.dur, midiHz(n.midi), n.vel * 0.75, r);
      applyEcho({ L: leadL, R: leadR }, sr, plan.beatSec * 0.75, 0.28, 0.26, true);
      applyReverb({ L: leadL, R: leadR }, sr, 0.55, 0.35, 0.34);
      for (let i = 0; i < total; i += 1) { L[i] += leadL[i]; R[i] += leadR[i]; }
    } else if (plan.style === "jazz") {
      // Swung jazz rhythm: warm upright-style bass, brushed snare & ride cymbal, 7th comping chords.
      for (const k of plan.kick) addKick(L, R, sr, Math.round(k.time * sr), k.vel * 0.65);
      for (const s of plan.snare) addBrush(L, R, sr, Math.round(s.time * sr), 0.22, s.vel * 0.95, r);
      for (const h of plan.hat) addBrush(L, R, sr, Math.round(h.time * sr), 0.11, h.vel * 0.52, r);
      for (const b of plan.bass) addBass(L, R, sr, Math.round(b.time * sr), b.dur, midiHz(b.midi), 850 * b.accent, r);
      for (const p of plan.pad) addPad(L, R, sr, Math.round(p.time * sr), p.dur, p.notes, p.level * 0.72, r);
      for (const n of plan.lead) addLead(leadL, leadR, sr, Math.round(n.time * sr), n.dur, midiHz(n.midi), n.vel * 0.78, r);
      applyEcho({ L: leadL, R: leadR }, sr, plan.beatSec * 0.5, 0.18, 0.18, true);
      applyReverb({ L: leadL, R: leadR }, sr, 0.48, 0.34, 0.3);
      for (let i = 0; i < total; i += 1) { L[i] += leadL[i]; R[i] += leadR[i]; }
    } else if (plan.style === "retro") {
      // Bright punchy retro synth sound with classic 16th-note pulse arpeggios.
      for (const k of plan.kick) addKick(L, R, sr, Math.round(k.time * sr), k.vel * 1.05);
      for (const s of plan.snare) addSnare(L, R, sr, Math.round(s.time * sr), s.vel * 1.05, r);
      for (const h of plan.hat) addHat(L, R, sr, Math.round(h.time * sr), h.vel * 1.1, r);
      for (const b of plan.bass) addBass(L, R, sr, Math.round(b.time * sr), b.dur, midiHz(b.midi), 2500 * b.accent, r);
      for (const p of plan.pad) {
        addPad(L, R, sr, Math.round(p.time * sr), p.dur, p.notes, p.level * 0.45, r);
        addArp(L, R, sr, Math.round(p.time * sr), p.dur, p.notes, plan.beatSec, p.level * 0.85, r);
      }
      for (const n of plan.lead) addLead(leadL, leadR, sr, Math.round(n.time * sr), n.dur, midiHz(n.midi), n.vel * 1.0, r);
      applyEcho({ L: leadL, R: leadR }, sr, plan.beatSec * 0.75, 0.3, 0.28, true);
      applyReverb({ L: leadL, R: leadR }, sr, 0.32, 0.28, 0.2);
      for (let i = 0; i < total; i += 1) { L[i] += leadL[i]; R[i] += leadR[i]; }
    } else {
    for (const k of plan.kick) addKick(L, R, sr, Math.round(k.time * sr), k.vel);
    for (const s of plan.snare) addSnare(L, R, sr, Math.round(s.time * sr), s.vel, r);
    for (const h of plan.hat) addHat(L, R, sr, Math.round(h.time * sr), h.vel, r);
    const bCut = plan.mood === "neon" ? 2200 : plan.mood === "melancholy" ? 1600 : 1900;
    for (const b of plan.bass) addBass(L, R, sr, Math.round(b.time * sr), b.dur, midiHz(b.midi), bCut * b.accent, r);
    for (const p of plan.pad) addPad(L, R, sr, Math.round(p.time * sr), p.dur, p.notes, p.level, r);

      for (const n of plan.lead) addLead(leadL, leadR, sr, Math.round(n.time * sr), n.dur, midiHz(n.midi), n.vel, r);
    applyEcho({ L: leadL, R: leadR }, sr, plan.beatSec * 0.75, 0.38, 0.34, true);
    applyReverb({ L: leadL, R: leadR }, sr, 0.4, 0.32, 0.22);

    const padSendL = L.slice(), padSendR = R.slice();
    // Short reverb tail for snare and pads: snare band copy into reverb, mixed lightly back.
    const sendL = new Float32Array(total), sendR = new Float32Array(total);
    for (const s of plan.snare) {
      const start = Math.round(s.time * sr);
      if (start >= total) continue;
      const len = Math.min(total - start, Math.round(0.3 * sr));
      for (let i = 0; i < len; i += 1) sendL[start + i] = sendR[start + i] = L[start + i] * Math.exp(-i / sr / 0.07) * 0.45;
    }
    applyReverb({ L: sendL, R: sendR }, sr, 0.42, 0.3, 1.0);
    for (let i = 0; i < total; i += 1) {
      L[i] = L[i] + leadL[i] + sendL[i] * 0.55 + padSendL[i] * 0.02;
      R[i] = R[i] + leadR[i] + sendR[i] * 0.55 + padSendR[i] * 0.02;
    }
    }
  }

  if (plan.loop) {
    // Fold the end echo and reverb tail into the start so loop wrap is continuous with no click or gap.
    for (let i = 0; i < tailN && i < loopN; i += 1) { L[i] += L[loopN + i]; R[i] += R[loopN + i]; }
    const outL = L.slice(0, loopN), outR = R.slice(0, loopN);
    softLimit({ L: outL, R: outR }, 0.86);
    // 2 ms crossfade across the seam: the head starts exactly on the final sample and
    // fades to its own content, so the wrap from last sample to first has zero jump.
    const xf = Math.round(0.002 * sr);
    const endL = outL[loopN - 1], endR = outR[loopN - 1];
    const headL = outL.slice(0, xf), headR = outR.slice(0, xf);
    for (let k = 0; k < xf; k += 1) {
      const w = (k + 1) / (xf + 1);
      outL[k] = endL * (1 - w) + headL[k] * w;
      outR[k] = endR * (1 - w) + headR[k] * w;
    }
    outL[0] = endL; outR[0] = endR;
    return { L: outL, R: outR, leadL: leadL.slice(0, loopN), leadR: leadR.slice(0, loopN), sr };
  }

  const fade = Math.min(Math.round(0.6 * sr), Math.floor(loopN / 4));
  for (let k = 0; k < fade; k += 1) {
    const w = 0.5 - 0.5 * Math.cos(Math.PI * k / fade);
    L[loopN - 1 - k] *= w; R[loopN - 1 - k] *= w;
  }
  L[0] = R[0] = 0;
  const fadeIn = Math.round(0.008 * sr);
  for (let k = 0; k < fadeIn; k += 1) { const w = k / fadeIn; L[k] *= w; R[k] *= w; }
  L[loopN - 1] = R[loopN - 1] = 0;
  const outL = L.slice(0, loopN), outR = R.slice(0, loopN);
  softLimit({ L: outL, R: outR }, 0.86);
  return { L: outL, R: outR, leadL: leadL.slice(0, loopN), leadR: leadR.slice(0, loopN), sr };
}
