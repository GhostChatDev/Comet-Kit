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
  if (marks.brow) { const [bx, by, half] = head.browAt(marks, bu); return { x: bx, y: by, half }; }
  // The head's own brow line, where it gives one; its tail is drawn a little further out.
  if (head.browAt) [x, y] = head.browAt(marks, bu);
  else {
    x = 0.047 + bu * 0.205;
    y = eye.y + 0.1 + 0.012 * marks.f.browHeight + 0.028 * max(0, 1 - abs(bu - 0.62) * 1.5) - 0.066 * max(0, bu - 0.65) - 0.01 * man + 0.01 * max(0, 1 - bu * 2);
  }
  x += 0.01 * bu * bu;
  // Full to the middle, then drawn out to a point.
  const half = (0.0142 + 0.0098 * man) * (1 - 0.86 * (max(0, bu - 0.38) / 0.62) ** 1.6) * (0.86 + 0.14 * min(1, bu / 0.12));
  return { x, y, half };
}

// Fine hairs over a soft solid brow: steep at the inner end, lying flat at the tail. The edge
// fades over some texels, so the cut-out line is smooth and not a saw.
function picture(colour, man) {
  const w = 512, h = 128, rgba = new Uint8Array(w * h * 4), tone = new Float32Array(w * h), r = random(27);
  const ragged = wave(57, 3), wide = wave(9, 5);
  // How long hairs lighten or darken what is under them.
  for (let n = 0; n < 900; n += 1) {
    const u = 0.0 + r() * 0.98, angle = (1 - min(1, u * 1.35)) ** 1.2 * 1.05 + 0.06, by = (r() - 0.5) * 0.5;
    let px = u * w, py = h * r();
    const len = 26 + 30 * r();
    for (let k = 0; k < len; k += 1) {
      px += cos(angle); py -= sin(angle) - (k / len) * 0.3;
      const i = floor(px), j = floor(py);
      if (i >= 0 && i < w && j >= 0 && j < h) tone[j * w + i] = tone[j * w + i] * 0.4 + by * sin((k / len) * PI);
    }
  }
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const u = (x + 0.5) / w, s = ((y + 0.5) / h) * 2 - 1, at = y * w + x;
    const rim = 0.8 + (ragged(u * 1.0 + (s > 0 ? 0.3 : 0)) - 0.5) * (man ? 0.1 : 0.07);
    const start = 0.03 + 0.03 * s * s + 0.012 * wide((y / h) * 0.5);
    const a = min((rim - abs(s)) * 6, (u - start) * 60, (0.985 - u) * 40) + 0.5;
    const k = 1 + 0.55 * tone[at] + 0.12 * (wide(u) - 0.5) + 0.1 * abs(s);
    rgba.set([...colour.map((v) => max(0, min(255, v * k))), max(0, min(255, a * 255))], at * 4);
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
  return { map: picture(colour, marks.man).map, rough: 0.9, shine: 0.006 };
}

/** Fine curled lashes along each upper lid: short at the nose, long and swept out at the outer end. */
export function lashes(F, out, { detail = 1 }) {
  const marks = F.field.marks, { eye } = marks, mesh = out.lash, r = random(33), n = detail > 0.6 ? 30 : 12;
  for (const side of [1, -1]) for (let i = 0; i < n; i += 1) {
    const u = -0.45 + (1.5 * (i + 0.5)) / n, [hi] = eyeEdge(marks, max(-1, min(1, u)));
    const x = eye.x + u * eye.w, y = hi + 0.0045, z = max(frontZ(F, side * x, y, 0), eye.z + 0.02);
    const len = (0.009 + 0.017 * max(0, u + 0.1) ** 1.5) * (0.8 + 0.4 * r()), out1 = 0.15 + 0.75 * max(0, u) + 0.12 * (r() - 0.5), wide = detail > 0.6 ? 0.0021 : 0.0036;
    const pts = [[x, y, z - 0.002], [x + len * out1 * 0.5, y + len * 0.12, z + len * 0.55], [x + len * out1, y + len * 0.55, z + len * 0.7]];
    const rows = pts.map((p, k) => [-1, 1].map((e) => F.world([side * (p[0] + e * wide * (1 - k * 0.42)), p[1] - e * wide * 0.35 * (1 - k * 0.4), p[2]])));
    mesh.grid(rows, (a, k) => [k / 2, a], () => [0, 0.4, 1]);
  }
}
