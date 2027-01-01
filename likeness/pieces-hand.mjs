// A strong hand in clean planes, and the half glove that fits it: thick fingers side by side, blunt tips, skin at the knuckles.
// It moves on the finger bones we have (site/facet/hero.js), so every fist and every open hand works as before.
import { add, along, cross, skin, unit } from "../site/facet/kit.js";
import { cloth } from "./fit.mjs";

const { max, min, hypot } = Math;
/** The hand's own place: a along the arm from the wrist, s towards the thumb, u towards the back of the hand. */
const placed = (J, size) => { const { p, d, out, fore } = along([J.elbow, J.wrist], 1); return { at: (a, s, u) => add(add(add(p, d, a * size), fore, s * size), out, u * size), d, out, fore, p }; };
/** A rectangle with its corners cut: w half as wide, t half as thick, `cut` how much of the width stays flat. */
const block = (at, a, s, w, t, u = 0, cut = 0.66) => [[1, 0.45], [cut, 1], [-cut, 1], [-1, 0.45], [-1, -0.45], [-cut, -1], [cut, -1], [1, -0.45]].map(([x, y]) => at(a, s + x * w, u + y * t));

// Each finger: where it stands, the length its bones are made for (site/facet/hero.js), half its width. Neighbours touch.
const FINGERS = [["index", 0.0335, 0.074, 0.0112], ["middle", 0.0113, 0.084, 0.0111], ["ring", -0.0108, 0.077, 0.011], ["little", -0.0322, 0.06, 0.0104]], ROOT = 0.076;

/** Palm, four fingers, thumb: the left hand. The bones keep their place whatever the size, so the mesh bends exactly there. */
export function strongHand(J, size = 1, colour = "skin") {
  const own = placed(J, size), { at, out } = own, whole = { colour, top: true, bottom: true }, k = ROOT / size;
  const palm = skin([block(at, k - 0.026, 0.001, 0.0385, 0.0165, 0.0015), block(at, k - 0.012, 0.001, 0.0435, 0.0178, 0.002), block(at, k + 0.001, 0.0005, 0.0432, 0.0162, 0.0012, 0.8), block(at, k + 0.007, 0.0005, 0.041, 0.0118, -0.001, 0.8)], "hand_l", whole);
  const fingers = FINGERS.map(([name, s, long, w]) => { const mid = (ROOT + long * 0.52) / size, tip = k + long; return skin([
    block(at, k - 0.004, s, w, 0.0154, 0.0015), block(at, mid, s, w, 0.0148, 0.002), block(at, tip - 0.008, s, w * 0.92, 0.0122, 0.0005), block(at, tip, s, w * 0.72, 0.0085, -0.001),
  ], (_, r) => [[r ? `${name}2_l` : `${name}_l`, 1]], whole); });
  // The thumb stands opposite the fingers, on the side of the palm.
  const line = [at(0.014, 0.011, -0.013), at(0.046, 0.04, -0.03), at(0.07, 0.047, -0.041), at(0.078, 0.047, -0.0445)], side = unit(cross(unit(line[1].map((v, q) => v - line[0][q])), out)), flat = unit(cross(side, unit(line[1].map((v, q) => v - line[0][q]))));
  const thumb = skin([[0.019, 0.0165], [0.0152, 0.0155], [0.0125, 0.013], [0.0085, 0.009]].map(([w, t], r) => [[1, 0.45], [0.6, 1], [-0.6, 1], [-1, 0.45], [-1, -0.45], [-0.6, -1], [0.6, -1], [1, -0.45]].map(([x, y]) => add(add(line[r], side, x * w * size), flat, -y * t * size))), (_, r) => [[r ? "thumb2_l" : "thumb_l", 1]], whole);
  return [palm, ...fingers, thumb];
}

/** The half glove: one form from over the wraps to before the knuckles. The thumb comes out at its side. */
export function strongGlove(J, size, under) {
  const { at, p, d } = placed(J, size), rows = [[-0.034, 0, 0.0285, 0.0265], [-0.008, 0, 0.0285, 0.0255], [0.024, 0.001, 0.0385, 0.0225], [ROOT / size - 0.018, 0.001, 0.0455, 0.0212]], far = (q) => q.reduce((s, v, k) => s + (v - p[k]) * d[k], 0);
  const outside = rows.map(([a, s, w, t], r) => {
    const ring = (k) => block(at, a, s, w * k, t * k, 0.001, 0.62); if (r > 1) return ring(1);
    // At the wrist it lies over whatever is worn there, evenly all round.
    const o = at(a, s, 0.001), k = max(r ? 1.08 : 1, ...ring(1).map((q) => { const v = q.map((x, i) => x - o[i]), l = hypot(...v); return (under.far(o, unit(v), ["arms"], 0.08) + 0.003) / l; })); return ring(min(1.35, k));
  }), inside = outside.map((ring) => { const m = [0, 1, 2].map((k) => ring.reduce((s, q) => s + q[k], 0) / ring.length); return ring.map((q) => q.map((v, k) => v + (m[k] - v) * 0.1)); });
  return cloth("gloves", { outside, inside }, (q) => { const k = min(1, max(0, (far(q) / size + 0.03) / 0.04)); return k <= 0.02 ? [["forearm_l", 1]] : k >= 0.98 ? [["hand_l", 1]] : [["hand_l", k], ["forearm_l", 1 - k]]; }, { closed: true });
}
