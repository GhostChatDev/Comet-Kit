// Extra SFX generators: laser, heal, chest, error, win, click, powerup, splash, shield.
import { TAU, sine, square, saw, pitchAt, filterArray, Biquad } from "./dsp.mjs";
import { applyEcho, applyReverb } from "./fx.mjs";

function toneSeq(n, sr, notes, wave = "sine", decay = 0.14, duty = 0.5) {
  const L = new Float32Array(n), R = new Float32Array(n);
  for (const [tStart, freq, dur, gain] of notes) {
    const start = Math.round(tStart * sr), len = Math.min(n - start, Math.round(dur * sr));
    let ph = 0;
    for (let i = 0; i < len; i += 1) {
      const t = i / sr;
      ph += freq / sr;
      const a = Math.min(1, t / 0.004) * Math.exp(-t / decay) * Math.min(1, (dur - t) / 0.008 + 0.1);
      const s = wave === "square" ? square(ph, duty, freq / sr) * 0.8 : wave === "saw" ? saw(ph, freq / sr) * 0.7 : sine(ph) + 0.25 * sine(ph * 2);
      L[start + i] += s * a * gain; R[start + i] += s * a * gain * 0.96;
    }
  }
  return { L, R };
}

export const EXTRA_SPECS = {
  laser: { len: [0.1, 2], p: { start: { type: "num", min: 400, max: 3200, def: 1600 }, end: { type: "num", min: 60, max: 500, def: 120 }, zap: { type: "num", min: 0, max: 1, def: 0.6 } } },
  heal: { len: [0.3, 6], p: { base: { type: "num", min: 200, max: 800, def: 392 }, shimmer: { type: "num", min: 0, max: 1, def: 0.7 }, warmth: { type: "num", min: 0, max: 1, def: 0.5 } } },
  chest: { len: [0.3, 6], p: { creak: { type: "num", min: 0, max: 1, def: 0.6 }, treasure: { type: "num", min: 0, max: 1, def: 0.8 }, size: { type: "num", min: 0, max: 1, def: 0.6 } } },
  error: { len: [0.1, 3], p: { pitch: { type: "num", min: 90, max: 400, def: 160 }, buzz: { type: "num", min: 0.1, max: 1, def: 0.7 }, drop: { type: "num", min: 0.5, max: 1, def: 0.78 } } },
  win: { len: [0.5, 8], p: { base: { type: "num", min: 200, max: 700, def: 392 }, fanfare: { type: "num", min: 0, max: 1, def: 0.7 }, length: { type: "num", min: 0.5, max: 8, def: 1.6 } } },
  click: { len: [0.02, 0.5], p: { pitch: { type: "num", min: 500, max: 4500, def: 2100 }, body: { type: "num", min: 0, max: 1, def: 0.4 }, length: { type: "num", min: 0.02, max: 0.5, def: 0.06 } } },
  powerup: { len: [0.2, 5], p: { base: { type: "num", min: 150, max: 600, def: 261.6 }, rise: { type: "num", min: 1.2, max: 4, def: 2.4 }, spark: { type: "num", min: 0, max: 1, def: 0.6 } } },
  splash: { len: [0.2, 5], p: { size: { type: "num", min: 0, max: 1, def: 0.5 }, foam: { type: "num", min: 0, max: 1, def: 0.6 }, drop: { type: "num", min: 0, max: 1, def: 0.4 } } },
  shield: { len: [0.1, 4], p: { metal: { type: "num", min: 300, max: 1400, def: 720 }, clang: { type: "num", min: 0, max: 1, def: 0.8 }, tail: { type: "num", min: 0.05, max: 2, def: 0.45 } } },
};

export function laser(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const dur = n / sr, f = new Biquad(sr);
  let ph = 0;
  const noise = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const hiss = filterArray(noise, sr, "bp", 2600, 2);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const freq = pitchAt(p.start, p.end, t, dur * 0.75);
    ph += TAU * freq / sr;
    f.set("lp", 900 + freq * 2.2, 3 + p.zap * 5);
    const w = square(ph / TAU, 0.35, freq / sr) * 0.6 + sine(ph / TAU) * 0.4;
    const env = Math.exp(-t / (dur * 0.3));
    L[i] = (f.process(w) + hiss[i] * 0.3 * p.zap * Math.exp(-t / 0.03)) * env;
    R[i] = L[i] * 0.95;
  }
  return applyEcho({ L, R }, sr, 0.055, 0.3, 0.15 * p.zap, true);
}

export function heal(p, n, sr, r) {
  const scale = [1, 1.25, 1.5, 1.875, 2, 2.5, 3, 3.75];
  const notes = [];
  const dur = n / sr, count = 5 + Math.round(p.shimmer * 7);
  for (let i = 0; i < count; i += 1) {
    const t = 0.05 + (dur * 0.62) * (i / count) + r.range(0, 0.01);
    notes.push([t, p.base * scale[i % scale.length], Math.min(dur - t, 0.9), 0.34]);
  }
  const out = toneSeq(n, sr, notes, "sine", 0.32 + p.warmth * 0.25);
  return applyReverb(applyEcho(out, sr, 0.18, 0.4, 0.25, true), sr, 0.7, 0.5, 0.32);
}

export function chest(p, n, sr, r) {
  const dur = n / sr;
  const noise = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const scrape = filterArray(noise, sr, "bp", (t) => 500 + 260 * Math.sin(TAU * 9 * t), 6);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr, env = t < dur * 0.35 ? Math.sin(Math.PI * t / (dur * 0.35)) : 0;
    const wobble = 0.6 + 0.4 * Math.sin(TAU * 23 * t + r.next() * 0.5);
    L[i] = R[i] = scrape[i] * env * wobble * p.creak * 2.2;
  }
  // Lid thud at open midpoint + treasure chime after.
  const thudAt = Math.round(dur * 0.34 * sr);
  for (let i = 0; thudAt + i < n && i < sr * 0.25; i += 1) {
    const t = i / sr, s = (sine((90 + 60 * (1 - p.size)) * t) * 0.8 + noise[thudAt + i] * 0.35) * Math.exp(-t / 0.04) * (0.5 + p.size);
    L[thudAt + i] += s; R[thudAt + i] += s;
  }
  const chimeNotes = [];
  const base = 660 + p.treasure * 440;
  [1, 1.25, 1.5, 2].forEach((m, k) => chimeNotes.push([dur * (0.42 + k * 0.09), base * m, 0.6, 0.3 * (0.4 + p.treasure)]));
  const ch = toneSeq(n, sr, chimeNotes, "sine", 0.25);
  return applyReverb({ L: L.map((v, i) => v + ch.L[i]), R: R.map((v, i) => v + ch.R[i]) }, sr, 0.5, 0.4, 0.22);
}

export function error(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const dur = n / sr;
  // Seeded detail: where the buzz gate starts and a touch of grit, so another seed sounds different.
  const gatePhase = r ? r.range(0, TAU) : 0;
  const grit = 0.012 + (r ? r.next() * 0.012 : 0);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr, f = p.pitch * (t > dur * 0.45 ? p.drop : 1);
    const gate = Math.sin(TAU * (14 + p.buzz * 22) * t + gatePhase) > -0.3 ? 1 : 0.25;
    const env = Math.min(1, t / 0.006) * Math.min(1, (dur - t) / 0.015) * gate * (0.75 + 0.25 * Math.exp(-t / (dur * 0.3)));
    const s = square(f * t, 0.5, f / sr) * (0.5 + p.buzz * 0.4) + sine(f * 2 * t) * 0.2 + (r ? (r.next() * 2 - 1) * grit : 0);
    L[i] = R[i] = s * env * 0.65;
  }
  return { L, R };
}

export function win(p, n, sr, r) {
  const scale = [1, 1.25, 1.5, 2, 2.5, 3];
  const notes = [];
  const dur = n / sr, steps = 6;
  // Seeded: each note lands a hair early or late, so another seed is a different performance.
  const offsets = Array.from({ length: steps }, () => (r ? r.range(-0.012, 0.012) : 0));
  for (let k = 0; k < steps; k += 1) {
    const t = Math.max(0.005, 0.03 + (dur * 0.68) * (k / steps) + offsets[k]);
    const f = p.base * scale[k % scale.length];
    notes.push([t, f, dur - t, 0.36]);
    if (k >= 3) notes.push([t, p.fanfare > 0.5 ? f * 1.5 : f * 1.25, dur - t, 0.18]);
  }
  return applyReverb(toneSeq(n, sr, notes, p.fanfare > 0.5 ? "square" : "saw", 0.42, 0.25), sr, 0.55, 0.4, 0.24);
}

export function click(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const body = sine(p.pitch * t) * Math.exp(-t / (p.length * 0.3)) * (0.3 + p.body);
    const tick = (r.next() * 2 - 1) * Math.exp(-t / 0.0018) * (1 - p.body * 0.5);
    L[i] = R[i] = body * 0.6 + tick * 0.5;
  }
  return { L, R };
}

export function powerup(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const dur = n / sr, steps = 10;
  let ph = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr, u = Math.min(1, t / (dur * 0.72));
    const stair = Math.floor(u * steps) / steps;
    const freq = p.base * (1 + stair * (p.rise - 1));
    ph += freq / sr;
    const env = Math.sin(Math.PI * Math.min(1, t / (dur * 0.88))) ** 0.6;
    L[i] = (square(ph, 0.25, freq / sr) * 0.55 + sine(ph * 2) * 0.3 * p.spark) * env * 0.7;
    R[i] = L[i];
  }
  const tail = toneSeq(n, sr, [[dur * 0.7, p.base * p.rise, dur * 0.3, 0.3], [dur * 0.72, p.base * p.rise * 1.25 * (0.5 + p.spark), dur * 0.28, 0.2]], "sine", 0.22);
  // Seeded sparkle: a few short high pings near the top of the rise, so another seed is a different take.
  for (let s = 0; s < 4; s += 1) {
    const st = Math.floor(n * (0.55 + r.next() * 0.4)), f = 1600 + r.next() * 2600, len = Math.min(n - st, 700);
    for (let k = 0; k < len; k += 1) { const v = sine(f * k / sr) * Math.exp(-k / sr / 0.02) * 0.1 * p.spark; L[st + k] += v; R[st + k] += v; }
  }
  return applyEcho({ L: L.map((v, i) => v + tail.L[i]), R: R.map((v, i) => v + tail.R[i]) }, sr, 0.07, 0.25, 0.16, true);
}

export function splash(p, n, sr, r) {
  const dur = n / sr;
  const rawL = Float32Array.from({ length: n }, () => r.next() * 2 - 1), rawR = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const lpL = filterArray(rawL, sr, "bp", (t) => 500 + 1800 * Math.exp(-t / (dur * 0.35)), 0.9);
  const lpR = filterArray(rawR, sr, "bp", (t) => 520 + 1750 * Math.exp(-t / (dur * 0.35)), 0.9);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr, env = Math.min(1, t / 0.025) * Math.exp(-t / (dur * (0.22 + p.size * 0.2)));
    L[i] = lpL[i] * env * (0.6 + p.foam * 1.4); R[i] = lpR[i] * env * (0.6 + p.foam * 1.4);
  }
  const drops = Math.round(25 + p.drop * 90);
  for (let d = 0; d < drops; d += 1) {
    const st = Math.floor(r.next() * n * 0.75), f = 700 + r.next() * 2200, len = Math.min(n - st, 900);
    for (let k = 0; k < len; k += 1) { const v = sine(f * k / sr) * Math.exp(-k / sr / 0.003) * 0.14 * p.drop; L[st + k] += v; R[st + k] += v; }
  }
  return applyReverb({ L, R }, sr, 0.4, 0.3, 0.16);
}

export function shield(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const parts = [1, 1.47, 2.09, 2.83, 3.62];
  const phases = parts.map(() => 0);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    let v = 0;
    for (let k = 0; k < parts.length; k += 1) {
      phases[k] += TAU * p.metal * parts[k] / sr;
      v += Math.sin(phases[k]) * Math.pow(0.62, k) * Math.exp(-t / (p.tail * (1 - k * 0.12)));
    }
    const strike = (r.next() * 2 - 1) * Math.exp(-t / 0.006) * p.clang * 1.5;
    L[i] = v * 0.32 + strike; R[i] = v * 0.31 + strike * 0.95;
  }
  return applyReverb({ L, R }, sr, 0.45, 0.35, 0.2);
}
