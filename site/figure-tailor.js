// The sewing tools behind figure-clothes.js: patches, seams, straps, skirts and collars on any style's body.
import { ball, oval, patch, sheet, stack, stroke, tube } from "./figure-mesh.js";

const GOLD = "#e8c547", TAU = Math.PI * 2;
const star = (x, z, r, many = 5) => Array.from({ length: many * 2 }, (_, i) => { const a = (i / (many * 2)) * TAU + Math.PI / 2, q = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, z + Math.sin(a) * q]; });

/** What the clothes are made with, in shares of this body: -1 to 1 across the chest, 0 to 1 from the waist to the top. */
export function tailor(f) {
  const { b, trunk, put, chest, hips, CX, CY, low } = f, H = b.top - b.waist, W = b.chest, D = b.depth, ring = low ? 8 : 32, rows = low ? 2 : 6;
  const X = (u) => CX + u * W, Z = (v) => b.waist + v * (b.ball ? H * 0.72 : H), line = (o) => o.map(([u, v]) => [X(u), Z(v)]);
  const more = low && !b.ball ? 0.55 : 0, hipW = b.ball ? trunk.row(b.waist)[1] : b.hips + more, hipD = b.ball ? trunk.row(b.waist)[2] : D + more, waistW = Math.max(b.ball ? 0 : b.slim, trunk.row(b.waist)[1]);
  const t = { X, Z, W, H, D, ring, hipW, hipD, waistW,
    on: (hex, outline, lift = 0.25, back = false, name = chest) => put(name, hex, () => patch(trunk, line(outline), { lift, back })),
    box: (hex, u0, v0, u1, v1, lift, back) => t.on(hex, [[u0, v0], [(u0 + u1) / 2, v0], [u1, v0], [u1, (v0 + v1) / 2], [u1, v1], [(u0 + u1) / 2, v1], [u0, v1], [u0, (v0 + v1) / 2]], lift, back),
    dot: (hex, u, v, r, lift = 0.35) => put(chest, hex, () => patch(trunk, oval(X(u), Z(v), r, r, low ? 6 : 14), { lift })),
    star: (hex, u, v, r, lift = 0.35) => put(chest, hex, () => patch(trunk, star(X(u), Z(v), r), { lift })),
    seam: (hex, points, r = 0.2, lift = 0.25, back = false) => put(chest, hex, () => stroke(trunk, points.map(([u, v, k = 1]) => [X(u), Z(v), r * k]), { lift, back, steps: low ? 1 : 4, sides: low ? 4 : 8 })),
    strap: (hex, u0, u1, r = 0.8) => { for (const back of [false, true]) put(chest, hex, () => stroke(trunk, [[X(u0), Z(0.9), r], [X((u0 + u1) / 2), Z(0.5), r], [X(u1), Z(0.06), r]], { lift: 0.3, back, flat: 0.4, steps: low ? 1 : 4, sides: low ? 4 : 10 })); },
    /** Cloth round the chest; `open` leaves a gap in front. */
    wrap: (hex, v0, v1, { lift = 0.45, open = 0, thick = 0.4, name = chest } = {}) => put(name, hex, () => sheet(trunk, { low: Z(v0), high: Z(v1), a: open, b: TAU - open, lift, thick, cols: ring, rows })),
    /** Cloth that hangs from the waist: `long` in shares of the leg. `part` under 1 is a layer over such a skirt, that far down. */
    skirt: (hex, long, { wide = 0.34, open = 0, hem, folds = low || b.ball ? 0 : 7, from = 0.4, lift = 0, part = 1 } = {}) => {
      if (long > 0.6 && !open) f.hem = 0.3; // the knees stay under a long dress
      const drop = long * (b.hip - 1.5), out = Math.max(1.1, drop * wide), deep = Math.max(1.2, drop * 0.46), body = stack([[b.hip - drop, hipW + out, hipD + deep, CY], [b.hip - drop * 0.5, hipW + out * 0.62 + 0.3, hipD + deep * 0.66, CY], [b.hip, hipW + 0.75, hipD + 0.75, CY], [b.waist + from, waistW + 0.5, trunk.row(b.waist)[2] + 0.5, CY]], { power: 2.1, steps: low ? 1 : 4 });
      const wave = (a, k) => lift + (folds ? Math.cos(a * folds) * (1 - k) * Math.max(out * 0.13, 0.34) : 0), end = b.hip - drop * part, tall = b.waist + from - (b.hip - drop), share = (b.waist + from - end) / tall, hang = (a, k) => wave(a, 1 - share + k * share), cut = { a: open, b: TAU - open, cols: folds && !low ? 60 : ring };
      put(hips, hex, () => sheet(body, { low: end, high: b.waist + from, lift: part < 1 ? (a, k) => hang(a, k) : wave, thick: 0.45, rows: low ? 3 : 9, ...cut }));
      if (hem) put(hips, hem, () => sheet(body, { low: end - 0.05, high: end + Math.max(0.9, drop * 0.07), lift: (a) => hang(a, 0) + 0.18, thick: 0.75, rows: 1, ...cut }));
      return body;
    },
    collar: (hex, r = 0.7, drop = 0.6) => put(chest, hex, () => sheet(trunk, { low: b.top - 1.6 - drop, high: b.top - 0.25, lift: r * 0.55, thick: r, cols: ring, rows: low ? 1 : 4 })),
    button: (u, v, hex = GOLD, r = 0.34) => put(chest, hex, () => ball([...trunk.front(X(u), Z(v), 0.45)], [r, r * 0.6, r], low ? 5 : 10, low ? 3 : 5)),
    // Round a limb: its middle, how thick it is there.
    band: (name, x, z, r, hex, tall = 0.9) => put(name, hex, () => tube([z - tall / 2, z + tall / 2].map((at) => { const s = name.at(-1), [ax, ay] = /^(arm|fore)_/.test(name) ? f.armAt(s, at) : [x, CY]; return [x === f.x[s] ? ax : x, ay, at, r]; }), { sides: low ? 6 : 18, steps: 1, round: false })),
    each: (make) => { for (const [s, k] of [["l", -1], ["r", 1]]) make(s, k); },
  };
  return t;
}

