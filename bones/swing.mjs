// Cloth with weight. Every chain is a row of points that fall, lag behind, feel the air of the walk, keep their distance and stay
// outside the legs. The sums run once, when the file is made; the swing goes into the move as turns of the cloth's bones.
import { spin, mul } from "../site/smooth/sculpt/person-moves.js";
import { worldAt } from "./world.mjs";
import { chainBones } from "./skeleton.mjs";

const { hypot, max, min } = Math, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const FINE = 6, GRAVITY = 9.8, AIR = 2.6; // steps between two pictures; metres a second squared; how much the air holds the cloth
/** The legs as rounded rods in a pose: [from, to, radius at both ends]. radius: { thigh, knee, shin } in metres, with what is worn on them. */
export const RADIUS = { thigh: 0.095, knee: 0.08, shin: 0.06 };
export const rods = (world, r = RADIUS) => ["l", "r"].flatMap((s) => { const [h, k, a] = ["thigh", "shin", "foot"].map((b) => world.get(`${b}_${s}`).at); return [[h, k, r.thigh, r.knee], [k, a, r.knee, r.shin]]; });
/** How deep a point lies in a rod, and the way out. */
export function inRod(p, [a, b, r0, r1]) { const d = sub(b, a), t = min(1, max(0, dot(sub(p, a), d) / dot(d, d))), m = add(a, d, t), v = sub(p, m), l = hypot(...v), deep = r0 + (r1 - r0) * t - l; return { deep, out: l > 1e-6 ? v.map((x) => x / l) : [0, 0, 1] }; }

/** The step that takes a point out of a rod, `own` deep allowed: the shortest way, or only along `f` for a flat cloth that keeps its width. */
function freed(p, r, own, f) {
  const { deep, out } = inRod(p, r), more = deep - own; if (more <= 0) return [0, 0, 0];
  if (!f) return out.map((v) => v * more);
  const axis = unit(sub(r[1], r[0])), side = unit(add(f, axis, -dot(f, axis))), far = r[2] + (r[3] - r[2]) * min(1, max(0, dot(sub(p, r[0]), axis) / hypot(...sub(r[1], r[0])))), v = out.map((x) => x * (far - deep)), b = dot(v, side);
  return side.map((x) => x * (Math.sqrt(max(0, b * b - dot(v, v) + (far - own) ** 2)) - b));
}

const turnFrom = (a, b) => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], w = 1 + dot(a, b); if (w < 1e-6) return [1, 0, 0, 0]; const l = hypot(...c, w); return [...c.map((v) => v / l), w / l]; };
const inverse = ([x, y, z, w]) => [-x, -y, -z, w];

/** { tracks, start }: turns for every cloth bone in every picture of the move; `start` is how the cloth hangs in the stand. */
export function swing(move, { bones, chains, speed = 0, rest = null, radius = RADIUS }) {
  const n = move.times.length - 1, dt = move.times[1] / FINE, body = bones.slice(0, 37), worlds = move.times.map((_, i) => worldAt(body, move, i));
  const root = new Map(bones.map((b) => [b.name, b.at])), place = (world, bone, p) => { const w = world.get(bone); return add(w.at, spin(w.q, sub(p, root.get(bone)))); };
  const between = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), long = chains.map((c) => c.points.slice(1).map((p, i) => hypot(...sub(p, c.points[i]))));
  // Where each chain would be if it were stiff, and the legs, at a moment between two pictures.
  // The legs inside carry the cloth along, each on its own side, the more the lower it hangs.
  const stiff = worlds.map((w) => chains.map((c) => c.points.map((p, i) => { const own = place(w, c.parent, p), k = ((c.carried ?? 0.45) * i) / (c.points.length - 1), left = min(1, max(0, 0.5 + p[0] / 0.16)); if (!i || c.parent !== "hips") return own; const l = place(w, "thigh_l", p), r = place(w, "thigh_r", p); return own.map((v, q) => v + (l[q] * left + r[q] * (1 - left) - v) * k); }))), legs = worlds.map((w) => rods(w, radius)), at = (list, x) => { const i = min(n - 1, Math.floor(x)), k = x - i; return [list[i], list[i + 1], k]; };
  let now = rest ? rest.map((c, j) => c.map((p) => place(worlds[0], chains[j].parent, p))) : stiff[0].map((c) => c.map((p) => [...p])), old = now.map((c) => c.map((p) => [...p]));
  // Where the cloth lies close to a leg in the rest pose, it may stay as close: wide trousers do not puff it up, they push it only in a step.
  const still = rods(new Map(bones.map((b) => [b.name, { at: b.at }])), radius), close = chains.map((c) => c.points.map((p, i) => still.map((r) => [max(0, inRod(p, r).deep), i ? max(0, inRod(between(c.points[i - 1], p, 0.5), r).deep) : 0])));
  const outside = (P, j, i, rod, q) => { const f = chains[j].way && spin(q, chains[j].way); rod.forEach((r, m) => { const [own, half] = close[j][i][m]; P[i] = add(P[i], freed(P[i], r, own, f)); P[i] = add(P[i], freed(between(P[i - 1], P[i], 0.5), r, half, f), 1.3); }); };
  // Chains of one flat cloth are woven together: each keeps its distance to the others, so it neither stretches nor folds up.
  const pairs = chains.flatMap((c, j) => chains.flatMap((d, k) => (k > j && c.way && d.way && c.cloth === d.cloth && Math.abs(c.angle - d.angle) < 60 ? [[j, k, c.points.map((p, i) => hypot(...sub(p, d.points[i])))]] : [])));
  const woven = (cs) => pairs.forEach(([a, b, wide]) => wide.forEach((d, i) => { if (!i) return; const v = sub(cs[b][i], cs[a][i]), l = hypot(...v) || 1, off = (l - min(d * 1.06, max(d * 0.94, l))) / l / 2; cs[a][i] = add(cs[a][i], v, off); cs[b][i] = add(cs[b][i], v, -off); }));
  // How far out a cloth hangs at an angle and a height, in the body's own space: between the two chains beside it, along their bones.
  const ring = (name) => chains.flatMap((c, j) => (c.cloth === name ? [j] : [])).sort((a, b) => chains[a].angle - chains[b].angle), turnOf = (p) => (Math.atan2(p[0], p[2]) * 180) / Math.PI;
  const high = (P, y) => { let i = 1; while (i < P.length - 1 && P[i][1] > y) i += 1; const k = min(1, max(0, (P[i - 1][1] - y) / (P[i - 1][1] - P[i][1] || 1))); return between(P[i - 1], P[i], k); };
  const reach = (list, p) => { const at = list.map((P) => high(P, p[1])), a = turnOf(p); let i = 0; while (i < at.length - 2 && turnOf(at[i + 1]) < a) i += 1; const [q, r] = [at[i], at[i + 1] || at[i]], k = min(1, max(0, (a - turnOf(q)) / (turnOf(r) - turnOf(q) || 1))); return hypot(q[0], q[2]) * (1 - k) + hypot(r[0], r[2]) * k; };
  const under = chains.map((c) => c.over && ring(c.over)), calm = chains.map((c, j) => under[j] && c.points.map((p) => reach(under[j].map((k) => chains[k].points), p))), lies = chains.map((c, j) => under[j] && c.points.map((p, i) => hypot(p[0], p[2]) - calm[j][i]));
  // A band that lies on a cloth is lifted out of it, as far as it lay over it at rest, and a little more where that cloth has moved and folds.
  const onTop = (cs, j, i, q) => { const own = (k) => cs[k].map((p) => add(spin(inverse(q), sub(p, cs[k][0])), chains[k].points[0])), p = own(j)[i], far = hypot(p[0], p[2]) || 1, now = reach(under[j].map(own), p), more = now + min(0.02, Math.abs(now - calm[j][i])) + lies[j][i] - far; if (more > 0) cs[j][i] = add(cs[j][i], spin(q, [p[0] / far, 0, p[2] / far]), more); };
  // Where a point would be if its chain went on without a bend.
  const ahead = (P, j, i) => { const R = chains[j].points; return add(P[i - 1], spin(turnFrom(unit(sub(R[i - 1], R[i - 2])), unit(sub(P[i - 1], P[i - 2]))), sub(R[i], R[i - 1]))); };
  // Four times over: woven, outside the legs, and as long as it is.
  const settle = (cs, rod, turn) => { for (let again = 0; again < (pairs.length ? 8 : 4); again += 1) { woven(cs); cs.forEach((P, j) => { for (let i = 1; i < P.length; i += 1) { if (i > 1 && chains[j].firm) P[i] = between(P[i], ahead(P, j, i), chains[j].firm); outside(P, j, i, rod, turn(j)); if (under[j]) onTop(cs, j, i, turn(j)); P[i] = add(P[i - 1], unit(sub(P[i], P[i - 1])), long[j][i - 1]); } }); } };
  const keep = [], rounds = move.loop ? (rest ? 4 : 6) : 1;
  for (let round = 0; round < rounds; round += 1) for (let s = 0; s < n * FINE; s += 1) {
    if (round === rounds - 1 && s % FINE === 0) keep.push(now.map((c) => c.map((p) => [...p])));
    const x = (s + 1) / FINE, [A, B, k] = at(stiff, x), [La, Lb] = at(legs, x), rod = La.map((r, i) => [between(r[0], Lb[i][0], k), between(r[1], Lb[i][1], k), r[2], r[3]]);
    chains.forEach((c, j) => {
      const P = now[j], O = old[j], goal = A[j].map((p, i) => between(p, B[j][i], k)); P[0] = goal[0];
      for (let i = 1; i < P.length; i += 1) {
        const v = sub(P[i], O[i]).map((d) => d / dt), pull = AIR * c.drag, a = [-v[0] * pull, -GRAVITY - v[1] * pull, (-speed - v[2]) * pull], next = P[i].map((p, q) => p + v[q] * dt + a[q] * dt * dt);
        O[i] = P[i];
        // Cloth is no thread: it has a shape of its own that it goes back to, the loose end the least.
        const hold = min(1, c.stiff * (1.5 - (0.7 * i) / (P.length - 1)) * dt * 60); P[i] = between(next, goal[i], hold);
      }
    });
    settle(now, rod, (j) => worlds[min(n - 1, Math.floor(x))].get(chains[j].parent).q);
  }
  keep.push(now.map((c) => c.map((p) => [...p])));
  // Led back towards the start, the cloth still has to pass outside the legs.
  const clear = (cs, i) => { const own = chains.map((c) => [worlds[i].get(c.parent), root.get(c.parent)]), out = cs.map((c, j) => c.map((p) => add(own[j][0].at, spin(own[j][0].q, sub(p, own[j][1]))))); settle(out, rods(worlds[i], radius), (j) => own[j][0].q); return out.map((c, j) => c.map((p) => add(spin(inverse(own[j][0].q), sub(p, own[j][0].at)), own[j][1]))); };
  // The end flows into the start (a loop), or back to the stand (a blow, a hit). In the body's own space, so a turn does not disturb it.
  const local = keep.map((cs, i) => cs.map((c, j) => c.map((p) => { const w = worlds[i].get(chains[j].parent); return add(spin(inverse(w.q), sub(p, w.at)), root.get(chains[j].parent)); }))), first = move.loop ? local[0] : rest || local[0], tail = Math.round(n * (move.loop ? 0.25 : 0.3));
  for (let i = n - tail; i <= n; i += 1) { const q = (i - n + tail) / tail, k = q * q * (3 - 2 * q); local[i] = local[i].map((c, j) => c.map((p, m) => between(p, first[j][m], k))); if (k < 1) local[i] = clear(local[i], i); }
  const tracks = [];
  chains.forEach((c, j) => {
    const own = chainBones(c), values = own.map(() => []);
    for (let i = 0; i <= n; i += 1) {
      // Each bone turns from where its parent has carried it to where the cloth hangs, the shortest way.
      let up = [0, 0, 0, 1];
      own.forEach((_, m) => { const from = unit(spin(up, sub(c.points[m + 1], c.points[m]))), to = unit(sub(local[i][j][m + 1], local[i][j][m])), q = mul(turnFrom(from, to), up); let t = mul(inverse(up), q); const last = values[m].slice(-4); if (last.length && dot4(last, t) < 0) t = t.map((v) => -v); values[m].push(...t); up = q; });
    }
    own.forEach((b, m) => tracks.push({ bone: b.name, path: "rotation", values: values[m] }));
  });
  return { tracks, start: local[0] };
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

