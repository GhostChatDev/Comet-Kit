// From the recipe to the body: how tall, how wide, and where every joint is. y grows downward, the person looks a little
// to the right; "near" is the arm and leg on the left of the picture.
import { lerp, cl } from "./brush.js";
export const GROUND = 1040;

// half widths at shoulder, chest, waist and hip; arm; leg; head
const BUILDS = { slim: [82, 78, 62, 74, .9, .9, 1.06], normal: [92, 92, 78, 86, 1, 1, 1.08], stout: [104, 128, 146, 128, 1.16, 1.12, 1.08], strong: [142, 140, 106, 100, 1.5, 1.2, 1.0] };

// Elbow or knee: two bones of fixed length from `root` toward `goal`, bent to one side (-1 or 1). Returns [joint, end].
export function twoBones(root, goal, a, b, side) {
  const dx = goal[0] - root[0], dy = goal[1] - root[1], far = Math.hypot(dx, dy) || 1, d = cl(far, Math.abs(a - b) + 1, a + b - .5), ux = dx / far, uy = dy / far;
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)) * side;
  return [[root[0] + ux * x - uy * h, root[1] + uy * x + ux * h], [root[0] + ux * d, root[1] + uy * d]];
}

export function bones(r, hold) {
  const b = BUILDS[r.build.style], young = cl((17 - r.age) / 10), old = cl((r.age - 58) / 16);
  const w = b.slice(0, 4).map((v) => v * lerp(1, .74, young)), leg = 330 * lerp(1, .56, young) * lerp(1, .84, old) * (r.build.style === "stout" ? .86 : 1), torso = 232 * lerp(1, .7, young) * lerp(1, .92, old);
  const hip = [450, GROUND - leg], neck = [450 + 34 * old, hip[1] - torso], head = b[6] * lerp(1, .95, young);
  const J = { hip, neck, w, young, old, head, arm: b[4] * lerp(1, .7, young), leg: b[5] * lerp(1, .76, young), chin: [neck[0] + 4 + 20 * old, neck[1] + 2 + 26 * old], nod: .03 + .1 * old };
  const upper = 118 * lerp(1, .66, young) * lerp(1, .94, old), fore = 106 * lerp(1, .66, young) * lerp(1, .94, old), drop = 34 * lerp(1, .8, young);
  J.near = { shoulder: [neck[0] - w[0] * .88, neck[1] + drop] }; J.far = { shoulder: [neck[0] + w[0] * .88, neck[1] + drop] };
  for (const side of ["near", "far"]) {
    const s = J[side].shoulder, reach = upper + fore, [x, y] = hold[side], out = side === "near" ? -1 : 1;
    const goal = [s[0] + out * x * reach, s[1] + y * reach];
    [J[side].elbow, J[side].wrist] = twoBones(s, goal, upper, fore, hold.bend?.[side] ?? -out);
  }
  if (hold.near === HIP) { const s = J.near.shoulder; [J.near.elbow, J.near.wrist] = twoBones(s, [hip[0] - edgeAt(J, .9) * .9, lerp(neck[1], hip[1], .9)], upper, fore, 1); }
  const stance = (hold.stance || 1) * 90 * lerp(1, .8, young) * Math.max(1, w[3] / 96);
  J.nearLeg = { hip: [hip[0] - w[3] * .37, hip[1] - 14], ankle: [hip[0] - stance, GROUND] };
  J.farLeg = { hip: [hip[0] + w[3] * .33, hip[1] - 14], ankle: [hip[0] + stance * .92, GROUND] };
  for (const l of [J.nearLeg, J.farLeg]) l.knee = [lerp(l.hip[0], l.ankle[0], .5) + 8, lerp(l.hip[1], GROUND, .5)];
  J.upper = upper; J.fore = fore; J.bendNear = hold.near === HIP ? 1 : hold.bend?.near ?? 1; J.bendFar = hold.bend?.far ?? -1;
  return J;
}
export const HIP = [0, 0];

// Half width of the trunk at t (0 = shoulders, 1 = hip, more = below it).
export function edgeAt(J, t) {
  const [s, c, wa, h] = J.w, at = [[0, s * .74], [.12, s * .96], [.36, c], [.72, wa], [1, h], [3, h * 1.1]];
  for (let i = 1; i < at.length; i++) if (t <= at[i][0]) { const k = (t - at[i - 1][0]) / (at[i][0] - at[i - 1][0]); return lerp(at[i - 1][1], at[i][1], k * k * (3 - 2 * k)); }
  return h * 1.1;
}
// The middle line and a point on the edge of the trunk; side -1 = left, `grow` = cloth lies that much outside it.
export const spine = (J, t) => [lerp(J.neck[0], J.hip[0], Math.min(1, t)), lerp(J.neck[1] + 8, J.hip[1], t)];
export const edge = (J, t, side, grow = 0) => { const m = spine(J, t); return [m[0] + side * (edgeAt(J, t) + grow) * (side > 0 ? .95 : 1), m[1]]; };

// The foot and the shaft of a boot: a point x beside the ankle and `up` above the sole, turned with the sole (pitch, round the
// ball or the heel; the toes stay flat while the foot is down) and, above the ankle, with the shin.
export const footSize = (r, J) => lerp(1, .72, J.young) * (r.build.style === "strong" ? 1.04 : 1);
export function footAt(l, f) {
  const [a, y] = l.ankle, t = l.pitch || 0, s = l.shin || 0;
  if (!t && !s) return (x, up) => [a + x * f, y - up * f];
  const pivot = (t > 0 ? 62 : -48) * f, low = (x, up) => { const u = x * f - pivot, v = -up * f, q = t > 0 && u > 0 ? t * (1 - (l.toe ?? 1)) : t, C = Math.cos(q), S = Math.sin(q); return [a + pivot + u * C - v * S, y + u * S + v * C]; };
  const joint = low(0, 60), c = Math.cos(s), z = Math.sin(s), high = (x, up) => { const u = x * f, v = -(up - 60) * f; return [joint[0] + u * c - v * z, joint[1] + u * z + v * c]; };
  return (x, up) => { const k = cl((up - 42) / 36), e = low(x, up), h = high(x, up); return [lerp(e[0], h[0], k), lerp(e[1], h[1], k)]; };
}
