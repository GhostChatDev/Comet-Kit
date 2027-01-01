// The pieces of a figure after a picture: each one fits every one of our bodies, is closed and thick, and nothing comes through it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { BUILDS, checkForm } from "../likeness/form.mjs";
import { Under, drape, pokes } from "../likeness/fit.mjs";
import { WARDROBE, dress } from "../likeness/wardrobe.mjs";
import { bonesOf } from "../site/facet/hero.js";
import { planes } from "../site/facet/glow.js";

const form = JSON.parse(fs.readFileSync(new URL("../likeness/figures/wanderer.json", import.meta.url), "utf8"));

test("the wardrobe now has all that he wears", () => assert.deepEqual(checkForm(form, { wardrobe: WARDROBE }).missing, []));

test("a cloth lies close over a ball, and over a thorn that stands between its corners", () => {
  const ring = [0, 0.1, 0.2].map((y) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI; return { o: [0, y, 0], d: [Math.sin(a), 0, Math.cos(a)], gap: 0.002 }; })), a = Math.PI / 8;
  const thorn = { points: [[0.02, 0.03, 0], [-0.02, 0.05, 0.02], [0, 0.075, 0], [Math.sin(a) * 0.2, 0.05, Math.cos(a) * 0.2]], faces: [[0, 1, 3], [1, 2, 3], [2, 0, 3]].map((v) => ({ v })) }, drum = { points: [-0.1, 0.3].flatMap((y) => Array.from({ length: 24 }, (_, i) => [Math.sin((i / 12) * Math.PI) * 0.1, y, Math.cos((i / 12) * Math.PI) * 0.1])), faces: Array.from({ length: 24 }, (_, i) => ({ v: [i, (i + 1) % 24, 24 + ((i + 1) % 24), 24 + i] })) };
  const under = new Under().add("trunk", [drum]), close = drape(ring, under, ["trunk"], { closed: true, thick: 0.004 });
  for (const row of close.outside) for (const [x, , z] of row) assert.ok(Math.hypot(x, z) < 0.118, `${Math.hypot(x, z)}`);
  under.add("trunk", [thorn]);
  assert.ok(pokes(ring, close, under, ["trunk"], { closed: true }) > 0.02, "the old cloth is pierced");
  assert.ok(pokes(ring, drape(ring, under, ["trunk"], { closed: true, thick: 0.004 }), under, ["trunk"], { closed: true }) < 0.001);
});

/** Edges that only one face has: a closed piece has none. */
function openEdges({ points, faces }) {
  const key = (i) => points[i].map((v) => Math.round(v * 1e5)).join(), seen = new Map();
  for (const { v } of faces) for (let i = 0; i < v.length; i += 1) { const a = key(v[i]), b = key(v[(i + 1) % v.length]); if (a === b) continue; const k = a < b ? `${a}|${b}` : `${b}|${a}`; seen.set(k, (seen.get(k) || 0) + 1); }
  return [...seen.values()].filter((n) => n % 2).length;
}

for (const build of BUILDS) test(`dressed on our body "${build}": nothing comes through, every cloth is thick and closed`, () => {
  const figure = dress(form, build), names = new Set(bonesOf(figure.body.frame).map((b) => b.name)), below = new Under().add("trunk", figure.body.trunk).add("arms", figure.body.arms.filter((_, i) => i % 2 === 0)).add("legs", figure.body.legs.slice(0, 1)).add("feet", figure.body.legs.slice(2).filter((_, i) => i % 2 === 0)).add("head", figure.body.head.filter((p) => !p.faces.some((f) => f.c === "earIn")));
  for (const l of figure.layers) {
    const { piece } = l;
    for (const own of piece.bones) { assert.ok(Math.abs(own.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6, `${piece.name}: shares`); assert.ok(own.length <= 4 && own.every(([n, v]) => names.has(n) && v >= 0), `${piece.name}: bones`); }
    assert.ok(piece.points.flat().every(Number.isFinite), piece.name);
    for (const f of piece.faces) assert.ok(figure.colours[f.c], `no colour called ${f.c}`);
    if (!l.net) { below.add(l.region, [piece]); continue; }
    const through = pokes(l.rows, l.net, below, l.regions, { closed: l.closed, most: l.most });
    assert.ok(through < 0.003, `${piece.name}: ${(through * 1000).toFixed(1)} mm come through`);
    if (!/shoe|pack/.test(piece.name)) assert.equal(openEdges(piece), 0, `${piece.name} is open somewhere`);
    for (let r = 0; r < l.net.outside.length; r += 1) l.net.outside[r].forEach((p, c) => assert.ok(Math.hypot(...p.map((v, k) => v - l.net.inside[r][c][k])) > 0.0035, `${piece.name} is as thin as paper`));
    below.add(l.region, [piece]);
  }
  assert.ok(!figure.pieces.some((p) => p.faces.length > 4 && !p.name && p.bones.every((own) => own.some(([n]) => /^foot/.test(n)))), "no bare foot inside the boot");
  const all = planes(figure.pieces), low = Math.min(...all.flatMap((t) => t.p.map((p) => p[1])));
  assert.ok(all.length < 14000, `${all.length} triangles`); assert.ok(Math.abs(low) < 0.006, `lowest point ${low}`);
});
