// Brows as thin cards on the skin with about 120 drawn hairs, and lashes for the upper lids.
import * as head from "./body-head.js";
const { eyeEdge } = head;
import { random } from "./hair-flow.js";
import { wave } from "./hair-picture.js";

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

// The brow is its hairs: they stand up at the nose, lean out along the bone and lie flat at the tail;
// those above the ridge bend down to it, those below bend up. Only its heart is closed, and the
// skin shows between the hairs of its rim. A soft shade in the skin (browShade) carries it.
function picture(colour, man) {
  const w = 768, h = 192, rgba = new Uint8Array(w * h * 4), alpha = new Float32Array(w * h), tone = new Float32Array(w * h).fill(0.74), r = random(27);
  const wide = wave(9, 5), rough = wave(83, 3);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const u = (x + 0.5) / w, s = abs(((y + 0.5) / h) * 2 - 1), heart = (man ? 0.52 : 0.5) + 0.2 * (rough(u) - 0.5);
    alpha[y * w + x] = min(1, max(0, 0.5 + min((heart - s) * 9, (u - 0.085 - 0.05 * wide(s * 0.4)) * 40, (0.9 - u) * 26)));
  }
  const count = man ? 640 : 460;
  for (let n = 0; n < count; n += 1) {
    const u = 0.012 + 0.95 * ((n + r()) / count) ** 1.05, s = (r() * 2 - 1) * (u < 0.1 ? 0.62 + 2 * u : 0.8) * (u > 0.9 ? 0.6 : 1);
    const stand = (1 - min(1, u / 0.42)) ** 1.1, lean = s > 0 ? 0.1 + 1.15 * stand + 0.32 * (1 - u) * s : 0.1 + 0.9 * stand - 0.34 * (1 - stand) * -s;
    const angle = lean + (r() - 0.5) * 0.3, len = (34 + 34 * r()) * (1 - 0.35 * stand), k0 = 0.8 + 0.55 * r(), thick = (man ? 1.75 : 1.45) + 0.7 * r();
    let px = u * w, py = (h / 2) * (1 + s * 0.86);
    for (let k = 0; k < len; k += 0.7) {
      const q = k / len, a = angle * (1 - 0.6 * q), half = thick * (1 - 0.75 * q ** 1.6);
      px += cos(a) * 0.7; py -= sin(a) * 0.7;
      for (let j = floor(py - half - 1); j <= py + half + 1; j += 1) for (let i = floor(px - half - 1); i <= px + half + 1; i += 1) {
        if (i < 1 || j < 1 || i >= w - 1 || j >= h - 1) continue;
        const d = hypot(i + 0.5 - px, j + 0.5 - py), on = min(1, max(0, half - d + 0.6)), at = j * w + i;
        if (on <= 0) continue;
        alpha[at] = max(alpha[at], on);
        tone[at] += (k0 * (0.86 + 0.22 * q) - tone[at]) * on * 0.8;
      }
    }
  }
  for (let at = 0; at < w * h; at += 1) rgba.set([...colour.map((v) => max(0, min(255, v * tone[at] * 1.06 + 5 * (tone[at] - 0.74)))), 255 * alpha[at]], at * 4);
  return { map: { w, h, rgba } };
}

/** 0..1 at a point of the face in head units: the shade of the brow in the skin, soft at its rim. */
export function browShade(marks) {
  const rows = Array.from({ length: 25 }, (_, i) => browLine(marks, i / 24));
  return (h) => {
    const x = abs(h[0]);
    if (h[2] < 0.1 || x > 0.36 || abs(h[1] - rows[12].y) > 0.12) return 0;
    let best = 9;
    for (const q of rows) best = min(best, hypot((x - q.x) / 0.016, (h[1] - q.y) / (q.half * 1.25)));
    return best >= 1.3 ? 0 : (1 - (best / 1.3) ** 2) ** 1.5;
  };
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
