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

/** Spiky hair: a cap and thick locks that stand off the head, the front ones falling over the brow. */
export function spikyHair(H, { locks = 15, colour = "hair", long = 1 } = {}) {
  const half = [[[0, 0.79, 0.4], [0.09, 0.8, 0.39], [0.19, 0.78, 0.34], [0.275, 0.72, 0.22], [0.332, 0.6, 0.075], [0.345, 0.5, -0.11], [0.2, 0.36, -0.45], [0, 0.34, -0.5]], [[0, 0.93, 0.34], [0.09, 0.935, 0.33], [0.19, 0.91, 0.28], [0.285, 0.86, 0.16], [0.34, 0.77, 0.03], [0.355, 0.72, -0.15], [0.235, 0.62, -0.5], [0, 0.6, -0.55]], [[0, 1.05, 0.12], [0.08, 1.045, 0.12], [0.16, 1.02, 0.09], [0.22, 0.98, 0.03], [0.25, 0.95, -0.05], [0.24, 0.92, -0.19], [0.16, 0.9, -0.4], [0, 0.9, -0.45]], [[0, 1.075, -0.06], [0.03, 1.075, -0.07], [0.06, 1.07, -0.09], [0.08, 1.06, -0.11], [0.08, 1.055, -0.14], [0.07, 1.05, -0.17], [0.04, 1.045, -0.2], [0, 1.045, -0.21]]];
  const cap = skin(half.map((h) => [...h, ...h.slice(1, 7).reverse().map(([x, y, z]) => [-x, y, z])]), "head", { colour, bottom: true }), list = [{ ...cap, points: cap.points.map(([x, y, z]) => [H.at[0] + x * H.high, H.at[1] + y * H.high, H.at[2] + z * H.high]) }], c = [0, 0.66, -0.04];
  for (let i = 0; i < locks; i += 1) {
    // Spread over the upper head; each lock leaves the head, then bends down and ends in a point.
    const up = 1 - (i + 0.5) / locks * 1.15, a = i * 2.39996 + 0.4, r = Math.sqrt(Math.max(0, 1 - up * up)), d = [Math.cos(a) * r, up, Math.sin(a) * r * 1.15], front = d[2] > 0.45 && up < 0.75, at = (k, drop) => [c[0] + d[0] * 0.3 * k, c[1] + d[1] * 0.36 * k - drop, c[2] + d[2] * 0.4 * k], w = 0.135;
    list.push(lock(H, front ? [[...at(0.85, 0), w, 0.05], [...at(1.25, 0.02), w, 0.07], [...at(1.38, 0.17), w * 0.7, 0.05], [...at(1.36, 0.3), 0.02, 0.015]] : [[...at(0.75, 0), w, 0.06], [...at(1.25, 0), w * 1.15, 0.1], [...at(1.62 * long, 0.06), w * 0.75, 0.07], [...at(1.95 * long, 0.2), 0.02, 0.015]], { colour, side: Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0] }));
  }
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
