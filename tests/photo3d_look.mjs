// Draws a model of the Photo to 3D page from any side, so that the tests can look at its texture.
import { LINEAR } from "../site/fill.mjs";

const { min, max, hypot, sin, cos, PI } = Math;

/** The model with its texture seen from a turn (degrees), flat lit or without light, as { width, height, rgba }. */
export function look({ positions: P, normals: N, uvs: UV, texture: T, index }, yaw, size = 320, { light: lit = true } = {}) {
  const a = (yaw * PI) / 180, co = cos(a), si = sin(a), rgba = new Uint8Array(size * size * 4), near = new Float32Array(size * size).fill(-1e9);
  for (let i = 0; i < size * size; i += 1) rgba.set([34, 40, 44, 255], i * 4);
  let wide = 0, top = 0;
  for (let i = 0; i < P.length; i += 3) { wide = max(wide, hypot(P[i], P[i + 2])); top = max(top, P[i + 1]); }
  const k = (size * 0.92) / max(top, wide * 2), at = (i) => [size / 2 + (P[i * 3] * co + P[i * 3 + 2] * si) * k, size * 0.96 - P[i * 3 + 1] * k, P[i * 3 + 2] * co - P[i * 3] * si];
  const screen = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  for (let t = 0; t < index.length; t += 3) {
    const ids = [index[t], index[t + 1], index[t + 2]], [p, q, r] = ids.map(at), area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    if (!area) continue;
    for (let y = max(0, min(p[1], q[1], r[1]) | 0); y <= min(size - 1, max(p[1], q[1], r[1])); y += 1) for (let x = max(0, min(p[0], q[0], r[0]) | 0); x <= min(size - 1, max(p[0], q[0], r[0])); x += 1) {
      const u = ((q[0] - x - 0.5) * (r[1] - y - 0.5) - (q[1] - y - 0.5) * (r[0] - x - 0.5)) / area, v = ((r[0] - x - 0.5) * (p[1] - y - 0.5) - (r[1] - y - 0.5) * (p[0] - x - 0.5)) / area, w = 1 - u - v;
      if (u < -0.01 || v < -0.01 || w < -0.01) continue;
      const i = y * size + x, deep = u * p[2] + v * q[2] + w * r[2];
      if (deep <= near[i]) continue;
      near[i] = deep;
      const mix = (from, c) => u * from[ids[0] * 3 + c] + v * from[ids[1] * 3 + c] + w * from[ids[2] * 3 + c];
      const facing = mix(N, 2) * co - mix(N, 0) * si, light = lit ? 0.55 + 0.45 * max(0, facing) + 0.15 * max(0, mix(N, 1)) : 1;
      const spot = (c, most) => min(most - 1, max(0, ((u * UV[ids[0] * 2 + c] + v * UV[ids[1] * 2 + c] + w * UV[ids[2] * 2 + c]) * most) | 0)), at = (spot(1, T.height) * T.width + spot(0, T.width)) * 4;
      for (let c = 0; c < 3; c += 1) rgba[i * 4 + c] = lit ? screen(min(1, LINEAR[T.data[at + c]] * light)) : T.data[at + c];
    }
  }
  return { width: size, height: size, rgba };
}
