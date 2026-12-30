// Hero models in a game: the moves Remi's adventure asks for, facing, and Godot's own import.
// node --test tests/models_games.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { modelOf, whatToMake } from "../tools/make_models.mjs";

const REMI = ["idle", "run", "jump", "fall", "land", "dash", "hurt", "flung_down", "sword_1", "sword_2", "sword_3"];
const LOOPS = ["idle", "walk", "run"];
const made = {};
const of = async (hero, style, game) => (made[`${hero} ${style} ${game}`] ||= await modelOf(hero, style, { game }));
const json = (glb) => JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
const bare = (name) => name.replace(/-loop$/, "");

// The numbers of one clip, joint by joint: two clips with the same numbers are one motion.
function motion(glb, clip) {
  const j = json(glb), bin = glb.subarray(28 + glb.readUInt32LE(12));
  const floats = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; return Array.from({ length: v.byteLength / 4 }, (_, k) => +bin.readFloatLE(v.byteOffset + k * 4).toFixed(3)); };
  const { samplers, channels } = j.animations.find((a) => bare(a.name) === clip);
  return JSON.stringify(channels.map((c) => [c.target.node, c.target.path, floats(samplers[c.sampler].output)]));
}

test("for Remi adventure: its moves, each its own motion, and only idle, walk and run go round", async () => {
  const { glb } = await of("ninja", "blocks", "remi-adventure");
  const names = json(glb).animations.map((a) => a.name);
  for (const move of REMI) assert.ok(names.map(bare).includes(move), move);
  assert.deepEqual(names.filter((n) => n.endsWith("-loop")).map(bare).sort(), [...LOOPS].sort());
  const motions = new Set(names.map((n) => motion(glb, bare(n))));
  assert.equal(motions.size, names.length, "no move is a copy of another");
});

test("for Remi adventure the hero looks to +x, else to +z; every clip sets every joint that any clip moves", async () => {
  const front = async (game) => {
    const j = json((await of("ninja", "blocks", game)).glb);
    const top = j.nodes[j.scenes[0].nodes[0]], [x = 0, y = 0, z = 0, w = 1] = top.rotation || [];
    assert.equal(x + z, 0);
    const turn = 2 * Math.atan2(y, w);
    return [Math.sin(turn), Math.cos(turn)].map((v) => Math.round(v)); // where +z goes
  };
  assert.deepEqual(await front("remi-adventure"), [1, 0]);
  assert.deepEqual(await front("godot"), [0, 1]);
  for (const game of ["godot", "remi-adventure"]) {
    const { animations } = json((await of("ninja", "blocks", game)).glb);
    const sets = new Set(animations.map((a) => a.channels.map((c) => `${c.target.node}.${c.target.path}`).sort().join()));
    assert.equal(sets.size, 1, `${game}: a move left behind would stick in Godot`);
  }
});

test("Remi's toon look has room: at most 32 colours on the parts of one joint", async () => {
  for (const [hero, style] of [["knight", "blocks"], ["wizard", "voxels"]]) {
    const j = json((await of(hero, style, "remi-adventure")).glb);
    for (const node of j.nodes.filter((n) => n.children)) {
      const pieces = node.children.map((i) => j.nodes[i]).filter((n) => n.mesh !== undefined).reduce((n, c) => n + j.meshes[c.mesh].primitives.length, 0);
      assert.ok(pieces <= 32, `${hero} ${style} ${node.name}: ${pieces}`);
    }
  }
});

const godot = process.env.GODOT || "godot";
const noGodot = spawnSync(godot, ["--version"]).status !== 0 && "no Godot here";

test("Godot imports it: idle, walk and run loop under their own names, colours on the materials", { skip: noGodot, timeout: 90000 }, async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "comet-glb-"));
  try {
    fs.writeFileSync(path.join(folder, "project.godot"), "config_version=5\n");
    fs.writeFileSync(path.join(folder, "hero.glb"), (await of("ninja", "blocks", "remi-adventure")).glb);
    fs.writeFileSync(path.join(folder, "see.gd"), `extends SceneTree
func _init() -> void:
	var hero: Node = load("res://hero.glb").instantiate()
	var moves: AnimationPlayer = hero.find_children("*", "AnimationPlayer", true, false)[0]
	for clip: String in moves.get_animation_list():
		print("clip ", clip, " ", moves.get_animation(clip).loop_mode)
	for m: MeshInstance3D in hero.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var paint: StandardMaterial3D = m.mesh.surface_get_material(i)
			print("paint ", paint.resource_name, " ", paint.albedo_color.to_html(false))
	hero.free()
	quit()
`);
    const run = (...args) => spawnSync(godot, ["--headless", "--path", folder, ...args], { encoding: "utf8", timeout: 60000 });
    run("--import", "--quit");
    const said = run("-s", "res://see.gd").stdout;
    const clips = Object.fromEntries([...said.matchAll(/^clip (\S+) (\d)/gm)].map((m) => [m[1], m[2] === "1"]));
    for (const move of [...REMI, "walk", "strike", "win"]) assert.equal(clips[move], LOOPS.includes(move), `${move}: ${said}`);
    const paints = Object.fromEntries([...said.matchAll(/^paint (\S+) ([0-9a-f]{6})/gm)].map((m) => [m[1], m[2]]));
    assert.equal(paints.skin, "e6b88a", said);
    assert.equal(paints.main, "353b52", said);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

// Making the ready models clears models/ first, so a word it does not know must stop it before that.
test("a word the model maker does not know stops it before it clears the ready models", () => {
  assert.equal(whatToMake([]), "ready models");
  assert.equal(whatToMake(["--for", "remi-adventure", "--out", "x"]), "game files");
  for (const words of [["--help"], ["knight"], ["--out", "x"]]) assert.throws(() => whatToMake(words), /with no words.*--for/s, words.join(" "));
});
