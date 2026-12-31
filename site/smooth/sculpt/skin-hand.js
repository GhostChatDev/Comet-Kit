// Hands with skin: warmer knuckles and finger ends, creases over the joints, nails with a rim,
// soft cords on the back and lines in the palm. Baked like the face.
import { bakeSkin } from "./skin-bake.js";
import { handNet } from "./hand-net.js";
import { handDistance, handKind } from "./hand-form.js";
import { smin } from "./body-loft.js";
import { placeOn } from "./wear-form.js";
import { noise, dots } from "./bake-noise.js";

const { abs, exp, hypot, max, min } = Math;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const bell = (v, at, wide) => exp(-(((v - at) / wide) ** 2)), soft = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function handPaint(person, skin) {
  const { measure: m, field: F } = person, P = F.parts.hand, { s, old } = m, long = m.hand.long, wide = m.hand.wide;
  const digits = [...P.fingers, P.thumb], sizes = digits.map((l) => l.radii(1.6)[0]);
  return (X, Y, Z) => {
    const x = abs(X), p = [x, Y, Z];
    let col = [...skin], bump = 0, rough = 0.55;
    const tint = (r, g, b, k) => { col[0] += r * k; col[1] += g * k; col[2] += b * k; };
    // Which finger this is, if any, and whether we look at its back.
    let best = 9, k = -1;
    digits.forEach((l, i) => { const d = l.distance(...p); if (d < best) { best = d; k = i; } });
    const f = placeOn(digits[k], ...p), axis = [0, 1, 2].map((i) => f.g.a[i] + f.g.d[i] * f.along), off = p.map((v, i) => v - axis[i]);
    const up = k === 4 ? P.back.map((v, i) => v + P.sd[i] * 0.9) : P.back, l = hypot(...up), r = hypot(...off) || 1, back = dot(off, up) / l / r;
    const palm = dot(p.map((v, i) => v - P.palm.joints[0][i]), P.d), over = dot(p.map((v, i) => v - P.palm.joints[0][i]), P.back), side = dot(p.map((v, i) => v - P.palm.joints[0][i]), P.sd);
    // Finger and palm run into one another: near the root both are drawn, each by its share.
    const share = soft(0.02, 0.34, f.t) * (1 - soft(0.003, 0.009, best)), plain = [...col], calm = rough;
    if (share > 0) {
      const top = soft(-0.1, 0.5, back);
      // Joints: redder, with two or three fine creases above and one deep one below.
      for (const at of k === 4 ? [1] : [1, 1.52]) {
        tint(9, -10, -9, bell(f.t, at, 0.16) * top);
        for (const d of [-0.085, 0, 0.085]) bump -= 0.00019 * s * (1 + old) * bell(f.t, at + d, 0.032) * top;
        bump -= 0.0004 * s * bell(f.t, at, 0.03) * (1 - top);
      }
      tint(10, -9, -6, soft(1.5, 1.95, f.t));
      // The nail: a flat plate, paler at its end, in a small valley of skin.
      const across = dot(off, P.sd) * (k === 4 ? 0.75 : 1) / (sizes[k] * 0.74), down = (f.t - 1.79) / (k === 4 ? 0.2 : 0.17), n = (abs(across) ** 2.6 + abs(down) ** 2.6) ** (1 / 2.6);
      if (back > 0.35 && n < 1.35) {
        const plate = 1 - soft(0.9, 1.0, n), rim = bell(n, 1.06, 0.1);
        bump += 0.00035 * s * plate - 0.0005 * s * rim;
        col = col.map((v, i) => v + ([v * 0.98 + 14, v * 0.94 + 10, v * 0.95 + 12][i] - v) * plate);
        tint(26, 28, 26, plate * soft(0.62, 0.8, down)); // the free edge
        tint(-16, -20, -18, rim);
        rough = rough + (0.32 - rough) * plate;
      }
    }
    if (share < 1) {
      const onFinger = [col, bump, rough], top = over > 0;
      col = plain; bump = 0; rough = calm;
      tint(8, -8, -7, bell(palm, long * 0.45, long * 0.05) * (top ? 1 : 0.2));
      if (top) {
        // Knuckles and the cords that run to them.
        for (let i = 0; i < 4; i += 1) {
          const at = wide * (0.74 - 0.495 * i), fan = at * (0.45 + (0.55 * palm) / (long * 0.45));
          bump += 0.0011 * s * exp(-(((side - at) / (0.0062 * s)) ** 2) - ((palm - long * 0.44) / (0.011 * s)) ** 2);
          bump += (0.0004 + 0.0005 * old) * s * bell(side, fan, 0.0028 * s) * soft(0.06, 0.2, palm / long) * (1 - soft(0.36, 0.43, palm / long));
        }
      } else {
        tint(5, -3, -2, 1);
        for (const [a, b] of [[0.37, 0.03], [0.29, -0.05]]) { const d = (palm / long - a - b * (side / wide)) * long; const fade = 1 - soft(0.45, 0.85, abs(side / wide)); bump -= 0.00035 * s * fade * bell(d, 0, 0.0014 * s); tint(-6, -9, -8, fade * bell(d, 0, 0.0016 * s)); }
      }
      col = col.map((v, i) => v + (onFinger[0][i] - v) * share); bump += (onFinger[1] - bump) * share; rough += (onFinger[2] - rough) * share;
    }
    // Skin is never one colour; pores and, with the years, fine wrinkles and spots.
    const big = noise(X * 60, Y * 60, Z * 60) - 0.5, small = noise(X * 260, Y * 260, Z * 260) - 0.5;
    tint(10, -3, -2, big); tint(7, 6, 5, small);
    bump += 0.00004 * s * (0.5 - dots(X * 700, Y * 700, Z * 700)) + 0.00012 * s * old * (noise(X * 500, Y * 160, Z * 500) - 0.5);
    if (old > 0.3) tint(-14, -17, -16, 0.7 * soft(0.74, 0.86, noise(X * 210 + 9, Y * 210, Z * 210)));
    return { colour: col.map((v) => max(0, min(255, v))), rough, bump };
  };
}

/** Both hands as one mesh with its own pictures; they share them, as mirror images do. */
export function handMesh(person, skin, { size = 512, light = false } = {}) {
  // The hand alone, by the same sums as the body's formula: the rest of the person is far away.
  // In a long sleeve the wrist goes on straight; a bare arm is joined as it is.
  const { arm: bare, hand } = person.field.parts, own = handDistance(hand), arm = (person.measure.cut?.torso?.sleeve ?? 1.92) > 1.8 ? hand.wrist : bare, distance = (X, y, z) => smin(arm.distance(abs(X), y, z), own(abs(X), y, z), 0.005);
  const mesh = handNet(person, distance, { light }), maps = bakeSkin(mesh, { ...person.field, distance }, handPaint(person, skin), { size, formSize: min(512, size) });
  delete mesh.chartOf;
  return { ...mesh, map: maps.colour, normalMap: maps.normal, roughMap: maps.orm, kind: "hands", name: "hands", shine: 0.022 };
}
