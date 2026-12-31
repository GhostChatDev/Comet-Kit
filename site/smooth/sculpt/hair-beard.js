// A full short beard: a soft body on the jaw, many tufts over it, and a moustache.
import { random, spline } from "./hair-flow.js";
import { ribbon } from "./hair-cards.js";
import { add, unit, sub, cross } from "./body-loft.js";

const { sin, cos, PI, min, max, abs, hypot } = Math;

// Head angle round the jaw (0 front) -> the beard's top and bottom height there.
export function beardEdge(marks) {
  const m = marks.mouth.y;
  const table = [[0, m - 0.078, -0.55], [12, m - 0.074, -0.55], [20, m - 0.03, -0.54], [30, m + 0.0, -0.515], [44, -0.2, -0.47], [58, -0.13, -0.41], [70, -0.05, -0.31], [80, 0.04, -0.2]];
  return (az) => {
    const a = abs(az);
    let i = 1;
    while (i < table.length - 1 && table[i][0] < a) i += 1;
    const p = table[i - 1], q = table[i], k = min(1, max(0, (a - p[0]) / (q[0] - p[0])));
    return { top: p[1] + (q[1] - p[1]) * k, low: p[2] + (q[2] - p[2]) * k };
  };
}

/** A point on the jaw at angle az and height y, `lift` off the skin (head units). */
export function jaw(F, az, y, lift) {
  const o = [0, max(-0.26, y), -0.02], d = unit(sub([sin((az * PI) / 180) * 0.42, y, cos((az * PI) / 180) * 0.42 - 0.02], o));
  let t = 0.05;
  while (t < 0.9 && F.dist(add(o, d, t)) < 0) t += 0.03;
  let lo = t - 0.03, hi = t;
  for (let i = 0; i < 9; i += 1) { const mid = (lo + hi) / 2; if (F.dist(add(o, d, mid)) < 0) lo = mid; else hi = mid; }
  return add(o, d, hi + lift);
}

export function beard(F, out, { detail = 1 }) {
  const edge = beardEdge(F.field.marks), { body, tufts } = out, AZ = 80;
  // Thin at the sideburns, deep on the chin, and it thins out at its edges.
  // Fuller on the chin than the sides, and closer on the right of the picture.
  const thick = (az, s) => (az > 20 ? 0.6 : 1) * (0.012 + 0.052 * max(0, cos((az / AZ) * (PI / 2))) ** 1.4 * min(1, s * 1.7)) * min(1, 0.2 + 5 * min(s, 1 - s)) * min(1, (AZ + 3 - abs(az)) / 12);
  const at = (az, s, grow = 1) => { const e = edge(az); return jaw(F, az, e.top + (e.low - e.top) * s, thick(az, s) * grow); };
  const across = detail > 0.6 ? 48 : 22, along = detail > 0.6 ? 12 : 6;
  for (const [grow, lift] of [[0.82, 0], [1, 1]]) {
    const mesh = lift ? out.fuzz : body;
    const rows = Array.from({ length: along + 1 }, (_, j) => Array.from({ length: across + 1 }, (_, i) => F.world(at((i / across) * 2 * AZ - AZ, j / along, grow))));
    mesh.grid(rows, (i, j) => [j / along, i / across], (p) => sub(p, F.world([0, -0.15, 0])));
  }
  const r = random(61), count = Math.round(740 * detail);
  for (let n = 0; n < count; n += 1) {
    const az = (r() * 2 - 1) * AZ, s = r() ** 0.85 * 0.97, e = edge(az), y = e.top + (e.low - e.top) * s, len = 0.026 + 0.02 * r() * (s > 0.6 ? 1.3 : 1);
    const lean = (az / AZ) * 9 + (r() - 0.5) * 16, up = thick(az, s);
    const pts = [jaw(F, az, y, up * 0.7), jaw(F, az + lean * 0.5, y - len * 0.55, up * 1.02 + 0.002), jaw(F, az + lean, y - len * (s < 0.12 ? 0.6 : 1.1), up + 0.001 + 0.006 * r())];
    const lane = (r() * 4) | 0;
    ribbon(F, tufts, (t) => spline(pts, t), { width: 0.02 + 0.014 * r(), segs: 2, cols: 1, arch: 0, root: 0.6, tip: 0.3, window: [lane / 4, (lane + 1) / 4] });
  }
  // The moustache: two soft wings from under the nose to past the corners of the mouth.
  const { mouth, nose } = F.field.marks, front = (x, y, l) => jaw(F, (x / 0.42) * 57, y, l);
  const top = nose.y - 0.062;
  for (const side of [1, -1]) {
    const k = [front(0.014 * side, top - 0.006, 0.012), front(0.052 * side, top - 0.006, 0.04), front(0.11 * side, mouth.y + 0.008, 0.035), front(0.15 * side, mouth.y - 0.05, 0.022)];
    const path = (t) => spline(k, t);
    ribbon(F, body, path, { width: 0.05, segs: detail > 0.6 ? 14 : 7, cols: 3, arch: 0.5, root: 0.3, tip: 0.15, window: [0.1, 0.6] });
    ribbon(F, out.fuzz, path, { width: 0.085, segs: detail > 0.6 ? 14 : 7, cols: detail > 0.6 ? 5 : 3, arch: 0.5, root: 0.2, tip: 0.15, window: [0.1, 0.6] });
    for (let n = 0; n < Math.round(80 * detail); n += 1) {
      const t = 0.12 + r() * 0.75, p = path(t), q = path(min(1, t + 0.22)), drop = 0.012 + 0.02 * r(), off = (r() - 0.45) * 0.03;
      const pts = [add(p, [0, off, 0.008]), add(p, [(q[0] - p[0]) * 0.6, off - drop * 0.4 + (q[1] - p[1]) * 0.6, (q[2] - p[2]) * 0.6 + 0.016]), [q[0], q[1] - drop + off * 0.5, q[2] + 0.006]];
      ribbon(F, tufts, (s) => spline(pts, s), { width: 0.013, segs: 2, cols: 1, arch: 0, tip: 0.2, window: [(n % 4) / 4, (n % 4) / 4 + 0.25] });
    }
  }
}

/** cover 0..1 of beard root or stubble at a point in head units: the jaw and the upper lip. */
export function jawCover(marks) {
  const edge = beardEdge(marks), { mouth } = marks;
  return (h) => {
    const [x, y, z] = h;
    if (z < -0.06 || y > 0.05 || y < -0.62) return 0;
    const az = (Math.atan2(x, z + 0.02) * 180) / PI;
    if (abs(az) > 86) return 0;
    const e = edge(az), lips = hypot(x / (mouth.w * 1.1), (y - mouth.y) / (mouth.lip * 2.1));
    const tache = max(0, 1 - hypot(x / (mouth.w * 1.25), (y - mouth.y - 0.055) / 0.045) ** 4);
    const under = min(1, max(0, (e.top + 0.035 - y) / 0.09)) * min(1, max(0, (86 - abs(az)) / 14));
    return max(under, z > 0.2 ? tache : 0) * min(1, max(0, (lips - 0.85) * 4));
  };
}
