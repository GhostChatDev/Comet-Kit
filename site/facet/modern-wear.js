// The wardrobe of today, part two: legs, trousers, shoes, belts, buttons, tubes and turned shapes.
import { skin, whole, pair, limb, add, sub, unit, cross } from "./kit.js";
import { LEG, trunk } from "./hero-body.js";
import { LEG_W, legShareW } from "./heroine-body.js";
import { rowsAt, onTrunk, legShare, block } from "./wear.js";

/** Both legs or their cloth: rows of [t, how far off the leg (or a list), colour]; t 0 hip, 1 knee, 2 ankle. */
export function legs(p, rows, { side, ...how } = {}) {
  const J = p.J, joints = [J.hip, J.knee, J.ankle], base = p.woman ? LEG_W : LEG, k = (p.woman ? 1 : 1.04) * (1 + (p.wide - 1) * 0.9), own = p.woman ? legShareW : legShare;
  const table = rows.map(([t, off]) => [t, rowsAt(base, [t])[0][1].map((v, i) => v * k + (Array.isArray(off) ? off[i % off.length] : off))]);
  const colour = (r) => rows[Math.max(0, Math.min(rows.length - 2, r))][2];
  const both = pair(skin(limb(joints, table, (t) => [0, t > 1 ? -0.012 * Math.sin(Math.min(1, t - 1) * Math.PI) : 0]), (_, r) => own(table[r][0]), { colour, ...how }));
  p.put(side ? both[side === "l" ? 0 : 1] : both);
}
/** A closed garment round the hips and waist: rows of [height, how far off]. */
export function belly(p, rows, colour, { bottom = true, top = false } = {}) {
  const ring = ([y, off]) => whole([Array.from({ length: 8 }, (_, c) => onTrunk(c, p.h(y), off, p.table))])[0];
  p.put(skin(rows.map(ring), (q) => trunk(q[1], p.Y), { colour, bottom, top }));
}
/** Long trousers. fit: how far off the leg; cuff: a turned hem's colour; tuck: from here down they are in a boot and lie on the leg. */
export function trousers(p, colour, { fit = 0.012, waist = 1.02, cuff, end = 1.96, tuck } = {}) {
  belly(p, [[waist, 0.008], [0.93, 0.008 + fit * 0.4], [0.86, 0.006]], colour);
  const down = [[-0.08, 0.004, colour], [0.2, fit, colour], [0.8, fit, colour], [1.02, fit * 1.1, colour], [1.2, fit, colour], [1.6, fit * 1.2, colour]];
  if (tuck) return legs(p, [...down.filter(([t]) => t < tuck - 0.05), [tuck, fit, colour], [tuck + 0.05, 0.002, colour], [1.98, 0.002, colour]]);
  legs(p, [...down, [end - 0.14, fit * 1.5, cuff || colour], [end, fit * 1.4, colour], [end + 0.01, 0.002, colour]]);
}
/** A belt with a buckle. */
export function belt(p, colour, buckle, { y = 1.0, off = 0.018 } = {}) {
  belly(p, [[y + 0.026, off - 0.012], [y + 0.026, off], [y - 0.022, off], [y - 0.022, off - 0.012]], colour, { bottom: false });
  const at = onTrunk(0, p.h(y), off + 0.004, p.table);
  if (buckle) p.put(block(at, [0.028, 0.022, 0.008], buckle, "hips", { cut: 0.2 }), block(add(at, [0, 0, 0.006]), [0.015, 0.011, 0.005], colour, "hips"));
}
/** A small round or square thing lying on the body at (u, height). */
export function button(p, u, y, colour, { off = 0.02, r = 0.008, deep = 0.005, high = r } = {}) {
  const at = onTrunk(u, p.h(y), off, p.table), bone = trunk(at[1], p.Y).sort((a, b) => b[1] - a[1])[0][0], a = onTrunk(u + 0.25, p.h(y), off, p.table), b = onTrunk(u - 0.25, p.h(y), off, p.table), x = unit(sub(a, b)), z = unit(cross(x, [0, 1, 0]));
  p.put(block(at, [r, high, deep], colour, bone, { x, z, y: cross(z, x), cut: 0.25 }));
}

/** Shoes and boots. upper, sole, toe: colours; high: the top of the upper; thick: of the sole; lace: a colour for two laces. */
export function shoes(p, { upper, sole = upper, toe = upper, lace, stripe, high = 0.13, thick = 0.034, broad = 1, heel = 0 }) {
  const J = p.J, [x, , z] = J.ankle, k = p.woman ? 0.86 : 1.04, turn = 0.16;
  const at = (s, y, f) => [x + (s * Math.cos(turn) * broad + f * Math.sin(turn)) * k, y, z + (f * Math.cos(turn) - s * Math.sin(turn) * broad) * k];
  const edge = [[0.028, -0.078], [0.052, -0.052], [0.05, 0.02], [0.063, 0.11], [0.052, 0.175], [0.018, 0.2], [-0.028, 0.19], [-0.052, 0.12], [-0.044, 0.02], [-0.048, -0.052], [-0.026, -0.078]];
  const bottom = skin([[thick, 1], [thick * 0.45, 1.06], [0, 1.0]].map(([y, w]) => edge.map(([s, f]) => at(s * w, y, f * (1 + (w - 1) * 0.6)))), "foot_l", { colour: sole, top: true, bottom: true });
  p.put(pair(bottom));
  const row = (f, y, w) => [at(0, y, f), at(w * 0.72, y * 0.9, f), at(w, thick, f), at(-w * 0.94, thick, f), at(-w * 0.72, y * 0.9, f)];
  const lift = thick - 0.02, upperPiece = skin([row(-0.072, high * 0.86, 0.034), row(-0.046, high + lift, 0.05), row(0.035, high + lift, 0.052), row(0.098, 0.082 + lift, 0.058), row(0.155, 0.064 + lift, 0.052), row(0.19, 0.046 + lift, 0.03)], "foot_l", { colour: (r, c) => (r >= 3 ? toe : stripe && c % 5 === 1 && r === 2 ? stripe : upper), top: true, bottom: true, flip: true });
  p.put(pair(upperPiece));
  if (lace) for (const f of [0.052, 0.085]) { const y = high + lift - ((f - 0.035) / 0.063) * (high - 0.082); p.put(pair(skin([-0.026, 0.026].map((s) => [at(s, y - 0.012, f - 0.007), at(s, y + 0.008, f - 0.007), at(s, y + 0.008, f + 0.007), at(s, y - 0.012, f + 0.007)]), "foot_l", { colour: lace, top: true, bottom: true }))); }
  if (heel) p.put(pair(block(at(0, heel / 2, -0.058), [0.028 * k, heel / 2, 0.022 * k], sole, "foot_l")));
}

/** A round rod or strap along a path. r: a number or one per point; flat: how flat it is across `face`. */
export function tube(path, r, colour, bones, { n = 5, flat = 1, face = [0, 0, 1], cap = true } = {}) {
  const rows = path.map((q, i) => {
    const d = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), a = unit(cross(Math.abs(d[0] * face[0] + d[1] * face[1] + d[2] * face[2]) > 0.93 ? [1, 0, 0] : face, d)), b = cross(d, a), k = Array.isArray(r) ? r[i] : r;
    return Array.from({ length: n }, (_, j) => { const t = ((j + 0.5) / n) * Math.PI * 2; return add(add(q, a, Math.cos(t) * k), b, Math.sin(t) * k * flat); });
  });
  return skin(rows, bones, { colour, top: cap, bottom: cap });
}
/** A turned shape: rings of [half width, height, half depth, to the front] round a middle. */
export function turnedShape(at, rows, colour, bones, { n = 10, top = true, bottom = true, phase = 0.5 } = {}) {
  const list = rows.map(([rx, y, rz = rx, f = 0]) => Array.from({ length: n }, (_, i) => { const t = ((i + phase) / n) * Math.PI * 2; return [at[0] + Math.sin(t) * rx, at[1] + y, at[2] + f + Math.cos(t) * rz]; }));
  return skin(list, bones, { colour, top, bottom });
}
