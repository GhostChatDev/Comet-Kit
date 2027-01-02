// What a game leaves out is the back of a plane: eyes and ears must show their front, and one must not see into a hem or a boot.
// And under the clothes there is what a move uncovers.
import test from "node:test";
import assert from "node:assert/strict";
import { planes, plain } from "../site/facet/glow.js";
import { head, ear } from "../site/facet/hero-head.js";
import { headW } from "../site/facet/heroine-head.js";
import { CAST } from "../site/facet/cast-medieval.js";
import { boots } from "../site/facet/medieval-wear.js";

const HERE = { at: [0, 0, 0], high: 1 };

test("both eyes of every head look forward", () => {
  for (const [name, pieces] of [["man", head(HERE, { kind: "man" })], ["soft", head(HERE, { kind: "woman" })], ["woman", headW(HERE)]]) {
    const eyes = planes(pieces).filter((t) => t.colour === "eyeWhite" || t.colour === "iris");
    for (const s of [1, -1]) assert.ok(eyes.some((t) => t.p[0][0] * s > 0), `${name}: an eye on the side ${s}`);
    for (const t of eyes) assert.ok(t.n[2] > 0, `${name}: a plane of the eye at x ${t.p[0][0].toFixed(3)} looks backwards`);
  }
});

// The plane that a look from the side meets first at (y, z), and how far out it lies.
const first = (list, s, y, z) => list.map(({ p: [a, b, c], n }) => {
  const d = (b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2]), u = ((y - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (z - a[2])) / d, v = ((b[1] - a[1]) * (z - a[2]) - (y - a[1]) * (b[2] - a[2])) / d;
  return Math.abs(d) > 1e-9 && u >= 0 && v >= 0 && u + v <= 1 ? { out: s * (a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0])), faces: n[0] * s } : null;
}).filter(Boolean).sort((a, b) => b.out - a.out)[0];

test("each ear shows its front to whoever looks from its side", () => {
  for (const light of [false, true]) for (const s of [1, -1]) {
    const list = planes([ear(s, light)]);
    for (const [y, z] of [[0.49, -0.03], [0.45, -0.005], [0.43, -0.04]]) assert.ok(first(list, s, y, z).faces > 0, `${light ? "small" : "round"} ear, side ${s}, at ${y} ${z}`);
  }
});

const ring = (y) => [[-1, y, -1], [1, y, -1], [1, y, 1], [-1, y, 1]];
const points = [...ring(0), ...ring(1)], bones = points.map(() => [["hips", 1]]);
const sides = [0, 1, 2, 3].map((i) => ({ v: [i, i + 4, ((i + 1) % 4) + 4, (i + 1) % 4], c: "cloth" }));
const lids = [{ v: [0, 1, 2, 3], c: "cloth" }, { v: [7, 6, 5, 4], c: "cloth" }];

test("a hollow piece is painted on both sides, a closed one on one", () => {
  const tube = planes([{ points, bones, faces: sides }]), box = planes([{ points, bones, faces: [...sides, ...lids] }]);
  assert.ok(tube.every((t) => t.both));
  assert.ok(box.every((t) => !t.both));
  assert.deepEqual(plain([...tube, ...box], { cloth: [1, 2, 3] }).map((m) => m.both).sort(), [false, true]);
});

test("under a long gown there is a leg, so a kick never shows a boot flying alone", () => {
  const long = ["villager", "queen", "wizard", "herbalist", "merchant", "monk", "king"];
  for (const { id, make } of CAST.filter((c) => long.includes(c.id))) for (const side of ["l", "r"]) {
    // A leg, not a cape: nothing of it hangs on the chest, and it goes from above the knee down to the ankle.
    const leg = make().pieces.some((q) => !q.bones.some((own) => own.some(([b]) => b === "chest" || b === "spine")) && q.bones.some((own) => own.some(([b]) => b === `shin_${side}`)) && Math.min(...q.points.map((p) => p[1])) < 0.3 && Math.max(...q.points.map((p) => p[1])) > 0.6);
    assert.ok(leg, `${id}: no leg on the side ${side}`);
  }
});

test("the shaft of a low boot goes only down, it never folds back on itself", () => {
  const F = { joints: { hip: [0.1, 0.93, 0], knee: [0.13, 0.49, 0], ankle: [0.15, 0.085, -0.02] } };
  for (const top of [1.38, 1.72, 1.82]) {
    const [shaft] = boots(F, { colour: "x", top }), heights = [];
    for (let i = 0; i < shaft.points.length; i += 8) heights.push(shaft.points.slice(i, i + 8).reduce((s, p) => s + p[1], 0) / 8);
    for (let i = 1; i < heights.length; i += 1) assert.ok(heights[i] < heights[i - 1], `boot from ${top}: ring ${i} at ${heights[i].toFixed(3)} is above the one before`);
  }
});
