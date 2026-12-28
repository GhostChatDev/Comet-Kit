// Oscillators, envelopes, filters, pitch slides and plucked strings.

export const TAU = Math.PI * 2;

/** PolyBLEP correction for square and saw waves. */
function polyBlep(t, dt) {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
}

export function sine(phase) { return Math.sin(TAU * phase); }

export function square(phase, duty = 0.5, dt = 0) {
  const p = phase - Math.floor(phase);
  let v = p < duty ? 1 : -1;
  if (dt > 0 && dt < 0.5) {
    v += polyBlep(p, dt);
    v -= polyBlep((p + 1 - duty) % 1, dt);
  }
  return v;
}

export function saw(phase, dt = 0) {
  const p = phase - Math.floor(phase);
  let v = 2 * p - 1;
  if (dt > 0 && dt < 0.5) v -= polyBlep(p, dt);
  return v;
}

/** Frequency at time t (seconds) sliding from f0 to f1 over slideTime seconds. */
export function pitchAt(f0, f1, t, slideTime, mode = "exp") {
  const u = slideTime > 0 ? Math.min(1, Math.max(0, t / slideTime)) : 1;
  if (mode === "lin") return f0 + (f1 - f0) * u;
  return f0 * Math.pow(f1 / Math.max(f0, 1e-6), u);
}

/** ADSR envelope value at time t for a note of duration dur seconds. */
export function adsr(t, dur, { attack = 0.01, decay = 0.1, sustain = 0.7, release = 0.1 } = {}) {
  if (t < 0 || t >= dur) return 0;
  if (t < attack) return attack > 0 ? t / attack : 1;
  if (t < attack + decay) {
    const u = (t - attack) / Math.max(decay, 1e-6);
    return 1 - (1 - sustain) * u;
  }
  const relStart = Math.max(attack + decay, dur - release);
  if (t < relStart) return sustain;
  const u = (t - relStart) / Math.max(dur - relStart, 1e-6);
  return Math.max(0, sustain * (1 - u));
}

/** One-shot exponential decay envelope (value at t=0 is 1). */
export function decayEnv(t, tau) { return Math.exp(-Math.max(0, t) / Math.max(tau, 1e-5)); }

/** RBJ biquad filter with time-varying cutoff support. */
export class Biquad {
  constructor(sr = 44100) { this.sr = sr; this.reset(); this.set("lp", 2000, 0.707); }

  reset() { this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0; }

  set(type, cutoff, q = 0.707) {
    const sr = this.sr;
    const fc = Math.min(Math.max(cutoff, 15), sr * 0.45);
    const Q = Math.max(q, 0.5);
    const w = TAU * fc / sr, cw = Math.cos(w), sw = Math.sin(w), alpha = sw / (2 * Q);
    let b0, b1, b2;
    if (type === "hp") { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; }
    else if (type === "bp") { b0 = alpha; b1 = 0; b2 = -alpha; }
    else { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; }
    const a0 = 1 + alpha, a1 = -2 * cw, a2 = 1 - alpha;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = a1 / a0; this.a2 = a2 / a0;
  }

  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return Number.isFinite(y) ? y : 0;
  }
}

/** Filter an array with a fixed or per-sample cutoff function fcAt(t, i). */
export function filterArray(src, sr, type, fcOrFn, q = 0.707) {
  const out = new Float32Array(src.length);
  const f = new Biquad(sr);
  f.set(type, typeof fcOrFn === "number" ? fcOrFn : fcOrFn(0, 0), q);
  for (let i = 0; i < src.length; i += 1) {
    if (typeof fcOrFn === "function") f.set(type, fcOrFn(i / sr, i), q);
    out[i] = f.process(src[i]);
  }
  return out;
}

/** Karplus-Strong plucked string buffer. */
export function pluck(freq, dur, sr, r, damping = 0.996) {
  const n = Math.max(1, Math.round(dur * sr));
  const period = Math.max(2, Math.round(sr / Math.max(freq, 20)));
  const line = new Float32Array(period);
  for (let i = 0; i < period; i += 1) line[i] = r.next() * 2 - 1;
  const out = new Float32Array(n);
  let idx = 0;
  for (let i = 0; i < n; i += 1) {
    const cur = line[idx], nxt = line[(idx + 1) % period];
    out[i] = cur;
    line[idx] = (cur + nxt) * 0.5 * damping;
    idx = (idx + 1) % period;
  }
  return out;
}
