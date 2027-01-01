// What happens to things when somebody falls: what he held leaves the hand and comes to lie beside him, and the cape
// spreads on the ground instead of hanging through it.
import { mul, back, turned } from "./moves.js";

const { min, max, hypot } = Math, less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const soft = (x) => { const k = min(1, max(0, x)); return k * k * (3 - 2 * k); };
/** When in the fall the hands open, and when the thing lies still. */
export const LETS_GO = [0.24, 0.62];
const between = (a, b) => { const c = cross(a, b), q = [...c, 1 + dot(a, b)], l = hypot(...q); return l < 1e-5 ? [0, 0, 1, 0] : q.map((v) => v / l); };
const slerp = (a, b, k) => { const s = dot(a, b) < 0 ? -k : k, q = a.map((v, i) => v * (1 - k) + b[i] * s), l = hypot(...q); return q.map((v) => v / l); };

/** What each hand holds: the pieces that go with the hand alone and do not have the colour of its fingers. */
export function heldIn(person, hands, side) {
  const own = person.pieces.map((p, i) => [p, i]).filter(([p]) => p.bones.every((b) => b.length === 1 && b[0][0] === `hand_${side}`));
  const flesh = new Set(own.filter(([, i]) => hands.get(i)?.finger).flatMap(([p]) => p.faces.map((f) => f.c))); flesh.add("skin");
  return own.map(([p]) => p).filter((p) => !p.faces.some((f) => flesh.has(f.c)));
}

/** Returns lay(where, faced, still, u, place): moves what is held in one picture of the fall; place(side) -> { at, q }: the hand now. */
export function dropOf(person, hands, bones, capes, pieceOf) {
  const all = ["l", "r"].flatMap((side) => {
    const pieces = heldIn(person, hands, side), points = pieces.flatMap((p) => p.points), hand = bones.find((b) => b.name === `hand_${side}`).at; if (!points.length) return [];
    // Its longest way, and the widest across that: lying down, both are level.
    let ends = [0, points[0], points[0]]; for (const a of points) for (const b of points) { const l = hypot(...less(a, b)); if (l > ends[0]) ends = [l, a, b]; }
    const way = unit(less(ends[1], ends[2])), flat = (p) => { const v = less(p, ends[2]), k = dot(v, way); return v.map((x, i) => x - way[i] * k); };
    const middle = [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length), mean = flat(middle), wide = points.map((p) => less(flat(p), mean)).reduce((a, b) => (hypot(...b) > hypot(...a) ? b : a), [0, 0, 0]);
    const across = hypot(...wide) > 1e-3 ? unit(wide) : unit(cross(way, [0.3, 1, 0.1])), s = side === "l" ? 1 : -1, goal = unit([s * 0.35, 0, 1]);
    const first = between(way, goal), turn = mul(between2(turned(first, across), unit(cross([0, 1, 0], goal)), goal), first);
    const low = Math.min(...points.map((p) => turned(turn, less(p, middle))[1]));
    return [{ side, own: new Set(pieces.map((p) => person.pieces.indexOf(p))), hand, middle: less(middle, hand), turn, rest: [s * 0.52, 0.004 - low, 0.05] }];
  });
  let lists;
  return (where, faced, still, u, place, hips) => {
    const get = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], set = (a, i, p) => p.forEach((v, k) => { a[i * 3 + k] = v; });
    lists ||= all.map(({ own }) => Array.from({ length: still.length / 3 }, (_, i) => i).filter((i) => own.has(pieceOf(i))));
    const k = soft((u - LETS_GO[0]) / (LETS_GO[1] - LETS_GO[0]));
    if (k) all.forEach((one, n) => {
      const now = place(one.side), q = slerp(now.q, one.turn, k), from = turned(now.q, one.middle).map((v, i) => v + now.at[i]), to = [one.rest[0], one.rest[1], one.rest[2] + hips];
      const at = from.map((v, i) => v + (to[i] - v) * (i === 1 ? k * k : k)), change = mul(q, back(now.q));
      for (const i of lists[n]) { const v = less(less(get(still, i), one.hand), one.middle); set(where, i, turned(q, v).map((x, a) => x + at[a])); set(faced, i, turned(change, get(faced, i))); }
      const under = Math.min(...lists[n].map((i) => where[i * 3 + 1])); if (under < 0.004) for (const i of lists[n]) where[i * 3 + 1] += 0.004 - under;
    });
    // Nothing goes into the ground; a cape under him is pressed flat and runs out to both sides.
    for (let i = 0; i < still.length / 3; i += 1) { const y = where[i * 3 + 1]; if (y < 0.006) { if (capes(i)) where[i * 3] *= 1 + min(0.55, (0.006 - y) * 2.2); where[i * 3 + 1] = 0.006 + min(0.012, (0.006 - y) * 0.03); if (capes(i)) set(faced, i, [0, 1, 0]); } }
  };
}
/** The turn about `axis` that brings a onto b. */
function between2(a, b, axis) { const s = dot(cross(a, b), axis), c = dot(a, b), h = Math.atan2(s, c) / 2; return [...axis.map((v) => v * Math.sin(h)), Math.cos(h)]; }
