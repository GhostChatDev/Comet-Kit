// What the people of today wear on their heads and backs and hold in their hands, for the emergency and care trades.
import { skin, add, unit } from "./kit.js";
import { disc, block, strap } from "./wear.js";
import { tube, turnedShape } from "./modern-wear.js";
import { inHand, onBone } from "./modern-base.js";

/** A firefighter's helmet: a high dome with a comb, a brim long at the back, a shield in front, a chin strap. */
export function fireHelmet(p, { colour = "red", badge = "silver", comb = "stripe" } = {}) {
  const at = [0, 1.728, -0.002];
  p.put(turnedShape(at, [[0.155, -0.026, 0.19, -0.022], [0.158, -0.012, 0.195, -0.022], [0.116, 0.014, 0.145, -0.004], [0.112, 0.055, 0.138], [0.094, 0.1, 0.114], [0.058, 0.13, 0.072], [0.012, 0.142, 0.018]], colour, "head", { n: 12 }));
  p.put(tube([[0, 1.77, 0.142], [0, 1.83, 0.116], [0, 1.875, 0.058], [0, 1.892, -0.01], [0, 1.87, -0.075], [0, 1.82, -0.12], [0, 1.755, -0.145]], [0.012, 0.018, 0.02, 0.02, 0.019, 0.016, 0.01], comb, "head", { n: 5 }));
  p.put(disc([0, 1.792, 0.138], [0, 0.3, 1], [[0.044, -0.012], [0.046, 0.006], [0.032, 0.012], [0.016, 0.02]], (r) => (r === 1 ? "dark" : badge), "head", { n: 5, up: [0, -1, 0] }));
  for (const s of [1, -1]) p.put(tube([[s * 0.104, 1.735, -0.006], [s * 0.096, 1.66, 0.028], [s * 0.066, 1.575, 0.074], [0, 1.542, 0.096]], 0.0075, "dark", "head", { n: 4, flat: 0.5 }), disc([s * 0.11, 1.748, -0.004], [s, 0, 0], [[0.018, -0.008], [0.019, 0.006], [0.008, 0.012]], badge, "head", { n: 6 }));
}
/** An air bottle on the back with two straps over the shoulders. */
export function airTank(p, { metal = "silver", strapColour = "dark", z = -0.242 } = {}) {
  const at = [0, 1.06, z];
  p.put(block([0, 1.25, z + 0.075], [0.11, 0.17, 0.02], strapColour, "chest", { cut: 0.15 }));
  p.put(turnedShape(at, [[0.02, -0.01], [0.064, 0.015], [0.078, 0.06], [0.078, 0.36], [0.062, 0.415], [0.028, 0.44], [0.022, 0.465]], metal, "chest", { n: 8 }));
  for (const y of [0.09, 0.3]) p.put(turnedShape(at, [[0.082, y], [0.085, y + 0.012], [0.085, y + 0.042], [0.082, y + 0.054]], strapColour, "chest", { n: 8, top: false, bottom: false }));
  p.put(block([0, 1.54, z], [0.022, 0.03, 0.022], "red", "chest", { cut: 0.3 }), block([0, 1.035, z], [0.03, 0.03, 0.028], strapColour, "chest", { cut: 0.3 }));
  for (const s of [1, -1]) {
    p.put(tube([[s * 0.085, 1.4, z + 0.07], [s * 0.1, 1.5, z + 0.1], [s * 0.112, 1.545, -0.035], [s * 0.118, 1.5, 0.095], [s * 0.118, 1.42, 0.165], [s * 0.112, 1.33, 0.2]], 0.026, strapColour, "chest", { n: 4, flat: 0.45, face: [1, 0, 0] }));
    p.put(strap([[s * 1.75, 1.345], [s * 1.8, 1.2], [s * 2.3, 1.08], [s * 3.6, 1.06]], p.Y, strapColour, { off: 0.04, wide: 0.022, table: p.table, steps: 7 }), block([s * 0.112, 1.34, 0.214], [0.026, 0.022, 0.012], metal, "chest", { cut: 0.25 }));
  }
}
/** A fire axe in the fist: a wooden haft with a grip, a red head with a bright edge and a pick behind. */
export function fireAxe(p, side = "r") {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, way = unit([s * 0.32, 0.76, 0.56]), flat = unit([1, -0.2 * s, 0]), edge = unit([0, -way[2], way[1]]), at = (l, e = 0, f = 0) => add(add(add(g, way, l), edge, e), flat, f);
    const rod = (list, colour) => skin(list.map(([l, r]) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return at(l, Math.cos(a) * r, Math.sin(a) * r * 0.85); })), "hand_r", { colour, top: true, bottom: true });
    const wing = (e, a, b, t) => [at(a, e, t), at(b, e, t), at(b, e, -t), at(a, e, -t)], head = (rows, colour) => skin(rows, "hand_r", { colour, top: true, bottom: true });
    // The edge looks forward and down, the pick back.
    return [rod([[-0.34, 0.016], [-0.31, 0.028], [-0.27, 0.02], [0.3, 0.019], [0.58, 0.02], [0.63, 0.016]], "wood"), rod([[-0.27, 0.022], [-0.05, 0.022]], "dark"),
      head([wing(0.036, 0.46, 0.57, 0.028), wing(-0.032, 0.46, 0.57, 0.03), wing(-0.105, 0.435, 0.6, 0.017)], "red"), head([wing(-0.105, 0.435, 0.6, 0.017), wing(-0.165, 0.38, 0.635, 0.002)], "silver"),
      head([wing(0.036, 0.478, 0.555, 0.022), wing(0.1, 0.5, 0.54, 0.012), wing(0.17, 0.47, 0.485, 0.002)], "red")];
  });
}
/** A stethoscope round the neck, its two ends on the chest. */
export function stethoscope(p, { line = "dark", metal = "silver" } = {}) {
  const w = p.woman, y = (v) => p.h(v), path = [[-0.062, y(1.25), w ? 0.162 : 0.182], [-0.07, y(1.34), w ? 0.142 : 0.178], [-0.072, y(1.445), 0.088], [-0.07, y(1.515), 0.02], [-0.048, y(1.545), -0.05], [0, y(1.55), -0.072], [0.048, y(1.545), -0.05], [0.07, y(1.515), 0.02], [0.072, y(1.445), 0.088], [0.064, y(1.36), w ? 0.132 : 0.176], [0.05, y(1.31), w ? 0.156 : 0.182]];
  p.put(tube(path, 0.0085, line, "chest", { n: 5 }));
  p.put(disc([-0.062, y(1.232), w ? 0.168 : 0.188], [0, 0, 1], [[0.028, -0.006], [0.031, 0.006], [0.022, 0.012], [0.01, 0.018]], (r) => (r === 1 ? line : metal), "chest", { n: 8 }));
  for (const s of [-0.014, 0.014]) p.put(tube([[0.05, y(1.31), w ? 0.156 : 0.182], [0.05 + s, y(1.262), w ? 0.166 : 0.188], [0.05 + s * 1.2, y(1.23), w ? 0.168 : 0.19]], 0.006, metal, "chest", { n: 4 }));
}
/** A clipboard with its sheet and clip, held against the body in the left arm. */
export function clipboard(p, { board = "board", clip = "silver" } = {}) {
  onBone(p, "hand_l", (w) => {
    const g = w.to([p.J.wrist[0] + 0.03, p.J.wrist[1] - 0.045, p.J.wrist[2]]), x = unit([0.97, 0.12, -0.2]), z = unit([0.2, 0, 0.97]), y = unit([-0.12, 1, 0.02]), at = (a, b, c) => add(add(add(g, x, a), y, b), z, c), c = [-0.01, 0.115, 0.012], how = { x, y, z };
    const part = (a, b, d, half, colour, cut = 0.06) => block(at(c[0] + a, c[1] + b, c[2] + d), half, colour, "hand_l", { ...how, cut });
    return [part(0, 0, 0, [0.088, 0.122, 0.008], board), part(0, -0.006, 0.01, [0.074, 0.102, 0.004], "white", 0), part(0, 0.11, 0.014, [0.032, 0.016, 0.008], clip, 0.25), ...[0.05, 0.018, -0.014, -0.046].map((b, i) => part(i % 2 ? -0.008 : 0, b, 0.0145, [i % 2 ? 0.05 : 0.058, 0.0045, 0.001], "shade", 0))];
  });
}
