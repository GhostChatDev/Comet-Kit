// What is carried: bags, cases, books, cups, phones, parcels, a backpack.
import { add, unit, cross } from "./kit.js";
import { block, strap } from "./wear.js";
import { tube, turnedShape } from "./modern-wear.js";
import { inHand, onBone } from "./modern-base.js";

/** A case hanging from the fist. size: half widths [thick, high, long]; turn: how far it is turned to be seen. */
export function caseBag(p, side, { colour, trim = colour, lock = "silver", size = [0.04, 0.115, 0.17], turn = 0.6, mark } = {}) {
  inHand(p, side, (g) => {
    const s = side === "l" ? 1 : -1, z = unit([-s * turn, 0, 1]), x = cross([0, 1, 0], z), how = { x, z }, bone = `hand_${side}`, [a, b, c] = size, at = (u, v, w) => add(add(add(g, x, u), [0, 1, 0], v), z, w), y = -0.055 - b;
    const list = [tube([at(0, y + b, -0.055), at(0, -0.004, -0.038), at(0, -0.004, 0.038), at(0, y + b, 0.055)], 0.011, trim, bone, { n: 5 }), block(at(0, y, 0), [a, b, c], colour, bone, { ...how, cut: 0.1 }),
      block(at(0, y + b * 0.62, 0), [a + 0.004, b * 0.4, c + 0.004], trim, bone, { ...how, cut: 0.1 }), ...[-0.5, 0.5].map((k) => block(at(s * (a + 0.006), y + b * 0.3, k * c), [0.008, 0.022, 0.018], lock, bone, { ...how, cut: 0.2 }))];
    if (mark) for (const u of [a + 0.006, -a - 0.006]) list.push(...heart((v, w) => at(u, y - b * 0.2 + v, w), x, mark, bone));
    return list;
  });
}
/** Our own care mark: a heart. */
export function heart(at, out, colour, bone, k = 0.055) {
  const rim = [[0, -0.85], [0.95, 0.1], [0.82, 0.68], [0.4, 0.82], [0, 0.45], [-0.4, 0.82], [-0.82, 0.68], [-0.95, 0.1]], n = rim.length, ring = (d) => rim.map(([w, v]) => add(at(v * k, w * k), out, d));
  return [{ points: [...ring(0.004), ...ring(-0.004)], faces: [{ v: rim.map((_, i) => i), c: colour }, { v: rim.map((_, i) => 2 * n - 1 - i), c: colour }, ...rim.map((_, i) => ({ v: [i, i + n, ((i + 1) % n) + n, (i + 1) % n], c: colour }))], bones: Array(2 * n).fill([[bone, 1]]) }];
}
/** A cup of coffee with a lid and a sleeve, or a water bottle. */
export function cup(p, side, { body = "white", band, lid = "dark", bottle = false } = {}) {
  inHand(p, side, (g) => {
    const c = add(g, [0, -0.05, 0.004]), bone = `hand_${side}`;
    if (bottle) return [turnedShape(c, [[0.03, -0.02], [0.037, -0.005], [0.037, 0.13], [0.022, 0.158], [0.017, 0.17]], body, bone, { n: 8 }), turnedShape(c, [[0.039, 0.02], [0.039, 0.09]], band, bone, { n: 8, top: false, bottom: false }), turnedShape(c, [[0.022, 0.168], [0.022, 0.196], [0.012, 0.21]], lid, bone, { n: 8 })];
    return [turnedShape(c, [[0.032, -0.02], [0.044, 0.13]], body, bone, { n: 10 }), turnedShape(c, [[0.04, 0.025], [0.045, 0.085]], band, bone, { n: 10, top: false, bottom: false }), turnedShape(c, [[0.048, 0.128], [0.048, 0.142], [0.038, 0.146], [0.035, 0.162], [0.022, 0.166]], lid, bone, { n: 10 })];
  });
}
/** A phone held up, its screen to the face. */
export function phone(p, side, { shell = "dark", screen }) {
  inHand(p, side, (g) => {
    const y = unit([0, 0.82, 0.57]), x = [1, 0, 0], z = cross(x, y), how = { x, y, z }, bone = `hand_${side}`, c = add(add(g, y, 0.06), z, -0.012);
    return [block(c, [0.038, 0.076, 0.008], shell, bone, { ...how, cut: 0.18 }), block(add(c, z, -0.008), [0.031, 0.066, 0.002], screen, bone, how), block(add(add(c, z, 0.009), y, 0.05), [0.012, 0.012, 0.003], screen, bone, { ...how, cut: 0.4 })];
  });
}
/** A stack of books held in the arm: covers [colour, ...] from the lowest. */
export function books(p, covers) {
  onBone(p, "hand_l", (w) => {
    const g = w.to([p.J.wrist[0] + 0.025, p.J.wrist[1] - 0.04, p.J.wrist[2]]), list = [];
    let y = g[1] + 0.035;
    covers.forEach((cover, i) => {
      const half = [0.092 - i * 0.008, 0.021, 0.122 - i * 0.01], turn = (i - 1) * 0.16 + 0.25, z = [Math.sin(turn), 0, Math.cos(turn)], x = cross([0, 1, 0], z), c = [g[0] - 0.015, y, g[2] + 0.025], how = { x, z }, at = (u, v, d) => add(add(add(c, x, u), [0, 1, 0], v), z, d);
      list.push(block(at(0.004, 0, -0.004), [half[0] - 0.006, half[1] - 0.006, half[2] - 0.006], "white", "hand_l", how), block(at(0, half[1] - 0.004, 0), [half[0], 0.006, half[2]], cover, "hand_l", how), block(at(0, -half[1] + 0.004, 0), [half[0], 0.006, half[2]], cover, "hand_l", how), block(at(-half[0] + 0.006, 0, 0), [0.008, half[1], half[2]], cover, "hand_l", how));
      y += half[1] * 2 + 0.002;
    });
    return list;
  });
}
/** An apple in an open hand. */
export function apple(p, side, { red = "red", leaf = "leaf" } = {}) {
  onBone(p, `hand_${side}`, (w) => {
    const s = side === "l" ? 1 : -1, g = w.to([s * (p.J.wrist[0] + 0.035), p.J.wrist[1] - 0.055, p.J.wrist[2] + 0.005]), c = add(g, [0, 0.038, 0]), bone = `hand_${side}`;
    return [turnedShape(c, [[0.018, -0.036], [0.04, -0.022], [0.046, 0.008], [0.036, 0.034], [0.012, 0.03]], red, bone, { n: 9 }), tube([add(c, [0, 0.028, 0]), add(c, [0.006, 0.055, 0])], 0.004, "dark", bone, { n: 4 }), block(add(c, [0.022, 0.05, 0]), [0.018, 0.003, 0.01], leaf, bone, { cut: 0.6 })];
  });
}
/** A parcel held on the forearm: brown paper, tape and a label. */
export function parcel(p, { paper = "card", tape = "tape" } = {}) {
  onBone(p, "hand_l", (w) => {
    const g = w.to([p.J.wrist[0] + 0.03, p.J.wrist[1] - 0.045, p.J.wrist[2]]), z = unit([0.22, 0, 1]), x = cross([0, 1, 0], z), c = add(add(g, [0, 1, 0], 0.125), x, -0.05), how = { x, z }, at = (u, v, d) => add(add(add(c, x, u), [0, 1, 0], v), z, d);
    return [block(c, [0.14, 0.095, 0.11], paper, "hand_l", { ...how, cut: 0.04 }), block(c, [0.028, 0.098, 0.113], tape, "hand_l", how), block(at(-0.078, 0.02, 0.113), [0.045, 0.035, 0.002], "white", "hand_l", how), ...[0.033, 0.016].map((v) => block(at(-0.078, v, 0.116), [0.032, 0.0035, 0.001], "dark", "hand_l", how))];
  });
}
/** A square box bag on the back, for hot food: a lid, a stripe, two straps. */
export function boxBag(p, { cloth, stripe, strapColour = "dark" }) {
  const c = [0, 1.31, -0.31];
  p.put(block(c, [0.2, 0.21, 0.135], cloth, "chest", { cut: 0.08 }), block([0, 1.525, -0.31], [0.212, 0.032, 0.147], cloth, "chest", { cut: 0.25 }), block([0, 1.49, -0.31], [0.206, 0.008, 0.141], strapColour, "chest"), block([0, 1.19, -0.31], [0.205, 0.03, 0.14], stripe, "chest", { cut: 0.02 }), block([0, 1.34, -0.447], [0.075, 0.075, 0.006], stripe, "chest", { cut: 0.45 }), block([0, 1.34, -0.455], [0.04, 0.012, 0.004], cloth, "chest"), tube([[-0.06, 1.55, -0.31], [-0.045, 1.6, -0.31], [0.045, 1.6, -0.31], [0.06, 1.55, -0.31]], 0.012, strapColour, "chest", { n: 4 }));
  shoulderStraps(p, strapColour, -0.18);
}
/** Two straps over the shoulders that come back under the arms. */
export function shoulderStraps(p, colour, z) {
  const h = p.h, w = p.woman ? 0.82 : 1, out = p.wide > 1.1 ? 0.008 : 0;
  for (const s of [1, -1]) {
    p.put(tube([[s * 0.09 * w, h(1.4), z], [s * 0.1 * w, h(1.49), z + 0.045], [s * 0.108 * w, h(1.522), -0.03], [s * 0.11 * w, h(1.48), p.woman ? 0.078 : 0.1], [s * 0.11 * w, h(1.41), (p.woman ? 0.116 : 0.158) + out], [s * 0.108 * w, h(1.32), (p.woman ? 0.14 : 0.176) + out]], 0.022, colour, "chest", { n: 4, flat: 0.45, face: [1, 0, 0] }));
    p.put(strap([[s * 1.75, h(1.33)], [s * 1.9, h(1.2)], [s * 2.6, h(1.1)], [s * 4.6, h(1.1)]], p.Y, colour, { off: 0.03, wide: 0.02, table: p.table, steps: 6 }));
  }
}
/** A rounded backpack with a front pocket. */
export function backpack(p, { cloth, pocketColour, trim = "dark" }) {
  const y = p.h(1.0), z = p.woman ? -0.195 : -0.24;
  const ring = (dy, rx, rz) => [rx, dy, rz, 0];
  p.put(turnedShape([0, y, z], [ring(0, 0.1, 0.06), ring(0.04, 0.15, 0.09), ring(0.24, 0.155, 0.095), ring(0.36, 0.13, 0.08), ring(0.41, 0.07, 0.05)], cloth, "chest", { n: 8 }));
  p.put(block([0, y + 0.11, z - 0.09], [0.105, 0.078, 0.032], pocketColour, "chest", { cut: 0.3 }), block([0, y + 0.165, z - 0.123], [0.085, 0.006, 0.004], trim, "chest"), tube([[-0.05, y + 0.39, z], [-0.03, y + 0.45, z + 0.01], [0.03, y + 0.45, z + 0.01], [0.05, y + 0.39, z]], 0.01, trim, "chest", { n: 4 }), tube([[-0.14, y + 0.22, z - 0.04], [-0.08, y + 0.29, z - 0.098], [0.08, y + 0.29, z - 0.098], [0.14, y + 0.22, z - 0.04]], 0.007, trim, "chest", { n: 4 }));
  shoulderStraps(p, trim, z + 0.07);
}
