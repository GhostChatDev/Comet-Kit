// The bare person: head, neck, trunk, arms with hands, legs. Clothes go on top (clothes.mjs).
import { ring, add, lerp } from "./shapes.mjs";
import { bend, trunk } from "./rig.mjs";

/** The head: eight sides, the chin a point, the face two broad planes that meet down the middle. */
export function head(mesh, m, skin) {
  const f = m.female ? 0.93 : 1;
  const R = [[52.6, 1.0, 0.9, 1.9], [53.8, 2.5 * f, 2.2, 1.2], [55.6, 3.55 * f, 3.25, 0.55], [58.2, 3.95, 3.85, 0.1], [61, 3.75, 3.9, -0.1], [63.2, 2.7, 2.9, -0.3], [64.2, 1.0, 1.2, -0.4]];
  mesh.loft(R.map(([y, rx, rz, z]) => ring(0, y, z, rx, rz, 10)), skin, "head", { top: true, bottom: true, more: { part: "head" } });
}

/** neck, shoulders and trunk down to the hips, in the colour of the shirt. */
export function torso(mesh, m, colour, skin) {
  const w = m.broad, F = m.female;
  mesh.loft([ring(0, 49.6, -0.2, 1.7, 1.7, 8), ring(0, 53.6, 0.1, 1.55 * (F ? 0.9 : 1), 1.6, 8)], skin, "chest", { more: { part: "neck" } });
  const R = F
    ? [[32.6, 4.9, 3.2], [35.5, 5.2, 3.3], [39.2, 3.6, 2.6], [43, 4.5, 3.4], [45.4, 4.9, 3.9], [48.4, 5.7, 3.0], [50.8, 3.4, 2.3], [51.6, 1.8, 1.8]]
    : [[32.6, 4.9, 3.2], [35.5, 4.9, 3.2], [39.2, 4.4, 2.9], [43, 5.6, 3.6], [46, 6.5, 3.9], [48.8, 7.0, 3.4], [50.8, 4.2, 2.6], [51.6, 2.0, 2.0]];
  mesh.loft(R.map(([y, rx, rz]) => ring(0, y, 0, rx * w, rz, 10)), colour, trunk(m), { top: true, bottom: true, more: { part: "torso" } });
}

const limb = (mesh, points, radii, colour, bind, n = 6, more) => {
  mesh.loft(points.map((p, i) => ring(p[0], p[1], p[2], radii[i][0], radii[i][1], n)), colour, bind, { top: true, bottom: true, more });
};

/** Arms and hands. `sleeve`: colours and how wide it gets at the wrist. */
export function arms(mesh, m, { upper, lower = upper, skin, glove, cuff, flare = 0, bare = false }) {
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    const sh = [k * m.sx, m.shoulder - 0.4, 0], el = [k * m.elbow[0], m.elbow[1], -0.2], wr = [k * m.wrist[0], m.wrist[1], 0.5];
    const big = (m.female ? 0.92 : 1.14), mid = lerp(sh, el, 0.5), fore = lerp(el, wr, 0.45);
    limb(mesh, [add(sh, [-k * 1.2, 1.4, 0]), sh, mid, el], [[1.2 * big, 1.4], [2.25 * big, 2.2], [1.75 * big, 1.75], [1.55 * big, 1.55]], upper, bend("chest", `arm_${s}`, sh[1] - 0.6, 1.2), 7);
    const wide = 1.15 + flare, shift = (p) => add(p, [0, -flare * 0.5, -flare * 0.2]);
    limb(mesh, [add(el, [0, 0.7, 0]), fore, flare ? shift(wr) : wr], [[1.6 * big, 1.6], [(1.55 + flare * 0.55) * big, 1.55 + flare * 0.6], [wide * big, wide + flare * 0.3]], bare ? skin : lower, bend(`arm_${s}`, `fore_${s}`, el[1], 1.4), 7);
    if (cuff) limb(mesh, [lerp(el, wr, 0.62), add(wr, [k * 0.1, -0.2, 0])], [[1.75 * big + flare * 0.7, 1.75 + flare * 0.7], [1.55 * big + flare * 0.9, 1.6 + flare * 0.9]], cuff, `fore_${s}`, 7);
    // the hand: a wrist, a mitten of fingers and a thumb
    const c = glove || skin, palm = add(wr, [k * 0.35, -1.7, 0.2]);
    limb(mesh, [add(wr, [0, 0.4, 0]), add(palm, [0, 0.3, 0]), add(palm, [k * 0.2, -1.3, 0.15]), add(palm, [k * 0.1, -2.2, 0.35])], [[0.75, 0.9], [0.85, 1.35 * big], [0.75, 1.15 * big], [0.4, 0.7]], c, `hand_${s}`, 6);
    mesh.bar(add(palm, [-k * 0.3, 0.6, 0.9]), add(palm, [-k * 0.7, -1.0, 1.7]), 0.75, 0.75, c, `hand_${s}`, { w2: 0.45, t2: 0.45 });
  }
}

/** Legs in trousers; boots come from clothes.mjs. */
export function legs(mesh, m, trousers, { baggy = 0 } = {}) {
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    const top = [k * (m.hip - 0.6), m.hips - 0.5, 0], mid = [k * (m.hip + 0.1), 25, 0.1], knee = [k * (m.hip + 0.5), m.knee, 0.15], calf = [k * (m.hip + 0.6), 12.5, -0.1], an = [k * (m.hip + 0.8), m.ankle, 0];
    limb(mesh, [top, mid, knee], [[2.6, 2.7], [2.3 + baggy, 2.45 + baggy], [1.75 + baggy * 0.9, 1.85 + baggy * 0.9]], trousers, bend("hips", `leg_${s}`, m.hips - 2.6, 2), 7);
    limb(mesh, [add(knee, [0, 0.8, 0]), calf, an], [[1.75 + baggy * 0.9, 1.9 + baggy * 0.9], [1.6 + baggy * 1.4, 1.75 + baggy * 1.4], [1.1, 1.2]], trousers, bend(`leg_${s}`, `shin_${s}`, m.knee, 1.5), 7);
  }
}
