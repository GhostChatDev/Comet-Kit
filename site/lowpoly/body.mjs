// The bare person: head, neck, trunk, arms with hands, legs. Clothes go on top (clothes.mjs).
import { ring, add, lerp } from "./shapes.mjs";
import { bend, trunk } from "./rig.mjs";
import { cutBox } from "./viking.mjs";

/** The head: eight sides, the chin a point, the face two broad planes that meet down the middle. */
export function head(mesh, m, skin) {
  const f = m.female ? 0.93 : 1;
  const R = [[52.6, 1.0, 0.9, 1.9], [53.8, 2.5 * f, 2.2, 1.2], [55.6, 3.55 * f, 3.25, 0.55], [58.2, 3.95, 3.85, 0.1], [61, 3.75, 3.9, -0.1], [63.2, 2.7, 2.9, -0.3], [64.2, 1.0, 1.2, -0.4]];
  mesh.loft(R.map(([y, rx, rz, z]) => ring(0, y, z, rx, rz, 8)), skin, "head", { top: true, bottom: true, more: { part: "head" } });
}

/** neck, shoulders and trunk down to the hips, in the colour of the shirt. */
export function torso(mesh, m, colour, skin) {
  const w = m.broad, F = m.female;
  mesh.loft([ring(0, 49.6, -0.2, 1.7, 1.7, 8), ring(0, 53.6, 0.1, 1.55 * (F ? 0.9 : 1), 1.6, 8)], skin, "chest", { more: { part: "neck" } });
  const R = F
    ? [[32.6, 4.9, 3.2], [35.5, 5.2, 3.3], [39.2, 3.6, 2.6], [43, 4.5, 3.4], [45.4, 4.9, 3.9], [48.4, 5.7, 3.0], [50.8, 3.4, 2.3], [51.6, 1.8, 1.8]]
    : [[32.6, 4.9, 3.2], [35.5, 4.9, 3.2], [39.2, 4.4, 2.9], [43, 5.6, 3.6], [46, 6.5, 3.9], [48.8, 7.0, 3.4], [50.8, 4.2, 2.6], [51.6, 2.0, 2.0]];
  mesh.loft(R.map(([y, rx, rz]) => ring(0, y, 0, rx * w, rz, 5)), colour, trunk(m), { top: true, bottom: true, more: { part: "torso" } });
}

const limb = (mesh, points, radii, colour, bind, n = 5, more) => {
  mesh.loft(points.map((p, i) => ring(p[0], p[1], p[2], radii[i][0], radii[i][1], n)), colour, bind, { top: true, bottom: true, more });
};

/** Arms and hands. `sleeve`: colours and how wide it gets at the wrist. */
export function arms(mesh, m, { upper, lower = upper, skin, glove, cuff, flare = 0, bare = false, thick = 1.2, fist = 1.34 }) {
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    const sh = [k * m.sx, m.shoulder - 0.4, 0], el = [k * m.elbow[0], m.elbow[1], -0.2], wr = [k * m.wrist[0], m.wrist[1], 0.5];
    const big = (m.female ? 0.94 : 1.28) * thick, mid = lerp(sh, el, 0.5), fore = lerp(el, wr, 0.45);
    limb(mesh, [add(sh, [-k * 1.3, 1.5, 0]), sh, mid, el], [[1.3 * big, 1.5], [2.3 * big, 2.3], [1.85 * big, 1.85], [1.55 * big, 1.6]], upper, bend("chest", `arm_${s}`, sh[1] - 0.6, 1.2), 5);
    const wide = 1.15 + flare, shift = (p) => add(p, [0, -flare * 0.5, -flare * 0.2]);
    limb(mesh, [add(el, [0, 0.7, 0]), fore, flare ? shift(wr) : wr], [[1.6 * big, 1.65], [(1.7 + flare * 0.55) * big, 1.7 + flare * 0.6], [wide * big, wide + flare * 0.3]], bare ? skin : lower, bend(`arm_${s}`, `fore_${s}`, el[1], 1.4), 5);
    // the gauntlet: tight at the wrist, wide and turned over toward the elbow
    if (cuff) {
      const thick = flare * 0.8;
      limb(mesh, [lerp(el, wr, 0.42), lerp(el, wr, 0.56), add(wr, [k * 0.15, -0.3, 0])], [[2.25 * big + thick, 2.2 + thick], [1.8 * big + thick, 1.8 + thick], [1.4 * big + thick * 1.2, 1.5 + thick]], cuff, `fore_${s}`, 5);
    }
    // the thick hand: a palm with cut corners, four fingers curled under it and a thumb
    const c = glove || skin, f = (m.female ? 0.8 : 1.05) * fist, bone = `hand_${s}`, palm = add(wr, [k * 0.35, -1.3 * f, 0.2]);
    cutBox(mesh, palm, [1.9 * f, 2.3 * f, 2.6 * f], c, bone);
    for (let i = 0; i < 4; i += 1) {
      const z = (i - 1.5) * 0.66 * f, top = add(palm, [k * 0.25 * f, -0.9 * f, z]), low = add(top, [-k * 0.15 * f, -1.15 * f, 0.1]);
      mesh.bar(top, low, 0.85 * f, 0.6 * f, c, bone);
      mesh.bar(low, add(low, [-k * 0.85 * f, -0.2 * f, 0]), 0.75 * f, 0.55 * f, c, bone, { side: [0, 1, 0] });
    }
    mesh.bar(add(palm, [-k * 0.5 * f, 0.5 * f, 1.25 * f]), add(palm, [-k * 0.9 * f, -0.9 * f, 1.7 * f]), 0.95 * f, 0.95 * f, c, bone, { w2: 0.7 * f, t2: 0.7 * f });
  }
}

/** Legs in trousers; boots come from clothes.mjs. */
export function legs(mesh, m, trousers, { baggy = 0 } = {}) {
  const bulk = m.female ? 1 : 1.13;
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    const top = [k * (m.hip - 0.6), m.hips - 0.5, 0], mid = [k * (m.hip + m.kneeX) * 0.5, 25.5, 0.15], knee = [k * m.kneeX, m.knee, 0.2], calf = [k * (m.kneeX + m.footX) * 0.5, 12.5, -0.15], an = [k * m.footX, m.ankle, 0];
    const r = (x, z, out = 0) => [x * bulk + out, z * bulk + out];
    limb(mesh, [top, mid, knee], [r(2.6, 2.7), r(2.35, 2.5, baggy), r(1.75, 1.85, baggy * 0.9)], trousers, bend("hips", `leg_${s}`, m.hips - 2.6, 2), 5);
    limb(mesh, [add(knee, [0, 0.8, 0]), calf, an], [r(1.75, 1.9, baggy * 0.9), r(1.65, 1.8, baggy * 0.45), r(1.1, 1.2)], trousers, bend(`leg_${s}`, `shin_${s}`, m.knee, 1.5), 5);
  }
}
