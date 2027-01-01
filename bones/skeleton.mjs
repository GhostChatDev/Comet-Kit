// The one skeleton of our people: the 37 bones of site/facet/hero.js, and behind them chains for cloth that swings.
import { bonesOf } from "../site/facet/hero.js";

const RAD = Math.PI / 180;
/** Chains round a body, as a skirt or a coat hangs: one at each angle (degrees from the front, his left is plus).
 *  heights: from the belt to the hem; at(angle in radians, height) -> [x, y, z]. A chain: { name, parent, points, stiff, drag, carried }.
 *  stiff: how soon it goes back to its own shape; drag: how much the air holds it; carried: how much the legs inside take it along;
 *  way: the one direction legs may push it, [0, 0, 1] for a flat cloth in front, else the shortest;
 *  firm: 0 to 1, how much it resists a bend, so that the hem goes along where a leg pushes higher up; a number, or a function of the angle;
 *  over: the name of a cloth it lies on, hung before it: it stays outside that cloth, and the legs reach it only through it. */
export const skirtChains = ({ name, angles, heights, at, parent = "hips", stiff = 0.05, drag = 1, carried = 0.45, way, firm = 0, over }) => angles.map((a) => ({ name: `${name}_${a < 0 ? `r${-a}` : a}`, cloth: name, angle: a, parent, stiff, drag, carried, way, firm: typeof firm === "function" ? firm(a) : firm, over, points: heights.map((y) => at(a * RAD, y)) }));
/** The bones of a chain: one from each point to the next; the last point is its loose end. */
export const chainBones = (chain) => chain.points.slice(0, -1).map((at, i) => ({ name: `${chain.name}_${i + 1}`, parent: i ? `${chain.name}_${i}` : chain.parent, at: [...at] }));
export const skeleton = (frame, { chains = [] } = {}) => [...bonesOf(frame), ...chains.flatMap(chainBones)];

/** The shares of a place on hanging cloth: the two chains beside it, and the two bones above and below it. Four bones, adding up to one.
 *  Above the first point it goes with `top(p)`; an open coat (`open`) does not reach over its front. */
export function clothShares(chains, top, { open = true, soft = 0.05 } = {}) {
  const ring = [...chains].sort((a, b) => a.angle - b.angle), wrap = (a) => ((a % 360) + 360) % 360;
  return (p) => {
    const a = Math.atan2(p[0], p[2]) / RAD, Y = ring[0].points.map((q) => q[1]);
    if (p[1] >= Y[0] + soft) return top(p);
    let i = ring.length - 1; for (let k = 0; k < ring.length; k += 1) if (ring[k].angle <= a) i = k; else break;
    if (a < ring[0].angle) i = ring.length - 1;
    const one = ring[i], two = ring[(i + 1) % ring.length], gap = wrap(two.angle - one.angle) || 360, front = one.angle > 0 === false && two.angle > 0 && wrap(-one.angle) < 180 && one.angle > -90 && two.angle < 90;
    let u = wrap(a - one.angle) / gap; if (open && front) u = Math.round(u);
    const n = Y.length - 1; let r = 0; while (r < n - 1 && p[1] < Y[r + 1]) r += 1;
    // Half way down a bone it is that bone's alone; near its ends the neighbour takes part, so the cloth bends round.
    const t = Math.min(1, Math.max(0, (Y[r] - p[1]) / (Y[r] - Y[r + 1]))), other = t < 0.5 ? r - 1 : r + 1, part = Math.abs(t - 0.5), out = [];
    for (const [c, w] of [[one, 1 - u], [two, u]]) { if (w < 1e-4) continue; const add = (k, v) => { if (v > 1e-4) out.push([k < 0 ? c.parent : `${c.name}_${k + 1}`, v * w]); }; if (other >= n) add(r, 1); else { add(r, 1 - part); add(other, part); } }
    const sum = new Map(); for (const [b, v] of out) sum.set(b, (sum.get(b) || 0) + v);
    const list = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all = list.reduce((s, [, v]) => s + v, 0); return list.map(([b, v]) => [b, v / all]);
  };
}
