// The wanderer on our bones: every move, looked at picture by picture. The coat swings, no leg comes through it, no hand sinks into it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { measure, worldAt } from "../bones/check.mjs";
import { spin } from "../site/smooth/sculpt/person-moves.js";
import { clashes, inMove, rig } from "../likeness/rig.mjs";
import { dress } from "../likeness/wardrobe.mjs";

const form = JSON.parse(fs.readFileSync(new URL("../likeness/figures/wanderer.json", import.meta.url), "utf8")), made = rig(dress(form));

test("he has the 37 bones of our people, and chains for coat and front cloth", () => {
  assert.equal(made.bones.length, 37 + 9 * 3 + 3 * 3);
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

test("the open front edges of the coat fall in a calm line, without a zigzag", () => {
  let worst = 0, where = "";
  for (const move of made.moves) for (let i = 0; i < move.times.length; i += 1) { const w = worldAt(made.bones, move, i), h = w.get("hips"); for (const side of ["coat_45", "coat_r45"]) { const [a, b, c] = [1, 2, 3].map((n) => w.get(`${side}_${n}`).at.map((v, k) => v - h.at[k])), chain = made.chains.find((q) => q.name === side), last = w.get(`${side}_3`), tip = spin(last.q, chain.points[3].map((v, k) => v - chain.points[2][k])).map((v, k) => v + c[k]), slant = (p, q) => Math.atan2(q[0] - p[0], p[1] - q[1]) * 57.3, bend = Math.max(Math.abs(slant(a, b) - slant(b, c)), Math.abs(slant(b, c) - slant(c, tip))); if (bend > worst) { worst = bend; where = `${move.name} ${i} ${side}`; } } }
  assert.ok(worst < 25, `bends ${worst.toFixed(0)} degrees to the side in ${where}`);
});
