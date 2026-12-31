// Flat facets, one colour each: the low-poly look. Pure maths, the same in a browser and in Node.
// Units are cells, as the moves of rig.js have them: a grown person is about 64 high, y up, looking to +z.
const { sin, cos, PI, max, min, hypot } = Math;

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));

/** A small number from 0 to 1 that belongs to a place, the same each time. */
export const dice = (x, y = 0, z = 0) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

export const SHADES = [0.72, 0.8, 0.88, 0.94, 1, 1.07, 1.14, 1.22, 1.3];

/** `n` points round an ellipse at height `y`; point 0 is in front, the next ones go to +x. */
// Large rings are uneven, like cut stone; the same ring is always uneven the same way. Small ones stay true.
export const ring = (cx, y, cz, rx, rz, n = 8, turn = 0) => Array.from({ length: n }, (_, i) => {
  const a = turn + (i / n) * 2 * PI, size = Math.min(rx, rz), k = size < 1.5 ? 0 : Math.min(0.8, size * 0.14) * (y > 52 && size < 4.6 ? 0.45 : 1);
  const off = (s) => { const v = Math.sin((i + 1) * 127.1 + Math.round(y * 2) * 311.7 + Math.round(cx * 2) * 74.7 + s * 19.19) * 43758.5453; return (v - Math.floor(v) - 0.5) * k * 2; };
  return [cx + rx * sin(a) + off(1), y + off(2), cz + rz * cos(a) + off(3)];
});

export class Mesh {
  constructor(tones = 0) { this.tris = []; this.seed = 1; this.tones = tones; }

  /** `bind`: a joint name, or (point) -> [[joint, share], ...]. `more`: { glow, flat (no change of shade), part }. */
  tri(a, b, c, colour, bind, more = {}) {
    if (hypot(...cross(sub(b, a), sub(c, a))) < 1e-4) return;
    const mid = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3);
    let k = 1;
    if (!more.glow && !more.flat) k = 0.86 + 0.3 * dice(mid[0] + 3.1, mid[1], mid[2]) + 0.14 * (mid[1] / 64 - 0.5);
    let shade = SHADES.reduce((best, v, i) => (Math.abs(v - k) < Math.abs(SHADES[best] - k) ? i : best), 4);
    // three tones to a colour, strewn over the faces
    if (this.tones === 3 && !more.glow && !more.flat) shade = [2, 4, 6][Math.floor(dice(mid[0] + 3.1, mid[1], mid[2]) * 3)];
    const weights = [a, b, c].map((p) => (typeof bind === "function" ? bind(p) : [[bind, 1]]));
    this.tris.push({ p: [a, b, c], colour, shade, weights, glow: Boolean(more.glow), metal: Boolean(more.metal), part: more.part });
  }

  quad(a, b, c, d, colour, bind, more) { this.tri(a, b, c, colour, bind, more); this.tri(a, c, d, colour, bind, more); }

  /** A triangle turned so that it looks away from `from`; with `more.inward`, toward it (the inside of a hood). */
  out(a, b, c, from, colour, bind, more) {
    const n = cross(sub(b, a), sub(c, a)), mid = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3);
    if ((dot(n, sub(mid, from)) < 0) !== Boolean(more?.inward)) this.tri(a, c, b, colour, bind, more);
    else this.tri(a, b, c, colour, bind, more);
  }

  /** Skin between rings of equal size. colour: a name, or (ring, side) -> name. skip(ring, side) leaves a hole. */
  loft(rings, colour, bind, { top, bottom, skip, open, more } = {}) {
    const n = rings[0].length, centre = rings.map((r) => r.reduce((s, p) => add(s, p, 1 / r.length), [0, 0, 0]));
    const paint = typeof colour === "function" ? colour : () => colour;
    for (let j = 0; j + 1 < rings.length; j += 1) {
      const from = lerp(centre[j], centre[j + 1], 0.5);
      for (let i = 0; i < (open ? n - 1 : n); i += 1) {
        if (skip?.(j, i)) continue;
        const k = (i + 1) % n, a = rings[j][i], b = rings[j][k], c = rings[j + 1][k], d = rings[j + 1][i];
        const [first, second] = (i + j) % 2 ? [[a, b, d], [b, c, d]] : [[a, b, c], [a, c, d]];
        this.out(...first, from, paint(j, i), bind, more);
        this.out(...second, from, paint(j, i), bind, more);
      }
    }
    const lid = (r, c, other, name) => { for (let i = 0; i < n; i += 1) this.out(r[i], r[(i + 1) % n], c, other, name, bind, more); };
    if (bottom) lid(rings[0], centre[0], centre[1], typeof bottom === "string" ? bottom : paint(0, 0));
    if (top) lid(rings.at(-1), centre.at(-1), centre.at(-2), typeof top === "string" ? top : paint(rings.length - 2, 0));
  }

  /** A thin cloth or strap through rows of points, seen from both sides. */
  sheet(rows, colour, bind, { back, more, thick = 0.12 } = {}) {
    const paint = typeof colour === "function" ? colour : () => colour;
    for (let j = 0; j + 1 < rows.length; j += 1) for (let i = 0; i + 1 < rows[j].length; i += 1) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
      const n = unit(cross(sub(c, a), sub(d, b)));
      for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
        this.tri(p, q, r, paint(j, i), bind, more);
        this.tri(add(p, n, -thick), add(r, n, -thick), add(q, n, -thick), back || paint(j, i), bind, more);
      }
    }
  }

  /** A block between `a` and `b`, `w` wide and `t` thick at the start, `w2` and `t2` at the end. */
  bar(a, b, w, t, colour, bind, { w2 = w, t2 = t, side = [1, 0, 0], sides = 4, more } = {}) {
    const d = unit(sub(b, a));
    let s = sub(side, d.map((v) => v * dot(side, d)));
    if (hypot(...s) < 1e-3) s = sub([0, 0, 1], d.map((v) => v * d[2]));
    s = unit(s);
    const u = cross(d, s), turn = sides === 4 ? PI / 4 : 0, k = sides === 4 ? Math.SQRT2 : 1;
    const end = (c, W, T) => Array.from({ length: sides }, (_, i) => {
      const x = cos(turn + (i / sides) * 2 * PI) * W * 0.5 * k, y = sin(turn + (i / sides) * 2 * PI) * T * 0.5 * k;
      return add(add(c, s, x), u, y);
    });
    this.loft([end(a, w, t), end(b, w2, t2)], colour, bind, { top: true, bottom: true, more });
  }

  /** A block with its sides along the axes, centred at `c`. */
  box(c, [w, h, d], colour, bind, more) { this.bar([c[0], c[1] - h / 2, c[2]], [c[0], c[1] + h / 2, c[2]], w, d, colour, bind, { more }); }

  /** A cut stone: a ring with a point above and below. */
  gem(c, r, high, colour, bind, { n = 6, low = high, more, turn = 0.3 } = {}) {
    const mid = ring(c[0], c[1], c[2], r, r, n, turn);
    for (let i = 0; i < n; i += 1) {
      const a = mid[i], b = mid[(i + 1) % n];
      this.out(a, b, [c[0], c[1] + high, c[2]], c, colour, bind, more);
      this.out(a, b, [c[0], c[1] - low, c[2]], c, colour, bind, more);
    }
  }

  /** How far to the front (or with `back`, to the back) the skin reaches at (x, y); null past its edge. */
  depthAt(x, y, part, back = false) {
    let best = null;
    for (const t of this.tris) {
      if (t.part !== part) continue;
      const [a, b, c] = t.p, d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(d) < 1e-6) continue;
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const z = u * a[2] + v * b[2] + (1 - u - v) * c[2];
      if (best === null || (back ? z < best : z > best)) best = z;
    }
    return best;
  }

  /** A flat shape drawn onto a skin from the front: points [x, y], a fan from its middle. */
  stamp(points, part, colour, bind, { lift = 0.14, back = false, more } = {}) {
    const at = ([x, y]) => [x, y, (this.depthAt(x, y, part, back) ?? this.depthAt(x * 0.8, y, part, back) ?? 0) + (back ? -lift : lift)];
    const mid = points.reduce((s, p) => [s[0] + p[0] / points.length, s[1] + p[1] / points.length], [0, 0]);
    const m = at(mid);
    for (let i = 0; i < points.length; i += 1) {
      const a = at(points[i]), b = at(points[(i + 1) % points.length]);
      this.out(a, b, m, [m[0], m[1], m[2] + (back ? 10 : -10)], colour, bind, more);
    }
  }

  /** A band drawn onto a skin along a path of [x, y] points, `wide` across. */
  ribbon(path, wide, part, colour, bind, { lift = 0.22, back = false, step = 2.2, more } = {}) {
    const z = (x, y) => (this.depthAt(x, y, part, back) ?? this.depthAt(x * 0.75, y, part, back) ?? 0) + (back ? -lift : lift);
    const dense = [];
    for (let i = 0; i + 1 < path.length; i += 1) {
      const long = hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]), n = max(1, Math.ceil(long / step));
      for (let k = 0; k < n; k += 1) dense.push([path[i][0] + ((path[i + 1][0] - path[i][0]) * k) / n, path[i][1] + ((path[i + 1][1] - path[i][1]) * k) / n]);
    }
    dense.push(path.at(-1));
    const edges = dense.map((p, i) => {
      const a = dense[max(0, i - 1)], b = dense[min(dense.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      return [-1, 1].map((s) => { const x = p[0] + (nx * s * wide) / 2, y = p[1] + (ny * s * wide) / 2; return [x, y, z(x, y)]; });
    });
    for (let i = 0; i + 1 < edges.length; i += 1) {
      const [a, b] = edges[i], [d, c] = edges[i + 1], from = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, a[2] + (back ? 10 : -10)];
      this.out(a, b, c, from, colour, bind, more);
      this.out(a, c, d, from, colour, bind, more);
    }
  }
}
