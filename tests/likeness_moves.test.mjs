// The wanderer on our bones: every move, looked at picture by picture. The coat swings, no leg comes through it, no hand sinks into it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { measure, worldAt } from "../bones/check.mjs";
import { spin } from "../site/smooth/sculpt/person-moves.js";
import { clothShares } from "../bones/skeleton.mjs";
import { clashes, inMove, rig } from "../likeness/rig.mjs";
import { dress } from "../likeness/wardrobe.mjs";
import { Under } from "../likeness/fit.mjs";

const form = JSON.parse(fs.readFileSync(new URL("../likeness/figures/wanderer.json", import.meta.url), "utf8")), made = rig(dress(form));

test("he has the 37 bones of our people, and chains for coat, front cloth and belt ends", () => {
  assert.equal(made.bones.length, 37 + 9 * 3 + 3 * 3 + 2 * 3);
  const names = new Set(made.bones.map((b) => b.name)), used = new Set();
  for (const p of made.pieces) for (const own of p.bones) { assert.ok(own.length <= 4 && Math.abs(own.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6, p.name); for (const [b, v] of own) { assert.ok(names.has(b) && v >= 0, `${p.name}: ${b}`); used.add(b); } }
  for (const c of made.chains) assert.ok(used.has(`${c.name}_3`), `${c.name} carries cloth`);
  assert.deepEqual(made.moves.map((m) => m.name), ["stand-loop", "walk-loop", "strike", "hit"]);
});

for (const move of made.moves) test(`${move.name}: feet on the ground, nothing through the coat`, () => {
  const got = measure(move, made.bones, made.body.frame, { chains: made.chains }), worst = { legs: 0, hands: 0, front: 0 };
  assert.ok(got.below < 0.012 && got.floats < 0.012 && got.seam < 0.012 && got.jump < 34, JSON.stringify(got));
  for (let i = 0; i < move.times.length; i += 1) { const c = clashes(inMove(made, move, i)); for (const k in worst) if (c[k] > worst[k]) { worst[k] = c[k]; worst[`${k}At`] = i; } }
  assert.ok(worst.legs < 0.012, `a leg comes ${(worst.legs * 1000).toFixed(0)} mm out of the coat in picture ${worst.legsAt}`);
  assert.ok(worst.front < 0.012, `a leg comes ${(worst.front * 1000).toFixed(0)} mm through the cloth in front in picture ${worst.frontAt}`);
  assert.ok(worst.hands < 0.012, `a hand sinks ${(worst.hands * 1000).toFixed(0)} mm into the coat in picture ${worst.handsAt}`);
});

test("the coat swings: in the walk its hem moves against the body, in the stand it hangs still", () => {
  const hem = (name) => { const move = made.moves.find((m) => m.name === name), all = []; for (let i = 0; i < move.times.length; i += 1) { const p = inMove({ ...made, pieces: made.pieces.filter((q) => q.name === "skirt") }, move, i)[0].points, low = p.filter((_, k) => made.layers.find((l) => l.piece.name === "skirt").piece.points[k][1] < 0.55); all.push(low.map((q) => q[2])); } return Math.max(...all[0].map((_, k) => Math.max(...all.map((a) => a[k])) - Math.min(...all.map((a) => a[k])))); };
  assert.ok(hem("walk-loop") > 0.08, `walk ${hem("walk-loop")}`); assert.ok(hem("stand-loop") < 0.04, `stand ${hem("stand-loop")}`);
});

/** How deep a belt end lies under the coat, and where its tip is, seen from the coat under it. */
function ends(move, i) {
  const all = inMove({ ...made, pieces: made.pieces.filter((p) => /^(skirt|tail1|tail2)$/.test(p.name)) }, move, i), coat = new Under().add("coat", [all.find((p) => p.name === "skirt")]), h = worldAt(made.bones, move, i).get("hips"), out = { deep: 0, tips: {} };
  for (const p of all.filter((q) => q.name !== "skirt")) { const rest = made.pieces.find((q) => q.name === p.name).points, low = Math.min(...rest.map((q) => q[1])); let tip = [0, 0, 0], n = 0; p.points.forEach((q, k) => { if (rest[k][1] < low + 0.02) { tip = tip.map((v, m) => v + q[m]); n += 1; } if (rest[k][1] > 0.97) return; const d = [q[0] - h.at[0], 0, q[2] - h.at[2]], l = Math.hypot(...d), far = coat.far([h.at[0], q[1], h.at[2]], d.map((v) => v / l), ["coat"], 0.9); if (far) out.deep = Math.max(out.deep, far - l); }); out.tips[p.name] = tip.map((v, m) => v / n - h.at[m]); }
  return out;
}

test("the belt's two ends lie on the coat in every picture, and swing by themselves", () => {
  for (const move of made.moves) { let worst = 0, at = 0; for (let i = 0; i < move.times.length; i += 1) { const { deep } = ends(move, i); if (deep > worst) { worst = deep; at = i; } } assert.ok(worst < 0.012, `${move.name} ${at}: ${(worst * 1000).toFixed(0)} mm in the coat`); }
  // They hang on their knot: the top of each goes where the knot goes.
  const knot = made.pieces.find((p) => p.faces.every((f) => f.c === "beltLight")).points[0];
  for (const move of made.moves) for (let i = 0; i < move.times.length; i += 1) { const all = inMove({ ...made, pieces: made.pieces.filter((p) => /^tail/.test(p.name) || p.points[0] === knot) }, move, i), own = all.find((p) => !p.name).points[0]; for (const t of all.filter((p) => p.name)) { const rest = made.pieces.find((p) => p.name === t.name).points, k = rest.findIndex((q) => q[1] > 1.06), gap = (p, q) => Math.hypot(...p.map((v, n) => v - q[n])); assert.ok(Math.abs(gap(t.points[k], own) - gap(rest[k], knot)) < 0.003, `${move.name} ${i}: ${t.name} leaves its knot`); } }
  // By themselves: each tip moves against the spot of the coat it lies on. Sewn to the coat, that would be nothing.
  const coat = clothShares(made.chains.filter((c) => c.cloth === "coat"), () => []), start = new Map(made.bones.map((b) => [b.name, b.at]));
  for (const name of ["strike", "hit"]) for (const end of ["tail1", "tail2"]) {
    const move = made.moves.find((m) => m.name === name), P = made.pieces.find((p) => p.name === end).points, low = Math.min(...P.map((q) => q[1])), tip = P.filter((q) => q[1] < low + 0.02).reduce((s, q, _, all) => s.map((v, k) => v + q[k] / all.length), [0, 0, 0]), own = coat(tip);
    const off = move.times.map((_, i) => { const w = worldAt(made.bones, move, i), h = w.get("hips"), sewn = [0, 0, 0]; for (const [b, v] of own) { const r = spin(w.get(b).q, tip.map((x, k) => x - start.get(b)[k])); for (let k = 0; k < 3; k += 1) sewn[k] += (r[k] + w.get(b).at[k]) * v; } return ends(move, i).tips[end].map((v, k) => v + h.at[k] - sewn[k]); }), go = Math.max(...off.map((p) => Math.hypot(...p.map((v, k) => v - off[0][k]))));
    assert.ok(go > 0.025, `${name}, ${end}: only ${(go * 1000).toFixed(0)} mm of its own`);
  }
});

test("the open front edges of the coat fall in a calm line, without a zigzag", () => {
  let worst = 0, where = "";
  for (const move of made.moves) for (let i = 0; i < move.times.length; i += 1) { const w = worldAt(made.bones, move, i), h = w.get("hips"); for (const side of ["coat_45", "coat_r45"]) { const [a, b, c] = [1, 2, 3].map((n) => w.get(`${side}_${n}`).at.map((v, k) => v - h.at[k])), chain = made.chains.find((q) => q.name === side), last = w.get(`${side}_3`), tip = spin(last.q, chain.points[3].map((v, k) => v - chain.points[2][k])).map((v, k) => v + c[k]), slant = (p, q) => Math.atan2(q[0] - p[0], p[1] - q[1]) * 57.3, bend = Math.max(Math.abs(slant(a, b) - slant(b, c)), Math.abs(slant(b, c) - slant(c, tip))); if (bend > worst) { worst = bend; where = `${move.name} ${i} ${side}`; } } }
  assert.ok(worst < 25, `bends ${worst.toFixed(0)} degrees to the side in ${where}`);
});
