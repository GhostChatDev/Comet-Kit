// What the northman carries: a broad sword, a round shield, a long axe. Drawn for the left side; the right hand takes the mirrored piece.
import { gripOf } from "./hero-body.js";
import { skin, along, add, unit, cross } from "./kit.js";
import { disc, block } from "./wear.js";

/** The way something lies in a fist: out by the thumb, `drop` leans it towards the fingertips. */
function held(J, drop) { const g = gripOf(J, 1.2), way = unit(add(g.fore, g.d, drop)), flat = g.out, edge = unit(cross(flat, way)); return { p: g.p, way, flat, edge, at: (l, e = 0, f = 0) => add(add(add(g.p, way, l), edge, e), flat, f) }; }
const rod = (h, list, colour, n = 6) => skin(list.map(([l, r]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return h.at(l, Math.cos(a) * r, Math.sin(a) * r); })), "hand_l", { colour, top: true, bottom: true });

export function sword(J, { drop = 0.95 } = {}) {
  const h = held(J, drop), blade = (l, w, t) => [h.at(l, w, 0), h.at(l, w * 0.35, t), h.at(l, -w * 0.35, t), h.at(l, -w, 0), h.at(l, -w * 0.35, -t), h.at(l, w * 0.35, -t)];
  return [
    rod(h, [[-0.075, 0.016], [0.09, 0.018]], "dark"), rod(h, [[-0.125, 0.018], [-0.105, 0.034], [-0.085, 0.034], [-0.07, 0.018]], "bronze"),
    skin([[-0.105, 0.012, 0.012, 0.016], [-0.05, 0.022, 0.0, 0.022], [0.05, 0.022, 0.0, 0.022], [0.105, 0.012, 0.012, 0.016]].map(([e, a, b, f]) => [h.at(0.105 + b + a, e, f), h.at(0.105 + b + a, e, -f), h.at(0.105 + b - a, e, -f), h.at(0.105 + b - a, e, f)]), "hand_l", { colour: "bronze", top: true, bottom: true }),
    skin([blade(0.12, 0.042, 0.011), blade(0.6, 0.05, 0.01), blade(0.7, 0.042, 0.008), blade(0.83, 0.003, 0.001)], "hand_l", { colour: "steel", top: true, bottom: true }),
  ];
}

export function shield(J, { size = 0.32, face = 0.62 } = {}) {
  const f = along([J.elbow, J.wrist], 0.85), out = unit(add(f.out, f.fore, face)), at = add(add(f.p, out, 0.082), f.fore, 0.03), up = f.d.map((v) => -v), n = 12, bone = "forearm_l", list = [];
  const plate = disc(at, out, [[size * 0.94, 0.0], [size * 0.9, 0.022], [size * 0.2, 0.05]], "leather", bone, { n, up }); plate.faces.forEach((g, i) => { if (i >= n && i < 2 * n) g.c = Math.floor((i % n) / 3) % 2 ? "moss" : "leather"; if (i === 2 * n) g.c = "dark"; }); list.push(plate);
  list.push(skin([[0.9, -0.012], [1, -0.006], [1.01, 0.022], [0.95, 0.036], [0.87, 0.028], [0.9, -0.012]].map(([r, h]) => { const x = unit(cross(up, out)), y = cross(out, x); return Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return add(add(add(at, out, h), x, Math.cos(a) * r * size), y, Math.sin(a) * r * size); }); }), bone, { colour: "steel" }));
  list.push(disc(at, out, [[size * 0.3, 0.03], [size * 0.29, 0.056], [size * 0.2, 0.06], [size * 0.19, 0.085], [size * 0.09, 0.108]], (r) => (r < 2 ? "bronze" : "steel"), bone, { n: 8, up }));
  const x = unit(cross(up, out)), y = cross(out, x); for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) list.push(block(add(add(add(at, out, 0.036), x, a * size * 0.62), y, b * size * 0.62), [a ? size * 0.26 : 0.016, b ? size * 0.26 : 0.016, 0.01], "bronze", bone, { x, y, z: out, cut: 0.1 }));
  list.push(block(add(at, out, -0.012), [0.028, size * 0.84, 0.012], "leather", bone, { x, y, z: out }), block(add(at, out, -0.012), [size * 0.84, 0.024, 0.01], "leather", bone, { x, y, z: out }));
  return list;
}

/** Two-handed: carried in one fist near its middle. */
export function axe(J, { drop = 0.5 } = {}) {
  const h = held(J, drop), wing = (e, a, b, t) => [h.at(a, e, t), h.at(b, e, t), h.at(b, e, -t), h.at(a, e, -t)];
  return [
    rod(h, [[-0.55, 0.012], [-0.53, 0.024], [-0.5, 0.021], [0.65, 0.021], [0.71, 0.014]], (r) => (r < 2 ? "bronze" : "leather")), rod(h, [[-0.1, 0.0235], [0.12, 0.0235]], "dark"), rod(h, [[0.34, 0.022], [0.35, 0.028], [0.38, 0.028], [0.39, 0.022]], "bronze"),
    skin([wing(-0.045, 0.49, 0.61, 0.026), wing(0.04, 0.48, 0.62, 0.03), wing(0.12, 0.45, 0.65, 0.018), wing(0.235, 0.33, 0.76, 0.005), wing(0.27, 0.41, 0.71, 0.001)], "hand_l", { colour: (r) => (r === 0 ? "bronze" : "steel"), top: true, bottom: true }),
    skin([wing(-0.035, 0.51, 0.59, 0.022), wing(-0.15, 0.53, 0.57, 0.004)], "hand_l", { colour: "steel", top: true, bottom: true }),
  ];
}
