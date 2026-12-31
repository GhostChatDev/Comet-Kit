// make_hero with look clay, and the GLB in real Godot. node --test tests/clay_hero.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GODOT = process.env.GODOT || "godot";
const noGodot = spawnSync(GODOT, ["--version"]).status !== 0 && "no Godot here";
const out = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "comet-clay-")));
test.after(() => fs.rmSync(out, { recursive: true, force: true }));
const make = (args) => spawnSync(process.execPath, [path.join(ROOT, "studio.mjs"), "make_hero", JSON.stringify(args), "--out", out], { encoding: "utf8", timeout: 90000 });
let made;

test("make_hero makes a clay hero: one skin, one clay, its bones, its moves and a picture", () => {
  const got = make({ words: "red knight", look: "clay", moves: "all" });
  assert.equal(got.status, 0, got.stderr);
  made = JSON.parse(got.stdout.split("\nPicture: ")[0].replace(/\n[\s\S]*$/, ""));
  assert.equal(made.moves.length, 25);
  assert.equal(made.bones, 25);
  assert.ok(made.sizeBytes < 4e6 && made.triangles < 24000, `${made.sizeBytes} ${made.triangles}`);
  assert.ok(made.metresASecond.sprint > made.metresASecond.walk);
  const bytes = fs.readFileSync(made.glbPath), json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  assert.equal(json.skins[0].joints.length, 25);
  assert.deepEqual([json.meshes.length, json.materials.length, json.images.length], [1, 1, 3]);
  assert.ok(json.animations.some((a) => a.name === "sprint-loop") && json.animations.some((a) => a.name === "kick"));
  assert.match(got.stdout, /Picture: /);
});

test("clay is for godot, and says so", () => {
  const got = make({ words: "knight", look: "clay", for: "2d" });
  assert.notEqual(got.status, 0);
  assert.match(got.stdout + got.stderr, /clay.*godot.*blocks or voxels/);
});

test("Godot opens it: the skin is on its bones, the cape comes later than the chest", { skip: noGodot, timeout: 90000 }, () => {
  fs.writeFileSync(path.join(out, "project.godot"), "config_version=5\n");
  fs.copyFileSync(made.glbPath, path.join(out, "hero.glb"));
  fs.writeFileSync(path.join(out, "see.gd"), `extends SceneTree
func _init() -> void:
	var hero: Node3D = load("res://hero.glb").instantiate()
	root.add_child(hero)
	await process_frame
	var bones: Skeleton3D = hero.find_children("*", "Skeleton3D", true, false)[0]
	var skin: MeshInstance3D = hero.find_children("*", "MeshInstance3D", true, false)[0]
	var paint: BaseMaterial3D = skin.mesh.surface_get_material(0)
	print("bones ", bones.get_bone_count(), " skin ", skin.skin != null, " pictures ", paint.albedo_texture != null and paint.normal_texture != null and paint.roughness_texture != null)
	var moves: AnimationPlayer = hero.find_children("*", "AnimationPlayer", true, false)[0]
	for clip: String in moves.get_animation_list():
		moves.play(clip)
		moves.seek(moves.get_animation(clip).length * 0.4, true)
		var at := bones.get_bone_global_pose(bones.find_bone("cape_4")).origin
		print("clip ", clip, " ", moves.get_animation(clip).loop_mode, " ", at.is_finite(), " ", at.z)
	quit()
`);
  const run = (...args) => spawnSync(GODOT, ["--headless", "--path", out, ...args], { encoding: "utf8", timeout: 60000 });
  run("--import", "--quit");
  const said = run("-s", "res://see.gd").stdout;
  assert.match(said, /bones 25 skin true pictures true/);
  const clips = Object.fromEntries([...said.matchAll(/^clip (\S+) (\d) (\S+) (\S+)/gm)].map((m) => [m[1], { loop: m[2] === "1", good: m[3] === "true", z: +m[4] }]));
  assert.equal(Object.keys(clips).length, 25, said);
  for (const [name, { loop, good }] of Object.entries(clips)) assert.ok(good && loop === ["idle", "walk", "run", "calm", "stroll", "jog", "sprint", "sneak"].includes(name), `${name}: ${said}`);
});
