// Movement, magic, mechanical and weather SFX: jump, magic, door, rain, wind, thunder.
import { TAU, sine, square, saw, pitchAt, filterArray, Biquad } from "./dsp.mjs";
import { applyEcho, applyReverb } from "./fx.mjs";

export function jump(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const noise = filterArray(Float32Array.from({ length: n }, () => r.next() * 2 - 1), sr, "hp", 1200, 0.7);
  let ph = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const slideT = n / sr * 0.7;
    const f = pitchAt(p.pitch, p.pitch * p.slide, t, slideT) * (1 + p.spring * 0.18 * Math.sin(TAU * 28 * t) * Math.exp(-t / 0.2));
    ph += TAU * f / sr;
    const tone = sine(ph / TAU) * 0.75 + square(ph / TAU, 0.5) * 0.2;
    const env = Math.exp(-t / (n / sr * 0.42));
    L[i] = tone * env * 0.85 + noise[i] * 0.06 * Math.exp(-t / 0.06);
    R[i] = L[i] * 0.96;
  }
  return applyReverb({ L, R }, sr, 0.3, 0.25, 0.12);
}

export function magic(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const noise = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const whoosh = filterArray(noise, sr, "bp", (t) => 300 + 3400 * (0.5 - 0.5 * Math.cos(Math.PI * t / (n / sr))) + p.whoosh * 900, 4 + p.whoosh * 4);
  const steps = 3 + Math.round(p.sparkle * 10);
  const scale = [1, 1.2, 1.25, 1.5, 1.667, 1.875, 2, 2.4, 2.5, 3];
  const hits = Array.from({ length: steps }, (_, k) => {
    const tHit = (n / sr) * (0.08 + 0.62 * (k / Math.max(1, steps - 1))) + r.range(-0.012, 0.012);
    const f = p.tone * scale[(k + Math.floor(r.next() * 3)) % scale.length] * (r.next() < p.sparkle * 0.4 ? 2 : 1);
    return { tHit, f, pan: r.range(-0.7, 0.7) };
  });
  for (const h of hits) {
    const start = Math.max(0, Math.floor(h.tHit * sr)), panG = (h.pan + 1) * 0.7854;
    for (let i = start; i < n; i += 1) {
      const dt = (i - start) / sr, a = Math.exp(-dt / 0.16);
      const bell = (sine(h.f * dt) + 0.4 * sine(h.f * 2.76 * dt) * Math.exp(-dt / 0.05)) * a * 0.4;
      L[i] += bell * Math.cos(panG); R[i] += bell * Math.sin(panG);
    }
  }
  for (let i = 0; i < n; i += 1) {
    const t = i / sr, wEnv = Math.sin(Math.PI * Math.min(1, t / (n / sr))) * p.whoosh * 1.6;
    L[i] += whoosh[i] * wEnv; R[i] += whoosh[i] * wEnv * 1.05;
  }
  return applyReverb(applyEcho({ L, R }, sr, 0.11, 0.35, 0.2 + p.sparkle * 0.15, true), sr, 0.7, 0.5, 0.28);
}

export function door(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const heavy = p.weight === "heavy";
  const noise = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const body = filterArray(noise, sr, "bp", heavy ? 180 : 380, 2.2);
  const scrape = filterArray(noise, sr, "bp", (t) => 700 + 500 * Math.sin(TAU * 3.5 * t) + p.creak * 600, 7 + p.creak * 8);
  const closeStart = (n / sr) * 0.68;
  let ph = 0, slip = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const openEnv = Math.sin(Math.PI * Math.min(1, t / closeStart)) ** 1.5;
    slip = slip * 0.88 + r.next() * 0.12;
    ph += TAU * (p.weight === "heavy" ? 420 : 680) * (1 + 0.14 * Math.sin(TAU * 6.2 * t) + 0.08 * slip * 6) / sr;
    const creakTone = (saw(ph / TAU) * 0.45 + sine(ph / TAU) * 0.5) * (0.5 + 0.5 * Math.sin(TAU * 17 * t + slip * 20));
    const dt = t - closeStart;
    const slam = dt >= 0
      ? (sine((heavy ? 58 : 95) * dt) * Math.exp(-dt / (heavy ? 0.11 : 0.065)) + body[i] * Math.exp(-dt / 0.045) * 2.5) * (0.35 + p.close * 1.1)
      : 0;
    L[i] = (creakTone * p.creak * 0.8 + scrape[i] * openEnv * (0.25 + p.creak * 1.2)) * openEnv + slam;
    R[i] = L[i] * 0.98;
  }
  return applyReverb({ L, R }, sr, 0.55, 0.4, 0.22);
}

export function rain(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const hiss = filterArray(Float32Array.from({ length: n }, () => r.next() * 2 - 1), sr, "bp", 2400 + p.intensity * 1800, 0.7);
  for (let i = 0; i < n; i += 1) L[i] = R[i] = hiss[i] * (0.18 + p.intensity * 0.32) * (1 - p.drop * 0.55);
  const drops = Math.floor((n / sr) * (35 + p.intensity * 220) * (0.3 + p.drop));
  for (let d = 0; d < drops; d += 1) {
    const start = Math.floor(r.next() * (n - 2000)), f = 900 + r.next() * 4200, pan = r.range(-1, 1) * Math.PI * 0.25 + Math.PI * 0.25;
    const len = Math.min(n - start, Math.round(sr * (0.004 + r.next() * 0.012)));
    const amp = (0.12 + p.drop * 0.55) * (0.5 + r.next() * 0.5);
    for (let k = 0; k < len; k += 1) {
      const t = k / sr, v = Math.sin(TAU * f * t * (1 + t * 35)) * Math.exp(-t / 0.0035) * amp;
      L[start + k] += v * Math.cos(pan); R[start + k] += v * Math.sin(pan);
    }
  }
  return applyReverb({ L, R }, sr, 0.6, 0.45, 0.2);
}

export function wind(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const nL = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const nR = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const dur = n / sr;
  const lpL = filterArray(nL, sr, "lp", (t) => 180 + p.strength * 650 + (150 + p.strength * 500) * (0.5 + 0.5 * Math.sin(TAU * (0.25 + p.strength * 0.6) * t)), 0.8);
  const lpR = filterArray(nR, sr, "lp", (t) => 180 + p.strength * 650 + (150 + p.strength * 500) * (0.5 + 0.5 * Math.cos(TAU * (0.22 + p.strength * 0.55) * t)), 0.8);
  const wL = filterArray(nL, sr, "bp", (t) => 420 + p.whistle * 700 + 260 * Math.sin(TAU * (0.3 + p.strength * 0.5) * t), 2 + p.whistle * 16);
  const wR = filterArray(nR, sr, "bp", (t) => 430 + p.whistle * 700 + 250 * Math.cos(TAU * (0.27 + p.strength * 0.5) * t), 2 + p.whistle * 16);
  for (let i = 0; i < n; i += 1) {
    const gust = 0.65 + 0.35 * Math.sin(TAU * (0.3 + p.strength * 0.4) * (i / sr) + 1);
    L[i] = (lpL[i] * 3.2 + wL[i] * p.whistle * 6) * (0.4 + p.strength * 1.2) * gust;
    R[i] = (lpR[i] * 3.2 + wR[i] * p.whistle * 6) * (0.4 + p.strength * 1.2) * gust;
  }
  return { L, R };
}

export function thunder(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const nL = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const nR = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const bodyL = filterArray(nL, sr, "lp", (t) => 900 * Math.exp(-t / (p.length * 0.2)) + 45, 1.3);
  const bodyR = filterArray(nR, sr, "lp", (t) => 900 * Math.exp(-t / (p.length * 0.2)) + 45, 1.3);
  const rollL = filterArray(nL, sr, "bp", 110 + p.rumble * 90, 1.1);
  const rollR = filterArray(nR, sr, "bp", 110 + p.rumble * 90, 1.1);
  let sL = 0, sR = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    sL = sL * 0.996 + nL[i] * 0.08; sR = sR * 0.996 + nR[i] * 0.08;
    const mod = 0.55 + 0.45 * Math.sin(TAU * (1.3 + p.rumble * 1.8) * t + sL * 18) * Math.cos(TAU * 0.7 * t);
    const crack = Math.exp(-t / (0.012 + p.crack * 0.04)) * p.crack * 3.5;
    const decay = Math.exp(-t / (p.length * 0.34));
    L[i] = nL[i] * crack + bodyL[i] * decay * 3.4 + rollL[i] * mod * p.rumble * decay * 5 + sL * decay * 8;
    R[i] = nR[i] * crack + bodyR[i] * decay * 3.4 + rollR[i] * mod * p.rumble * decay * 5 + sR * decay * 8;
  }
  return applyReverb({ L, R }, sr, 0.9, 0.65, 0.35);
}
