// The further looks: Pixelated, Round, Low poly, 3D, Anime and Bricks. node --test tests/more_looks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { LOOKS, MORE_LOOKS, dress, isSoft, lookIn, lookNow, lookOf } from "../site/looks.js";
import { rigFor } from "../site/hero-sheet.js";
import { movePose } from "../site/moves-more.js";
import { buildLook } from "../site/look-build.js";
import { heroOf } from "../site/cast.js";
import { ALL_KINDS } from "../site/block-kinds.js";
import { partNames } from "../site/part-groups.js";
import { heroGlb } from "../site/hero-model.mjs";
import { readSave, writeSave } from "../site/workshop-save.js";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";

const M = await loadManifold();

test("each has a button with its picture on Make and Moves", () => {
  for (const page of ["make", "character"]) {
    const html = fs.readFileSync(new URL(`../site/${page}.html`, import.meta.url), "utf8");
    for (const { id, label } of MORE_LOOKS) {
      assert.match(html, new RegExp(`data-look="${id}" aria-label="${label}"`), `${page}: ${id}`);
      assert.ok(fs.existsSync(new URL(`../site/assets/heroes/knight-${id}.png`, import.meta.url)), id);
    }
  }
});

for (const { id } of MORE_LOOKS) test(`${id}: every part is there, closed, and saves as a game model with every move`, () => {
  for (const who of ["knight", "wizard", "robot", "grandma"]) {
    const hero = heroOf(who), drawn = dress(hero, id), parts = buildLook(M, drawn, buildParts);
    const whole = (names) => [...new Set(names.map((n) => (/^(chest|hips)_r$/.test(n) ? n.replace("_r", "_l") : n)))].sort(); // a figure's trunk is one skin
    assert.deepEqual(whole(parts.map((p) => p.name)), whole(partNames(hero)), who);
    for (const p of parts) assert.equal(p.solid.status(), "NoError", `${who} ${p.name}`);
    if (who === "knight") {
      const { glb, moves, triangles } = heroGlb(parts, drawn);
      assert.equal(new TextDecoder().decode(glb.subarray(0, 4)), "glTF");
      assert.ok(moves.length >= 8 && triangles > 500 && triangles < 60000, `${triangles}`);
    }
    parts.forEach((p) => p.solid.delete());
  }
});

test("every style has a body of its own, not the blocks with another finish", () => {
  const tall = (d) => { const head = d.parts.find((p) => p.name === "head"); return (head.at[2] + head.size[2]) / head.size[2]; }; // in heads
  const blocks = dress(heroOf("knight"), "blocks"), of = Object.fromEntries(["anime", "smooth", "lowpoly", "round", "pixel"].map((id) => [id, dress(heroOf("knight"), id)]));
  for (const d of Object.values(of)) assert.ok(d.figure && d.parts.every((p) => p.shape === "mesh") && d.parts.length > blocks.parts.length / 2);
  assert.ok(tall(of.smooth) > tall(of.anime) && tall(of.anime) > tall(of.pixel) && tall(of.pixel) > tall(of.round), JSON.stringify(Object.values(of).map(tall)));
  assert.ok(of.lowpoly.flat && of.anime.paint.kind === "anime" && of.pixel.paint.kind === "pixels");
});

test("all twenty people are made in all five styles: no hole in the numbers, every shape closed, feet on the floor, both sides there", () => {
  for (const id of ["anime", "smooth", "lowpoly", "round", "pixel"]) for (const who of [...ALL_KINDS, "small hero"]) {
    const drawn = dress(heroOf(who), id);
    let low = Infinity, left = Infinity, right = -Infinity;
    for (const { name, solid } of buildLook(M, drawn)) {
      assert.ok(solid.status() === "NoError" && solid.volume() > 0, `${id} ${who} ${name} is not closed`); // it can be printed
      const { vertProperties: v, triVerts } = solid.getMesh();
      assert.ok(v.length && triVerts.length && v.every(Number.isFinite) && triVerts.every((i) => i * 3 < v.length), `${id} ${who} ${name}`);
      for (let i = 0; i < v.length; i += 3) { low = Math.min(low, v[i + 2]); if (/^boot_/.test(name)) { left = Math.min(left, v[i]); right = Math.max(right, v[i]); } }
      solid.delete();
    }
    assert.ok(low > -0.01 && low < 0.3, `${id} ${who} stands at ${low}`);
    assert.ok(Math.abs(left + right - 56) < 0.01, `${id} ${who}`);
  }
});

test("in anime a man stays a man: no lashes, short hair, broader than a woman", () => {
  const low = (who) => Math.min(...dress(heroOf(who), "anime").parts.filter((p) => /^(hair_top|hat_top)$/.test(p.name)).flatMap((p) => { const { pos } = p.make(); return pos.filter((_, i) => i % 3 === 2); }));
  const room = (who, name) => dress(heroOf(who), "anime").parts.find((p) => p.name === name), marks = (who) => dress(heroOf(who), "anime").parts.filter((p) => p.name === "eye_r").length;
  for (const man of ["adventurer", "farmer", "chef", "police"]) {
    const head = room(man, "head");
    assert.ok(low(man) > head.at[2] + head.size[2] * 0.08, `${man}'s hair ends above the chin`);
    assert.ok(room(man, "chest_l").size[0] > room("princess", "chest_l").size[0] * 1.15, man);
    assert.ok(marks(man) < marks("princess"), man);
  }
  assert.ok(low("princess") < room("princess", "head").at[2]);
});

test("a long dress keeps the knees under it in a jump", () => {
  const most = (who) => { const rig = rigFor(dress(heroOf(who), "smooth")); return Math.max(...Array.from({ length: 21 }, (_, i) => movePose(rig, "jump", i / 21).leg_l?.fwd || 0)); };
  assert.ok(most("princess") < most("farmer") * 0.6);
  const lift = (who, move) => { const rig = rigFor(dress(heroOf(who), "anime")); return Math.max(...Array.from({ length: 21 }, (_, i) => Math.abs(movePose(rig, move, i / 21).shin_l?.fwd || 0))); };
  for (const move of ["walk", "run"]) for (const who of ["princess", "knight"]) assert.ok(lift(who, move) < lift("farmer", move) * 0.5, `${who} ${move}`); // and the boots, a cape too
});

test("bricks have studs only on top, and never on the face", () => {
  const studs = dress(heroOf("police"), "bricks").parts.filter((p) => p.stud);
  assert.ok(studs.length > 10);
  assert.ok(studs.every((p) => !/^(eye_|mouth)/.test(p.name)));
});

test("the look is kept with the hero, an older page sees blocks, and nonsense is left out", () => {
  const kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, recipe = heroOf("chef");
  for (const { id } of MORE_LOOKS) {
    writeSave(store, { recipe, start: recipe, ...lookOf(id) });
    const { saved } = readSave(store);
    assert.deepEqual([lookIn(saved), saved.look], [id, id]);
    assert.ok(!LOOKS.some((l) => l.id === id)); // so a page from before these looks leaves it out, and draws blocks
  }
  writeSave(store, { recipe, start: recipe, look: "nonsense" });
  assert.equal(readSave(store).saved.look, undefined);
  writeSave(store, { recipe, start: recipe, look: "voxels" });
  assert.equal(lookIn(readSave(store).saved), "voxels");
  assert.equal(lookIn({ ...lookOf("anime"), ...lookOf("clay") }), "clay");
  assert.ok(isSoft("clay") && !isSoft("smooth"));
  assert.deepEqual([lookNow(lookOf("clay"), true), lookNow(lookOf("clay"), false), lookNow(lookOf("smooth"), true)], ["blocks", "clay", "smooth"]);
});
