// Big pieces for low-poly people: a long coat with flare and a lining, a fur collar of spikes, spiky hair, a sword, a flame.
import { skin, add, sub, unit, cross, along } from "./kit.js";
import { around, block, hangs } from "./wear.js";
import { trunk } from "./hero-body.js";
import { lock } from "./hero-head.js";

/** A coat open in front: outside, lining and gold edges. rows: [height, how far off the body]; below the hips it flares. */
export function coat(Y, J, { rows, flare = 0.5, outside = "coat", lining = "lining", edge = "gold" }) {
  const low = rows[rows.length - 1][0], ring = (y, off) => (y >= 0.93 ? around(y, off) : around(0.93, off).map(([x, , z]) => { const k = 1 + (flare * (0.93 - y)) / (0.93 - low); return [x * k, y, (z + 0.01) * k * (z < 0 ? 1.12 : 1) - 0.01]; }));
  const hang = hangs(Y, J), bones = (p) => (p[1] > Y.hips ? trunk(p[1], Y) : hang(p)), open = (name) => (r, c) => (c === 0 || c === 13 ? null : r === rows.length - 1 ? edge : name);
  const all = [...rows.slice(0, -1), [low + 0.03, rows[rows.length - 1][1]], rows[rows.length - 1]], shell = (off, name) => skin(all.map(([y, o]) => ring(y, o + off)), bones, { colour: open(name) });
  const inner = shell(-0.007, lining), out = [{ ...shell(0, outside), open: true }, { ...inner, open: true, faces: inner.faces.map((f) => ({ ...f, v: [...f.v].reverse() })) }];
  // The front edges: a thick band down both sides of the opening.
  for (const c of [1, 13]) { const line = all.map(([y, o]) => ring(y, o - 0.0035)[c]), rowsOf = line.map((p, i) => { const side = unit(sub(ring(all[i][0], all[i][1])[c === 1 ? 2 : 12], p)), outw = unit([p[0], 0, p[2] + 0.02]), w = 0.016; return [add(p, outw, 0.007), add(add(p, side, w), outw, 0.007), add(add(p, side, w), outw, -0.007), add(p, outw, -0.007)]; }); out.push(skin(rowsOf, bones, { colour: edge, top: true, bottom: true })); }
  return out;
}

/** A collar of big fur spikes round the shoulders, open in front. */
export function furCollar({ count = 9, colour = "fur", y = 1.475, wide = 0.165, deep = 0.12, size = 1 } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const a = ((48 + (264 * i) / (count - 1)) * Math.PI) / 180, out = unit([Math.sin(a), 0.3 + 0.3 * (i % 2), Math.cos(a) * 0.9]), side = unit(cross([0, 1, 0], out)), up = cross(out, side), big = size * (1 + 0.25 * ((i * 7) % 3 === 0));
    return block([Math.sin(a) * wide, y + 0.01 * (i % 2), Math.cos(a) * deep - 0.025], [0.075 * big, 0.06 * big, 0.105 * big], colour, "chest", { x: side, y: up, z: out, cut: 0.82 });
  });
}

// Locks laid by hand, [x, y, z, half width, thickness] in head units: a swept fringe, pieces before the ears, spikes back and up.
const SWEPT = [
  [[0.16, 1.03, 0.2, 0.15, 0.07], [0.02, 0.93, 0.44, 0.13, 0.055], [-0.13, 0.76, 0.485, 0.08, 0.035], [-0.2, 0.6, 0.47, 0.008, 0.008]],
  [[0.2, 1.02, 0.18, 0.13, 0.07], [0.12, 0.9, 0.45, 0.11, 0.05], [0.04, 0.74, 0.49, 0.065, 0.03], [0.0, 0.55, 0.475, 0.008, 0.008]],
  [[0.14, 1.04, 0.18, 0.13, 0.07], [0.25, 0.9, 0.39, 0.11, 0.055], [0.29, 0.72, 0.4, 0.07, 0.032], [0.27, 0.54, 0.39, 0.008, 0.008]],
  [[-0.1, 1.05, 0.17, 0.14, 0.072], [-0.27, 0.9, 0.34, 0.12, 0.055], [-0.33, 0.7, 0.34, 0.075, 0.033], [-0.32, 0.52, 0.34, 0.008, 0.008]],
];
const SIDE = [
  [[0.22, 1.0, 0.06, 0.14, 0.08], [0.37, 0.84, 0.1, 0.11, 0.06], [0.4, 0.66, 0.12, 0.07, 0.035], [0.38, 0.5, 0.15, 0.008, 0.008]],
  [[0.2, 1.02, -0.16, 0.16, 0.085], [0.38, 0.9, -0.24, 0.14, 0.07], [0.45, 0.72, -0.3, 0.09, 0.04], [0.52, 0.6, -0.34, 0.008, 0.008]],
  [[0.14, 1.0, -0.3, 0.16, 0.08], [0.24, 0.78, -0.5, 0.14, 0.065], [0.27, 0.52, -0.52, 0.09, 0.04], [0.32, 0.28, -0.46, 0.008, 0.008]],
];
const CROWN = [
  [[0.0, 0.98, 0.14, 0.17, 0.08], [-0.03, 1.13, 0.05, 0.14, 0.085], [-0.1, 1.17, -0.12, 0.09, 0.05], [-0.2, 1.11, -0.26, 0.008, 0.008]],
  [[0.1, 0.98, 0.04, 0.16, 0.08], [0.19, 1.11, -0.08, 0.12, 0.07], [0.29, 1.1, -0.24, 0.07, 0.04], [0.38, 1.0, -0.38, 0.008, 0.008]],
  [[-0.02, 1.0, -0.14, 0.18, 0.085], [0.0, 1.06, -0.36, 0.14, 0.08], [0.02, 0.9, -0.54, 0.1, 0.05], [0.04, 0.72, -0.62, 0.008, 0.008]],
  [[0.0, 0.94, -0.3, 0.17, 0.08], [0.0, 0.72, -0.54, 0.15, 0.065], [0.0, 0.46, -0.54, 0.1, 0.04], [0.0, 0.2, -0.47, 0.008, 0.008]],
];
/** Swept, spiky hair: a cap and a dozen or two big locks. */
export function spikyHair(H, { colour = "hair" } = {}) {
  const half = [[[0, 0.82, 0.4], [0.09, 0.82, 0.39], [0.19, 0.77, 0.34], [0.275, 0.68, 0.22], [0.338, 0.6, 0.075], [0.35, 0.5, -0.11], [0.2, 0.26, -0.46], [0, 0.22, -0.5]], [[0, 0.95, 0.34], [0.09, 0.955, 0.33], [0.19, 0.93, 0.28], [0.29, 0.87, 0.16], [0.35, 0.78, 0.03], [0.362, 0.7, -0.16], [0.24, 0.58, -0.52], [0, 0.56, -0.56]], [[0, 1.07, 0.12], [0.08, 1.065, 0.12], [0.17, 1.04, 0.09], [0.235, 1.0, 0.03], [0.265, 0.965, -0.05], [0.255, 0.93, -0.19], [0.165, 0.91, -0.42], [0, 0.91, -0.47]], [[0, 1.11, -0.06], [0.03, 1.11, -0.07], [0.06, 1.1, -0.09], [0.08, 1.09, -0.11], [0.082, 1.085, -0.14], [0.07, 1.08, -0.17], [0.04, 1.075, -0.2], [0, 1.075, -0.21]]];
  const cap = skin(half.map((h) => [...h, ...h.slice(1, 7).reverse().map(([x, y, z]) => [-x, y, z])]), "head", { colour, bottom: true });
  const list = [{ ...cap, points: cap.points.map(([x, y, z]) => [H.at[0] + x * H.high, H.at[1] + y * H.high, H.at[2] + z * H.high]) }], flip = (line) => line.map(([x, ...r]) => [-x, ...r]), add = (line, side) => list.push(lock(H, line, { colour, side }));
  for (const line of SWEPT) add(line, [1, 0, 0]);
  for (const line of SIDE) { add(line, [0, 0, -1]); add(flip(line), [0, 0, 1]); }
  CROWN.forEach((line, i) => add(line, i < 2 ? [1, 0, 0] : [-1, 0, 0]));
  return list;
}

/** A sword in the right hand, pointing down and forward when the arm hangs. */
export function sword(J, { blade = "coat", core = "lining", metal = "gold", long = 0.86 } = {}) {
  const { p: W, d, out, fore } = along([J.elbow, J.wrist], 1), g = add(add(W, d, 0.06), out, -0.028), b = unit(add(add(add([0, 0, 0], fore, 0.45), d, 0.9), out, -0.25)), n = unit(cross(b, out)), how = { x: out, y: n, z: b }, at = (k) => add(g, b, k);
  const list = [block(at(-0.02), [0.013, 0.013, 0.075], blade, "hand_r", how), block(at(-0.105), [0.02, 0.02, 0.016], metal, "hand_r", how), block(at(0.07), [0.018, 0.085, 0.016], metal, "hand_r", how), block(at(0.09 + long * 0.44), [0.008, 0.04, long * 0.44], blade, "hand_r", how), block(at(0.09 + long * 0.88 + 0.06), [0.008, 0.04, 0.06], blade, "hand_r", { ...how, cut: 0.97 }), block(at(0.1 + long * 0.4), [0.0115, 0.013, long * 0.4], core, "hand_r", how)];
  return list.map((p) => ({ ...p, points: p.points.map(([x, y, z]) => [-x, y, z]) }));
}

/** Tongues of fire that rise from a place, given in the world of a pose: `back` brings each point to the rest pose. */
export function flame(at, back, { colours = ["fire", "lining", "glow"], bone = "hand_l", size = 1 } = {}) {
  const tongues = [[0, 0, 0, 1.25, 0], [0.03, 0.01, 0.012, 0.8, 1], [-0.028, 0.005, -0.014, 0.9, 1], [0.004, 0.03, -0.004, 0.55, 2], [-0.006, 0.02, 0.03, 0.6, 0], [0.012, 0.012, -0.03, 0.62, 0]];
  return tongues.map(([x, y, z, k, c], i) => { const piece = block([at[0] + x * size, at[1] + (y + 0.06 * k) * size, at[2] + z * size], [0.034 * k * size, 0.034 * k * size, 0.075 * k * size], colours[c], bone, { x: [1, 0, 0], y: [0, 0, 1], z: unit([0.18 * Math.sin(i * 2.1), 1, 0.18 * Math.cos(i * 2.1)]), cut: 0.9 }); return { ...piece, points: piece.points.map(back) }; });
}
