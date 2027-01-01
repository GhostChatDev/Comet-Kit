// The figure on our bones (bones/): the coat, the cloth in front and the belt's ends hang on chains and swing, all else goes with the body.
import { clothShares, skeleton, skirtChains } from "../bones/skeleton.mjs";
import { movesFor } from "../bones/moves.mjs";
import { worldAt } from "../bones/world.mjs";
import { spin } from "../site/smooth/sculpt/person-moves.js";
import { sub } from "../site/facet/kit.js";
import { Under } from "./fit.mjs";

const { abs, cos, hypot, max, min, sin } = Math;
/** How thick his legs are under the coat, with the trousers on. */
const LEGS = { thigh: 0.19, knee: 0.21, shin: 0.19 };
const HANGS = { skirt: "coat", tail1: "tail1", tail2: "tail2", frontcloth: "front" };

/** { pieces, bones, chains, moves }: the pieces in the rest pose with their shares of the new bones. */
export function rig(figure, { armsOut = 15, legs = LEGS, carried = 0.85, stiff = 0.07 } = {}) {
  const { body } = figure, of = (name) => figure.layers.find((l) => l.piece.name === name)?.piece, skirt = of("skirt"), front = of("frontcloth"), chains = [];
  const hang = (name, piece, angles, how) => { const ys = piece.points.map((p) => p[1]), low = min(...ys) + 0.02, top = min(max(...ys) - 0.02, body.at(0.99)), under = new Under().add("cloth", [piece]); chains.push(...skirtChains({ name, angles, heights: [0, 0.32, 0.66, 1].map((k) => top + (low - top) * k), at: (a, y) => { const d = [sin(a), 0, cos(a)], far = under.far([0, y, 0], d, ["cloth"]) || 0.16; return [d[0] * far, y, d[2] * far]; }, ...how })); };
  if (skirt) hang("coat", skirt, [-150, -115, -80, -45, 45, 80, 115, 150, 180], { carried, stiff, firm: (a) => (Math.abs(a) < 60 ? 0.1 : 0) }); // the open edges in front do not fold
  if (front) hang("front", front, [-28, 0, 28], { carried: 0.85, stiff: 0.06, way: [0, 0, 1] }); // three side by side, so that it tilts over a thigh
  // The belt's two loose ends, each on a line down its own middle: light, and they lie on the coat.
  if (skirt) for (const name of ["tail1", "tail2"]) { const piece = of(name); if (!piece) continue; const ys = piece.points.map((p) => p[1]), low = min(...ys) + 0.01, top = min(max(...ys) - 0.02, body.at(0.99)), mid = (y) => { let w = 0; const s = [0, 0, 0]; for (const p of piece.points) { const k = max(1e-6, 0.06 - abs(p[1] - y)) ** 2; w += k; for (let n = 0; n < 3; n += 1) s[n] += p[n] * k; } return [s[0] / w, y, s[2] / w]; }; chains.push(...skirtChains({ name, angles: [50], heights: [0, 0.33, 0.67, 1].map((k) => top + (low - top) * k), at: (_, y) => mid(y), stiff: 0.07, firm: 0.15, carried: 0, drag: 1.3, over: "coat" })); }
  const bones = skeleton(body.frame, { chains }), pieces = figure.pieces.map((p) => {
    const own = HANGS[p.name], list = own && chains.filter((c) => c.name.startsWith(`${own}_`));
    if (!list?.length) return p;
    // Above the belt's lower edge a cloth keeps the shares it had; a loose end of the belt goes with its knot.
    const at = new Map(p.points.map((q, i) => [q.join(), p.bones[i]])), share = clothShares(list, (q) => (list[0].over ? [["hips", 1]] : at.get(q.join())), { soft: 0, open: own === "coat" });
    return { ...p, bones: p.points.map((q) => share(q)) };
  });
  return { ...figure, pieces, bones, chains, moves: movesFor(body.frame, { bones, chains, armsOut, radius: legs }) };
}

/** The pieces as they are in picture `i` of a move. */
export function inMove({ pieces, bones }, move, i) {
  const world = worldAt(bones, move, i), rest = new Map(bones.map((b) => [b.name, b.at]));
  return pieces.map((p) => ({ ...p, points: p.points.map((q, n) => { const out = [0, 0, 0], own = p.bones[n], all = own.reduce((s, [, v]) => s + v, 0); for (const [b, v] of own) { const w = world.get(b), r = spin(w.q, sub(q, rest.get(b))); for (let k = 0; k < 3; k += 1) out[k] += ((r[k] + w.at[k]) * v) / all; } return out; }) }));
}

/** What goes wrong between coat and body in a picture, in metres: { legs: how far a leg stands out of the coat, hands: how deep a hand is in it,
 *  front: how far a leg stands out before the cloth in front }. */
export function clashes(pieces) {
  const coat = pieces.find((p) => p.name === "skirt"), cloth = new Under().add("coat", [coat]), ys = coat.points.map((p) => p[1]), top = max(...ys) - 0.06, out = { legs: 0, hands: 0, front: 0 }, before = pieces.find((p) => p.name === "frontcloth"), fore = before && new Under().add("front", [before]), n = coat.points.length, mid = (y) => { let x = 0, z = 0, w = 0; for (let i = 0; i < n; i += 3) { const p = coat.points[i], k = max(0.01, 0.12 - abs(p[1] - y)); x += p[0] * k; z += p[2] * k; w += k; } return [x / w, y, z / w]; };
  const look = (p, hand) => { if (p[1] > top || p[1] < min(...ys) + 0.03) return; const o = mid(p[1]), v = sub(p, o), d = hypot(v[0], v[2]), dir = [v[0] / d, 0, v[2] / d], far = cloth.far(o, dir, ["coat"], 0.9); if (!far) return; if (hand) out.hands = max(out.hands, far - d); else out.legs = max(out.legs, d - far); };
  for (const p of pieces) { const legs = /^(trousers|legwraps)$/.test(p.name || ""), hand = !p.name && p.bones.every((own) => own.some(([b]) => /^(hand|index|middle|ring|little|thumb)/.test(b))); if (legs || hand) p.points.forEach((q) => look(q, hand)); if (legs && fore) for (const q of p.points) { const far = fore.far([q[0], q[1], -1], [0, 0, 1], ["front"], 3); if (far) out.front = max(out.front, q[2] + 1 - far); } }
  return out;
}

/** One mesh for the file, its corners shared where nothing differs: { positions, normals, uv, indices, weights }. */
export function meshOf(triangles) {
  const known = new Map(), out = { positions: [], normals: [], uv: [], indices: [], weights: [] }, r = (v) => Math.round(v * 1e5);
  for (const t of triangles) t.p.forEach((p, k) => { const own = t.bones[k].slice(0, 4), key = `${p.map(r)}|${t.n.map((v) => Math.round(v * 500))}|${t.uv[k].map(r)}|${own.map(([b, v]) => b + r(v))}`; let i = known.get(key); if (i === undefined) { i = known.size; known.set(key, i); out.positions.push(...p); out.normals.push(...t.n); out.uv.push(...t.uv[k]); out.weights.push(own); } out.indices.push(i); });
  return out;
}

