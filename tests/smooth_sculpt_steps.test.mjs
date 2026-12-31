// The four steps in the Studio: block-out, sculpt, net, texture, all from one build.
import test from "node:test";
import assert from "node:assert/strict";
import { SLIDERS, HAIR, NETS, newBuild, checkBuild, personOf } from "../site/smooth/sculpt/step-build.js";
import { makeBlock, makeSculpt, makeNet, makeTexture, makeRig, makeFile } from "../site/smooth/sculpt/step-make.js";
import { createEngine } from "../site/smooth/sculpt/step-engine.js";
import { flatten } from "../site/smooth/sculpt/person-flat.js";

const build = { ...newBuild("a tall old man with a white beard and a red jacket"), net: "phone" };
const sound = (meshes) => { for (const m of meshes) { assert.ok(m.positions.every(Number.isFinite) && m.normals.every(Number.isFinite), m.name || m.kind); assert.ok(m.indices.every((i) => i < m.positions.length / 3)); } };

test("anything handed in becomes a sound build, and what was wrong is said", () => {
  for (const odd of [undefined, null, 7, "x", [], {}, { block: 3 }, { words: "" }, { __proto__: { a: 1 }, paint: null }]) assert.deepEqual(Object.keys(checkBuild(odd).build), Object.keys(newBuild()));
  const { build: b, problems } = checkBuild({ words: "a man", block: { height: 900, tail: 1, head: "big" }, sculpt: { hair: "mohawk", beard: 1 }, net: "film", paint: { skin: "red", jacket: "#AA2211", dirt: 0.5 } });
  assert.equal(problems.length, 7, problems.join("; "));
  assert.equal(b.block.height, 205);
  assert.equal(b.paint.jacket, "#aa2211");
  assert.equal(b.paint.dirt, 0.5);
  assert.deepEqual(checkBuild(structuredClone(build)), { build, problems: [] });
});

test("every control changes the person, and nobody is a child", () => {
  const plain = JSON.stringify(personOf(build).who);
  for (const group of ["block", "sculpt", "paint"]) for (const [key, s] of Object.entries(SLIDERS[group])) {
    const b = structuredClone(build); b[group][key] = s.high;
    assert.notEqual(JSON.stringify(personOf(b).who), plain, `${group}.${key}`);
  }
  for (const hair of Object.keys(HAIR)) { const b = structuredClone(build); b.sculpt.hair = hair; assert.equal(personOf(b).who.look.hair, hair); }
  assert.ok(personOf(checkBuild({ words: "a boy", sculpt: { age: 3 } }).build).who.body.age >= 18);
  assert.equal(personOf(checkBuild({ words: "a woman", sculpt: { beard: true } }).build).who.look.beard, false);
});

test("block-out: plain solids as tall as was asked, at once", () => {
  const b = structuredClone(build); b.block.height = 190;
  const { meshes: [solid], report } = makeBlock(b), high = Math.max(...solid.positions.filter((_, i) => i % 3 === 1));
  sound([solid]);
  assert.ok(Math.abs(high - 1.9) < 0.05 && report.height === 1.9, `${high}`);
  assert.deepEqual(report.unknown, []);
});

const clay = makeSculpt(build, "phone"), net = makeNet(build);
test("sculpt: the whole person in clay, and the net step shows the same model", () => {
  sound(clay.meshes);
  for (const kind of ["skin", "wear", "hands", "eye", "hair", "beard"]) assert.ok(clay.meshes.some((m) => m.kind === kind), kind);
  assert.equal(net.meshes, clay.meshes);
  assert.ok(net.report.body <= NETS.phone.triangles && net.report.triangles > net.report.body);
  assert.equal(net.report.fourSided, 1);
  for (const l of net.lines) { const lines = l.indices.length / 2, triangles = clay.meshes.find((m) => m.name === l.of).indices.length / 3; if (l.of === "body") assert.ok(lines < triangles * 1.2, "a face cut in two shows as one"); assert.ok(l.indices.every((i) => i < l.positions.length / 3)); }
});

const parts = ["head", "wear", "rest"].flatMap((p) => makeTexture(build, p, 64).meshes);
test("texture: three parts make the clay's own model, now with pictures", () => {
  sound(parts);
  assert.deepEqual(parts.map((m) => [m.name, m.kind, m.indices.length]), clay.meshes.map((m) => [m.name, m.kind, m.indices.length]));
  for (const name of ["head", "body", "hands", "boot_l"]) assert.ok(parts.find((m) => m.name === name).map.rgb.length > 0, name);
});

test("dirt and colour change the pictures and never the net", () => {
  const b = structuredClone(build); b.paint.dirt = 1; b.paint.trousers = "#224488";
  const [was, now] = [build, b].map((x) => makeTexture(x, "wear", 64).meshes[0]);
  assert.deepEqual(now.positions, was.positions);
  assert.notDeepEqual(now.map.rgb, was.map.rgb);
  assert.deepEqual(makeTexture(build, "wear", 64).meshes[0].map.rgb, was.map.rgb, "going back brings the old picture");
});

test("the rig and both files hold every mesh and three moves", async () => {
  const rig = makeRig(build, parts);
  assert.equal(rig.skins.length, parts.length);
  rig.skins.forEach(({ joints, shares }, i) => { for (let v = 0; v < shares.length; v += 4) assert.ok(Math.abs(shares[v] + shares[v + 1] + shares[v + 2] + shares[v + 3] - 1) < 0.02, parts[i].name); assert.ok(joints.every((j) => j < rig.bones.length)); });
  const [full, flat] = await Promise.all([makeFile(build, parts), makeFile(build, parts, { flat: true })]);
  assert.deepEqual(full.report.moves, ["idle", "walk", "strike"]);
  assert.equal(new DataView(flat.file.buffer).getUint32(0, true), 0x46546c67);
});

test("the engine: a part for each helper, faults are told, and stopping frees the page", async () => {
  const started = [];
  const start = () => { const on = {}, w = { jobs: [], addEventListener: (k, f) => { on[k] = f; }, postMessage: (m) => { w.jobs.push(m); if (m.job === "makeTexture") queueMicrotask(() => on.message({ data: { id: m.id, result: { meshes: [m.args[1]] } } })); if (m.job === "makeNet") queueMicrotask(() => on.message({ data: { id: m.id, error: "no net" } })); }, terminate: () => { w.gone = true; } }; started.push(w); return w; };
  const engine = createEngine({ start }), told = [];
  assert.deepEqual((await engine.texture({}, 64, (n) => told.push(n))).meshes, ["head", "wear", "rest"]);
  assert.deepEqual([told, started.length], [[1, 2, 3], 3]);
  await assert.rejects(engine.net({}), /no net/);
  const lost = assert.rejects(engine.sculpt({}), /stopped/);
  assert.ok(engine.busy()); engine.stop(); await lost;
  assert.ok(!engine.busy() && started[0].gone && !started[1].gone);
});

test("in the cartoon file a four sided face has one colour, and no face stands alone in another", () => {
  // A strip of ten faces by three: dark on the left, light on the right, one light speck in the dark; the border runs through a face.
  const at = (x, y) => y * 11 + x, positions = [], uv = [], indices = [], w = 100, h = 30, rgb = new Uint8Array(w * h * 3);
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 11; x += 1) { positions.push(x, y, 0); uv.push(x / 10, y / 3); }
  for (let y = 0; y < 3; y += 1) for (let x = 0; x < 10; x += 1) indices.push(at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y), at(x + 1, y + 1), at(x, y + 1));
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) rgb.fill(x > 54 || (x >= 20 && x < 30 && y >= 10 && y < 20) ? 220 : 30, (y * w + x) * 3, (y * w + x) * 3 + 3);
  const flat = flatten([{ name: "body", kind: "wear", positions, normals: positions.map((_, i) => (i % 3 === 2 ? 1 : 0)), uv, indices, map: { w, h, rgb } }]);
  const dark = flat.reduce((a, b) => (a.colour[0] < b.colour[0] ? a : b)), wide = dark.positions.filter((_, i) => i % 3 === 0);
  assert.ok(flat.every((m) => m.indices.length % 6 === 0), "whole faces only");
  assert.equal(dark.indices.length, 5 * 3 * 6, "the speck joined, and the border is straight");
  assert.equal(Math.max(...wide), 5);
});

test("every choice of every list in the Studio really changes the person", async () => {
  const { CHOICES, newBuild: fresh, personOf: made } = await import("../site/smooth/sculpt/step-build.js");
  // A plain outfit: what a dress or a coat rules out (a skirt under it) is not the lists' fault.
  for (const [key, { list }] of Object.entries(CHOICES)) for (const value of Object.keys(list)) {
    const build = fresh("a woman with a shirt and trousers");
    build.sculpt[key] = value;
    const { who, shown } = made(build);
    assert.equal(shown[key], value, `${key}: ${value} is shown`);
    assert.equal(who.look[key], value, `${key}: ${value} is worn`);
  }
});
