// What the medieval women share: the body painted as their under clothes, hands open or shut, laced bodices and shoes.
import { pair, add, sub, unit, cross } from "./kit.js";
import { block, around } from "./wear.js";
import { headW, onFace } from "./heroine-head.js";
import { placer } from "./hero-head.js";
import { bodyW, cuffs, wrap, footW, TORSO_W } from "./heroine-body.js";
import { fist } from "./hero-body.js";

/** The body in its first layer: `shirt` to the hips, sleeves down to `sleeve` (arm rows), `left` and `right` hands "open" or "fist". */
export function womanBase(F, { shirt = "linen", sleeve = 3, arm = shirt, hands = "skin", left = "open", right = "open" } = {}) {
  const all = bodyW(F, { torso: (r) => (r > 8 ? null : shirt), leg: () => null, arm: (r) => (r <= sleeve ? arm : "skin"), palm: hands, feet: null }), body = all.slice(0, -12), own = all.slice(-12);
  const shut = fist(F.joints, 0.84, hands);
  return [...body, ...(left === "open" ? own.filter((_, i) => i % 2 === 0) : shut.map((p) => pair(p)[0])), ...(right === "open" ? own.filter((_, i) => i % 2 === 1) : shut.map((p) => pair(p)[1]))];
}
/** A woman's face of her own: \`wide\` how broad, \`chin\` how long below the eyes, \`age\` draws the lines of her years. */
export function face(H, { wide = 1, chin = 1, age = false, ...how } = {}) {
  const eyes = H.at[1] + 0.45 * H.high, list = headW(H, how).map((p) => ({ ...p, points: p.points.map(([x, y, z]) => [x * wide, y < eyes ? eyes + (y - eyes) * chin : y, z]) }));
  if (!age) return list;
  const to = placer(H), line = (a, b, t) => ({ points: [[a[0], a[1], onFace(...a) + 0.004], [b[0], b[1], onFace(...b) + 0.004], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - t, onFace((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - t) + 0.006]].map(to).map(([x, y, z]) => [x * wide, y < eyes ? eyes + (y - eyes) * chin : y, z]), faces: [{ v: a[0] < b[0] ? [0, 2, 1] : [0, 1, 2], c: "lip" }], bones: Array(3).fill([["head", 1]]), open: true });
  return [...list, ...[1, -1].flatMap((s) => [line([s * 0.07, 0.29], [s * 0.125, 0.16], 0.008), line([s * 0.09, 0.355], [s * 0.21, 0.37], 0.012)])];
}
/** The front of the trunk at a place. */
export function front(x, y, off) { const ring = around(y, off, TORSO_W), s = Math.abs(x), i = [1, 2].find((k) => s < ring[k][0]) ?? 3, [a, b] = [ring[i - 1], ring[i]]; return [x, y, a[2] + ((b[2] - a[2]) * (s - a[0])) / (b[0] - a[0])]; }
const thread = (a, b, colour, bone, w = 0.0045) => { const y = unit(sub(b, a)), x = unit(cross(y, [0, 0, 1])), z = cross(x, y); return block(add(a, sub(b, a), 0.5), [w, Math.hypot(...sub(b, a)) / 2, 0.004], colour, bone, { x, y, z }); };
/** A bodice from under the bust to the waist, with a trim on its upper edge; `lace` draws crossed threads. */
export function bodice(F, { colour, trim = colour, lace = null, top = 1.2, off = 0.018 }) {
  const edge = [top - 0.004, top + 0.006, top, top - 0.01, top - 0.016, top - 0.016, top - 0.01, top - 0.004], down = (d) => edge.map((v) => v - d);
  const list = [wrap([[edge, 0.002], [edge, off + 0.003], [down(0.028), off + 0.003], [down(0.028), off - 0.005], [1.08, off - 0.006], [1.01, off], [1.008, 0.004]], F, (r) => (r === 1 ? trim : colour))];
  if (lace) for (const y of [top - 0.055, top - 0.095, top - 0.132]) { const s = 0.014, bone = y > 1.12 ? "chest" : "spine"; for (const k of [1, -1]) list.push(thread(front(-0.024 * k, y - s, off), front(0.024 * k, y + s, off), lace, bone)); }
  return list;
}
/** A blouse's soft neckline: a rolled edge. */
export const neckline = (F, colour, { y = 1.335, off = 0.01 } = {}) => wrap([[[y - 0.04, y - 0.026, y, y + 0.02, y + 0.03, y + 0.03, y + 0.024, y + 0.02], off], [[y - 0.018, y - 0.004, y + 0.02, y + 0.038, y + 0.048, y + 0.048, y + 0.042, y + 0.038], off + 0.004]], F, colour);
/** Sleeves: rows of [t, off] over the arm. */
export const sleeve = (F, rows, colour) => cuffs(F.joints, "arm", rows, colour);
/** Short boots on a sole. */
export function shoes(F, colour, sole) {
  const rows = [[-0.06, 0.098, 0.029, 0.016, 0.024], [-0.028, 0.122, 0.033, 0.016, 0.03], [0.028, 0.118, 0.035, 0.016, 0.027], [0.085, 0.064, 0.041, 0.016, 0.028], [0.138, 0.046, 0.043, 0.016, 0.028], [0.176, 0.03, 0.022, 0.016, 0.015]];
  return [...pair(footW(F.joints, rows, colour)), ...pair(footW(F.joints, rows.map(([f, , w], i) => [f + [-0.005, 0, 0, 0, 0, 0.006][i], 0.019, w + 0.004, 0, w + 0.004]), sole)), ...cuffs(F.joints, "leg", [[1.66, 0.003], [1.67, 0.013], [2.0, 0.012]], colour)];
}
