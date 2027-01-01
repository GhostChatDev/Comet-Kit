// The borrowed moves on our own heroes: feet, arms, speed, the file for Godot. node --test tests/hero_moves_more.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CAST, heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { rigFor } from "../site/hero-sheet.js";
import { quaternionOf, transformsOf } from "../site/rig.js";
import { ALL_MOVES } from "../site/moves-more.js";
import { MORE_MOVES, borrowedPose, speedOf } from "../site/moves-borrowed.js";
import { anglesOf, matrixIn, midway } from "../site/turns.js";
import { boxesOf, depthOf } from "../tools/clear_arms.mjs";
import { modelOf } from "../tools/make_models.mjs";

const heroes = CAST.map(([, words]) => { const drawn = dress(heroOf(words), "blocks"), rig = rigFor(drawn); return { words, rig, boxes: boxesOf(drawn, rig) }; });
const hero = (words) => heroes.find((h) => h.words === words);
const put = ({ m, t }, p) => m.map((row, i) => row[0] * p[0] + row[1] * p[1] + row[2] * p[2] + t[i]);
const soles = (rig, pose) => { const all = transformsOf(rig, pose); return ["l", "r"].map((s) => rig.soles[s].map((p) => put(all[`boot_${s}`], p))); };
const NEW = ["calm", "stroll", "jog", "sprint", "sneak", "slash", "slash_back", "heavy", "block", "punch", "kick", "throw", "hit", "wave", "cheer", "dance", "pick_up"];

test("angles and turns say the same thing, also when an arm points straight up", () => {
  for (const angles of [[10, 20, 30], [-80, 170, -140], [90, 40, 0], [-90, 15, 0], [150, 0, 20]]) {
    const again = matrixIn(anglesOf(matrixIn(angles)));
    matrixIn(angles).flat().forEach((v, i) => assert.ok(Math.abs(v - again.flat()[i]) < 1e-6, `${angles}`));
  }
  assert.ok(Math.abs(Math.abs(midway([0, 170, 0], [0, -170, 0], 0.5)[1]) - 180) < 0.01, "the short way round");
  assert.ok(quaternionOf({ fwd: 0 }).every(Number.isFinite));
});

test("seventeen more moves, with names of their own", () => {
  assert.deepEqual(MORE_MOVES.map((m) => m.id), NEW);
  assert.ok(!MORE_MOVES.some((m) => ALL_MOVES.some((old) => old.id === m.id)));
  for (const m of MORE_MOVES) assert.ok(m.label && m.seconds > 0 && m.frames >= 6, m.id);
});

test("every hero ends each move where it began, and its lower boot is never in the ground", () => {
  for (const { words, rig } of heroes) for (const { id, loop } of MORE_MOVES) {
    const [first, last] = [0, 0.999999].map((t) => soles(rig, borrowedPose(rig, id, t)).flat(2));
    first.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 1.6, `${words} ${id}: ${v} and ${last[i]}`)); // whole degrees leave a cell
    if (!loop) for (const [joint, a] of Object.entries(borrowedPose(rig, id, 0))) assert.ok(Object.values(a).every((v) => Math.abs(v) < 0.01), `${words} ${id} ${joint}: its own stand`);
    for (let f = 0; f < 20; f += 1) assert.ok(Math.min(...soles(rig, borrowedPose(rig, id, f / 20)).flat().map((p) => p[1])) > -0.01, `${words} ${id} ${f}`);
  }
});

test("the lower arms stay out of the body, also between the pictures and in blows across the chest", () => {
  for (const { words, rig, boxes } of heroes) for (const { id } of MORE_MOVES) {
    let sum = 0, worst = 0;
    for (let f = 0; f < 120; f += 1) for (const s of ["l", "r"]) { const inside = depthOf(rig, boxes, borrowedPose(rig, id, f / 120), s)[1]; sum += inside / 240; worst = Math.max(worst, inside); }
    assert.ok(sum < 0.06 && worst < 0.3, `${words} ${id}: ${sum.toFixed(2)}, for a moment ${worst.toFixed(2)}`);
  }
});

test("no hand jumps: it goes at most twelve cells in a sixtieth of a second, in the fastest blow", () => {
  const { rig } = hero("knight"), at = (id, s, t) => { const j = rig.joints.find((k) => k.name === `hand_${s}`).pivot; return put(transformsOf(rig, borrowedPose(rig, id, t))[`hand_${s}`], j); };
  for (const { id, seconds } of MORE_MOVES) for (const s of ["l", "r"]) {
    const many = Math.round(seconds * 60);
    for (let f = 0; f < many; f += 1) { const [a, b] = [f, f + 1].map((k) => at(id, s, Math.min(0.99999, k / many))), far = Math.hypot(...a.map((v, i) => v - b[i])); assert.ok(far < 12, `${id} ${s} at ${(f / 60).toFixed(2)} s: ${far.toFixed(1)}`); }
  }
});

test("a standing foot keeps its place: the hero goes as fast as the move says, and the sprint is the fastest", () => {
  const { rig } = hero("knight"), [stroll, jog, sprint, sneak] = ["stroll", "jog", "sprint", "sneak"].map((id) => speedOf(rig, id));
  assert.ok(sneak > 5 && stroll > sneak * 0.9 && jog > stroll * 3 && sprint > jog, `${[sneak, stroll, jog, sprint]}`);
  assert.equal(speedOf(rig, "kick"), 0);
  // In a kick the other leg stands: it slips less than a third of its boot while the kick is in the air.
  const at = [0.3, 0.35, 0.4, 0.45].map((t) => soles(rig, borrowedPose(rig, "kick", t))), standing = at[0][0][0][1] < at[0][1][0][1] ? 0 : 1;
  const back = at.map((s) => s[standing].reduce((n, p) => n + p[2], 0) / 4);
  assert.ok(Math.max(...back) - Math.min(...back) < 4, `${back}`);
});

test("the hand that is free waves and punches, the hand with the thing in it strikes", () => {
  const reach = (words, id, s, t) => { const { rig } = hero(words), j = rig.joints.find((k) => k.name === `hand_${s}`).pivot; return put(transformsOf(rig, borrowedPose(rig, id, t))[`hand_${s}`], j); };
  const travelled = (words, id, s) => Math.max(...Array.from({ length: 20 }, (_, f) => Math.hypot(...reach(words, id, s, f / 20).map((v, i) => v - reach(words, id, s, 0)[i]))));
  assert.ok(reach("ninja", "wave", "l", 0.5)[1] > reach("ninja", "wave", "r", 0.5)[1] + 4, "the sword is in the right hand, so the left one waves");
  assert.ok(reach("wizard", "wave", "r", 0.5)[1] > reach("wizard", "wave", "l", 0.5)[1] + 4, "and the staff in the left");
  assert.ok(travelled("ninja", "slash", "r") > 12 && travelled("wizard", "slash", "l") > 12);
});

const GODOT = process.env.GODOT || "godot";
const noGodot = spawnSync(GODOT, ["--version"]).status !== 0 && "no Godot here";

test("the model has all 25 moves when asked, and only the usual eight when not", async () => {
  const usual = await modelOf("knight", "blocks"), all = await modelOf("knight", "blocks", { more: true });
  assert.deepEqual(usual.moves, ALL_MOVES.map((m) => m.id));
  assert.deepEqual(all.moves, [...ALL_MOVES.map((m) => m.id), ...NEW]);
  assert.deepEqual(Object.keys(all.speeds), ["stroll", "jog", "sprint", "sneak"]);
});

test("Godot plays them: the loops go round, and the bones really move", { skip: noGodot, timeout: 90000 }, async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "comet-more-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  fs.writeFileSync(path.join(folder, "project.godot"), "config_version=5\n");
  fs.writeFileSync(path.join(folder, "hero.glb"), (await modelOf("ninja", "blocks", { more: true })).glb);
  fs.writeFileSync(path.join(folder, "see.gd"), `extends SceneTree
func _init() -> void:
	var hero: Node3D = load("res://hero.glb").instantiate()
	root.add_child(hero)
	await process_frame
	var moves: AnimationPlayer = hero.find_children("*", "AnimationPlayer", true, false)[0]
	var hand: Node3D = hero.find_child("hand_r joint", true, false)
	for clip: String in moves.get_animation_list():
		var far := 0.0
		moves.play(clip)
		moves.seek(0.0, true)
		var from := hand.global_position
		for i in 20:
			moves.seek(moves.get_animation(clip).length * i / 20.0, true)
			far = maxf(far, hand.global_position.distance_to(from))
		print("clip ", clip, " ", moves.get_animation(clip).loop_mode, " ", far)
	quit()
`);
  const run = (...args) => spawnSync(GODOT, ["--headless", "--path", folder, ...args], { encoding: "utf8", timeout: 60000 });
  run("--import", "--quit");
  const said = run("-s", "res://see.gd").stdout, clips = Object.fromEntries([...said.matchAll(/^clip (\S+) (\d) (\S+)/gm)].map((m) => [m[1], [m[2] === "1", +m[3]]]));
  for (const { id, loop } of MORE_MOVES) {
    assert.equal(clips[id]?.[0], loop, `${id}: ${said}`);
    assert.ok(clips[id][1] > (id === "calm" ? 0.001 : 0.02), `${id}: the hand went ${clips[id][1]} m`);
  }
});

test("a hero with both hands full greets with what he holds: high, and swayed", () => {
  const { rig } = hero(CAST.find(([name]) => name === "Knight")[1]); assert.equal(rig.carries.length, 2);
  const at = (t) => { const all = transformsOf(rig, borrowedPose(rig, "wave", t)); return { high: all.hand_r.t[1], lean: all.hand_r.m[0][1] }; }; // lean: how far "up" of the hand points aside
  const seen = Array.from({ length: 40 }, (_, i) => at(0.1 + i * 0.02)), leans = seen.map((s) => s.lean);
  assert.ok(Math.max(...leans) > 0.25 && Math.min(...leans) < -0.25, `${Math.min(...leans)} to ${Math.max(...leans)}`);
  assert.ok(at(0.5).high > at(0).high + 2, "the hand goes up"); assert.ok(Math.abs(at(0).lean) < 0.05, "and starts from the stand");
});
