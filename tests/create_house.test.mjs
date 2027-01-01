// The door to houses, things and places: what is ready opens in any colours and is measured from the file; what is not here is said and nothing is made up.
import assert from "node:assert/strict";
import zlib from "node:zlib";
import test from "node:test";
import { LOOKS, PLACES, THINGS, guide, make } from "../site/create/make-house.js";
import { finished, retint } from "../site/create/retint.js";
import { floatingIn, sizeOf, worldOf } from "../site/create/solid-facts.js";
import { withPalette } from "../site/create/palette.js";
import { piecesOf, readMoving } from "../site/create/moving-file.js";
import { kitBytes, kitText } from "../site/create/kit.js";

const house = (more) => make({ kind: "house", of: "cottage", look: "low", ...more });
const colours = async (name) => JSON.parse(await kitText(`things/${name}.thing.json`)).colours;
/** Every point's colour with the number of the recipe's colour it belongs to. */
const painted = (glb) => { const file = readMoving(glb); return file.json.meshes.flatMap((m) => m.primitives.filter((p) => p.attributes.COLOR_0 !== undefined).map((p) => ({ what: p.attributes._WHAT === undefined ? null : file.read(p.attributes._WHAT), own: file.read(p.attributes.COLOR_0), wide: file.json.accessors[p.attributes.COLOR_0].type === "VEC4" ? 4 : 3 }))); };

test("all twenty things open in toy and low, stand on the floor and nothing floats", async () => {
  for (const of of THINGS) for (const look of LOOKS) {
    const made = await make({ kind: "house", of, look }); assert.ok(!made.problem, `${of} ${look}: ${made.problem}`);
    const { facts } = made; assert.equal(facts["stands on the floor"], true, `${of} ${look} stands`); assert.equal(facts["floating pieces"], 0, `${of} ${look} floats`);
    assert.ok(facts.triangles > 40 && facts.height > 0.2 && facts.height < 6, `${of} ${look}: ${facts.height} m, ${facts.triangles}`); assert.equal(facts["words not understood"], 0);
  }
});

test("all six places open, and every thing in them stands on the ground below it", async () => {
  for (const of of Object.keys(PLACES)) { const made = await make({ kind: "place", of, look: "low" }); assert.ok(!made.problem, made.problem); assert.equal(made.facts["stands on the floor"], true, `${of}: ${made.facts["floating pieces"]} of ${made.facts.things}`); assert.ok(made.facts.things > 10, of); }
  const farm = await make({ kind: "place", of: "farm" }); assert.equal(farm.facts.look, "low", "a real AI said toy when nobody had said a look, and got nothing"); assert.equal(farm.find("has cottage"), true); assert.equal(farm.find("has dragon"), false);
});

test("a blue roof is only the roof: no other point changes, in both looks", async () => {
  const own = await colours("cottage"), roof = Object.keys(own).indexOf("roof") + 1;
  for (const look of LOOKS) {
    const raw = await kitBytes(`site/things/cottage-${look}.glb`), before = painted(raw), after = painted(retint(raw, look, own, { roof: "#3f6fa8" })); let changed = 0;
    before.forEach(({ what, own: was, wide }, n) => what.forEach((w, i) => { const now = after[n].own, same = [0, 1, 2].every((k) => was[i * wide + k] === now[i * wide + k]); if (Math.round(w) !== roof) assert.ok(same, `${look}: a point of colour ${w} changed`); else { changed += !same; assert.ok(now[i * wide + 2] > now[i * wide], `${look}: not blue`); } }));
    assert.ok(changed > 20, `${look}: ${changed} points of the roof`);
  }
  const made = await house({ colours: { roof: "#3f6fa8" } }); assert.equal(made.find("roof colour"), "#3f6fa8"); assert.equal(made.find("has roof"), true); assert.equal(made.facts["new colours"], 1);
});

test("painting a thing with the colours it has changes nothing that can be seen", async () => {
  for (const look of LOOKS) { const own = await colours("cottage"), raw = await kitBytes(`site/things/cottage-${look}.glb`), a = painted(raw), b = painted(retint(raw, look, own, own)); let worst = 0; a.forEach((p, n) => p.own.forEach((v, i) => { worst = Math.max(worst, Math.abs(v - b[n].own[i])); })); assert.ok(worst < 0.012, `${look}: ${worst}`); }
});

test("a height in metres is kept, and the file carries no private numbers", async () => {
  const made = await house({ tall: 5 }); assert.equal(made.facts.height, 5); assert.equal(made.facts["floating pieces"], 0);
  const glb = made.files.GLB[1]; assert.equal(Number(sizeOf(worldOf(glb)).height.toFixed(3)), 5); assert.ok(readMoving(glb).json.meshes.every((m) => m.primitives.every((p) => p.attributes._WHAT === undefined)));
});

test("the measuring sees what floats and what does not", async () => {
  const box = (x, y, z, s) => { const points = new Float32Array(24); for (let i = 0; i < 8; i += 1) points.set([x + (i & 1 ? s : 0), y + (i & 2 ? s : 0), z + (i & 4 ? s : 0)], i * 3); return { points, corners: [0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 3, 7, 6, 0, 2, 4, 2, 6, 4, 1, 5, 3, 3, 5, 7] }; };
  assert.equal(floatingIn([box(0, 0, 0, 0.5)]), 0); assert.equal(floatingIn([box(0, 0, 0, 0.5), box(0, 0.5, 0, 0.3)]), 0, "one on the other"); assert.equal(floatingIn([box(0, 0, 0, 0.5), box(0, 0.7, 0, 0.3)]), 1, "one in the air"); assert.equal(floatingIn([box(0, 0, 0, 0.5), box(2, 1, 0, 0.3), box(5, 1, 0, 0.3)]), 2);
});

test("wrong words are named, not swallowed", async () => {
  const made = await house({ colours: { chimney: "#ff0000" }, wheels: 4 }); assert.equal(made.facts["words not understood"], 2); assert.match(made.warnings.join(" "), /wheels/); assert.match(made.warnings.join(" "), /chimney/);
  for (const bad of [{ kind: "house" }, { kind: "house", of: "castle" }, { kind: "boat", of: "boat" }, { kind: "house", of: "chair", look: "wool" }, { kind: "house", of: "chair", colours: { wood: "red" } }, { kind: "house", of: "chair", tall: 900 }, { kind: "house", of: "toString" }]) assert.ok((await make(bad)).problem, JSON.stringify(bad));
});

test("what is not ready is said with what is there, and nothing is made", async () => {
  const own = { name: "stool", colours: { wood: "#8a5a35" }, parts: [{ name: "seat", shape: "box", colour: "wood", size: [0.3, 0.3, 0.3], at: [0, 0, 0.15] }] };
  for (const [recipe, why] of [[{ kind: "house", of: own }, /"of" is one of chair, table/], [{ kind: "house", of: "chair", look: "clay" }, /"look" is one of toy, low$/], [{ kind: "place", of: "farm", look: "toy" }, /"look" is low for a place$/], [{ kind: "place", of: { ground: {} } }, /"of" is one of farm, beach/]]) {
    const made = await make(recipe); assert.match(made.problem, why); assert.ok(!made.files && !made.facts);
  }
});

test("the guide names every ready thing with its colours, every look and every place", async () => {
  const text = await guide(); for (const word of [...THINGS, ...LOOKS, ...Object.keys(PLACES)]) assert.ok(text.includes(word), word); assert.match(text, /cottage: plaster, timber, roof/); assert.match(text, /- snow-village: .*snowman/); assert.ok(text.length < 14000, String(text.length));
});

test("finished() leaves a file that still reads", async () => { const glb = finished(await kitBytes("site/things/chair-low.glb"), 2), file = readMoving(glb); assert.equal(piecesOf(file).length > 0, true); });

/** The colour every point has, read from the small picture of a saved file. */
function seen(glb) {
  const file = readMoving(glb), { json } = file, view = json.bufferViews[json.images[0].bufferView], at = 28 + new DataView(glb.buffer, glb.byteOffset).getUint32(12, true) + view.byteOffset, png = Buffer.from(glb.subarray(at, at + view.byteLength)), data = [];
  let p = 8, size, wide; while (p < png.length) { const n = png.readUInt32BE(p), name = png.toString("latin1", p + 4, p + 8); if (name === "IHDR") { size = png.readUInt32BE(p + 8); wide = png[p + 17] === 6 ? 4 : 3; } if (name === "IDAT") data.push(png.subarray(p + 8, p + 8 + n)); p += n + 12; }
  const raw = zlib.inflateSync(Buffer.concat(data));
  return json.meshes.flatMap((m) => m.primitives).map((part) => { const uv = json.materials[part.material].pbrMetallicRoughness?.baseColorTexture === undefined ? [] : file.read(part.attributes.TEXCOORD_0), out = []; for (let i = 0; i < uv.length; i += 2) { const k = Math.floor(uv[i + 1] * size) * (size * wide + 1) + 1 + Math.floor(uv[i] * size) * wide; out.push((raw[k] << 16) | (raw[k + 1] << 8) | raw[k + 2]); } return out; });
}

test("a saved file has its colours as a picture and none on the points, which Godot would leave out", async () => {
  const gam = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  for (const name of ["cottage-toy", "door-low", "place-farm-low"]) {
    const raw = await kitBytes(`site/things/${name}.glb`), saved = await withPalette(raw), file = readMoving(raw), here = seen(saved);
    file.json.meshes.flatMap((m) => m.primitives).forEach((part, n) => { if (!here[n].length) return; const own = file.read(part.attributes.COLOR_0), wide = own.length / here[n].length; here[n].forEach((c, i) => assert.equal(c, (gam(own[i * wide]) << 16) | (gam(own[i * wide + 1]) << 8) | gam(own[i * wide + 2]), `${name}: point ${i}`)); });
    assert.ok(here.flat().length > 500); assert.ok(readMoving(saved).json.meshes.every((m) => m.primitives.every((p) => p.attributes.COLOR_0 === undefined)));
  }
});

test("the viewer puts every thing of a place on its own spot", async () => {
  const { group } = await import("../site/things-view.js"), raw = await kitBytes("site/things/place-farm-low.glb"), all = group(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), spots = new Set(all.children.map((c) => c.position.toArray().map((v) => v.toFixed(2)).join()));
  assert.ok(spots.size >= 40, `${spots.size} spots`);
});
