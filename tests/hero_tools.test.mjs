// make_hero, list_heroes and change_hero: a moving hero from plain words, for a game. node --test tests/hero_tools.test.mjs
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
const MOVES = ["idle", "walk", "run", "jump", "strike", "dash", "hurt", "win"];

function game(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "comet-hero-")));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const project = path.join(dir, "game");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "project.godot"), "config_version=5\n");
  const run = (name, args, ...more) => {
    const got = spawnSync(process.execPath, [path.join(ROOT, "studio.mjs"), name, JSON.stringify(args), "--project", project, "--out", path.join(dir, "out"), ...more], { cwd: dir, encoding: "utf8", timeout: 60000 });
    let text = got.stdout.split("\nPicture: ")[0];
    const rest = text.match(/the rest is in (.+)$/m);
    if (rest) text = fs.readFileSync(rest[1], "utf8");
    return { ok: got.status === 0, text: got.stdout + got.stderr, json: () => JSON.parse(text) };
  };
  return { dir, project, run, file: (rel) => path.join(project, rel) };
}
const glb = (file) => { const b = fs.readFileSync(file); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); };
const paint = (json, name) => json.materials.find((m) => m.name === name)?.pbrMetallicRoughness.baseColorFactor.slice(0, 3).map((c) => +c.toFixed(3));
const RED = [0.462, 0.051, 0.028]; // #b5402f in linear light

test("make_hero: plain words to a moving hero, with what it did not understand", (t) => {
  const { run, dir } = game(t);
  const got = run("make_hero", { words: "a red ninja with a blorp and huge", height: 2 });
  assert.ok(got.ok, got.text);
  const said = got.json();
  assert.deepEqual(said.unknown, ["blorp"]);
  assert.ok(said.understood.includes("ninja") && said.understood.includes("red"), `${said.understood}`);
  assert.deepEqual(said.moves, MOVES);
  assert.ok(said.glbPath.startsWith(path.join(dir, "out")), said.glbPath);
  assert.deepEqual(paint(glb(said.glbPath), "main"), RED);
  assert.equal(said.heightM, 2);
  const tall = glb(said.glbPath).accessors.filter((a) => a.min?.length === 3);
  assert.ok(tall.length > 0 && JSON.parse(fs.readFileSync(said.heroPath)).recipe.name === "ninja_hero");
  assert.match(got.text, /Picture: /);
  assert.deepEqual(said.recipe, JSON.parse(fs.readFileSync(said.heroPath)).recipe, "the recipe goes with it");
  assert.match(said.note, /^Not on this hero: blorp\./, "a word it could not make is said plainly");
  assert.ok(got.text.startsWith('{"note":'), "and said first");
  const all = run("make_hero", { words: "red ninja" });
  assert.equal(all.json().note, undefined, "nothing left out, no note");

  const none = run("make_hero", { words: "blorp zib" });
  assert.ok(!none.ok);
  assert.match(none.text, /blorp, zib/);
  for (const [args, why] of [[{ words: "knight", look: "smooth" }, /blocks, voxels/], [{ words: "knight", for: "unity" }, /godot, remi-adventure, 2d/], [{ words: "knight", height: 900 }, /height/], [{}, /words/]]) {
    const bad = run("make_hero", args);
    assert.ok(!bad.ok, bad.text);
    assert.match(bad.text, why);
  }
});

test("make_hero for Remi adventure writes into the game under its own name only", (t) => {
  const { run, file } = game(t);
  fs.mkdirSync(file("art"));
  fs.writeFileSync(file("art/hero.glb"), "the starter's own hero");
  const taken = run("make_hero", { words: "ninja", for: "remi-adventure", into: "art", as: "hero" });
  assert.ok(!taken.ok && /kept/.test(taken.text), taken.text);

  const got = run("make_hero", { words: "ninja", for: "remi-adventure", into: "art", as: "ninja" });
  assert.ok(got.ok, got.text);
  const said = got.json();
  assert.deepEqual(said.res, ["res://art/ninja.glb", "res://art/ninja_hero.json"]);
  assert.match(said.use, /BODY.*res:\/\/art\/ninja\.glb/);
  assert.equal(said.heightM, 1.6, "Remi's hero is 1.6 m");
  for (const move of ["fall", "land", "flung_down", "sword_3"]) assert.ok(said.moves.includes(move), move);
  assert.ok(glb(file("art/ninja.glb")).nodes.some((n) => n.name === "facing"), "looks to +x");

  const changed = run("change_hero", { into: "art", as: "ninja", colours: { main: "green", sword: "#ff0000" }, swap: { headwear: "wizard" } });
  assert.ok(changed.ok, changed.text);
  assert.ok(changed.json().moves.includes("flung_down"), "it stays a Remi hero");
  const after = JSON.parse(fs.readFileSync(file("art/ninja_hero.json")));
  assert.equal(after.for, "remi-adventure");
  assert.equal(after.recipe.palette.main, "#5c8f3e");
  assert.ok(after.recipe.parts.some((p) => p.name === "hat_top" && p.shape === "cone"), "a wizard's hat");
  assert.equal(after.recipe.parts.find((p) => p.name === "sword").colour, "#ff0000");
});

test("change_hero keeps the height, and can change only the look, game or height", (t) => {
  const { run, file } = game(t);
  assert.ok(run("make_hero", { words: "red ninja", for: "remi-adventure", height: 2, into: "art", as: "ninja" }).ok);
  const change = (more) => {
    const got = run("change_hero", { into: "art", as: "ninja", ...more });
    assert.ok(got.ok, `${JSON.stringify(more)} ${got.text}`);
    return got.json();
  };
  assert.equal(change({ colours: { main: "blue" }, for: "remi-adventure" }).heightM, 2);
  assert.equal(change({ for: "godot" }).heightM, 2, "metres stay metres");
  assert.equal(change({ height: 1.2 }).heightM, 1.2);
  assert.ok(change({ look: "voxels" }).glbPath);
  assert.equal(JSON.parse(fs.readFileSync(file("art/ninja_hero.json"))).look, "voxels");
  const sheet = change({ for: "2d" });
  assert.ok(sheet.pngPath && sheet.cell[1] > 80, "metres do not turn into pixels");
  assert.equal(JSON.parse(fs.readFileSync(file("art/ninja_hero.json"))).height, undefined);
});

test("change_hero from words says what it did not understand", (t) => {
  const { run } = game(t);
  const got = run("change_hero", { words: "red ninja dragon with wings and a bow", colours: { cape: "gold" } });
  assert.ok(got.ok, got.text);
  const said = got.json();
  assert.deepEqual(said.unknown, ["dragon", "wings"]);
  assert.deepEqual(said.notOnThisHero, ["bow"]);
  assert.ok(said.understood.includes("ninja"));
});

test("a word every JavaScript object has is just a word not known", (t) => {
  const { run } = game(t);
  const got = run("make_hero", { words: "constructor ninja" });
  assert.ok(got.ok, got.text);
  assert.deepEqual(got.json().unknown, ["constructor"]);
  const bad = run("change_hero", { words: "knight", colours: { constructor: "red" } });
  assert.ok(!bad.ok && /There is no "constructor" to colour/.test(bad.text), bad.text);
});

test("moves all: more moves in the GLB, kept when the hero is changed, and only for godot", (t) => {
  const { run, dir } = game(t), made = run("make_hero", { words: "ninja", moves: "all", into: "art", as: "nin" });
  assert.ok(made.ok, made.text);
  const said = made.json(), names = glb(said.glbPath.startsWith("res://") ? path.join(dir, "game", said.glbPath.slice(6)) : said.glbPath).animations.map((a) => a.name);
  assert.equal(said.moves.length, 25);
  assert.ok(names.includes("jog-loop") && names.includes("kick"), `${names}`);
  assert.ok(said.metresASecond.sprint > said.metresASecond.stroll, JSON.stringify(said.metresASecond));
  const again = run("change_hero", { colours: { main: "red" }, into: "art", as: "nin" });
  assert.ok(again.ok, again.text);
  assert.equal(again.json().moves.length, 25, "a new colour does not lose the moves");
  assert.equal(run("change_hero", { moves: "usual", into: "art", as: "nin" }).json().moves.length, 8);
  const bad = run("make_hero", { words: "ninja", moves: "all", for: "2d" });
  assert.ok(!bad.ok);
  assert.match(bad.text, /for godot/);
});

test("change_hero says what it can change", (t) => {
  const { run } = game(t);
  const got = run("change_hero", { words: "knight", colours: { cape: "gold" } });
  assert.ok(got.ok, got.text);
  const again = run("change_hero", { recipe: got.json().recipe, swap: { held: "none" } });
  assert.ok(again.ok, again.text);
  assert.ok(!again.json().recipe.parts.some((p) => p.name === "sword"));
  for (const [args, why] of [
    [{ words: "knight", swap: { tail: "wizard" } }, /head, headwear, body, arms, legs, back, held/], [{ words: "knight", swap: { head: "cat" } }, /"cat".*head.*wizard/],
    [{ words: "knight", colours: { tail: "red" } }, /tail.*main/], [{ words: "knight", colours: { main: "plaid" } }, /plaid.*red/],
    [{ words: "knight" }, /swap, colours, look, for or height/], [{ colours: { main: "red" } }, /recipe/], [{ recipe: { name: "x" }, colours: { main: "red" } }, /recipe/],
  ]) {
    const bad = run("change_hero", args);
    assert.ok(!bad.ok, `${JSON.stringify(args)} ${bad.text}`);
    assert.match(bad.text, why);
  }
});

test("list_heroes: the ready ones, the parts that can be swapped, the colours", (t) => {
  const { run } = game(t);
  const got = run("list_heroes", {});
  assert.ok(got.ok, got.text);
  const said = got.json();
  assert.ok(said.heroes.includes("ninja") && said.heroes.length === 9);
  assert.ok(said.parts.headwear.includes("wizard") && said.parts.headwear.includes("none"));
  assert.ok(said.colours.includes("red") && said.things.includes("cape"));
  assert.deepEqual(Object.keys(run("list_heroes", { place: "back" }).json().parts), ["back"]);
  assert.ok(!run("list_heroes", { place: "tail" }).ok);
});

test("make_hero for 2d: every move in one sheet, and Godot loads its frames", { timeout: 120000 }, (t) => {
  const { run, file, project } = game(t);
  const got = run("make_hero", { words: "pirate", for: "2d", into: "art", as: "pirate" });
  assert.ok(got.ok, got.text);
  const said = got.json();
  assert.deepEqual(said.res, ["res://art/pirate.png", "res://art/pirate.json", "res://art/pirate.tres", "res://art/pirate_hero.json"]);
  assert.deepEqual(said.animations, MOVES);
  assert.deepEqual(said.loops, ["idle", "walk", "run"]);
  const meta = JSON.parse(fs.readFileSync(file("art/pirate.json"))), png = fs.readFileSync(file("art/pirate.png"));
  assert.deepEqual(meta.rows.map((r) => r.clip), MOVES);
  assert.ok(meta.rows.every((r) => r.frames <= 12), "a big hero's sheet stays small enough");
  assert.equal(png.readUInt32BE(16), meta.cell[0] * Math.max(...meta.rows.map((r) => r.frames)));
  assert.equal(png.readUInt32BE(20), meta.cell[1] * MOVES.length);
  assert.ok(meta.pivot[1] < meta.cell[1] && meta.pivot[1] > meta.cell[1] / 2, `the feet line ${meta.pivot}`);
  const big = run("make_hero", { words: "knight", for: "2d", look: "voxels", height: 160 });
  assert.ok(big.ok, big.text);
  if (noGodot) return;
  fs.writeFileSync(file("see.gd"), `extends SceneTree
func _init() -> void:
	var frames: SpriteFrames = load("res://art/pirate.tres")
	print("has ", frames.get_animation_names().size(), " ", frames.get_frame_count("walk"), " ", frames.get_animation_loop("idle"), " ", frames.get_animation_loop("jump"))
	quit()
`);
  const godot = (...words) => spawnSync(GODOT, ["--headless", "--path", project, ...words], { encoding: "utf8", timeout: 60000 });
  godot("--import", "--quit");
  assert.match(godot("-s", "res://see.gd").stdout, /has 8 8 true false/);
});

test("a hero put where a Remi hero is stays a Remi hero, and keeps its size", (t) => {
  const { run } = game(t);
  const first = run("make_hero", { words: "knight", for: "remi-adventure", into: "art", as: "buddy" });
  assert.ok(first.ok, first.text);
  const again = run("change_hero", { recipe: first.json().recipe, colours: { cape: "gold" }, into: "art", as: "buddy" });
  assert.ok(again.ok, again.text);
  assert.deepEqual([again.json().for, again.json().look, again.json().heightM], ["remi-adventure", "blocks", 1.6]);
  assert.ok(again.json().moves.includes("flung_down"), "the adventure's moves are still there");
  const plain = run("change_hero", { for: "godot", into: "art", as: "buddy" });
  assert.equal(plain.json().heightM, 1.6, plain.text);
});

test("a colour reaches swapped parts, and a part the hero has not is said", (t) => {
  const { run } = game(t);
  const got = run("change_hero", { words: "knight", swap: { body: "wizard" }, colours: { main: "#ff0000" } });
  assert.ok(got.ok, got.text);
  const palette = got.json().recipe.palette;
  assert.deepEqual(Object.entries(palette).filter(([k]) => k.startsWith("main")).map(([, v]) => v), Object.keys(palette).filter((k) => k.startsWith("main")).map(() => "#ff0000"), JSON.stringify(palette));
  assert.match(run("change_hero", { words: "ninja", colours: { hair: "red" } }).text, /no hair/);
  assert.match(run("make_hero", { words: "ninja with red hair" }).json().note, /hair/);
  assert.match(run("change_hero", { words: "knight", colours: { cape: 5 } }).text, /is not a colour/);
});

test("a 2D hero turns about its feet, whatever it holds", (t) => {
  const { run } = game(t);
  const got = run("make_hero", { words: "archer", for: "2d" });
  assert.ok(got.ok, got.text);
  const { cell, pivot } = got.json();
  assert.equal(pivot[0], cell[0] / 2);
});
