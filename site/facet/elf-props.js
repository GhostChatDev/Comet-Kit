// The ranger's quiver and bow, each a few closed pieces.
import { skin, add, along } from "./kit.js";

const tube = (rows, n, bone, how) => skin(rows.map(({ p, a, b, r, s = r }) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * 2 * Math.PI; return add(add(p, a, Math.cos(t) * r), b, Math.sin(t) * s); })), bone, how);

/** On the back, slanting to her right shoulder, with five arrows. */
export function quiver({ from = [-0.03, 1.02, -0.142], to = [-0.19, 1.4, -0.15] } = {}) {
  const d = to.map((v, k) => v - from[k]), l = Math.hypot(...d), u = d.map((v) => v / l), a = [u[1], -u[0], 0], b = [0, 0, 1], at = (t) => add(from, u, t * l), out = [];
  out.push(tube([[0, 0.034], [0.1, 0.04], [0.1, 0.045], [0.2, 0.046], [0.2, 0.041], [0.8, 0.047], [0.8, 0.054], [0.96, 0.057], [0.94, 0.042]].map(([t, r]) => ({ p: at(t), a, b, r, s: r * 0.8 })), 6, "chest", { colour: (r) => (r === 2 || r === 6 ? "corset" : "leather"), top: true, bottom: true }));
  for (const [x, z, high] of [[-0.022, 0.01, 1.2], [0.0, -0.014, 1.26], [0.02, 0.012, 1.18], [0.024, -0.012, 1.22]]) {
    const p = (t) => add(add(at(t), a, x), b, z);
    out.push(tube([{ p: p(0.8), a, b, r: 0.0035 }, { p: p(high), a, b, r: 0.0035 }], 3, "chest", { colour: "cream", top: true, bottom: true }));
    out.push(tube([[high - 0.16, 0.004], [high - 0.11, 0.022], [high - 0.035, 0.024], [high - 0.02, 0.006]].map(([t, r]) => ({ p: p(t), a, b, r, s: r * 0.2 })), 4, "chest", { colour: "teal", top: true, bottom: true }));
  }
  return out;
}

// Half a bow: [along, belly, half width, half thickness], from the grip to the tip that turns back.
const LIMB = [[0, 0, 0.011, 0.015], [0.055, 0, 0.012, 0.015], [0.09, 0.008, 0.019, 0.01], [0.26, -0.045, 0.017, 0.009], [0.42, -0.125, 0.012, 0.008], [0.5, -0.145, 0.009, 0.008], [0.56, -0.125, 0.005, 0.006]];
/** `where`: "back" across the back, "hand" in the left hand. */
export function bow(where, J) {
  const w = along([J.elbow, J.wrist], 1), hand = where === "hand", n = Math.SQRT1_2;
  const at = hand ? add(add(w.p, w.d, 0.062), w.out, -0.022) : [0.03, 1.2, -0.2], up = hand ? w.fore : [n, n, 0], belly = hand ? w.d : [n, -n, 0], side = hand ? w.out : [0, 0, 1], bone = hand ? "hand_l" : "chest", out = [];
  const p = (a, b) => add(add(at, up, a), belly, -b);
  for (const s of [1, -1]) out.push(tube(LIMB.map(([a, b, r, t]) => ({ p: p(a * s, b), a: side, b: belly, r: r * 1.3, s: t * 1.4 })), 4, bone, { colour: (r) => (r === 0 ? "corset" : r === 1 || r === 5 ? "metal" : "leather"), bottom: true }));
  out.push(tube([-0.5, 0.5].map((a) => ({ p: p(a, -0.15), a: side, b: belly, r: 0.003 })), 3, bone, { colour: "cream", top: true, bottom: true }));
  return out;
}
