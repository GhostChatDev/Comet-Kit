// Packs: one ZIP of every kind that Godot opens.   node --test tests/pack.test.mjs
// With PACK_OUT=file.zip the pack is also written there (the Godot job opens it).
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildPack, GODOT_FILES, kindOf } from "../site/pack.js";
import { zipBytes } from "../site/zip.js";
import { pngBytes } from "../site/png.js";
import { nodeEngines } from "../mcp/tools_pack.mjs";

const root = new URL("../", import.meta.url);
const load = (file) => JSON.parse(fs.readFileSync(new URL(file, root), "utf8"));
const guide = (file) => JSON.parse(/```json\n([\s\S]*?)```/.exec(fs.readFileSync(new URL(file, root), "utf8"))[1]);
const ONE_OF_EACH = [
  load("templates/barn/recipe.json"), load("templates/wheat/recipe.json"), guide("pixel/GUIDE.md"), guide("mech/GUIDE.md"),
  { kind: "coin", seed: 2 }, { kind: "music", style: "chiptune", tempo: 130, length: 6, loop: true, seed: 4 }, { kind: "coin", seed: 9 },
];
// Python reads the ZIP, so that our own reader can not agree with our own writer by mistake.
const listZip = (file) => JSON.parse(execFileSync("python3", ["-c",
  "import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps({i.filename: i.file_size for i in z.infolist()}))", file], { encoding: "utf8" }));

test("the kinds are told apart", () => {
  assert.deepEqual(ONE_OF_EACH.map(kindOf), ["thing", "thing", "pixel", "part", "sound", "song", "sound"]);
});

test("a ZIP and a PNG are what they say, and the same every time", async (t) => {
  const file = path.join(os.tmpdir(), `zip-${process.pid}.zip`);
  t.after(() => fs.rmSync(file, { force: true }));
  const entries = [{ name: "a/b.txt", bytes: new TextEncoder().encode("hello") }, { name: "c.bin", bytes: new Uint8Array(70000).fill(7) }];
  fs.writeFileSync(file, zipBytes(entries));
  assert.deepEqual(listZip(file), { "a/b.txt": 5, "c.bin": 70000 });
  assert.deepEqual(zipBytes(entries), zipBytes(entries));
  const png = await pngBytes({ rgba: new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0]), width: 2, height: 1 });
  const seen = execFileSync("python3", ["-c", "import io,sys; from PIL import Image; print(list(Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA').getdata()))"], { input: png, encoding: "utf8" });
  assert.equal(seen.trim(), "[(255, 0, 0, 255), (0, 0, 0, 0)]");
});

test("a pack of every kind holds the files a game needs", async (t) => {
  const made = await buildPack(ONE_OF_EACH, nodeEngines());
  assert.deepEqual(made.problems, []);
  assert.deepEqual(made.items.map((i) => i.name), ["barn", "wheat", "knight", "bracket", "coin", "music", "coin_2"]);
  const file = process.env.PACK_OUT || path.join(os.tmpdir(), `pack-${process.pid}.zip`);
  if (!process.env.PACK_OUT) t.after(() => fs.rmSync(file, { force: true }));
  fs.writeFileSync(file, made.zip);
  const files = listZip(file);
  for (const wanted of ["project.godot", "demo.tscn", "demo.gd", "README.md", "pack.json", "kit/sprite_stack.gd", "kit/lit_stack.gd", "kit/lit_stack.gdshader",
    "kit/sheet_sprite.gd", "items/barn/barn_strip.png", "items/barn/barn_strip_light.png", "items/barn/barn_strip.json", "items/barn/barn_8way.png",
    "items/barn/barn.stl", "items/barn/barn.glb", "items/barn/recipe.json", "items/knight/knight.png", "items/knight/knight.json",
    "items/bracket/bracket.step", "items/bracket/bracket.stl", "items/bracket/bracket.png", "items/coin/coin.wav", "items/coin_2/coin_2.wav", "items/music/music.wav"]) {
    assert.ok(files[wanted] > 50, `${wanted} is in the pack`);
  }
});

test("a wrong recipe is named and no ZIP is made", async () => {
  const made = await buildPack([ONE_OF_EACH[4], { kind: "part", name: "x", parts: [] }, { kind: "quack" }, { name: "y" }], nodeEngines());
  assert.equal(made.zip, undefined);
  assert.deepEqual(made.problems.map((p) => p.slice(0, 8)), ["recipe 2", "recipe 3", "recipe 4"]);
  assert.equal((await buildPack([], nodeEngines())).problems.length, 1);
});

test("the published site has every Godot file a pack carries", () => {
  const listed = fs.readFileSync(new URL("tools/make_site.py", root), "utf8").split("GODOT_FILES = (")[1].split(")")[0];
  for (const [, from] of GODOT_FILES) {
    assert.ok(listed.includes(`"${from}"`), `make_site publishes ${from}`);
    assert.ok(fs.existsSync(new URL(from, root)), from);
  }
});

test("3D files of crops hold one growth stage and no empty mesh (Godot refuses those)", async () => {
  const { thingModel } = await import("../mech/model.mjs");
  const { buildModel } = await import("../cad/model.mjs");
  const wheat = load("templates/wheat/recipe.json");
  const first = await buildModel(wheat);
  assert.equal(first.length, wheat.parts.filter((p) => !p.cut && (!p.in || p.in.includes("seed"))).length, "without a state: the first one only");
  first.forEach((p) => p.solid.delete());
  for (const name of ["wheat", "carrot", "pumpkin", "barn"]) {
    const { glb } = await thingModel(load(`templates/${name}/recipe.json`));
    const length = new DataView(glb.buffer, glb.byteOffset).getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + length)));
    assert.ok(json.meshes.length > 0 && json.accessors.every((a) => a.count > 0), name);
  }
});

test("a hero goes into the pack with its walk", async (t) => {
  const { heroOf } = await import("../site/cast.js");
  const item = { kind: "hero", name: "knight_hero", look: "blocks", hero: heroOf("knight") };
  assert.equal(kindOf(item), "hero");
  const bytes = new Uint8Array(64).fill(1);
  const made = await buildPack([item], { ...nodeEngines(), heroFiles: async () => ({ png: bytes, glb: bytes, meta: { kind: "pixel", cell: [128, 128] } }) });
  assert.deepEqual(made.problems, []);
  assert.deepEqual(made.items[0], { name: "knight_hero", folder: "items/knight_hero", kind: "hero", strip: "knight_hero_walk.png", meta: "knight_hero_walk.json" });
  const file = path.join(os.tmpdir(), `hero-${process.pid}.zip`);
  t.after(() => fs.rmSync(file, { force: true }));
  fs.writeFileSync(file, made.zip);
  for (const wanted of ["recipe.json", "knight_hero_walk.png", "knight_hero_walk.json", "knight_hero.glb"]) assert.ok(listZip(file)[`items/knight_hero/${wanted}`] > 0, wanted);
  assert.equal((await buildPack([item], nodeEngines())).problems.length, 1, "without the page there is no hero to draw");
  assert.equal((await buildPack([{ ...item, hero: { name: "x" } }], nodeEngines())).problems.length, 1);
});
