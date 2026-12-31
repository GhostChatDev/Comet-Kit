// Brows as thin cards on the skin with about 120 drawn hairs, and lashes for the upper lids.
import * as head from "./body-head.js";
const { eyeEdge } = head;
import { random } from "./hair-flow.js";
import { wave, mixed } from "./hair-picture.js";

const { min, max, abs, sin, cos, PI, hypot, floor } = Math;

/** The skin in front of (x, y), pushed `lift` further out: the first hit coming from the front. */
export function frontZ(F, x, y, lift = 0) {
  let z = 0.62;
  while (z > -0.1 && F.dist([x, y, z]) > lift) z -= 0.008;
  let lo = z, hi = z + 0.008;
  for (let i = 0; i < 9; i += 1) { const m = (lo + hi) / 2; if (F.dist([x, y, m]) > lift) hi = m; else lo = m; }
  return hi;
}

/** The brow's middle line and half height at bu: 0 at the nose, 1 at the tail. */
export function browLine(marks, bu) {
  const { eye, man } = marks;
  let x, y;
  // The head's own brow line, where it gives one; its tail is drawn a little further out.
  if (head.browAt) [x, y] = head.browAt(marks, bu);
  else {
    x = 0.047 + bu * 0.205;
    y = eye.y + 0.1 + 0.012 * marks.f.browHeight + 0.028 * max(0, 1 - abs(bu - 0.62) * 1.5) - 0.066 * max(0, bu - 0.65) - 0.01 * man + 0.01 * max(0, 1 - bu * 2);
  }
  x += 0.01 * bu * bu;
  const half = (0.0145 + 0.0085 * man) * (1 - 0.72 * max(0, bu - 0.45) / 0.55) * (bu < 0.05 ? 0.85 : 1);
  return { x, y, half };
}

// 120 hairs, steep at the inner end and lying flat at the tail, over a soft solid middle.
function picture(colour, man) {
  const w = 256, h = 64, rgba = new Uint8Array(w * h * 4), r = random(27);
  const ragged = wave(57, 2), dark = colour.map((v) => v * 0.78), light = colour.map((v) => min(255, v * 1.28 + 8));
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const u = (x + 0.5) / w, s = ((y + 0.5) / h) * 2 - 1;
    const solid = abs(s) < 0.56 + (ragged(u + (s > 0 ? 0.3 : 0)) - 0.5) * (man ? 0.2 : 0.14) && u > 0.02 + 0.05 * ragged(y / h) && u < 0.96;
    rgba.set([colour[0], colour[1], colour[2], solid ? 255 : 0], (y * w + x) * 4);
  }
  for (let n = 0; n < 190; n += 1) {
    const u = 0.015 + 0.93 * r() ** 1.05, angle = (1 - min(1, u * 1.5)) * 1.1 + 0.05;
    let px = u * w, py = h * (0.5 + (r() - 0.5) * 0.85);
    const len = 14 + 14 * r(), t = r(), col = t < 0.5 ? mixed(dark, colour, t * 2) : mixed(colour, light, t * 2 - 1);
    for (let k = 0; k < len; k += 1) {
      px += cos(angle) * 1.1; py -= sin(angle) * 1.0 - (k / len) * 0.35;
      const i = floor(px), j = floor(py);
      for (let dj = 0; dj < 2; dj += 1) if (i >= 0 && i < w && j + dj >= 0 && j + dj < h) {
        const a = k > len * 0.75 ? 190 : 255, at = (j + dj) * w + i;
        rgba.set([col[0], col[1], col[2], max(rgba[at * 4 + 3], a)], at * 4);
      }
    }
  }
  return { map: { w, h, rgba } };
}

export function brows(F, out, { colour, detail = 1 }) {
  const marks = F.field.marks, mesh = out.brow, along = detail > 0.6 ? 16 : 8, across = detail > 0.6 ? 4 : 2;
  for (const side of [1, -1]) {
    const rows = Array.from({ length: along + 1 }, (_, j) => Array.from({ length: across + 1 }, (_, i) => {
      const { x, y, half } = browLine(marks, j / along), v = y + half * 1.25 * (1 - (2 * i) / across);
      return F.world([x * side, v, frontZ(F, x * side, v, 0.0055)]);
    }));
    mesh.grid(rows, (i, j) => [j / along, i / across], () => [0, 0, 1]);
  }
  return { map: picture(colour, marks.man).map };
}

/** Fourteen curled lashes on each upper lid, longest at the outer end. */
export function lashes(F, out, { detail = 1 }) {
  const marks = F.field.marks, { eye } = marks, mesh = out.lash, r = random(33), n = detail > 0.6 ? 14 : 8;
  for (const side of [1, -1]) for (let i = 0; i < n; i += 1) {
    const u = 0.02 + (1.02 * (i + 0.5)) / n, [hi] = eyeEdge(marks, min(1, u));
    const x = eye.x + u * eye.w, y = hi + 0.0045, z = max(frontZ(F, side * x, y, 0), eye.z + 0.02);
    const len = (0.012 + 0.018 * max(0, u - 0.1)) * (0.85 + 0.3 * r()), out1 = 0.45 + 0.6 * max(0, u - 0.35), wide = 0.0036;
    const pts = [[x, y, z - 0.002], [x + len * out1 * 0.5, y + len * 0.12, z + len * 0.55], [x + len * out1, y + len * 0.55, z + len * 0.7]];
    const rows = pts.map((p, k) => [-1, 1].map((e) => F.world([side * (p[0] + e * wide * (1 - k * 0.42)), p[1] - e * wide * 0.35 * (1 - k * 0.4), p[2]])));
    mesh.grid(rows, (a, k) => [k / 2, a], () => [0, 0.4, 1]);
  }
}
