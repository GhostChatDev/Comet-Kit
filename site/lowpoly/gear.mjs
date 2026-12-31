// Belts, straps, pouches, armour and everything carried.
import { ring, add, lerp, unit, sub } from "./shapes.mjs";
import { hang, trunk } from "./rig.mjs";
import { cutBox } from "./viking.mjs";

const band = (mesh, y, h, rx, rz, colour, bind, n = 12) => mesh.loft([ring(0, y, 0, rx, rz, n), ring(0, y + h, 0, rx, rz, n)], colour, bind, { top: true, bottom: true });

export function belt(mesh, m, { colour, buckle = "#d8a84a", y = 37.2, high = 2.3, second, pouches = [], ends }) {
  const w = m.broad;
  band(mesh, y, high, 5.2 * w, 3.7, colour, "hips");
  if (second) mesh.loft([ring(0, y - 2.0, 0, 5.9 * w, 4.15, 12).map((p) => [p[0], p[1] - p[0] * 0.2, p[2]]), ring(0, y - 0.6, 0, 5.7 * w, 4.0, 12).map((p) => [p[0], p[1] - p[0] * 0.2, p[2]])], second, "hips", { top: true, bottom: true });
  if (buckle) { cutBox(mesh, [0, y + high / 2, 3.9], [3.8, high + 1.5, 0.8], buckle, "hips", { metal: true }); cutBox(mesh, [0, y + high / 2, 4.4], [1.7, high - 0.5, 0.4], colour, "hips"); }
  for (const p of pouches) {
    const a = (p.at ?? 70) * (Math.PI / 180), x = Math.sin(a) * 6.4 * w, z = Math.cos(a) * 4.7, c = p.colour || colour, s = p.size || 1;
    mesh.box([x, y - 1.6 * s, z], [3.0 * s, 3.4 * s, 2.0 * s], c, hang(m, 0.4));
    mesh.box([x, y - 0.1 * s, z + Math.cos(a) * 0.2], [3.3 * s, 1.4 * s, 2.3 * s], p.flap || c, hang(m, 0.4));
    mesh.gem([x + Math.sin(a) * 1.2 * s, y - 1.0 * s, z + Math.cos(a) * 1.25 * s], 0.45, 0.5, buckle || "#d8a84a", hang(m, 0.4));
  }
  if (ends) for (const [x, long] of [[-1.3, 11], [1.0, 13.5]]) mesh.sheet([[[x - 0.8, y - long, 5.4], [x + 0.8, y - long, 5.4]], [[x - 0.7, y - 4, 4.9], [x + 0.7, y - 4, 4.9]], [[x - 0.6, y + 0.4, 3.9], [x + 0.6, y + 0.4, 3.9]]], ends, hang(m), { thick: 0.3 });
}

/** A leather bag on the small of the back, with a flap, a stud and a rolled scroll on top. */
export function satchel(mesh, m, { colour = "#7a4a2c", flap = "#5e3822", buckle = "#d8a84a", roll, side = -1 }) {
  const x = side * 2.4, z = -6.0, bind = hang(m, 0.3);
  mesh.box([x, 34.6, z], [6.6, 6.2, 2.8], colour, bind);
  mesh.box([x, 36.7, z - 0.25], [7.0, 2.8, 3.1], flap, bind);
  mesh.gem([x, 35.3, z - 1.9], 0.75, 0.8, buckle, bind);
  if (roll) mesh.bar([x - 4.2, 39.4, z + 0.2], [x + 4.2, 39.4, z + 0.2], 2.0, 2.0, roll, bind, { sides: 7, side: [0, 1, 0] });
}

/** A strap across the chest and the back. side: from which shoulder. */
export function strap(mesh, m, { colour, side = -1, wide = 1.35, buckle }) {
  const w = m.broad, path = [[side * 4.6 * w, 50.6], [side * 1.6, 46.4], [-side * 1.8, 42], [-side * 4.0 * w, 39.6]];
  mesh.ribbon(path, wide, "torso", colour, trunk(m), { lift: 0.6 });
  mesh.ribbon(path, wide, "torso", colour, trunk(m), { lift: 0.6, back: true });
  if (buckle) mesh.stamp([[side * 2.6 - 1, 48.9], [side * 2.6 + 1, 48.6], [side * 2.6 + 0.8, 46.7], [side * 2.6 - 1.2, 47]], "torso", buckle, "chest", { lift: 0.95, more: { flat: true } });
}

/** Plates on the shoulders, one over the other. */
export function pauldrons(mesh, m, { colour, edge, layers = 3, sides = [-1, 1], size = 1 }) {
  for (const k of sides) {
    const arm = k < 0 ? "arm_l" : "arm_r", bind = () => [["chest", 0.4], [arm, 0.6]];
    for (let i = 0; i < layers; i += 1) {
      const x = k * (m.sx + 0.2 + i * 0.75), y = m.shoulder + 1.3 - i * 1.75, r = (3.0 - i * 0.12) * size;
      const hi = ring(x - k * 0.5, y + 0.7, 0, r * 0.7, r * 0.85, 8), lo = ring(x + k * 0.3, y - 1.0, 0, r, r * 1.12, 8);
      mesh.loft([lo, hi], colour, bind, { top: true, more: { metal: true } });
      if (edge) mesh.loft([ring(x + k * 0.34, y - 1.35, 0, r * 1.03, r * 1.15, 8), lo], edge, bind);
    }
  }
}

/** Plate skirts of small squares, hanging at the sides and front of the hips. */
export function tassets(mesh, m, { colour, lace, at = [-62, 0, 62], long = 13 }) {
  for (const deg of at) {
    const a = (deg * Math.PI) / 180, c = [Math.sin(a), 0, Math.cos(a)], side = [Math.cos(a), 0, -Math.sin(a)];
    const top = [c[0] * 6.2, m.waist - 1.5, c[2] * 4.6], end = [c[0] * 8.4, m.waist - 1.5 - long, c[2] * 6.8];
    mesh.bar(top, end, 5.6, 0.6, colour, hang(m), { side, w2: 6.6 });
    for (let r = 1; r < 6; r += 1) for (let q = -2; q <= 2; q += 1) mesh.box(add(add(lerp(top, end, r / 6), side, q * 1.15), c, 0.55), [0.65, 0.8, 0.65], lace, hang(m));
  }
}

const HELD = (k) => ({ part: k < 0 ? "held_l" : "held_r" });

/** A staff in the hand. head: crystal, wheel, crook or orb. */
export function staff(mesh, m, { side = 1, wood = "#5a3a2a", head = "crystal", colour = "#6fd0ea", metal = "#b9913f", high = 62 }) {
  const k = side, x = k * (m.wrist[0] + 0.7), z = 1.3, bind = k < 0 ? "hand_l" : "hand_r", more = HELD(k);
  mesh.bar([x, 3.5, z], [x, high, z], 1.15, 1.15, wood, bind, { sides: 6, more });
  mesh.gem([x, 3.0, z], 0.9, 0.5, metal, bind, { low: 2.2, more });
  for (const y of [28.4, 29.8]) mesh.loft([ring(x, y, z, 1.0, 1.0, 6), ring(x, y + 0.8, z, 1.0, 1.0, 6)], metal, bind, { more });
  mesh.gem([x, high, z], 1.9, 1.3, metal, bind, { low: 2.4, more });
  if (head === "crystal") {
    mesh.gem([x, high + 6.2, z], 3.1, 4.6, colour, bind, { low: 3.6, more });
    for (const [dx, dy, r] of [[-2.8, 11.6, 0.8], [2.9, 8.0, 0.7], [-3.4, 4.4, 0.6], [1.4, 13.2, 0.55]]) mesh.gem([x + dx, high + dy, z], r, r * 1.7, colour, bind, { more: { ...more, glow: true } });
  } else if (head === "orb") mesh.gem([x, high + 3.6, z], 2.3, 2.4, colour, bind, { n: 8, more });
  else if (head === "wheel") {
    const cy = high + 6.4, at = (a, r) => [x + Math.sin(a) * r, cy + Math.cos(a) * r, z];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2;
      mesh.bar(at(a, 4.6), at(b, 4.6), 0.9, 0.9, metal, bind, { side: [0, 0, 1], more });
      mesh.bar(at(a, 4.9), at(a, i % 2 ? 6.5 : 7.8), 1.3, 0.7, metal, bind, { side: [0, 0, 1], w2: 0.05, t2: 0.05, more });
      if (i % 2 === 0) mesh.bar(at(a, 0.6), at(a, 4.4), 0.55, 0.55, metal, bind, { side: [0, 0, 1], more });
    }
    mesh.gem([x, cy, z], 1.5, 1.8, colour, bind, { more });
  } else if (head === "crook") {
    const p = [[x, high, z], [x, high + 4, z], [x + k * 2.6, high + 6.2, z], [x + k * 5.0, high + 4.6, z], [x + k * 4.6, high + 1.8, z], [x + k * 2.6, high + 1.6, z]];
    for (let i = 0; i + 1 < p.length; i += 1) mesh.bar(p[i], p[i + 1], 1.7 - i * 0.16, 1.6, wood, bind, { side: [0, 0, 1], more });
  }
}

/** A blade from `from` toward `to`: grip, guard and a flat blade with a point. */
export function blade(mesh, m, { from, to, bind, curve = 0, wide = 1.7, steel = "#c9ced6", grip = "#4a2c22", guard = "#c89c3e", diamonds, more }) {
  const d = unit(sub(to, from)), hilt = add(from, d, 4.6), side = unit([d[1], -d[0], 0]);
  mesh.bar(from, hilt, 1.05, 1.05, grip, bind, { sides: 6, more });
  if (diamonds) for (let i = 1; i < 4; i += 1) mesh.gem(add(add(from, d, i * 1.15), [0, 0, 0.62]), 0.42, 0.55, diamonds, bind, { more });
  mesh.gem(add(from, d, -0.4), 0.85, 0.8, guard, bind, { more });
  mesh.bar(add(hilt, side, -1.9), add(hilt, side, 1.9), 0.85, 1.1, guard, bind, { more });
  const n = 3, pts = Array.from({ length: n + 1 }, (_, i) => add(lerp(hilt, to, i / n), side, Math.sin((i / n) * Math.PI) * curve));
  for (let i = 0; i < n; i += 1) mesh.bar(pts[i], pts[i + 1], wide - i * 0.12, 0.45, steel, bind, { side, w2: i === n - 1 ? 0.08 : wide - (i + 1) * 0.12, t2: i === n - 1 ? 0.08 : 0.45, more: { ...more, metal: true } });
}

/** A sword: in the hand, on the hip or on the back. */
export function sword(mesh, m, { at = "hip", side = -1, ...look }) {
  const k = side;
  if (at === "hand") { const x = k * (m.wrist[0] + 0.55), bind = k < 0 ? "hand_l" : "hand_r"; blade(mesh, m, { ...look, from: [x + k * -0.4, 31.3, -0.4], to: [x + k * 5.5, 13.5, 9.5], bind, more: HELD(k) }); }
  else if (at === "hip") blade(mesh, m, { ...look, from: [k * 6.6, 40.5, 2.6], to: [k * 11.5, 17, -5.5], bind: "hips" });
  else blade(mesh, m, { ...look, from: [k * 8.2, 57.5, -5.2], to: [-k * 8.5, 27, -6.6], bind: "chest" });
}

/** Stones that float beside the person. */
export function orbs(mesh, m, { colour = "#3f9cf0", at = [-15, 50, 3], size = 3.4 }) {
  const [x, y, z] = at;
  mesh.gem([x, y, z], size, size * 1.15, colour, "root", { n: 6, more: { glow: true } });
  mesh.gem([x, y - size * 2.4, z], size * 0.42, size * 0.55, colour, "root", { more: { glow: true } });
}
