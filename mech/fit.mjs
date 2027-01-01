// Two parts put together: do they touch, overlap or stand apart, and how much play has every pin in its hole?
import { openPart } from "./measure.mjs";
import { dot, sizeOf, sub, tidy } from "./features.mjs";

const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const list3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

/**
 * `second` is moved: first turned by `turn` degrees about x, y and z, then put at `at`. Both parts keep their own zero.
 * { relation: "apart" | "touch" | "overlap", gap, overlapMm3?, pairs: [{ hole, post, play, offMiddle, tightest }] } or { problem }.
 * play is the difference of the two diameters; tightest is the gap on the side where the pin is nearest.
 */
export async function fitParts(first, second, { at = [0, 0, 0], turn = [0, 0, 0] } = {}) {
  if (!list3(at) || !list3(turn)) return { problem: '"at" and "turn" are lists of 3 numbers' };
  const a = await openPart(first);
  if (a.problem) return { problem: `the first part: ${a.problem}` };
  const b = await openPart(second);
  if (b.problem) return { problem: `the second part: ${b.problem}` };
  const { cad } = a;
  let moved = b.shape.clone();
  AXES.forEach((axis, i) => { if (turn[i]) moved = moved.rotate(turn[i], [0, 0, 0], axis); });
  moved = moved.translate(at);
  const turned = (p) => turn.reduce((q, deg, i) => { const r = deg * Math.PI / 180, [u, v] = [(i + 1) % 3, (i + 2) % 3], out = [...q]; out[u] = q[u] * Math.cos(r) - q[v] * Math.sin(r); out[v] = q[u] * Math.sin(r) + q[v] * Math.cos(r); return out; }, p);
  const placed = (q, move) => { const [s, e] = q.span.map((t) => q.on(t)).map((p) => (move ? turned(p).map((c, i) => c + at[i]) : p)); return { name: q.name, r: q.r, s, e }; };

  let over = 0;
  try { const both = a.shape.intersect(moved); over = both.isNull ? 0 : Math.max(0, cad.measureVolume(both)); } catch { /* nothing in common */ }
  const gap = over > 1e-6 ? 0 : cad.measureDistanceBetween(a.shape, moved), pairs = [];
  for (const [holes, posts, holeMoves] of [[a.all.holes, b.all.posts, false], [b.all.holes, a.all.posts, true]]) {
    for (const hole of holes.map((q) => placed(q, holeMoves))) for (const post of posts.map((q) => placed(q, !holeMoves))) {
      const way = sub(hole.e, hole.s).map((c) => c / sizeOf(sub(hole.e, hole.s))), other = sub(post.e, post.s).map((c) => c / sizeOf(sub(post.e, post.s)));
      if (Math.abs(dot(way, other)) < 1 - 1e-6) continue;
      const d = sub(post.s, hole.s), off = sizeOf(d.map((c, i) => c - way[i] * dot(d, way))), [low, high] = [post.s, post.e].map((p) => dot(sub(p, hole.s), way)).sort((x, y) => x - y);
      const deep = Math.min(high, sizeOf(sub(hole.e, hole.s))) - Math.max(low, 0);
      // A pair is a post that stands in the hole, its middle inside it.
      if (deep > 1e-6 && off < hole.r && post.r < hole.r * 1.5) pairs.push({ hole: hole.name, post: post.name, holeD: tidy(2 * hole.r), postD: tidy(2 * post.r), play: tidy(2 * (hole.r - post.r)), offMiddle: tidy(off), tightest: tidy(hole.r - post.r - off), deep: tidy(deep) });
    }
  }
  return { relation: over > 1e-6 ? "overlap" : gap < 1e-6 ? "touch" : "apart", gap: tidy(gap), ...(over > 1e-6 ? { overlapMm3: tidy(over) } : {}), pairs };
}
