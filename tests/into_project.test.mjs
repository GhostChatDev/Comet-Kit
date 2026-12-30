// --project FOLDER: make_* tools write into the game's Godot project ("into" and "as"), and change_part on pixel art.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GODOT = process.env.GODOT || (spawnSync("godot", ["--version"]).status === 0 ? "godot" : "");

const frog = {
  kind: "pixel", name: "green_frog", size: [8, 8], palette: { green: "#4f9a4a", dark: "#26262b" },
  parts: [
    { name: "body", shape: "ellipse", at: [1, 2], size: [6, 5], colour: "green" },
    { name: "eyes", shape: "pixels", at: [2, 3], rows: ["x..x"], key: { x: "dark" } },
  ],
  clips: { walk: { frames: 2, fps: 6, move: { "body, eyes": [[0, 0], [0, -1]] } }, jump: { frames: 2, fps: 4, move: { body: [[0, 0], [0, -1]] } } },
};
const coin = { kind: "coin", seed: 3 };
const gem = { name: "gem", size: [8, 8, 8], palette: { blue: "#3f6fa8" }, parts: [{ name: "gem", shape: "sphere", at: [1, 1, 1], size: [6, 6, 6], colour: "blue" }] };

function game(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "comet-game-")));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const project = path.join(dir, "game");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "project.godot"), 'config_version=5\n\n[application]\nconfig/name="t"\n');
  const run = (name, args, ...more) => {
    const got = spawnSync(process.execPath, [path.join(ROOT, "studio.mjs"), name, JSON.stringify(args), "--project", project, "--out", path.join(dir, "out"), ...more], { cwd: dir, encoding: "utf8", timeout: 60000 });
    return { ok: got.status === 0, text: got.stdout + got.stderr, json: () => JSON.parse(got.stdout.split("\nPicture: ")[0]) };
  };
  return { dir, project, run, file: (rel) => path.join(project, rel) };
}

test("make_* writes the exact name into the project and names the res:// path", (t) => {
  const { run, file, dir } = game(t);
  const sound = run("make_sound", { recipe: coin, into: "sound", as: "pickup" });
  assert.ok(sound.ok, sound.text);
  assert.equal(sound.json().wavPath, file("sound/pickup.wav"));
  assert.deepEqual(sound.json().res, ["res://sound/pickup.wav"]);
  assert.equal(fs.readFileSync(file("sound/pickup.wav")).toString("ascii", 0, 4), "RIFF");
  assert.ok(fs.existsSync(file(".comet-kit/.gdignore")));

  const sheet = run("make_pixel", { recipe: frog, into: "art/foes", as: "frog" });
  assert.ok(sheet.ok, sheet.text);
  assert.deepEqual(sheet.json().res, ["res://art/foes/frog.png", "res://art/foes/frog.json", "res://art/foes/frog.tres"]);
  assert.match(sheet.json().filter, /Nearest/);
  const tres = fs.readFileSync(file("art/foes/frog.tres"), "utf8");
  assert.match(tres, /type="SpriteFrames"/);
  assert.match(tres, /path="res:\/\/art\/foes\/frog\.png"/);
  assert.match(tres, /"loop": true,\n"name": &"walk",\n"speed": 6\.0/);
  assert.match(tres, /"loop": false,\n"name": &"jump",\n"speed": 4\.0/);
  assert.ok(!fs.existsSync(path.join(dir, "out", "frog.png")), "not written twice");

  const model = run("make_3d", { recipe: gem, into: "art", as: "gem" });
  assert.ok(model.ok, model.text);
  assert.ok(fs.existsSync(file("art/gem.glb")));
  assert.ok(!fs.existsSync(file("art/gem-preview.png")), "the preview stays out of the game");
  assert.ok(model.json().previewPngPath.startsWith(path.join(dir, "out")));

  const strip = run("make_sprite", { recipe: gem, into: "art", as: "gem_turn" });
  assert.ok(strip.ok, strip.text);
  assert.equal(strip.json().pngPath, file("art/gem_turn.png"));
  assert.equal(JSON.parse(fs.readFileSync(file("art/gem_turn.json"), "utf8")).light, "gem_turn_light.png");
  assert.match(fs.readFileSync(file("art/gem_turn.tres"), "utf8"), /res:\/\/art\/gem_turn_views\.png[\s\S]*&"down"[\s\S]*&"right"/);

  const sheet3d = run("make_sheet", { recipe: gem, into: "art", as: "gem_sheet", directions: 4 });
  assert.ok(sheet3d.ok, sheet3d.text);
  assert.ok(fs.existsSync(file("art/gem_sheet.tres")));

  const part = run("make_part", { recipe: { kind: "part", name: "spacer", parts: [{ name: "ring", shape: "tube", d: 12, inner: 5.5, h: 8 }] }, into: "art", as: "spacer" });
  assert.ok(part.ok, part.text);
  assert.deepEqual(part.json().res, ["res://art/spacer.step", "res://art/spacer.stl", "res://art/spacer.glb"]);
  const pack = run("make_pack", { recipes: [coin], into: "packs", as: "start" });
  assert.ok(pack.ok, pack.text);
  assert.deepEqual(pack.json().res, ["res://packs/start.zip"]);
});

test("a remake replaces only what Comet Kit itself wrote; a person's or a changed file is kept", (t) => {
  const { run, file } = game(t);
  const make = (seed, as = "pickup") => run("make_sound", { recipe: { kind: "coin", seed }, into: "sound", as });
  assert.ok(make(1).ok);
  const first = fs.readFileSync(file("sound/pickup.wav"));
  const again = make(9);
  assert.ok(again.ok, again.text);
  assert.notDeepEqual(fs.readFileSync(file("sound/pickup.wav")), first);
  assert.deepEqual(fs.readdirSync(file("sound")), ["pickup.wav"]);

  fs.writeFileSync(file("sound/pickup.wav"), "changed by a person");
  const changed = make(2);
  assert.ok(!changed.ok);
  assert.match(changed.text, /^res:\/\/sound\/pickup\.wav.*kept/);
  assert.equal(fs.readFileSync(file("sound/pickup.wav"), "utf8"), "changed by a person");

  // One kept file keeps the whole set: no half remake.
  fs.mkdirSync(file("art"));
  fs.writeFileSync(file("art/frog.json"), "{}");
  const own = run("make_pixel", { recipe: frog, into: "art", as: "frog" });
  assert.ok(!own.ok);
  assert.match(own.text, /res:\/\/art\/frog\.json.*kept/);
  assert.deepEqual(fs.readdirSync(file("art")), ["frog.json"]);
});

test("nothing leaves the project", (t) => {
  const { run, dir, file, project } = game(t);
  const elsewhere = path.join(dir, "elsewhere");
  fs.mkdirSync(elsewhere);
  fs.symlinkSync(elsewhere, file("linked"));
  fs.symlinkSync(path.join(dir, "gone"), file("dangling"));
  for (const [into, as] of [["..", "x"], ["art/../..", "x"], [elsewhere, "x"], ["linked", "x"], ["linked/deeper", "x"], ["dangling", "x"], [".godot", "x"], ["a\\b", "x"], ["", "x"], ["art", "../x"], ["art", "x.y"], ["art", "x-preview"]]) {
    const got = run("make_sound", { recipe: coin, into, as });
    assert.ok(!got.ok, `${into} ${as}: ${got.text}`);
    assert.equal(got.text.trim().split("\n").length, 1, got.text);
    assert.match(got.text, /"into"|"as"|link out/, got.text);
  }
  fs.mkdirSync(file("sound"));
  fs.writeFileSync(path.join(elsewhere, "target.wav"), "mine");
  fs.symlinkSync(path.join(elsewhere, "target.wav"), file("sound/x.wav"));
  assert.ok(!run("make_sound", { recipe: coin, into: "sound", as: "x" }).ok, "a link is never written through");
  assert.equal(fs.readFileSync(path.join(elsewhere, "target.wav"), "utf8"), "mine");
  fs.rmSync(file(".comet-kit"), { recursive: true, force: true });
  fs.symlinkSync(elsewhere, file(".comet-kit"));
  assert.ok(!run("make_sound", { recipe: coin, into: "sound", as: "y" }).ok, "the record may not be a link either");
  assert.deepEqual(fs.readdirSync(elsewhere), ["target.wav"]);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["elsewhere", "game"].concat(fs.existsSync(path.join(dir, "out")) ? ["out"] : []).sort());
  assert.ok(fs.existsSync(path.join(project, "project.godot")));
});

test("into needs a project, a Godot one, and both words", (t) => {
  const { run, dir, project } = game(t);
  assert.match(run("make_sound", { recipe: coin, into: "sound" }).text, /"into".*"as"/);
  fs.rmSync(path.join(project, "project.godot"));
  assert.match(run("make_sound", { recipe: coin, into: "sound", as: "a" }).text, /no Godot project/);
  const none = spawnSync(process.execPath, [path.join(ROOT, "studio.mjs"), "make_sound", JSON.stringify({ recipe: coin, into: "s", as: "a" })], { cwd: dir, encoding: "utf8" });
  assert.equal(none.status, 1);
  assert.match(none.stdout, /--project/);
});

test("the MCP server takes --project too", (t) => {
  const { project, file, dir } = game(t);
  const call = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "make_sound", arguments: { recipe: coin, into: "sound", as: "hit" } } };
  // The server answers from a worker; stdin stays open until it has.
  const got = spawnSync("sh", ["-c", `(cat; sleep 4) | "$0" "$1" --out "$2" --project "$3"`, process.execPath, path.join(ROOT, "mcp", "server.mjs"), path.join(dir, "out"), project], { input: `${JSON.stringify(call)}\n`, encoding: "utf8", timeout: 30000 });
  assert.match(got.stdout, /res:\/\/sound\/hit\.wav/, got.stdout + got.stderr);
  assert.ok(fs.existsSync(file("sound/hit.wav")));
});

test("change_part recolours and resizes a pixel part by the pixel rules", (t) => {
  const { run } = game(t);
  const red = run("change_part", { recipe: frog, part: "body", changes: { colour: "dark" } });
  assert.ok(red.ok, red.text);
  const made = JSON.parse(red.text);
  assert.equal(made.parts[0].colour, "dark");
  assert.deepEqual(made.parts[1], frog.parts[1]);
  assert.deepEqual(made.clips, frog.clips);
  const small = JSON.parse(run("change_part", { recipe: frog, part: "body", changes: { size: [4, 3] } }).text);
  assert.deepEqual(small.parts[0].at, [2, 4], "centred on its foot");
  assert.match(run("change_part", { recipe: frog, part: "tail", changes: { colour: "dark" } }).text, /there is no part "tail".*body, eyes/i);
  assert.ok(!run("change_part", { recipe: frog, part: "body", changes: { colour: "nothing" } }).ok);
});

test("Godot loads the .tres and plays walk", { skip: !GODOT }, (t) => {
  const { run, project } = game(t);
  assert.ok(run("make_pixel", { recipe: frog, into: "art", as: "frog" }).ok);
  fs.writeFileSync(path.join(project, "check.gd"), `extends SceneTree
func _init() -> void:
	var sprite := AnimatedSprite2D.new()
	sprite.sprite_frames = load("res://art/frog.tres")
	root.add_child(sprite)
	sprite.play("walk")
	var f: SpriteFrames = sprite.sprite_frames
	print("CHECK ", f.get_animation_names(), " ", sprite.is_playing(), " ", f.get_animation_loop("walk"), " ", f.get_animation_loop("jump"), " ", f.get_animation_speed("walk"), " ", f.get_frame_texture("walk", 1).get_size())
	quit()
`);
  spawnSync(GODOT, ["--headless", "--path", project, "--import"], { encoding: "utf8", timeout: 60000 });
  const got = spawnSync(GODOT, ["--headless", "--path", project, "--script", "res://check.gd"], { encoding: "utf8", timeout: 60000 });
  assert.match(got.stdout, /CHECK \["jump", "walk"\] true true false 6(\.0)? \(8(\.0)?, 8(\.0)?\)/, got.stdout + got.stderr);
  assert.doesNotMatch(got.stderr, /ERROR/);
});
