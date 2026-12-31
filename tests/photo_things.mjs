// photo/ on five things whose true form is known. Kept in files of their own because each is solved in many rounds.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPicture } from "../photo/read.mjs";
import { makeFromPicture } from "../photo/make.mjs";
import { bake, glbOf, stlOf } from "../photo/bake.mjs";
import { fill } from "../photo/look.mjs";
import { findPhotoProblems } from "../photo/check.mjs";
import { readStl } from "../cad/stl.mjs";

const PHOTOS = path.join(path.dirname(fileURLToPath(import.meta.url)), "photos");
const photo = (name) => readPicture(fs.readFileSync(path.join(PHOTOS, name)));

/** How much of the true side outline ours covers, both brought to one height: 0..1. */
function sideOverlap(name, nets) {
  const truth = photo(`${name}_side.png`), n = truth.width, on = (i) => truth.rgba[i * 4] > 127;
  let top = n, low = 0;
  for (let i = 0; i < n * n; i += 1) if (on(i)) { top = Math.min(top, Math.floor(i / n)); low = Math.max(low, Math.floor(i / n) + 1); }
  let y0 = Infinity, y1 = -Infinity;
  for (const net of nets) for (let i = 1; i < net.pos.length; i += 3) { y0 = Math.min(y0, net.pos[i]); y1 = Math.max(y1, net.pos[i]); }
  const s = (low - top) / (y1 - y0), ours = fill(nets, n, n, (net, i) => [n / 2 + net.pos[i * 3 + 2] * s, low - (net.pos[i * 3 + 1] - y0) * s, net.pos[i * 3]]);
  let both = 0, any = 0;
  for (let i = 0; i < n * n; i += 1) { const a = on(i), b = ours.net[i] >= 0; both += a && b; any += a || b; }
  return both / any;
}

/** One thing: `match` = the least match, `side` = the least overlap with the true side, `found(recipe, lamp)` = what must be in it. */
export function photoTest(name, file, match, side, found) {
  test(`${name}: found, matched, right from the side, closed, and a GLB with pictures`, async () => {
    const { recipe, score, rounds, light } = makeFromPicture(photo(file));
    assert.deepEqual(findPhotoProblems(recipe), []);
    found(recipe, light.lamp);
    assert.ok(score.total >= match, `match ${score.total}`);
    assert.ok(rounds.length > 5 && rounds.every((r) => typeof r.kept === "boolean" && r.match > 0), "every round is told, kept or dropped");
    const baked = bake(recipe, { size: 256 }), overlap = sideOverlap(name, baked);
    if (process.env.SAY) console.log(`SAY ${name} side ${overlap.toFixed(3)} match ${JSON.stringify(score)}`);
    assert.ok(overlap >= side, `side ${overlap}`);
    const stl = await stlOf(baked, 10), edges = new Map();
    assert.equal(stl.pieces, 1);
    for (const tri of readStl(stl.bytes)) tri.forEach((p, k) => { const key = [p, tri[(k + 1) % 3]].map((q) => q.map((v) => v.toFixed(4)).join()); edges.set(key.join("|"), (edges.get(key.join("|")) || 0) + 1); });
    const open = [...edges].filter(([key, n]) => { const [a, b] = key.split("|"); return a !== b && edges.get(`${b}|${a}`) !== n; });
    assert.equal(open.length, 0, "no open edge");
    assert.ok(baked.reduce((s, n) => s + n.idx.length / 3, 0) < 24000, "a light model");
    const glb = glbOf(recipe, baked, 10), json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + new DataView(glb.buffer, glb.byteOffset).getUint32(12, true))));
    assert.ok(json.materials.every((m) => m.name && m.pbrMetallicRoughness.baseColorTexture && m.normalTexture), "named materials with pictures");
    assert.ok(json.meshes.every((m) => m.primitives[0].attributes.COLOR_0 === undefined), "no colours in the points");
    const high = json.accessors.filter((a) => a.type === "VEC3" && a.min).map((a) => [a.min[1], a.max[1]]);
    assert.ok(Math.abs(Math.max(...high.map((v) => v[1])) - Math.min(...high.map((v) => v[0])) - 0.1) < 1e-4, "10 cm high");
  });
}
