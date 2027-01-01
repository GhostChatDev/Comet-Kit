// The measures of a move, in metres and degrees. Tests hold every body and every move to them.
import { spin } from "../site/smooth/sculpt/person-moves.js";
import { RADIUS, inRod, rods } from "./swing.mjs";
import { carries, worldAt } from "./world.mjs";

const { abs, acos, hypot, max, min, PI } = Math;
/** { below, floats: the lowest sole under and over the ground; slide: the standing foot against an even walk; seam: end against start;
 *    jump: the largest turn of a bone from one picture to the next; stretch: change of length of cloth bones; inLegs: cloth inside a leg }. */
export function measure(move, bones, frame, { chains = [], radius = RADIUS } = {}) {
  const n = move.times.length, worlds = move.times.map((_, i) => worldAt(bones, move, i)), { foot, joints: J } = frame, soles = [[0, -J.ankle[1], -foot.long * 0.22], [0, -J.ankle[1], foot.long * 0.74]];
  const low = worlds.map((w) => min(...["l", "r"].flatMap((s) => { const f = w.get(`foot_${s}`); return soles.map((p) => f.at[1] + spin(f.q, p)[1]); }))), out = { below: max(0, ...low.map((v) => -v)), floats: max(0, ...low), slide: 0, seam: 0, jump: 0, stretch: 0, inLegs: 0 };
  // The foot that carries him moves back evenly, as the ground does.
  if (move.speed) for (const s of ["l", "r"]) { let run = []; const end = () => { if (run.length > 3) { const mean = run.reduce((a, v) => a + v, 0) / run.length; out.slide = max(out.slide, ...run.map((v) => abs(v - mean))); } run = []; }; for (let i = 0; i < n; i += 1) { const f = worlds[i].get(`foot_${s}`), flat = carries(worlds[i], s, frame); if (flat) run.push(f.at[2] + move.speed * move.times[i]); else end(); } end(); }
  for (const b of bones) { const a = worlds[0].get(b.name).at, z = worlds[n - 1].get(b.name).at; out.seam = max(out.seam, hypot(...a.map((v, k) => v - z[k]))); }
  for (const t of move.tracks) if (t.path === "rotation") for (let i = 1; i < n; i += 1) { let d = 0; for (let k = 0; k < 4; k += 1) d += t.values[i * 4 + k] * t.values[i * 4 - 4 + k]; out.jump = max(out.jump, (2 * acos(min(1, abs(d))) * 180) / PI); }
  for (const c of chains) for (const w of worlds) {
    const at = c.points.slice(0, -1).map((_, m) => w.get(`${c.name}_${m + 1}`)), last = at[at.length - 1], k = at.length, tip = last.at.map((v, q) => v + spin(last.q, c.points[k].map((x, y) => x - c.points[k - 1][y]))[q]), all = [...at.map((a) => a.at), tip];
    for (let m = 1; m < all.length; m += 1) { out.stretch = max(out.stretch, abs(hypot(...all[m].map((v, q) => v - all[m - 1][q])) - hypot(...c.points[m].map((v, q) => v - c.points[m - 1][q])))); for (const r of rods(w, radius)) out.inLegs = max(out.inLegs, inRod(all[m], r).deep); }
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v * 1e5) / 1e5]));
}
export { worldAt };
