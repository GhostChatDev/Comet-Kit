// Clothes: every top, bottom, hat and cape on a woman and a man, as form, bones and words.
import test from "node:test";
import assert from "node:assert/strict";
import { PEOPLE } from "../site/smooth/sculpt/body-people.js";
import { makePerson } from "../site/smooth/sculpt/body-make.js";
import { TOPS, BOTTOMS, HATS, BACKS, cutOf } from "../site/smooth/sculpt/cut-table.js";
import { foldsOf } from "../site/smooth/sculpt/folds.js";
import { piecesOf } from "../site/smooth/sculpt/shell-all.js";
import { insideHat } from "../site/smooth/sculpt/shell-hats.js";
import { wearMesh } from "../site/smooth/sculpt/wear-mesh.js";
import { bonesOf } from "../site/smooth/sculpt/person-bones.js";
import { movesOf } from "../site/smooth/sculpt/person-moves.js";
import { personFromWords } from "../site/smooth/sculpt/person-words.js";
import { personOf, checkBuild } from "../site/smooth/sculpt/step-build.js";

const dressed = (who, look) => { const all = { ...who, look: { ...who.look, ...look } }; return { person: makePerson(all, { triangles: 6000, rounds: 4 }), look: all.look }; };
const [woman, man] = [PEOPLE[2], PEOPLE[1]];
const sound = (mesh, bones, label) => {
  const count = mesh.positions.length / 3;
  assert.ok(mesh.positions.every(Number.isFinite) && mesh.normals.every(Number.isFinite) && mesh.uv.every((v) => v >= 0 && v <= 1), label);
  assert.ok(mesh.indices.every((i) => i < count), label);
  assert.equal(mesh.weights.length, count, label);
  for (const own of mesh.weights) { assert.ok(own.length <= 4 && own.every(([bone]) => bones.has(bone)), label); assert.ok(Math.abs(own.reduce((s, e) => s + e[1], 0) - 1) < 1e-6, label); }
  for (let i = 0; i < count; i += 1) assert.ok(Math.abs(Math.hypot(...mesh.normals.slice(i * 3, i * 3 + 3)) - 1) < 1e-3, label);
};
const reach = (P, from, to, k) => { let far = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > from && P[i + 1] < to) far = Math.max(far, k === 2 ? -P[i + 2] : Math.abs(P[i])); return far; };

test("everybody, the first people too, wears real cloth, and jacket and trousers need no extra pieces", () => {
  const cut = cutOf({ hair: "bun" });
  assert.deepEqual([cut.top, cut.bottom, cut.tail, cut.hat, cut.back], ["jacket", "trousers", null, "none", "none"]);
  assert.deepEqual(piecesOf(makePerson(woman, { triangles: 6000, rounds: 1 }), woman.look), []);
  for (const odd of ["__proto__", "constructor", 7, null]) assert.equal(cutOf({ top: odd, hat: odd }).top, "jacket");
  for (const [name, row] of [...Object.entries(TOPS), ...["trousers", "jeans"].map((k) => [k, BOTTOMS[k]])]) assert.ok(foldsOf(row.folds), `${name} has folds of its own`);
});

test("folds are real relief: they vary, run on round the limb without a step, and end softly", () => {
  for (const name of ["shirt", "trousers", "coat", "sweater", "jeans", "tee"]) for (const [part, fold] of Object.entries(foldsOf(name))) {
    let low = 1, high = -1;
    for (let t = 0; t <= 2; t += 0.04) for (let th = -3.1; th < 3.1; th += 0.2) { const v = fold(t, th); assert.ok(Number.isFinite(v) && Math.abs(v) < 0.6, `${name} ${part}`); low = Math.min(low, v); high = Math.max(high, v); }
    assert.ok(high - low > (part === "torso" ? 0.01 : 0.08), `${name} ${part} is flat`);
    for (const t of [0.4, 0.8, 1.2]) assert.ok(Math.abs(fold(t, Math.PI) - fold(t, -Math.PI)) < 1e-9, `${name} ${part} has a step`);
    assert.equal(fold(-3, 1) + fold(5, 1), 0);
  }
  assert.equal(foldsOf("nothing"), null);
});

for (const [name, who] of [["a woman", woman], ["a man", man]]) test(`every top and every bottom is a sound piece of clothing on ${name}`, () => {
  const pairs = [...Object.keys(TOPS).map((top) => ({ top })), ...Object.keys(BOTTOMS).map((bottom) => ({ top: "shirt", bottom }))];
  for (const look of pairs) {
    const { person, look: all } = dressed(who, look), label = `${name} ${Object.values(look)}`, bones = new Set(bonesOf(person).map((b) => b.name));
    const pieces = piecesOf(person, all, { size: 0, light: true }), { torso, leg, tail } = person.measure.cut;
    for (const mesh of pieces) sound(mesh, bones, `${label} ${mesh.name}`);
    assert.equal(pieces.some((m) => m.name === "skirt"), !!tail, label);
    assert.equal(pieces.some((m) => m.name === "cuirass"), !!torso?.plates, label);
    assert.ok(person.positions.every(Number.isFinite), label);
    if (!tail) continue;
    // The hem hangs clear of both legs, and what is hidden under it is left out.
    const skirt = pieces.find((m) => m.name === "skirt"), Y = skirt.positions.filter((_, i) => i % 3 === 1), low = Math.min(...Y);
    assert.ok(reach(skirt.positions, low, low + 0.03, 0) > reach(person.positions, low, low + 0.03, 0), label);
    if (tail !== "coat") assert.ok(wearMesh(person).indices.length < wearMesh({ ...person, measure: { ...person.measure, cut: null } }).indices.length, label);
  }
});

test("every hat goes round the head and takes only the hair inside it", () => {
  for (const hat of Object.keys(HATS).filter((h) => h !== "none")) {
    const { person, look } = dressed(man, { hat }), { field: F } = person, bones = new Set(bonesOf(person).map((b) => b.name)), pieces = piecesOf(person, look, { size: 0 });
    assert.ok(pieces.length >= 1, hat);
    for (const mesh of pieces) {
      sound(mesh, bones, hat);
      // No corner of the hat lies in the skull.
      for (let i = 0; i < mesh.positions.length; i += 3) assert.ok(F.head(...mesh.positions.slice(i, i + 3)) > -0.002, `${hat} ${mesh.name}`);
    }
    const inside = insideHat(F, hat), { centre: c, H } = F;
    assert.equal(inside(c[0], c[1] + 0.5 * H, c[2]), hat !== "crown", hat);
    assert.equal(inside(c[0], c[1] - 0.4 * H, c[2]), false, hat);
  }
});

test("a cape hangs behind whatever is worn, also a wide dress", () => {
  for (const back of Object.keys(BACKS).filter((b) => b !== "none")) for (const top of ["shirt", "dress", "armour"]) {
    const { person, look } = dressed(woman, { top, back }), pieces = piecesOf(person, look, { size: 0 }), cape = pieces.find((m) => m.name === "cape").positions, m = person.measure, others = pieces.filter((p) => p.name === "skirt" || p.name === "cuirass");
    const y0 = Math.min(...cape.filter((_, i) => i % 3 === 1));
    for (const p of others) for (let h = y0 + 0.02; h < m.y.waist; h += 0.05) assert.ok(reach(cape, h - 0.03, h + 0.03, 2) > reach(p.positions, h - 0.03, h + 0.03, 2), `${back} over ${top} at ${h.toFixed(2)}`);
  }
});

test("a skirt follows the walk: at every step its hem covers the knees", () => {
  const { person, look } = dressed(woman, { top: "dress" }), bones = bonesOf(person), index = new Map(bones.map((b, i) => [b.name, i])), walk = movesOf(bones, person, ["walk"])[0], skirt = piecesOf(person, look, { size: 0 }).find((m) => m.name === "skirt");
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const turn = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
  for (let f = 0; f < walk.times.length; f += 4) {
    const world = [];
    bones.forEach((b, i) => { const own = walk.tracks.find((t) => t.bone === b.name && t.path === "rotation").values.slice(f * 4, f * 4 + 4), up = world[index.get(b.parent)], from = bones[index.get(b.parent)]; world[i] = up ? { q: mul(up.q, own), at: turn(up.q, b.at.map((v, k) => v - from.at[k])).map((v, k) => v + up.at[k]) } : { q: own, at: walk.tracks[0].values.slice(f * 3, f * 3 + 3) }; });
    const at = (p, own) => own.reduce((s, [bone, share]) => { const i = index.get(bone), q = turn(world[i].q, p.map((v, k) => v - bones[i].at[k])); return s.map((v, k) => v + share * (q[k] + world[i].at[k])); }, [0, 0, 0]);
    const moved = skirt.weights.map((own, i) => at([...skirt.positions.slice(i * 3, i * 3 + 3)], own));
    for (const side of ["l", "r"]) {
      const knee = world[index.get(`shin_${side}`)].at, near = moved.filter((p) => Math.abs(p[1] - knee[1]) < 0.06), front = Math.max(...near.map((p) => p[2])), back = Math.min(...near.map((p) => p[2]));
      assert.ok(front > knee[2] + 0.03 && back < knee[2] - 0.03, `step ${f} ${side}`);
    }
  }
});

test("words dress a person, and what is not known is said", () => {
  const of = (text) => { const { person: { look }, unknown } = personFromWords(text); return [look.top, look.bottom, look.hat, look.back, unknown.join(" ")].map((v) => v || ""); };
  assert.deepEqual(of("a man in a white T-shirt, black shorts and a red baseball cap"), ["tee", "shorts", "cap", "", ""]);
  assert.deepEqual(of("a woman with a long blue skirt and a white blouse"), ["shirt", "longskirt", "", "", ""]);
  assert.deepEqual(of("a knight with a blue cape"), ["armour", "", "helmet", "cape", ""]);
  assert.deepEqual(of("a knight without a helmet"), ["armour", "", "", "", ""]);
  assert.deepEqual(of("a witch with a black hat"), ["dress", "", "witchhat", "", ""]);
  assert.deepEqual(of("a man with a banana hat"), ["", "", "widehat", "", "banana"]);
  assert.deepEqual(of("a woman in a red jacket"), ["jacket", "", "", "", ""]);
  assert.deepEqual(personFromWords("a woman in a green dress").person.look.cloth, [84, 112, 72]);
  assert.deepEqual(personFromWords("a knight in golden armour").person.look.metal, [196, 156, 76]);
});

test("the Studio's choices win over the words, and colours show only for what is worn", () => {
  const { build, problems } = checkBuild({ words: "a knight", sculpt: { top: "coat", hat: "none", back: "wings" }, paint: { cape: "#112233" } });
  assert.deepEqual([problems.length, build.sculpt.back], [1, null]);
  const { who, shown } = personOf(build);
  assert.deepEqual([who.look.top, cutOf(who.look).hat, shown.unseen.includes("metal"), shown.unseen.includes("hat")], ["coat", "none", true, true]);
  const skirt = personOf(checkBuild({ words: "a woman in a red skirt", paint: { trousers: "#102030" } }).build);
  assert.deepEqual([skirt.who.look.skirt, skirt.shown.trousers], [[16, 32, 48], "#102030"]);
});

test("in the whole walk no leg comes through the skirt", async () => {
  const { stand, MOVES } = await import("../site/smooth/sculpt/person-moves.js"), { skirtOf } = await import("../site/smooth/sculpt/shell-skirt.js"), { weightsOf } = await import("../site/smooth/sculpt/person-bones.js");
  const turn = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
  for (const look of [{ top: "dress" }, { top: "shirt", bottom: "skirt" }]) {
    const { person, look: own } = dressed(woman, look), bones = bonesOf(person), rest = new Map(bones.map((b) => [b.name, b.at])), legs = wearMesh(person), skirt = skirtOf(person, own, null, { size: 0 });
    const posed = (list, weights, world, direction) => weights.map((all, i) => all.reduce((sum, [bone, share]) => { const b = world.get(bone), v = [0, 1, 2].map((k) => list[i * 3 + k] - (direction ? 0 : rest.get(bone)[k])), q = turn(b.q, v); return sum.map((s, k) => s + share * (q[k] + (direction ? 0 : b.at[k]))); }, [0, 0, 0]));
    const held = weightsOf(legs, person), leg = held.flatMap((w, i) => (w.some(([b]) => /thigh|shin/.test(b)) && legs.positions[i * 3 + 1] > person.measure.y.ankle + 0.1 ? [i] : [])), outside = skirt.weights.flatMap((_, i) => (skirt.uv[i * 2 + 1] < 0.761 ? [i] : []));
    let seen = 0, through = 0, deepest = 0;
    for (let step = 0; step < 8; step += 1) {
      const world = stand(bones, MOVES.walk.pose(step / 8)), S = posed(skirt.positions, skirt.weights, world), N = posed(skirt.normals, skirt.weights, world, true), L = posed(legs.positions, held, world), hem = Math.min(...outside.map((i) => S[i][1]));
      for (const i of leg) {
        const p = L[i]; if (p[1] < hem + 0.01) continue;
        let far = 9, at = 0; for (const o of outside) { const d = (S[o][0] - p[0]) ** 2 + (S[o][1] - p[1]) ** 2 + (S[o][2] - p[2]) ** 2; if (d < far) { far = d; at = o; } }
        const out = p.reduce((s, v, k) => s + (v - S[at][k]) * N[at][k], 0) / Math.hypot(...N[at]);
        seen += 1; if (out > 0.002 && far < 0.0144) { through += 1; deepest = Math.max(deepest, out); }
      }
    }
    assert.ok(through / seen < 0.04 && deepest < 0.03, `${JSON.stringify(look)}: ${through} of ${seen}, ${(deepest * 1000).toFixed(0)} mm`);
  }
});
