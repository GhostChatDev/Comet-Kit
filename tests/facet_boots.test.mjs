// Trousers go into the boot: no corner of the cloth may be wider than the boot that is round it.
import test from "node:test";
import assert from "node:assert/strict";
import { CAST } from "../site/facet/cast.js";

const sideOf = (q) => { const x = q.points.reduce((s, v) => s + v[0], 0) / q.points.length; return x > 0.03 ? 1 : x < -0.03 ? -1 : 0; };
const span = (q) => { const ys = q.points.map((v) => v[1]); return [Math.min(...ys), Math.max(...ys)]; };
const colours = (q) => [...new Set(q.faces.map((f) => f.c))];
/** How far a closed shape reaches from a middle at one height and one direction: cut its triangles and walk out. */
function reach(q, mid, y, a) {
  const d = [Math.sin(a), Math.cos(a)]; let far = -1;
  for (const { v } of q.faces) for (let i = 0; i < v.length; i += 1) {
    // The two cuts of a face with this height, as a line seen from above.
    const cuts = []; for (let k = 0; k < v.length; k += 1) { const A = q.points[v[k]], B = q.points[v[(k + 1) % v.length]]; if ((A[1] - y) * (B[1] - y) < 0) { const t = (y - A[1]) / (B[1] - A[1]); cuts.push([A[0] + (B[0] - A[0]) * t - mid[0], A[2] + (B[2] - A[2]) * t - mid[1]]); } }
    if (cuts.length < 2) break;
    const [p, r] = cuts, e = [r[0] - p[0], r[1] - p[1]], det = d[0] * -e[1] + d[1] * e[0]; if (Math.abs(det) < 1e-12) break;
    const s = (p[0] * -e[1] + p[1] * e[0]) / det, u = (d[0] * p[1] - d[1] * p[0]) / det; if (u >= -1e-6 && u <= 1 + 1e-6 && s > far) far = s;
    break;
  }
  return far;
}

// The mechanic is not here: that hem hangs over the boots on purpose.
const booted = { officer: "dark", firefighter: "dark", farmer: "green", builder: "leather", explorer: null, lumberjack: null, swordsman: "vest" };
for (const [id, colour] of Object.entries(booted)) test(`the ${id}'s trousers stay inside the boots`, () => {
  const person = CAST.find((c) => c.id === id).make(), legs = person.pieces.filter((q) => sideOf(q) && span(q)[0] < 0.3), high = person.frame.joints.hip[1];
  const cloth = legs.filter((q) => span(q)[1] > high * 0.9), shafts = legs.filter((q) => { const [lo, up] = span(q); return !cloth.includes(q) && lo < 0.12 && lo > 0.04 && up > 0.19 && (!colour || colours(q).includes(colour)); });
  assert.ok(cloth.length >= 2 && shafts.length >= 2, `${cloth.length} legs, ${shafts.length} boots`);
  for (const boot of shafts) {
    const leg = cloth.find((q) => sideOf(q) === sideOf(boot)), [lo, up] = span(boot);
    for (let i = 1; i < 12; i += 1) {
      const y = lo + (up - 0.012 - lo) * i / 12, near = boot.points.filter((v) => Math.abs(v[1] - y) < (up - lo) / 2), mid = [0, 2].map((k) => near.reduce((s, v) => s + v[k], 0) / near.length);
      for (let n = 0; n < 16; n += 1) { const a = n / 8 * Math.PI, out = reach(boot, mid, y, a), own = reach(leg, mid, y, a); if (out > 0 && own > 0) assert.ok(own < out - 0.002, `at ${y.toFixed(3)} m the cloth is ${(own - out).toFixed(4)} m from the outside of the boot`); }
    }
  }
});
