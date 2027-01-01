// The paintbrush: what is kept, how it is cut into the shape, and that game files have it. node --test tests/brush.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { cellAt, cellNumber, dab, emptyBrush, fillPiece, isEmpty, openBrush, packBrush, shelfOf } from "../site/brush-paint.mjs";
import { facesOfPart } from "../site/brush-cut.mjs";
import { dress } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { heroOf } from "../site/cast.js";
import { heroGlb, meshesOf } from "../site/hero-model.mjs";
import { addGestures } from "../site/stage-touch.js";
import { readSave, writeSave } from "../site/workshop-save.js";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";

const M = await loadManifold(), RED = "#ff0000", hero = heroOf("knight"), farmer = heroOf("farmer");
const inLook = (look, brush, who = hero) => { const drawn = dress(who, look, brush), parts = buildLook(M, drawn, buildParts), meshes = meshesOf(parts, drawn.palette, drawn); return { drawn, parts, meshes }; };
const area = ({ position, hex }, want) => {
  let sum = 0;
  for (let t = 0; t < hex.length; t += 1) {
    if (want && hex[t] !== want) continue;
    const [a, b, c] = [0, 3, 6].map((k) => position.subarray(t * 9 + k, t * 9 + k + 3)), u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => c[i] - a[i]);
    sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return sum;
};
// The middle of the farmer's plain back: nothing else is near.
const chest = (size, hex, both, brush) => dab(brush, shelfOf({ unit: 2 }), [23.5, 14, 25.5], [0, -1, 0], size, hex, both);

test("a cell has one number, and back", () => {
  for (const c of [[-16, -16, -8], [0, 0, 0], [28, 19, 40], [79, 79, 87]]) assert.deepEqual(cellAt(cellNumber(...c)), c);
});

test("one dot is one dot, on both sides when asked, and the eraser takes it off", () => {
  const b = emptyBrush();
  assert.ok(chest(1, RED, false, b));
  assert.equal(b.dots.size, 1);
  assert.equal(chest(1, RED, false, b), false, "the same dot again changes nothing");
  chest(1, RED, true, b);
  assert.deepEqual([...b.dots.keys()].map((n) => cellAt(n)[0]).sort(), [23, 32]);
  assert.ok(chest(1, null, true, b) && isEmpty(b) && packBrush(b) === null);
  chest(3, RED, false, b);
  assert.ok(b.dots.size > 9);
});

test("a dot is one cell of skin in blocks, voxels and bricks, and no skin is lost or doubled", () => {
  for (const look of ["blocks", "voxels", "bricks"]) {
    const b = emptyBrush();
    chest(1, RED, false, b);
    const plain = inLook(look, undefined, farmer), painted = inLook(look, b, farmer), sum = (m) => m.meshes.reduce((n, mesh) => n + area(mesh), 0);
    assert.ok(Math.abs(painted.meshes.reduce((n, mesh) => n + area(mesh, RED), 0) - 1) < 1e-3, look);
    assert.ok(Math.abs(sum(plain) - sum(painted)) < 0.01, look);
    for (const m of [plain, painted]) m.parts.forEach((p) => p.solid.delete());
  }
});

test("each style is painted on its own body, and that paint stays off the other bodies", () => {
  for (const look of ["round", "anime", "smooth", "pixel"]) {
    const b = emptyBrush(), plain = inLook(look, undefined, farmer), shelf = shelfOf(plain.drawn), chestOf = plain.meshes.find((m) => m.name === "chest_l"), p = chestOf.position;
    let best = 0; // the corner furthest to the back, near the middle
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - 28) < 1.5 && p[i + 2] < p[best + 2]) best = i;
    assert.ok(dab(b, shelf, [p[best], p[best + 2], p[best + 1]].map((v) => v * shelf.scale), [0, -1, 0], 3, RED, true));
    const sum = (m) => m.meshes.reduce((n, mesh) => n + area(mesh), 0), painted = inLook(look, b, farmer), red = painted.meshes.reduce((n, mesh) => n + area(mesh, RED), 0);
    assert.ok(red > 3 && red < 200, `${look}: ${red}`);
    assert.ok(Math.abs(sum(plain) - sum(painted)) < sum(plain) * 1e-4, look);
    assert.equal(inLook(look === "round" ? "anime" : "round", b, farmer).meshes.reduce((n, mesh) => n + area(mesh, RED), 0), 0, `${look} on another body`);
  }
});

test("low poly is painted a whole plane at a time", () => {
  const b = emptyBrush(), plain = inLook("lowpoly"), helm = plain.meshes.find((m) => m.name === "helm"), { faces, of } = facesOfPart("helm", helm.position, helm.hex);
  assert.ok(faces.length > 6 && faces.length < of.length);
  b.planes.set(faces[0].key, RED);
  const painted = inLook("lowpoly", b), now = painted.meshes.find((m) => m.name === "helm");
  assert.equal(now.hex.length, helm.hex.length, "no plane is cut");
  assert.deepEqual(now.hex.map((h) => h === RED), of.map((f) => f.key === faces[0].key));
  for (const m of [plain, painted]) m.parts.forEach((p) => p.solid.delete());
});

test("a fill colours one piece in every look, both halves of the body, and comes off again", () => {
  const b = emptyBrush(), raw = dress(hero, "blocks"), own = raw.parts.find((p) => p.name === "helm").colour;
  assert.ok(fillPiece(b, raw, "helm", own, RED, false));
  for (const look of ["blocks", "voxels", "round", "lowpoly", "anime", "bricks"]) assert.ok(dress(hero, look, b).parts.some((p) => p.name === "helm" && p.colour === RED), look);
  assert.ok(raw.parts.every((p) => p.colour !== RED), "the hero itself is not touched");
  assert.ok(fillPiece(b, raw, "helm", RED, null, false) && isEmpty(b));
  fillPiece(b, raw, "chest_l", raw.parts.find((p) => p.name === "chest_l").colour, RED, false);
  assert.ok([...b.fills.keys()].some((k) => k.startsWith("chest_r|")));
});

test("paint is saved with the hero and goes into the game file; an odd save is harmless", () => {
  const b = emptyBrush(), kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  chest(2, RED, true, b);
  b.planes.set("helm|1,2,3|0,1,0", RED);
  writeSave(store, { recipe: hero, start: hero, look: "blocks", brush: packBrush(b) });
  assert.deepEqual(packBrush(openBrush(readSave(store).saved.brush)), packBrush(b));
  const { drawn, parts } = inLook("blocks", b, farmer), text = new TextDecoder("latin1").decode(heroGlb(parts, drawn).glb);
  assert.match(text, /colour_ff0000/);
  parts.forEach((p) => p.solid.delete());
  for (const odd of [null, 7, "x", { dots: 3 }, { dots: { red: [1], [RED]: ["a", -1, 1.5] }, fills: { a: "javascript" }, planes: { [RED]: [5] } }]) assert.ok(isEmpty(openBrush(odd)));
});

test("one finger paints; a second finger undoes that touch and turns; beside the hero one finger turns", () => {
  const on = {}, canvas = { addEventListener: (type, f) => { (on[type] ||= []).push(f); } }, log = [];
  let hit = true;
  const hand = { down: () => { log.push("down"); return hit; }, move: () => log.push("move"), up: () => log.push("up"), cancel: () => log.push("cancel") };
  addGestures(canvas, { turnBy: () => log.push("turn"), zoomBy: () => {}, home: () => log.push("home"), hand: () => hand }, { frame: () => 0, cancel: () => {}, calm: () => true, now: () => 0 });
  const send = (type, pointerId, x) => on[type].forEach((f) => f({ pointerId, clientX: x, clientY: 0, button: 0 })), play = (...list) => { log.length = 0; list.forEach((e) => send(...e)); return log.join(" "); };
  assert.equal(play(["pointerdown", 1, 0], ["pointermove", 1, 9], ["pointerup", 1, 9]), "down move up");
  assert.equal(play(["pointerdown", 1, 0], ["pointerdown", 2, 50], ["pointermove", 2, 60], ["pointerup", 2, 60], ["pointerup", 1, 0]), "down cancel turn");
  hit = false;
  assert.equal(play(["pointerdown", 1, 0], ["pointermove", 1, 20], ["pointerup", 1, 20]), "down turn");
});
