// Hats and helmets of the figures, made to sit on each style's own head.
import { shade } from "./block-hero.js";
import { ball, patch, plate, sheet, stack, stroke, tube } from "./figure-mesh.js";

const GOLD = "#e8c547", CREAM = "#f4efe2", LEATHER = "#7a4b2b", RED = "#c23b32", STEEL = "#c3cad6", INK = "#252a38", TAU = Math.PI * 2;
export const HAIRDOS = ["princess", "doctor", "grandma"]; // their "hat" is their hair
/** Is the top of the head under a hat? */
export const isCovered = ({ part, kindOf }) => Boolean(part("helm") || (part("hat_top") && !HAIRDOS.includes(kindOf("hat_top"))));

function milliner(f) {
  const { put, headAt, hz, h, w, d, CX, CY, low } = f, many = low ? 10 : 36, Z = (v) => hz + v * h, name = f.part("hat_top") ? "hat_top" : "brim";
  const m = { Z, name, many,
    /** A cap that follows the head down to `v` (a number, or one for each turn). */
    cap: (hex, out, v, { on = name, a = 0, b = TAU, thick = 0.8, high } = {}) => put(on, hex, () => sheet(headAt(out), { low: typeof v === "function" ? (t) => Z(v(t)) : Z(v), high: high ?? hz + (h + out) * 0.998, a, b, lift: 0, thick, cols: many, rows: low ? 3 : 10 })),
    band: (hex, out, v0, v1, on = name) => put(on, hex, () => sheet(headAt(out), { low: Z(v0), high: Z(v1), lift: 0, thick: 0.8, cols: many, rows: low ? 1 : 3 })),
    /** A turned shape round the middle of the head: rows [height, width, depth, back, side] in heads. */
    turned: (hex, rows, { on = name, power = 2, steps = low ? 1 : 5 } = {}) => put(on, hex, () => stack(rows.map(([v, rw, rd, y = 0, x = 0]) => [Z(v), rw * w, rd * d, CY + y * d, x * w]), { power, steps }).mesh(low ? 9 : many)),
    brim: (hex, v, out, curl = 0) => f.part("brim") && put("brim", hex, () => { // a round brim; `curl` lifts its sides
      const disc = stack([[Z(v) - 0.35, w * out * 0.94, d * out * 0.94, CY + d * 0.04], [Z(v), w * out, d * out, CY + d * 0.04], [Z(v) + 0.4, w * out * 0.92, d * out * 0.92, CY + d * 0.04], [Z(v) + 0.5, w * 0.6, d * 0.6, CY]], { steps: 1 }).mesh(low ? 10 : 40);
      return { ...disc, pos: disc.pos.map((n, i) => (i % 3 === 2 ? n + curl * Math.max(0, Math.abs(disc.pos[i - 2] - CX) / w - 0.85) ** 1.5 * h : n)) };
    }),
    front: (hex, outline, v, out, thick = 0.7) => put(name, hex, () => plate(outline.map(([x, z]) => [x * f.w * 0.1, z * f.w * 0.1]), [CX, headAt(out).front(CX, Z(v), 0)[1], Z(v)], thick, { edge: 0.15 })),
    each: (make) => [-1, 1].forEach(make),
    horn: (hex, path, more = {}) => put(more.on || name, hex, () => tube(path.map(([x, y, v, r]) => [CX + x * w, CY + y * d, Z(v), r * w]), { sides: low ? 5 : 14, steps: low ? 1 : 5, round: !low, ...more })),
  };
  return m;
}
const face = (t) => Math.abs(((t + Math.PI * 3) % TAU) - Math.PI); // 0 in front, pi behind
const opening = (up, down, from = 0.95, to = 1.15) => (t) => { const k = Math.min(1, Math.max(0, (face(t) - from) / (to - from))); return up + (down - up) * k * k * (3 - 2 * k); };

const HATS = {
  wizard(m, f, hat) {
    m.brim(f.colour("brim"), 0.42, 1.6, 0.16);
    m.turned(hat, [[0.4, 1.08, 1.08], [0.75, 0.98, 0.98], [1.2, 0.72, 0.72, -0.06], [1.7, 0.46, 0.46, -0.2], [2.15, 0.24, 0.24, -0.42, 0.06], [2.4, 0.1, 0.1, -0.72, 0.14], [2.42, 0.02, 0.02, -0.86, 0.18]]);
    m.turned(GOLD, [[0.42, 1.14, 1.14], [0.66, 1.07, 1.07]], { steps: 1 });
    f.put(m.name, GOLD, () => { const s = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, r = (i % 2 ? 0.14 : 0.3) * f.w; return [Math.cos(a) * r, Math.sin(a) * r]; }); return plate(s, [f.CX, f.CY + f.d * 0.84, m.Z(1.02)], 0.8, { edge: 0.15 }); });
  },
  adventurer(m, f, hat) {
    m.brim(shade(hat, 0.95), 0.44, 1.62, 0.45);
    m.turned(shade(hat, 1.1), [[0.42, 1.08, 1.08], [0.8, 1.0, 1.02], [1.16, 0.84, 0.92], [1.28, 0.6, 0.78], [1.22, 0.2, 0.5]]);
    m.turned(LEATHER, [[0.46, 1.13, 1.13], [0.68, 1.09, 1.09]], { steps: 1 });
  },
  archer(m, f, hat) {
    m.cap(hat, 1.5, opening(0.5, -0.78, 0.8, 1.05), { thick: 1 });
    m.horn(hat, [[0, -0.7, 0.75, 0.55], [0, -1.25, 0.6, 0.36], [0, -1.7, 0.2, 0.08]]);
    feather(m, f, CREAM, RED);
  },
  ninja(m, f, hat) {
    m.cap(hat, 0.9, opening(0.3, -0.9, 1.0, 1.1), { thick: 0.9 });
    f.put(m.name, shade(hat, 1.2), () => sheet(f.headAt(0.8), { low: m.Z(-0.97), high: m.Z(-0.38), a: -1.35, b: 1.35, lift: 0, thick: 0.7, cols: f.low ? 6 : 24, rows: f.low ? 2 : 6 }));
    m.band(shade(hat, 0.75), 1.25, 0.32, 0.58);
    m.front(STEEL, [[-3.4, -1.3], [3.4, -1.3], [3.4, 1.3], [-3.4, 1.3]], 0.45, 1.3, 0.8); m.front("#66707f", [[-0.9, -0.9], [0.9, -0.9], [0, 0.9]], 0.45, 1.6, 0.8);
    m.each((k) => m.horn(shade(hat, 0.8), [[0.1 * k, -1.05, 0.42, 0.14], [0.35 * k, -1.35, 0.1, 0.16], [0.5 * k, -1.4, -0.4, 0.15]], { flat: 0.35, round: false }));
  },
  farmer(m, f, hat) {
    m.brim(hat, 0.44, 1.85, 0.12);
    m.turned(shade(hat, 1.15), [[0.42, 1.06, 1.06], [0.85, 0.98, 0.98], [1.15, 0.8, 0.8], [1.25, 0.3, 0.3]]);
    m.turned(RED, [[0.46, 1.11, 1.11], [0.66, 1.07, 1.07]], { steps: 1 });
    if (f.part("brim")) for (let i = 0; i < (f.low ? 6 : 16); i += 1) { const a = (i / (f.low ? 6 : 16)) * TAU + 0.2; f.put("brim", shade(hat, i % 2 ? 0.78 : 0.9), () => tube([1.1, 1.78].map((r) => [f.CX + Math.cos(a) * r * f.w, f.CY + Math.sin(a) * r * f.d, m.Z(0.44) + 0.5, 0.2]), { sides: 4, steps: 1 })); }
  },
  pirate(m, f, hat) {
    m.cap(RED, 0.9, (t) => 0.34 - 0.5 * Math.min(1, Math.max(0, (face(t) - 1.1) / 0.8)));
    if (f.part("brim")) f.put("brim", shade(hat, 1.25), () => sheet(stack([[m.Z(0.42), f.w * 1.15, f.d * 1.1, f.CY], [m.Z(1.5), f.w * 1.75, f.d * 1.35, f.CY]], { steps: 1 }), { low: m.Z(0.42), high: (t) => m.Z(1.02 + 0.42 * Math.cos(t) ** 2), lift: 0, thick: 0.9, cols: f.low ? 12 : 40, rows: f.low ? 2 : 5 }));
    m.turned(hat, [[0.42, 1.1, 1.06], [0.9, 1.0, 0.98], [1.2, 0.7, 0.7], [1.26, 0.2, 0.2]]);
    f.put(m.name, GOLD, () => tube(Array.from({ length: f.low ? 12 : 40 }, (_, i) => { const a = (i / (f.low ? 12 : 40)) * TAU, z = m.Z(1.02 + 0.42 * Math.cos(a) ** 2), k = (z - m.Z(0.42)) / (m.Z(1.5) - m.Z(0.42)); return [f.CX + Math.sin(a) * f.w * (1.15 + 0.6 * k), f.CY + Math.cos(a) * f.d * (1.1 + 0.25 * k), z, 0.34]; }), { loop: true, sides: f.low ? 4 : 8 }));
    const y = f.CY + f.d * 1.34, r = f.w * 0.24; // a skull with its bones
    f.put(m.name, CREAM, () => ball([f.CX, y, m.Z(0.98)], [r, 0.8, r * 0.95], f.low ? 6 : 16, f.low ? 4 : 9));
    m.each((k) => { f.put(m.name, INK, () => ball([f.CX + k * r * 0.4, y + 0.7, m.Z(0.98)], [r * 0.24, 0.3, r * 0.28], 8, 5)); f.put(m.name, CREAM, () => tube([[f.CX - k * r * 1.5, y - 0.1, m.Z(0.98) - r * 1.5, r * 0.18], [f.CX + k * r * 1.5, y - 0.1, m.Z(0.98) + r * 0.3, r * 0.18]], { sides: 6, steps: 1 })); });
    feather(m, f, RED, shade(RED, 1.3), 1.1);
  },
  viking(m, f, hat) {
    m.cap(hat, 1.2, 0.34, { thick: 1 }); m.band(GOLD, 1.55, 0.3, 0.5);
    for (const a of [0, Math.PI / 2]) f.put(m.name, GOLD, () => tube([-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => { const p = f.headAt(1.3).at(a + (u < 0 ? Math.PI : 0), m.Z(0.45 + (1 - Math.abs(u) ** 2) * 0.72), 0); return [...p, 0.5]; }), { sides: f.low ? 4 : 8, steps: f.low ? 1 : 4 }));
    m.front(GOLD, [[-1, 3.4], [1, 3.4], [0.7, -2.6], [0, -3.3], [-0.7, -2.6]], 0.22, 1.1);
    m.each((k) => { m.horn(CREAM, [[1.02 * k, 0, 0.6, 0.26], [1.5 * k, 0, 0.66, 0.24], [1.84 * k, 0.04, 1.05, 0.17], [1.84 * k, 0.1, 1.62, 0.03]]); m.horn(GOLD, [[1.0 * k, 0, 0.59, 0.33], [1.2 * k, 0, 0.61, 0.31]], { steps: 1, round: false }); });
  },
  samurai(m, f, hat) {
    m.cap(hat, 1.3, 0.3, { thick: 1 }); m.band(GOLD, 1.5, 0.28, 0.4);
    for (let i = 0; i < 3; i += 1) { const low = m.Z(-0.05 - i * 0.28), s = stack([[low, f.w * (1.3 + i * 0.16), f.d * (1.25 + i * 0.14), f.CY], [low + f.h * 0.36, f.w * (1.14 + i * 0.12), f.d * (1.12 + i * 0.1), f.CY]], { steps: 1 }); f.put(m.name, shade(hat, i % 2 ? 1.25 : 0.95), () => sheet(s, { low, high: low + f.h * 0.36, a: 1.15, b: TAU - 1.15, lift: 0, thick: 0.7, cols: f.low ? 8 : 28, rows: 2 })); }
    f.put(m.name, shade(hat, 0.75), () => sheet(stack([[m.Z(0.22), f.w * 1.3, f.d * 1.5, f.CY], [m.Z(0.42), f.w * 1.12, f.d * 1.12, f.CY]], { steps: 1 }), { low: m.Z(0.22), high: m.Z(0.42), a: -1, b: 1, lift: 0, thick: 0.6, cols: f.low ? 5 : 18, rows: 2 }));
    m.each((k) => m.horn(GOLD, [[0.1 * k, 1.24, 0.5, 0.13], [0.5 * k, 1.3, 0.85, 0.15], [0.78 * k, 1.25, 1.5, 0.12], [0.72 * k, 1.2, 2.0, 0.02]], { flat: 0.4 }));
    f.put(m.name, GOLD, () => ball([f.CX, f.CY + f.d * 1.24, m.Z(0.55)], [f.w * 0.2, 0.7, f.w * 0.2], f.low ? 6 : 16, f.low ? 3 : 7));
  },
  astronaut(m, f, hat) { // a ball of a helmet with an open window
    const out = f.w * 0.3 + 0.6, edge = opening(0.72, -1.05, 0.72, 1.02);
    m.cap(hat, out, edge, { thick: 1.1 });
    f.put(m.name, "#e59a3c", () => tube(Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * TAU; return [...f.headAt(out).front(f.CX + Math.sin(a) * (f.w + out) * 0.76, m.Z(-0.12) + Math.cos(a) * f.h * 0.86, 0.1), 0.55]; }), { loop: true, sides: f.low ? 4 : 10 }));
    m.each((k) => f.put(m.name, STEEL, () => tube([[f.CX + k * (f.w + out - 0.4), f.CY, m.Z(0), f.w * 0.28], [f.CX + k * (f.w + out + 1.1), f.CY, m.Z(0), f.w * 0.24]], { sides: f.low ? 7 : 20, steps: 1, round: false })));
    f.put(m.name, STEEL, () => tube([[f.CX + f.w * 0.9, f.CY - 1, m.Z(0.9), 0.35], [f.CX + f.w * 0.95, f.CY - 1, m.Z(1.75), 0.3]], { sides: 6, steps: 1 }));
    f.put(m.name, RED, () => ball([f.CX + f.w * 0.95, f.CY - 1, m.Z(1.8)], [0.95, 0.95, 0.95], f.low ? 6 : 14, f.low ? 4 : 9));
  },
  princess(m, f) { // a crown with five points
    const r = 0.8, z = 0.72, many = 30, up = (i) => (i % 6 === 0 ? 0.62 : i % 6 === 3 ? 0.24 : i % 6 === 1 || i % 6 === 5 ? 0.42 : 0.3), body = stack([[m.Z(z), f.w * r, f.d * r, f.CY], [m.Z(z + 0.7), f.w * (r + 0.12), f.d * (r + 0.12), f.CY]], { steps: 1 });
    f.put(m.name, GOLD, () => sheet(body, { low: m.Z(z), high: (t) => m.Z(z + up(Math.round((t / TAU) * many) % many)), lift: 0.6, thick: 0.7, cols: many, rows: 2 }));
    for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU; f.put(m.name, i ? CREAM : RED, () => ball(body.at(a, m.Z(z + 0.66), 0.5), Array(3).fill(f.w * 0.085), 10, 6)); f.put(m.name, i % 2 ? "#5fd0e6" : RED, () => ball(body.at(a, m.Z(z + 0.2), 0.9), Array(3).fill(f.w * 0.08), 10, 6)); }
  },
  doctor(m, f) { // the head mirror
    m.band(CREAM, 1.5, 0.5, 0.62);
    f.put(m.name, STEEL, () => tube([[f.CX, f.headAt(1.6).front(f.CX, m.Z(0.6), 0)[1], m.Z(0.6), f.w * 0.24], [f.CX, f.headAt(1.6).front(f.CX, m.Z(0.6), 0)[1] + 0.8, m.Z(0.62), f.w * 0.27]], { sides: f.low ? 8 : 24, steps: 1, round: false }));
    f.put(m.name, INK, () => ball([f.CX, f.headAt(1.6).front(f.CX, m.Z(0.6), 0)[1] + 0.8, m.Z(0.62)], [f.w * 0.06, 0.3, f.w * 0.06], 8, 5));
  },
  grandma(m, f) { f.put(m.name, "#c9a0c8", () => tube(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; return [f.CX + Math.cos(a) * f.w * 0.38, f.CY - f.d * 0.33 + Math.sin(a) * f.d * 0.36, m.Z(0.99), 0.4]; }), { loop: true, sides: f.low ? 4 : 8 })); },
  chef(m, f, hat) {
    m.turned(hat, [[0.46, 1.08, 1.08], [0.6, 1.1, 1.1], [1.1, 1.08, 1.08]], { steps: 1 });
    const n = f.low ? 6 : 11; // a cloud of cloth on a stiff band
    for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU; f.put(m.name, shade(hat, i % 2 ? 0.97 : 1), () => ball([f.CX + Math.sin(a) * f.w * 0.72, f.CY + Math.cos(a) * f.d * 0.72, m.Z(1.42)], [f.w * (f.low ? 0.62 : 0.5), f.d * (f.low ? 0.62 : 0.5), f.h * 0.44], f.low ? 6 : 18, f.low ? 4 : 10)); }
    f.put(m.name, hat, () => ball([f.CX, f.CY, m.Z(1.55)], [f.w * 0.95, f.d * 0.95, f.h * 0.48], f.low ? 8 : 24, f.low ? 5 : 11));
  },
  skater(m, f, hat) { // a cap worn the wrong way round
    m.cap(hat, 1.1, 0.34, { thick: 1 });
    f.put(m.name, shade(hat, 0.75), () => sheet(stack([[m.Z(0.24), f.w * 1.15, f.d * 1.85, f.CY], [m.Z(0.42), f.w * 1.08, f.d * 1.08, f.CY]], { steps: 1 }), { low: m.Z(0.24), high: m.Z(0.42), a: Math.PI - 0.95, b: Math.PI + 0.95, lift: 0, thick: 0.7, cols: f.low ? 5 : 20, rows: 2 }));
    m.band(shade(hat, 1.3), 1.35, 0.34, 0.46);
    f.put(m.name, CREAM, () => ball([f.CX, f.CY, hatTop(f, 1.1)], [0.9, 0.9, 0.5], f.low ? 6 : 14, f.low ? 3 : 7));
  },
  police(m, f, hat) {
    m.turned(INK, [[0.4, 1.1, 1.1], [0.68, 1.1, 1.1]], { steps: 1 });
    m.turned(hat, [[0.64, 1.1, 1.1], [0.86, 1.36, 1.32, 0.02], [1.02, 1.38, 1.34, 0.0], [1.16, 1.1, 1.08, -0.04], [1.2, 0.3, 0.3, -0.04]]);
    f.put(m.name, INK, () => sheet(stack([[m.Z(0.26), f.w * 1.1, f.d * 1.6, f.CY], [m.Z(0.46), f.w * 1.08, f.d * 1.1, f.CY]], { steps: 1 }), { low: m.Z(0.26), high: m.Z(0.46), a: -1.05, b: 1.05, lift: 0, thick: 0.6, cols: f.low ? 5 : 20, rows: 2 }));
    f.put(m.name, GOLD, () => plate(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, r = (i % 2 ? 0.13 : 0.26) * f.w; return [Math.cos(a) * r, Math.sin(a) * r]; }), [f.CX, f.CY + f.d * 1.28, m.Z(0.82)], 0.9, { edge: 0.15 }));
  },
  grandpa(m, f, hat) { // a flat cap
    m.turned(hat, [[0.44, 1.1, 1.1], [0.62, 1.2, 1.28, 0.1], [0.86, 1.1, 1.18, 0.08], [1.04, 0.7, 0.78, 0], [1.1, 0.1, 0.1]]);
    f.put(m.name, shade(hat, 0.8), () => sheet(stack([[m.Z(0.34), f.w * 1.05, f.d * 1.6, f.CY], [m.Z(0.54), f.w * 1.1, f.d * 1.2, f.CY]], { steps: 1 }), { low: m.Z(0.34), high: m.Z(0.54), a: -0.85, b: 0.85, lift: 0, thick: 0.7, cols: f.low ? 5 : 18, rows: 2 }));
    f.put(m.name, shade(hat, 0.75), () => ball([f.CX, f.CY, m.Z(1.1)], [0.9, 0.9, 0.5], f.low ? 6 : 14, f.low ? 3 : 7));
  },
};
const hatTop = (f, out) => f.hz + f.h + out;
function feather(m, f, hex, tip, k = 0.9) {
  const x = f.CX + f.w * 1.05, at = (y, v, r) => [x + (v - 0.6) * f.w * 0.2, f.CY + y * f.d, m.Z(v), r * f.w];
  f.put(m.name, hex, () => tube([at(0.1, 0.55, 0.04), at(-0.15, 1.0, 0.17 * k), at(-0.6, 1.4, 0.15 * k)], { sides: f.low ? 4 : 10, flat: 0.25, thin: [1, 0, 0], steps: f.low ? 1 : 4, round: false }));
  f.put(m.name, tip, () => tube([at(-0.58, 1.38, 0.15 * k), at(-1.0, 1.6, 0.02)], { sides: f.low ? 4 : 10, flat: 0.25, thin: [1, 0, 0], steps: 1, round: false }));
}

export function hats(f) {
  const { part, colour, kindOf, put, hz, h, w, d, CX, CY, low, robot } = f, m = milliner(f), kind = kindOf(part("hat_top") ? "hat_top" : "brim");
  if (part("hat_top") || part("brim")) {
    if (HATS[kind]) HATS[kind](m, f, colour(m.name));
    else { m.brim(colour("brim"), 0.44, 1.6); m.turned(colour(m.name), [[0.42, 1.08, 1.08], [0.9, 0.95, 0.95], [1.3, 0.6, 0.6], [1.36, 0.1, 0.1]]); }
    if (part("hat_top") && part("brim") && !f.parts.some((p) => p.name === "brim")) m.brim(colour("brim"), 0.44, 1.5);
  }
  if (part("helm")) { // a knight's helmet, its visor up
    const metal = colour("helm"), light = shade(metal, 1.3);
    m.cap(metal, 1.3, opening(0.36, -0.92, 0.95, 1.2), { on: "helm", thick: 1.1 });
    m.band(shade(metal, 0.72), 1.55, 0.3, 0.44, "helm");
    put("helm", light, () => sheet(f.headAt(2.2), { low: (t) => hz + h * (0.44 - 0.1 * Math.cos(t)), high: (t) => hz + h * (0.86 + 0.06 * Math.cos(t)), a: -1.15, b: 1.15, lift: 0, thick: 0.7, cols: low ? 6 : 24, rows: low ? 2 : 5 }));
    for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) put("helm", INK, () => stroke(f.headAt(2.2), [[CX + u * w, hz + h * 0.54, 0.2], [CX + u * w * 0.94, hz + h * 0.74, 0.2]], { lift: 0.12, steps: 1 }));
    for (const k of [-1, 1]) put("helm", GOLD, () => ball([CX + k * (w + 1.9), CY + d * 0.1, hz + h * 0.42], [0.7, 1.3, 1.3], low ? 6 : 16, low ? 4 : 8));
  }
  if (part("crest")) { // the plume, lock by lock
    const plume = colour("crest"), n = low ? 3 : 7;
    for (let i = 0; i < n; i += 1) { const k = i / Math.max(1, n - 1), s = (i % 2 ? 1 : -1) * 0.06; put("crest", shade(plume, [1, 1.12, 0.86][i % 3]), () => tube([[CX, CY + d * 0.1, hz + h * 1.1, w * 0.13], [CX + s * w, CY - d * (0.05 + k * 0.3), hz + h * (1.75 - k * 0.3), w * 0.22], [CX + s * w * 2, CY - d * (0.7 + k * 0.35), hz + h * (1.7 - k * 0.55), w * 0.24], [CX + s * w * 2, CY - d * (1.5 - k * 0.1), hz + h * (1.0 - k * 0.9), w * 0.05]], { sides: low ? 4 : 10, steps: low ? 1 : 5, flat: 0.7, thin: [1, 0, 0] })); }
  }
  if (robot && part("hair_top")) m.cap(colour("hair_top"), 0.9, 0.55, { on: "hair_top" });
  if (part("antenna")) { put("antenna", "#8d97a8", () => tube([[CX, CY, hz + h * 0.95, w * 0.3], [CX, CY, hz + h * 1.15, w * 0.24]], { sides: low ? 6 : 18, steps: 1, round: false })); put("antenna", colour("antenna"), () => tube([[CX, CY, hz + h * 1.1, 0.45], [CX, CY, hz + h * 1.7, 0.4]], { sides: 8, steps: 1 })); }
  if (part("tip")) put("tip", colour("tip"), () => ball([CX, CY, hz + h * 1.8], [w * 0.22, w * 0.22, w * 0.22], low ? 6 : 18, low ? 5 : 11));
  if (kindOf("head") === "police" && part("head") && !robot) { // dark glasses
    const eye = { anime: -0.2, real: -0.02, low: 0.02, ball: -0.02, pixel: -0.16 }[f.b.face], ex = { anime: 0.45, real: 0.4, low: 0.4, ball: 0.34, pixel: 0.46 }[f.b.face];
    for (const k of [-1, 1]) put("head", "#1d2230", () => patch(f.head, [[-0.3, 0.13], [0.3, 0.13], [0.27, -0.1], [0.12, -0.19], [-0.12, -0.19], [-0.27, -0.1]].map(([x, z]) => [CX + k * ex * w + x * w, hz + (eye + z) * h]), { lift: 0.95 }));
    put("head", "#1d2230", () => stroke(f.head, [[CX - w * 0.9, hz + (eye + 0.1) * h, 0.2], [CX, hz + (eye + 0.1) * h, 0.24], [CX + w * 0.9, hz + (eye + 0.1) * h, 0.2]], { lift: 0.9, steps: low ? 1 : 6 }));
  }
}
