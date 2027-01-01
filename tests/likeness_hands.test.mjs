// The wanderer's hands: thick fingers that lie close, a blunt thumb, a glove in one clean form, and a fist that closes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { inMove, rig } from "../likeness/rig.mjs";
import { dress } from "../likeness/wardrobe.mjs";
import { along } from "../site/facet/kit.js";

const figure = dress(JSON.parse(fs.readFileSync(new URL("../likeness/figures/wanderer.json", import.meta.url), "utf8"))), J = figure.body.frame.joints, { p: W, d, out, fore } = along([J.elbow, J.wrist], 1);
/** A point as [along the arm, towards the thumb, towards the back of the hand], in metres from the wrist. */
const own = (p) => { const v = p.map((x, k) => x - W[k]); return [d, fore, out].map((a) => a.reduce((s, x, k) => s + x * v[k], 0)); };
const only = (bone) => figure.pieces.filter((p) => !p.name && p.points[0][0] > 0 && p.bones.every((b) => b.every(([n]) => n.startsWith(bone))));
const span = (pts, k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))];

test("four thick fingers lie side by side, without a gap to look through", () => {
  const fingers = ["index", "middle", "ring", "little"].map((n) => { const [piece, more] = only(n); assert.ok(piece && !more, n); return piece.points.map(own); });
  fingers.forEach((f, i) => {
    const near = f.filter((p) => p[0] < span(f, 0)[0] + 0.04), [, back] = span(near, 2), [palm] = span(near, 2); assert.ok(back - palm > 0.028, `finger ${i} is ${((back - palm) * 1000).toFixed(0)} mm thick`);
    if (i) { const before = fingers[i - 1].filter((p) => p[0] < span(fingers[i - 1], 0)[0] + 0.04), gap = span(before, 1)[0] - span(near, 1)[1]; assert.ok(gap < 0.001 && gap > -0.004, `${(gap * 1000).toFixed(1)} mm between finger ${i - 1} and ${i}`); }
  });
});

test("the glove is one clean form: narrow at the wrist, skin at the knuckles", () => {
  const glove = figure.pieces.filter((p) => p.faces.every((f) => /^gloves/.test(f.c)) && p.points[0][0] > 0); assert.equal(glove.length, 1);
  const pts = glove[0].points.map(own), at = (from, to) => { const list = pts.filter((p) => p[0] >= from && p[0] <= to); return span(list, 1)[1] - span(list, 1)[0]; }, [top, low] = span(pts, 0);
  assert.ok(at(top, top + 0.02) < at(low - 0.02, low) * 0.95, "the cuff is narrower than the hand");
  const skin = figure.pieces.filter((p) => !p.name && p.points[0][0] > 0 && p.faces.some((f) => f.c === "skin") && p.bones.every((b) => b.every(([n]) => n === "hand_l"))).flatMap((p) => p.points.map(own)); assert.ok(span(skin, 0)[1] - low > 0.018, "a strip of skin before the fingers");
});

test("in the strike the fist closes: the fingertips come back to the palm", () => {
  const made = rig(figure), move = made.moves.find((m) => m.name === "strike"), tips = (i) => { const all = inMove(made, move, i).filter((p, k) => !p.name && figure.pieces[k].points[0][0] < 0), finger = all.find((p) => p.bones.every((b) => b.every(([n]) => n.startsWith("middle")))), root = finger.points[0]; return Math.max(...finger.points.map((p) => Math.hypot(...p.map((v, k) => v - root[k])))); };
  assert.ok(tips(22) < tips(0) * 0.85, `${tips(22)} against ${tips(0)}`);
});
