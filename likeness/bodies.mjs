// The ready bodies of site/facet, bare, each with its joints, and the way to carry a height from our sturdy man to each of them.
import { body } from "../site/facet/hero-body.js";
import { along, pair } from "../site/facet/kit.js";
import { MAN } from "../site/facet/hero.js";
import { WOMAN, bodyW } from "../site/facet/heroine-body.js";
import { BROAD, STURDY, manHead, neck, trunkOf } from "../site/facet/medieval-kit.js";
import { headW } from "../site/facet/heroine-head.js";
import { strongHand } from "./pieces-hand.mjs";

const FRAMES = { man: MAN, woman: WOMAN, sturdy: STURDY, broad: BROAD }, TRUNK = { man: null, sturdy: [1.04, 1.08], broad: [1.14, 1.2] };
const marks = ({ joints: J, spine: Y, head: H }, shoulder = J.shoulder[1]) => [0, J.ankle[1], J.knee[1], Y.hips, Y.chest, shoulder, Y.neck, H.at[1] + H.high];

/** { frame, trunk, arms, legs, head, at(height on the sturdy man), wide } - lists of pieces, the left side first. */
export function bodyOf(name, { head = {}, face = {}, figure = {} } = {}) {
  const base = FRAMES[name], B = base.joints, S = B.shoulder, drop = figure.drop ?? 0, out = figure.stance ?? 0, to = (p) => p.map((v, k) => S[k] + (v - S[k]) * (figure.reach ?? 1) + (k === 0 ? figure.shoulders ?? 0 : k === 1 ? -drop : 0)), aside = (p) => [p[0] + out, p[1], p[2]];
  const frame = { ...base, joints: { shoulder: to(S), elbow: to(B.elbow), wrist: to(B.wrist), hip: B.hip, knee: aside(B.knee), ankle: aside(B.ankle) }, head: { ...base.head, high: base.head.high * (head.size ?? 1) } }, { joints: J, spine: Y } = frame, woman = name === "woman";
  const all = woman ? bodyW(frame) : body(J, Y, {}), [chest, ...rest] = all;
  if (TRUNK[name]) { const [[w, d]] = [TRUNK[name]], to = trunkOf(w, d).flat(), from = trunkOf(1, 1).flat(), at = new Map(from.map((p, i) => [p.join(), to[i]])); chest.points = chest.points.map(([x, y, z]) => { const t = at.get([Math.abs(x), y, z].join()); return t ? [x < 0 ? -t[0] : t[0], t[1], t[2]] : [x, y, z]; }); }
  const of = (piece) => { const b = piece.bones[piece.bones.length - 1][0][0]; return /thigh|shin|foot/.test(b) ? "legs" : /arm|hand|index|middle|ring|little|thumb/.test(b) ? "arms" : "trunk"; }, own = { trunk: [chest], arms: [], legs: [] };
  for (const p of rest) own[of(p)].push(p);
  if (!woman) own.trunk.push(neck(1.02));
  // Slimmer or stronger limbs: every point nearer to the line through the joints, or farther from it.
  const thin = (line, size) => (piece, i) => { const s = i % 2 ? -1 : 1; piece.points = piece.points.map(([x, ...yz]) => { const q = [x * s, ...yz]; let best = 9, m = q; for (let t = -0.4; t <= 2.01; t += 0.02) { const a = along(line, t).p, d = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]); if (d < best) { best = d; m = a; } } return q.map((v, k) => (m[k] + (v - m[k]) * size) * (k ? 1 : s)); }); };
  if (figure.arms) own.arms.slice(0, 2).forEach(thin([J.shoulder, J.elbow, J.wrist], figure.arms));
  if (figure.legs) own.legs.slice(0, 2).forEach(thin([J.hip, J.knee, J.ankle], figure.legs));
  // Shoulders that slope: the trunk sinks with them, the neck stays.
  if (drop) { const top = S[1]; chest.points = chest.points.map(([x, y, z]) => { const side = Math.min(1, Math.max(0, (Math.abs(x) - 0.05) / 0.08)), high = Math.min(1, Math.max(0, (y - top + 0.14) / 0.12)); return [x, y - drop * side * high, z]; }); }
  if (figure.hands && !woman) own.arms.splice(2, own.arms.length, ...strongHand(J, figure.hands).flatMap(pair));
  const wide = head.wide ?? 1, skull = woman ? headW(frame.head) : manHead(frame.head, { frown: face.frown ?? 0.6, brow: { thin: 0.8, normal: 1.1, thick: 1.7 }[face.brows || "normal"], wide });
  const A = marks(STURDY), there = marks(frame, S[1]), at = (h) => { let i = 0; while (i < A.length - 2 && h > A[i + 1]) i += 1; return there[i] + ((h - A[i]) / (A[i + 1] - A[i])) * (there[i + 1] - there[i]); };
  // A flat plate (an eye, a lash) is no closed form: it is never turned round.
  const plates = skull.map((p) => (p.faces.length === 1 ? { ...p, open: true } : p));
  // Narrower shoulders take the chest with them.
  if (figure.shoulders) { const k = 1 + figure.shoulders / S[0]; chest.points = chest.points.map(([x, y, z]) => [x * (1 + (k - 1) * Math.min(1, Math.max(0, (y - 1.12) / 0.14))), y, z]); }
  // A slimmer or fuller waist, fading out to the ribs; the hips and the tops of the thighs go with it.
  if (figure.waist) own.legs.slice(0, 2).forEach((p) => { p.points = p.points.map(([x, y, z]) => [x * (1 - (1 - figure.waist) * Math.min(1, Math.max(0, (y - J.knee[1] - 0.14) / 0.2))), y, z]); });
  if (figure.waist) chest.points = chest.points.map(([x, y, z]) => { const k = 1 - (1 - figure.waist) * Math.min(1, Math.max(0, (y - base.spine.hips + 0.13) / 0.14)) * Math.min(1, Math.max(0, (base.spine.chest + 0.03 - y) / 0.16)); return [x * k, y, z]; });
  return { name, frame, strong: woman ? 0 : figure.hands || 0, ...own, head: plates, at, wide: woman ? 0.86 : 1, headWide: wide };
}
