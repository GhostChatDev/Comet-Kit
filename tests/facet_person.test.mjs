// One formula, any person: the recipe reader, the builder and the instruction for an AI.
import test from "node:test";
import assert from "node:assert/strict";
import * as W from "../site/facet/person-words.js";
import { readPerson } from "../site/facet/person-recipe.js";
import { makePerson } from "../site/facet/person-make.js";
import { personGuide, EXAMPLE } from "../site/facet/person-guide.js";
import { CAST, RECIPES } from "../site/facet/cast-made.js";
import { CAST as LIBRARY } from "../site/facet/cast.js";
import { build, fileOf } from "../site/facet/hero.js";
import { stand } from "../site/smooth/sculpt/person-moves.js";

/** Everything a person must be, whoever it is. */
function sound(recipe, label) {
  const got = makePerson(recipe);
  assert.ok(!got.problem, `${label}: ${got.problem}`);
  const { person } = got, made = build(person), names = new Set(made.bones.map((b) => b.name));
  assert.ok(made.mesh.positions.every(Number.isFinite) && made.mesh.normals.every(Number.isFinite), `${label}: no broken numbers`);
  assert.ok(made.report.triangles >= 1200 && made.report.triangles <= 5000, `${label}: ${made.report.triangles} triangles`);
  assert.ok(made.report.colours <= 12 && Object.keys(person.palette).length <= 12, `${label}: ${made.report.colours} colours`);
  for (const piece of person.pieces) for (const f of piece.faces) assert.ok(person.palette[f.c], `${label}: ${f.c} is not in the palette`);
  for (const own of made.mesh.weights) { assert.ok(Math.abs(own.reduce((s, [, v]) => s + v, 0) - 1) < 1e-6, label); assert.ok(own.length <= 4, label); for (const [bone] of own) assert.ok(names.has(bone), bone); }
  assert.equal(made.bones.length, 37); assert.deepEqual(made.moves.map((m) => m.name), ["idle", "walk", "strike", "guard", "jab", "cross", "kick", "block", "hit"]);
  for (const move of made.moves) for (const track of move.tracks) assert.ok(track.values.every(Number.isFinite), `${label} ${move.name} ${track.bone}`);
  return { ...got, made };
}
const feet = ({ made }) => { let low = Infinity; made.mesh.weights.forEach((own, i) => { if (own.some(([b]) => b === "foot_l")) low = Math.min(low, made.mesh.positions[i * 3 + 1]); }); return low; };

test("the woman, the strong man and the child: three recipes, no warnings, feet on the ground, a GLB under 1 MB", async () => {
  assert.deepEqual(Object.values(RECIPES).map((r) => [r.body, r.build]), [["woman", undefined], ["man", "strong"], ["child", undefined]]);
  for (const { id, recipe } of CAST) {
    const got = sound(recipe, id);
    assert.deepEqual(got.warnings, [], id);
    assert.ok(Math.abs(feet(got)) < 0.006, `${id}: soles at ${feet(got)}`);
    const glb = await fileOf(got.made, id);
    assert.equal(String.fromCharCode(...glb.subarray(0, 4)), "glTF"); assert.ok(glb.length < 1e6, `${id} ${glb.length}`);
  }
  for (const { id } of CAST) assert.ok(LIBRARY.some((c) => c.id === id && c.recipe), `${id} is in the library with its recipe`);
});

test("the three are really different: a child has a bigger head and shorter legs, a strong man broad shoulders", () => {
  const of = (body, how) => { const { person } = makePerson({ kind: "person", body, ...how }), by = Object.fromEntries(person.bones.map((b) => [b.name, b.at])), tall = person.frame.head.at[1] + person.frame.head.high; return { tall, heads: tall / person.frame.head.high, legs: by.thigh_l[1] / tall, wide: by.upperarm_l[0] / tall }; };
  const child = of("child"), man = of("man"), strong = of("man", { build: "strong" }), woman = of("woman");
  assert.ok(child.heads < 5.4 && man.heads > 7 && woman.heads > 7, `${child.heads} ${man.heads} ${woman.heads}`);
  assert.ok(child.legs < man.legs - 0.02); assert.ok(strong.wide > man.wide * 1.1 && man.wide > woman.wide);
  assert.ok(Math.abs(of("child", { tall: 1.05 }).tall - 1.05) < 0.001, "as tall as asked");
});

test("every word of every place builds on every body", () => {
  for (const body of Object.keys(W.BODY)) for (const [place, [table]] of Object.entries(W.PLACES)) for (const style of Object.keys(table)) {
    if (body !== "man" && (place === "beard" || style === "bare" && place === "top")) continue;
    if (place === "right" && W.ONLY_LEFT.includes(style)) continue;
    const got = sound({ kind: "person", body, [place]: { style } }, `${body} ${place} ${style}`);
    assert.deepEqual(got.warnings, [], `${body} ${place} ${style}`);
  }
  for (const build of Object.keys(W.BUILD)) for (const sleeves of Object.keys(W.SLEEVES)) for (const pattern of Object.keys(W.PATTERN)) sound({ kind: "person", body: "man", build, top: { style: "shirt", sleeves, pattern } }, `${build} ${sleeves} ${pattern}`);
});

test("what it holds stands on the ground, also for a child, and the strike moves the arm that holds it", () => {
  for (const body of Object.keys(W.BODY)) {
    const { person } = makePerson({ kind: "person", body, right: { style: "staff" } }), made = build(person), idle = made.moves.find((m) => m.name === "idle"), at = (bone, path, size) => idle.tracks.find((t) => t.bone === bone && t.path === path)?.values.slice(0, size);
    const pose = Object.fromEntries(made.bones.map((b) => [b.name, [...(at(b.name, "rotation", 4) || [0, 0, 0, 1])]])), world = stand(made.bones, pose), rest = made.bones.find((b) => b.name === "hand_r").at, { at: to, q: [x, y, z, w] } = world.get("hand_r");
    const drop = (at("hips", "translation", 3)?.[1] ?? made.bones[0].at[1]) - made.bones[0].at[1];
    let low = Infinity;
    for (const piece of person.pieces.filter((q) => q.held)) for (const p of piece.points) { const v = p.map((n, k) => n - rest[k]), c = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; low = Math.min(low, to[1] + v[1] + w * c[1] + z * c[0] - x * c[2] + drop); }
    assert.ok(low > -0.03 && low < 0.12, `${body}: the staff ends ${low.toFixed(3)} m over the ground`);
    const arm = made.moves.find((m) => m.name === "strike").tracks.find((t) => t.bone === "upperarm_r" && t.path === "rotation").values;
    const far = Math.max(...Array.from({ length: arm.length / 4 }, (_, i) => Math.hypot(...[0, 1, 2, 3].map((k) => arm[k] - arm[i * 4 + k]))));
    assert.ok(far > 0.3, `${body}: the arm strikes, ${far.toFixed(2)}`);
  }
});

test("a bad answer never breaks it: it says what it left out", () => {
  for (const bad of [null, [], "x", {}, { kind: "pixel" }]) assert.ok(makePerson(bad).problem);
  const got = sound({ kind: "person", name: "  ", body: "dragon", build: 7, tall: 99, skin: "red", wings: 2, hat: { style: "toString" }, top: { style: "shirt", colour: "#12", glow: 1 }, over: "coat", legs: [1], right: { style: "shield" }, beard: { style: "full" }, left: { colour: "#ffffff" }, scarf: "#aa3322" }, "bad");
  for (const word of ["dragon", "build", "tall", "skin", "wings", "toString", "#12", "glow", "legs", "shield", "beard", "left"]) assert.ok(got.warnings.some((w) => w.includes(word)), `${word}: ${got.warnings.join(" | ")}`);
  assert.equal(got.recipe.over.style, "coat"); assert.equal(got.recipe.name, "Somebody"); assert.equal(got.recipe.tall, 2.05);
  const many = makePerson({ kind: "person", body: "woman", eyes: "#3377aa", top: { style: "shirt", colour: "#ff0000", second: "#00ff00" }, over: { style: "coat", colour: "#0000ff", second: "#ffff00" }, legs: { style: "shorts", colour: "#00ffff", second: "#ff00ff" }, hat: { style: "cap", colour: "#884400", second: "#448800" } });
  assert.ok(Object.keys(many.person.palette).length <= 12 && many.warnings.some((w) => w.includes("too many colours")));
});

test("the instruction names every word, its example is right, and a change keeps the person", () => {
  const text = personGuide(RECIPES.kid);
  for (const [, [table]] of Object.entries(W.PLACES)) for (const word of Object.keys(table)) assert.ok(text.includes(word), word);
  for (const key of Object.keys(W.PLACES)) assert.ok(text.includes(key), key);
  assert.ok(text.includes("Balloon kid") && text.includes("A person is JSON"));
  assert.deepEqual(readPerson(EXAMPLE).warnings, []); sound(EXAMPLE, "example");
  const before = JSON.stringify(RECIPES.kid); makePerson(RECIPES.kid); assert.equal(JSON.stringify(RECIPES.kid), before, "a recipe is not changed by building it");
});

test("every ear looks outwards: a rim of skin with a darker hollow, on every body", () => {
  for (const body of ["woman", "man", "child"]) {
    const { person } = makePerson({ kind: "person", name: "Ear", body, hair: { style: "bun", colour: "#553311" } });
    const ears = person.pieces.filter((q) => q.points.length === 14 && q.faces.length === 24);
    assert.equal(ears.length, 2, body);
    for (const q of ears) {
      const side = Math.sign(q.points[0][0]), out = q.faces.slice(0, 24).filter((_, i) => i % 4 === 2).map(({ v }) => {
        const [a, b, c] = v.map((i) => q.points[i]), u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]);
        return side * (u[1] * w[2] - u[2] * w[1]);
      });
      assert.ok(out.every((x) => x > 0), `${body}: the hollow is seen from outside`);
    }
  }
});
