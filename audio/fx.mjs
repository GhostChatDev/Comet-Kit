// Echo, reverb, stereo placement, soft limiter and 16-bit PCM WAV encoding.

export function applyPan(mono, pan = 0) {
  const p = (Math.min(1, Math.max(-1, pan)) + 1) * Math.PI * 0.25;
  const n = mono.length, L = new Float32Array(n), R = new Float32Array(n);
  const gl = Math.cos(p) * 1.41421356, gr = Math.sin(p) * 1.41421356;
  for (let i = 0; i < n; i += 1) { L[i] = mono[i] * gl; R[i] = mono[i] * gr; }
  return { L, R };
}

export const echo = applyEcho;

/** Clean in-place stereo feedback delay. */
export function applyEcho({ L, R }, sr, time = 0.12, feedback = 0.3, mix = 0.2, pingpong = true) {
  const dL = Math.max(1, Math.round(time * sr));
  const dR = Math.max(1, Math.round(time * sr * (pingpong ? 1.33 : 1)));
  const bufL = new Float32Array(dL), bufR = new Float32Array(dR);
  let pL = 0, pR = 0, prevL = 0, prevR = 0;
  const fb = Math.min(0.85, Math.max(0, feedback)), m = Math.min(1, Math.max(0, mix));
  for (let i = 0; i < L.length; i += 1) {
    const inL = L[i], inR = R[i];
    const outL = bufL[pL], outR = bufR[pR];
    // Simple lowpass in the delay loop keeps echoes warm.
    prevL = outL * 0.5 + prevL * 0.5; prevR = outR * 0.5 + prevR * 0.5;
    bufL[pL] = inL + prevR * fb;
    bufR[pR] = inR + prevL * fb;
    L[i] = inL + outL * m;
    R[i] = inR + outR * m;
    if (++pL >= dL) pL = 0;
    if (++pR >= dR) pR = 0;
  }
  return { L, R };
}

/** Schroeder stereo reverb: 4 parallel combs + 2 series allpasses per channel. */
export function applyReverb({ L, R }, sr, size = 0.5, decay = 0.4, mix = 0.25) {
  const room = 0.3 + 0.65 * size;
  const spread = 23;
  const combMs = [29.7, 37.1, 41.1, 43.7], apMs = [5.0, 1.7];
  const side = (src, off) => {
    const combLen = (ms, extra) => Math.max(4, Math.round(ms * 0.001 * sr + extra));
    const combs = combMs.map((ms, k) => ({ buf: new Float32Array(combLen(ms, k * off)), len: combLen(ms, k * off), p: 0, store: 0 }));
    const aps = apMs.map((ms, k) => ({ buf: new Float32Array(combLen(ms, k * 7)), len: combLen(ms, k * 7), p: 0 }));
    const out = new Float32Array(src.length);
    const fb = Math.min(0.96, Math.max(0.5, room + decay * 0.3));
    for (let i = 0; i < src.length; i += 1) {
      const x = src[i] * 0.25;
      let acc = 0;
      for (const c of combs) {
        const y = c.buf[c.p];
        c.store = y * 0.7 + c.store * 0.3;
        c.buf[c.p] = x + c.store * fb;
        if (++c.p >= c.len) c.p = 0;
        acc += y;
      }
      for (const a of aps) {
        const b = a.buf[a.p];
        const y = -acc + b;
        a.buf[a.p] = acc + b * 0.5;
        if (++a.p >= a.len) a.p = 0;
        acc = y;
      }
      out[i] = acc;
    }
    return out;
  };
  const wL = side(L, 0), wR = side(R, spread);
  const m = Math.min(1, Math.max(0, mix));
  for (let i = 0; i < L.length; i += 1) { L[i] = L[i] * (1 - m * 0.4) + wL[i] * m; R[i] = R[i] * (1 - m * 0.4) + wR[i] * m; }
  return { L, R };
}

/** Mix a mono signal into stereo with width (0 = mono, 1 = wide). */
export function stereoMix(mono, sr, pan = 0, width = 0.3) {
  const base = applyPan(mono, pan);
  const haas = Math.round(0.0008 * sr);
  for (let i = 0; i < mono.length; i += 1) {
    const side = (mono[i] - (i >= haas ? mono[i - haas] : 0)) * 0.5 * width;
    base.L[i] -= side;
    base.R[i] += side;
  }
  return base;
}

/** Soft limiter via tanh and peak normalise to target (0.85 = -1.4 dBFS). */
export function softLimit({ L, R }, target = 0.85) {
  let peak = 0;
  for (let i = 0; i < L.length; i += 1) {
    L[i] = Math.tanh(L[i] * 1.2) / Math.tanh(1.2);
    R[i] = Math.tanh(R[i] * 1.2) / Math.tanh(1.2);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  if (peak > 1e-9) {
    const g = target / peak;
    for (let i = 0; i < L.length; i += 1) { L[i] *= g; R[i] *= g; }
  }
  return { L, R };
}

/** Force exact zero at sample 0 and sample N-1 with tiny cosine fades (3 ms). */
export function zeroEnds({ L, R }, sr, fadeSec = 0.04) {
  const n = L.length;
  const fIn = Math.min(n >> 2, Math.max(4, Math.round(0.008 * sr)));
  const fOut = Math.min(n >> 1, Math.max(8, Math.round(fadeSec * sr)));
  for (let i = 0; i < fIn && i < n; i += 1) {
    const w = 0.5 - 0.5 * Math.cos(Math.PI * i / fIn);
    L[i] *= w; R[i] *= w;
  }
  for (let k = 0; k < fOut && k < n; k += 1) {
    const w = 0.5 - 0.5 * Math.cos(Math.PI * k / fOut);
    L[n - 1 - k] *= w; R[n - 1 - k] *= w;
  }
  L[0] = 0; R[0] = 0;
  if (n > 1) { L[n - 1] = 0; R[n - 1] = 0; }
  return { L, R };
}

/** Encode stereo (or mono) float channels to 16-bit PCM RIFF WAV bytes. */
export function toWav({ L, R }, sr = 44100) {
  const n = L.length, channels = 2, bytesPerSample = 2, blockAlign = channels * bytesPerSample;
  const out = new Uint8Array(44 + n * blockAlign);
  const dv = new DataView(out.buffer);
  const str = (off, s) => { for (let i = 0; i < s.length; i += 1) out[off + i] = s.charCodeAt(i); };
  str(0, "RIFF"); dv.setUint32(4, 36 + n * blockAlign, true); str(8, "WAVE");
  str(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, channels, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * blockAlign, true);
  dv.setUint16(32, blockAlign, true); dv.setUint16(34, 16, true);
  str(36, "data"); dv.setUint32(40, n * blockAlign, true);
  let o = 44;
  for (let i = 0; i < n; i += 1) {
    for (const v of [L[i], R[i]]) {
      const s = Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
      dv.setInt16(o, Math.round(s * 32767), true);
      o += 2;
    }
  }
  return out;
}
