// Impact and metallic SFX: sword, gun, coin, footstep, explosion, button.
import { TAU, sine, square, pitchAt, filterArray, Biquad } from "./dsp.mjs";
import { applyEcho, applyReverb } from "./fx.mjs";

const env = (i, sr, tau) => Math.exp(-(i / sr) / tau);

export function sword(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const base = { light: 980, medium: 640, heavy: 420 }[p.weight];
  const ratios = p.material === "rusty" ? [1, 2.41, 3.87, 5.1, 6.7] : p.material === "magic" ? [1, 3.01, 4.97, 6.4, 8.2] : [1, 2.71, 4.13, 5.9, 7.3];
  const damp = p.material === "rusty" ? 0.45 : 1;
  const tau = (0.06 + p.ring * 0.55) * (p.weight === "heavy" ? 1.3 : 1) * damp;
  const swT = 0.24 / p.swing;
  const noise = filterArray(Float32Array.from({ length: n }, () => r.next() * 2 - 1), sr, "bp", (t) => 400 + 1800 * Math.min(1, t / swT), 1.4);
  const phases = new Float32Array(ratios.length);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const swEnv = Math.sin(Math.PI * Math.min(1, t / (swT * 1.4)));
    const ringEnv = t < swT * 0.3 ? 0.25 : Math.exp(-(t - swT * 0.3) / tau);
    let mL = 0, mR = 0;
    for (let k = 0; k < ratios.length; k += 1) {
      phases[k] += TAU * base * ratios[k] / sr;
      const amp = Math.pow(0.6, k) * (p.material === "magic" ? 1.2 : 0.8);
      mL += Math.sin(phases[k]) * amp * ringEnv;
      mR += Math.sin(phases[k] * 1.003) * amp * ringEnv;
    }
    L[i] = noise[i] * swEnv * swEnv * (0.6 + p.swing) + mL * 0.28 * (1 - p.ring * 0.3 + 0.3);
    R[i] = noise[i] * swEnv * swEnv * (0.6 + p.swing) + mR * 0.28;
  }
  return applyReverb({ L, R }, sr, 0.4, 0.35, 0.08 + p.ring * 0.18);
}

export function gun(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const ph = { v: 0 };
  const tailNoise = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const bp = new Biquad(sr);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    bp.set("lp", 3200 * Math.exp(-t / (p.decay * 0.7)) + 120, 0.9);
    ph.v += TAU * pitchAt(160 + p.power * 160, 36, t, 0.14) / sr;
    const snap = Math.exp(-t / (0.004 + p.punch * 0.02)) * (0.5 + p.punch);
    const boom = Math.sin(ph.v) * Math.exp(-t / (0.05 + p.decay * 0.25)) * (0.5 + p.power * 0.6);
    const tail = bp.process(tailNoise[i]) * Math.exp(-t / Math.max(0.03, p.decay)) * 1.4;
    L[i] = (t < 0.03 ? (r.next() * 2 - 1) * snap * 1.5 : 0) + boom + tail;
    R[i] = L[i] * 0.92;
  }
  return applyEcho({ L, R }, sr, 0.085, 0.42, p.echo * 0.55, true);
}

export function coin(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const f1 = 987.77 * p.pitch, f2 = 1318.51 * p.pitch;
  const tau = p.ring * 0.38;
  let jitter = 1;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const f = t < 0.055 ? f1 : f2;
    jitter = 1 - 0.0004 * r.next();
    const bell = sine(f * jitter * t) + 0.45 * p.sparkle * sine(f * 2.76 * t) + 0.25 * p.sparkle * sine(f * 5.4 * t) * env(i, sr, tau * 0.5);
    const a = bell * env(i, sr, t < 0.055 ? tau * 1.5 : tau) * (t < 0.004 ? t / 0.004 : 1);
    L[i] = a * (1 - p.sparkle * 0.15);
    R[i] = a * (1 + p.sparkle * 0.1) * 0.95;
  }
  return applyReverb({ L, R }, sr, 0.3, 0.3, 0.08 + p.sparkle * 0.12);
}

export function footstep(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const cfg = {
    grass: { f: 2100, q: 0.9, type: "bp", ring: 0, knock: 0, dur: 0.09 },
    stone: { f: 1150, q: 1.4, type: "bp", ring: 0, knock: 0.2, dur: 0.05 },
    wood: { f: 420, q: 3.0, type: "bp", ring: 320, knock: 0.4, dur: 0.06 },
    metal: { f: 1400, q: 4.0, type: "bp", ring: 640, knock: 0.25, dur: 0.12 },
  }[p.surface];
  const raw = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const noise = filterArray(raw, sr, cfg.type, cfg.f, cfg.q);
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const thud = sine((95 + p.weight * 65) * t) * Math.exp(-t / (0.02 + p.weight * 0.025));
    const nEnv = Math.exp(-t / cfg.dur) * (0.4 + p.grit * 1.1);
    const ring = cfg.ring ? (sine(cfg.ring * t) * 0.4 + sine(cfg.ring * 2.37 * t) * 0.25) * Math.exp(-t / (cfg.dur * 1.4)) * (p.surface === "metal" ? 0.9 : 0.45) : 0;
    const crackle = p.grit > 0 && r.next() < p.grit * 0.08 ? (r.next() * 2 - 1) * 0.6 * Math.exp(-t / 0.06) : 0;
    const s = thud * (0.7 + p.weight) + noise[i] * nEnv * 2.2 + ring + crackle;
    L[i] = s * 1.0; R[i] = s * 0.96;
  }
  return { L, R };
}

export function explosion(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const noise = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
  const pink = filterArray(noise, sr, "lp", (t) => 1400 * Math.exp(-t / (p.length * 0.28)) + 70, 1.1);
  const bp = new Biquad(sr);
  let ph = 0, smooth = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    bp.set("bp", 180 + p.rumble * 420, 1.5);
    smooth = smooth * 0.992 + r.next() * 0.016;
    const swell = 0.7 + 0.5 * Math.sin(TAU * (0.8 + p.rumble * 1.7) * t + smooth * 8);
    ph += TAU * pitchAt(75 + p.size * 55, 25, t, p.length * 0.4) / sr;
    const sub = Math.sin(ph) * Math.exp(-t / (p.length * 0.22 * (0.6 + p.size))) * (0.6 + p.size);
    const body = pink[i] * Math.exp(-t / (p.length * 0.3)) * 3.2;
    const roll = bp.process(noise[i]) * swell * Math.exp(-t / (p.length * 0.4)) * p.rumble * 2.4;
    L[i] = sub + body + roll * 1.1;
    R[i] = sub + body * 0.95 + roll * 1.2;
  }
  return applyReverb({ L, R }, sr, 0.8, 0.6, 0.25);
}

export function button(p, n, sr, r) {
  const L = new Float32Array(n), R = new Float32Array(n);
  const clickN = Math.min(n, Math.round((0.002 + p.click * 0.008) * sr));
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const blip = square(p.pitch * t, 0.5, p.pitch / sr) * 0.25 + sine(p.pitch * t) * 0.75;
    const envB = Math.exp(-t / (p.length * 0.24));
    const click = i < clickN ? (r.next() * 2 - 1) * p.click * 0.7 * Math.exp(-t / 0.004) : 0;
    L[i] = blip * envB * 0.7 + click;
    R[i] = L[i];
  }
  return { L, R };
}
