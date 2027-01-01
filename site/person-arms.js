// How far her arms have to hang from her side, for any body and any clothes: as close as they can,
// and never with a hand or a sleeve in the hips. Measured on the clothes she wears.
import { carried, solve, sub } from "./person-pose.js";

const { abs, hypot, max, min, floor } = Math;
const TRUNK = ["hips", "spine", "chest", "thigh_l", "thigh_r"], STEP = 0.03, WIDEST = 45;
const GIVES = 0.6, TOUCH = 0.006; // cloth gives way where a sleeve rests on it; so far a hand may press into it
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** By side: the points of the clothes an arm could touch and points all over the hand; and how thick a sleeve is. */
export function measure({ meshes, bones, joints }) {
  const at = (n) => joints[bones.indexOf(n)], rows = { l: new Map(), r: new Map() }, hands = { l: [], r: [] }, thick = [];
  const [a, b] = [at("forearm_l"), at("hand_l")], along = sub(b, a), top = at("chest")[1], low = at("thigh_l")[1] - 0.25;
  for (const m of meshes) {
    if (m.mat === "head" || m.mat.startsWith("hair") || m.mat.startsWith("scarf")) continue;
    for (let i = 0; i < m.positions.length / 3; i += 1) {
      let most = 0;
      for (let k = 1; k < 4; k += 1) if (m.weights[i * 4 + k] > m.weights[i * 4 + most]) most = k;
      const bone = bones[m.joints[i * 4 + most]], p = [0, 1, 2].map((k) => m.positions[i * 3 + k]);
      if (m.mat === "arms") { if (i % 6 === 0 && /^(hand|thumb|index|middle|ring|little)/.test(bone)) hands[bone.at(-1)].push({ bone, p }); continue; }
      if (bone === "forearm_l") { const q = sub(p, a), t = max(0, min(1, dot(q, along) / dot(along, along))); thick.push(hypot(...q.map((v, k) => v - along[k] * t))); }
      // Beside the arm only: not the belly in front of it or the seat behind it.
      if (!TRUNK.includes(bone) || p[1] > top || p[1] < low || p[2] < -0.07 || p[2] > 0.1) continue;
      const side = rows[p[0] > 0 ? "l" : "r"], row = floor(p[1] / STEP);
      if (!side.has(row) || abs(p[0]) > abs(side.get(row).p[0])) side.set(row, { bone, p });
    }
  }
  const sleeve = (thick.sort((x, y) => x - y)[floor(thick.length * 0.7)] || 0) * GIVES;
  return { l: { side: [...rows.l.values()], hand: hands.l }, r: { side: [...rows.r.values()], hand: hands.r }, sleeve };
}

/** The least `out` (degrees, from `least` up) for each arm in a pose: { l, r }. `posed(out)` gives the pose with both arms that far out. */
export function armsOut(rig, posed, least) {
  const got = { l: least, r: least };
  if (rig.room) for (const s of ["l", "r"]) {
    const sign = s === "l" ? 1 : -1, { side, hand } = rig.room[s];
    for (let out = least; out <= WIDEST; out += 1) {
      const f = solve(rig, posed(out)), place = ({ bone, p }) => { const q = carried(rig, f, bone, p); return [sign * q[0], q[1]]; };
      // How wide she is at a height; a hand counts by its own points, a forearm by its line and its sleeve.
      const body = side.map(place).sort((p, q) => p[1] - q[1]), wide = (y) => { const k = body.findIndex((p) => p[1] >= y); if (k < 1) return k ? -9 : body[0][0]; const [p, q] = [body[k - 1], body[k]]; return p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1] || 1); };
      const [elbow, wrist] = ["forearm", "hand"].map((n) => f.at[rig.bones.indexOf(`${n}_${s}`)]);
      const clear = [0.2, 0.4, 0.6, 0.8, 1].every((t) => sign * (elbow[0] + (wrist[0] - elbow[0]) * t) - rig.room.sleeve > wide(elbow[1] + (wrist[1] - elbow[1]) * t)) && hand.map(place).every(([x, y]) => x > wide(y) - TOUCH);
      got[s] = out;
      if (clear) break;
    }
  }
  return got;
}
