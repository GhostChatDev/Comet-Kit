// The Godot project Make saves, played in Godot with keys.  node --test tests/hero_game.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadManifold } from "../cad/shapes.mjs";
import { buildParts } from "../cad/build.mjs";
import { heroOf } from "../site/cast.js";
import { dress } from "../site/looks.js";
import { buildLook } from "../site/look-build.js";
import { heroGlb } from "../site/hero-model.mjs";
import { godotProject, godotScene } from "../site/hero-save.js";
import { allMovesSheet } from "../site/hero-sheet.js";
import { encodePng } from "../mcp/png.mjs";

const godot = process.env.GODOT || "godot";
const noGodot = spawnSync(godot, ["--version"]).status !== 0 && "no Godot here";

// A sheet as Make writes it, with plain grey pictures: the game reads only its shape and its JSON.
async function sheet() {
  const before = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) };
  try {
    const viewer = { setPose() {}, setTrail() {}, capture: () => ({ canvas: {}, foot: [64, 100], scale: 4 }) };
    const { canvas, meta } = await allMovesSheet(viewer, dress(heroOf("knight"), "blocks"));
    return { png: encodePng(canvas.width, canvas.height, new Uint8Array(canvas.width * canvas.height * 4).fill(128)), meta };
  } finally {
    globalThis.document = before;
  }
}

const PLAY = `extends SceneTree
func _initialize() -> void:
	_run.call_deferred()

func say(what: String, main: Node) -> void:
	print("STEP ", what, "|", main.hero.animation, "|", main.hero.position.x)

func key(code: Key) -> void:
	for down in [true, false]:
		var event := InputEventKey.new()
		event.keycode = code
		event.pressed = down
		Input.parse_input_event(event)

func wait(seconds: float) -> void:
	await create_timer(seconds).timeout

func _run() -> void:
	root.size = Vector2i(1152, 648)  # with no screen the window is tiny, and the hero would wrap round
	var main: Node = load("res://main.tscn").instantiate()
	root.add_child(main)
	await wait(0.2)
	say("start", main)
	Input.action_press("ui_right")
	await wait(1.0)
	say("walked", main)
	Input.action_release("ui_right")
	await wait(0.2)
	say("stopped", main)
	key(KEY_SPACE)
	await wait(0.2)
	say("jumping", main)
	key(KEY_X)
	await wait(0.1)
	say("still-jumping", main)
	await wait(1.6)
	say("landed", main)
	key(KEY_X)
	await wait(0.2)
	say("striking", main)
	quit()
`;

test("in Godot the saved hero walks, stops, jumps to the end and strikes", { skip: noGodot, timeout: 180000 }, async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "comet-game-"));
  try {
    const { png, meta } = await sheet(), player = fs.readFileSync(new URL("../sheet_sprite.gd", import.meta.url), "utf8");
    for (const { name, bytes } of godotProject({ png, meta, player })) fs.writeFileSync(path.join(folder, name), bytes);
    fs.writeFileSync(path.join(folder, "play.gd"), PLAY);
    const run = (...args) => spawnSync(godot, ["--headless", "--path", folder, ...args], { encoding: "utf8", timeout: 90000 });
    run("--import", "--quit");
    const played = run("-s", "res://play.gd"), said = `${played.stdout}\n${played.stderr}`;
    assert.doesNotMatch(said, /SCRIPT ERROR|Parse Error/, said);
    const at = Object.fromEntries([...said.matchAll(/^STEP (\S+)\|([^|]+)\|(\S+)/gm)].map((m) => [m[1], { clip: m[2], x: Number(m[3]) }]));
    assert.equal(at.start?.clip, "down idle", said);
    assert.equal(at.walked.clip, "right walk", said);
    assert.ok(at.walked.x > at.start.x + 20, `walked from ${at.start.x} to ${at.walked.x}`);
    assert.equal(at.stopped.clip, "right idle", said);
    assert.equal(at.jumping.clip, "right jump", said);
    assert.equal(at["still-jumping"].clip, "right jump", "a strike waits for the jump to end");
    assert.equal(at.landed.clip, "right idle", said);
    assert.equal(at.striking.clip, "right strike", said);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

const WALK_ABOUT = `extends SceneTree
func _initialize() -> void:
	_run.call_deferred()

func say(what: String, main: Node) -> void:
	print("STEP ", what, "|", main.moves.current_animation, "|", main.hero.position.x, "|", main.hero.position.z)

func key(code: Key, down: bool) -> void:
	var event := InputEventKey.new()
	event.keycode = code
	event.physical_keycode = code
	event.pressed = down
	Input.parse_input_event(event)

func wait(seconds: float) -> void:
	await create_timer(seconds).timeout

func _run() -> void:
	var main: Node = load("res://main.tscn").instantiate()
	root.add_child(main)
	await wait(0.3)
	say("start", main)
	Input.action_press("ui_right")
	await wait(1.0)
	say("walked", main)
	key(KEY_SHIFT, true)
	await wait(1.0)
	say("ran", main)
	key(KEY_SHIFT, false)
	Input.action_release("ui_right")
	await wait(0.3)
	say("stopped", main)
	key(KEY_Z, true)
	key(KEY_Z, false)
	await wait(1.0)
	say("dashed", main)
	key(KEY_SPACE, true)
	key(KEY_SPACE, false)
	await wait(0.3)
	say("jumping", main)
	await wait(1.4)
	say("landed", main)
	quit()
`;

test("in Godot the saved model walks, runs, dashes and jumps on a floor", { skip: noGodot, timeout: 180000 }, async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "comet-scene-"));
  try {
    const M = await loadManifold(), drawn = dress(heroOf("knight"), "blocks"), parts = buildLook(M, drawn, buildParts);
    const model = heroGlb(parts, drawn);
    parts.forEach((p) => p.solid.delete());
    assert.ok(model.speed.walk > 0.5 && model.speed.run > model.speed.walk, JSON.stringify(model.speed));
    for (const { name, bytes } of godotScene(model)) fs.writeFileSync(path.join(folder, name), bytes);
    fs.writeFileSync(path.join(folder, "play.gd"), WALK_ABOUT);
    const run = (...args) => spawnSync(godot, ["--headless", "--path", folder, ...args], { encoding: "utf8", timeout: 90000 });
    run("--import", "--quit");
    const played = run("-s", "res://play.gd"), said = `${played.stdout}\n${played.stderr}`;
    assert.doesNotMatch(said, /SCRIPT ERROR|Parse Error/, said);
    const at = Object.fromEntries([...said.matchAll(/^STEP ([^|\n]+)\|([^|\n]*)\|([^|\n]+)\|([^|\n]+)$/gm)].map((m) => [m[1], { clip: m[2], x: Number(m[3]), z: Number(m[4]) }]));
    assert.equal(at.start?.clip, "idle", said);
    assert.equal(at.walked.clip, "walk", said);
    assert.ok(Math.abs(at.walked.x - at.start.x - model.speed.walk) < 0.4, `walked ${at.walked.x} m in a second at ${model.speed.walk}`);
    assert.equal(at.ran.clip, "run", said);
    assert.ok(at.ran.x - at.walked.x > at.walked.x - at.start.x, "running is faster than walking");
    assert.equal(at.stopped.clip, "idle", said);
    assert.equal(at.dashed.clip, "idle", "a dash ends");
    assert.ok(at.dashed.x - at.stopped.x > 1, `the dash went ${at.dashed.x - at.stopped.x} m, the way the hero looks`);
    assert.equal(at.jumping.clip, "jump", said);
    assert.equal(at.landed.clip, "idle", said);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

const HANDLE = `extends SceneTree
func _initialize() -> void:
	_run.call_deferred()

func key(code: Key, down: bool) -> void:
	var event := InputEventKey.new()
	event.keycode = code
	event.physical_keycode = code
	event.pressed = down
	Input.parse_input_event(event)

func wait(seconds: float) -> void:
	await create_timer(seconds).timeout

func _run() -> void:
	root.size = Vector2i(1152, 648)
	var main: Node = load("res://main.tscn").instantiate()
	root.add_child(main)
	await wait(0.2)
	var at: Vector2 = main.hero.position
	key(KEY_D, true)
	await wait(0.5)
	key(KEY_D, false)
	await wait(0.2)
	print("SAID wasd ", int(main.hero.position.x - at.x))
	at = main.hero.position
	key(KEY_SPACE, true)
	key(KEY_SPACE, false)
	await wait(0.1)
	key(KEY_A, true)
	await wait(0.3)
	key(KEY_A, false)
	print("SAID steer ", int(main.hero.position.x - at.x))
	await wait(1.6)
	# A finger held on an exact slant, wobbling a little either side of it.
	var touch := InputEventMouseButton.new()
	touch.button_index = MOUSE_BUTTON_LEFT
	touch.pressed = true
	touch.position = main.hero.position + Vector2(200, 200)
	main._unhandled_input(touch)
	var turns := 0
	var view: String = main.view
	for i in 90:
		main.finger = main.hero.position + Vector2(200, 200 + (i % 2) * 8 - 4)
		await process_frame
		turns += int(main.view != view)
		view = main.view
	print("SAID turns ", turns)
	print("SAID buttons ", main.find_children("*", "Button", true, false).size())
	quit()
`;

test("in Godot WASD walks, a jump can be steered, a slanted finger does not flicker and there are buttons", { skip: noGodot, timeout: 180000 }, async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "comet-handle-"));
  try {
    const { png, meta } = await sheet(), player = fs.readFileSync(new URL("../sheet_sprite.gd", import.meta.url), "utf8");
    for (const { name, bytes } of godotProject({ png, meta, player })) fs.writeFileSync(path.join(folder, name), bytes);
    fs.writeFileSync(path.join(folder, "handle.gd"), HANDLE);
    const run = (...args) => spawnSync(godot, ["--headless", "--path", folder, ...args], { encoding: "utf8", timeout: 90000 });
    run("--import", "--quit");
    const played = run("-s", "res://handle.gd"), said = `${played.stdout}\n${played.stderr}`;
    assert.doesNotMatch(said, /SCRIPT ERROR|Parse Error/, said);
    const at = Object.fromEntries([...said.matchAll(/^SAID (\S+) (-?\d+)/gm)].map((m) => [m[1], Number(m[2])]));
    assert.ok(at.wasd > 20, said);
    assert.ok(at.steer < -5, said);
    assert.ok(at.turns <= 1, `the hero turned ${at.turns} times\n${said}`);
    assert.equal(at.buttons, 5, said);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
