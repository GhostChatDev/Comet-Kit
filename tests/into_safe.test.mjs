// The game's files stay usable when a call is stopped, two calls meet, or a name is odd.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STUDIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "studio.mjs");
const coin = { kind: "coin", seed: 3 };
const square = (size) => ({ kind: "pixel", name: "frog", size: [size, size], parts: [{ name: "a", shape: "rect", at: [1, 1], size: [4, 4], colour: "#4f9a4a" }] });

function game(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "comet-safe-")));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const project = path.join(dir, "game");
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, "project.godot"), "config_version=5\n");
  const words = (name, args) => [STUDIO, name, JSON.stringify(args), "--project", project, "--out", path.join(dir, "out")];
  // `hook` is code that runs after each rename, so a test can stop or slow a call at one exact step.
  const env = (hook) => {
    if (!hook) return process.env;
    const file = path.join(dir, "hook.mjs");
    fs.writeFileSync(file, `import fs from "node:fs"; import { syncBuiltinESMExports } from "node:module";
const real = fs.renameSync; fs.renameSync = (from, to) => { real(from, to); ${hook} }; syncBuiltinESMExports();\n`);
    return { ...process.env, NODE_OPTIONS: `--import ${file}` };
  };
  return {
    file: (rel) => path.join(project, rel),
    run: (name, args, hook) => spawnSync(process.execPath, words(name, args), { cwd: dir, env: env(hook), encoding: "utf8", timeout: 60000 }),
    start: (name, args, hook) => spawn(process.execPath, words(name, args), { cwd: dir, env: env(hook), stdio: "ignore" }),
  };
}

test("a call stopped right after a file was written can be run again", (t) => {
  const { run, file } = game(t);
  const make = (seed, hook) => run("make_sound", { recipe: { kind: "coin", seed }, into: "art", as: "hop" }, hook);
  const kill = 'if (to.endsWith("hop.wav")) process.kill(process.pid, "SIGKILL");';
  for (const seed of [1, 2]) { // a new file, then a remake
    assert.notEqual(make(seed, kill).status, 0);
    assert.ok(fs.existsSync(file("art/hop.wav")));
    const again = make(seed + 10);
    assert.equal(again.status, 0, again.stdout);
  }
  fs.writeFileSync(file("art/hop.wav"), "changed by a person");
  assert.match(make(3).stdout, /kept/);
});

test("two calls with the same name leave one call's whole set", async (t) => {
  const { run, start, file } = game(t);
  const args = (size) => ({ recipe: square(size), into: "art", as: "frog" });
  // The first call stops for 2 seconds between its picture and its JSON; the second runs then.
  const slow = start("make_pixel", args(8), 'if (to.endsWith("frog.png")) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000);');
  const ended = new Promise((done) => slow.on("exit", done));
  while (!fs.existsSync(file("art/frog.png"))) await new Promise((done) => setTimeout(done, 20));
  const second = run("make_pixel", args(9));
  assert.equal(second.status, 0, second.stdout);
  assert.equal(await ended, 0);
  const width = fs.readFileSync(file("art/frog.png")).readUInt32BE(16);
  assert.equal(JSON.parse(fs.readFileSync(file("art/frog.json"), "utf8")).cell[0], width);
});

test("a very deep folder still gets its record", (t) => {
  const { run, file } = game(t);
  const into = Array(3).fill("a".repeat(100)).join("/");
  const make = () => run("make_sound", { recipe: coin, into, as: "hop" });
  for (const got of [make(), make()]) assert.equal(got.status, 0, got.stdout);
  assert.ok(fs.existsSync(file(`${into}/hop.wav`)));
});

test("odd names are refused with the reason", (t) => {
  const { run } = game(t);
  const refused = (into, as, pattern) => {
    const got = run("make_sound", { recipe: coin, into, as });
    assert.equal(got.status, 1, `${into} ${as}: ${got.stdout}`);
    assert.match(got.stdout, pattern);
  };
  refused("art", "лягушка", /"as".*English letters/);
  refused("zvuk-é", "hop", /"into".*English letters/);
  refused("art ", "hop", /"into".*end in a space/);
  refused("art /x", "hop", /"into".*end in a space/);
  for (const name of ["con", "NUL", "com1", "lpt9"]) refused("art", name, /Windows/);
  refused("art/aux", "hop", /Windows/);
  refused("con.old", "hop", /Windows/);
  assert.equal(run("make_sound", { recipe: coin, into: "my art/console", as: "icon" }).status, 0);
});

test("the answer names which animations loop", (t) => {
  const { run } = game(t);
  const sheet = { ...square(8), clips: { walk: { frames: 2, fps: 6, move: { a: [[0, 0], [0, 1]] } }, spin: { frames: 2, fps: 6, move: { a: [[0, 0], [1, 0]] } } } };
  const got = run("make_pixel", { recipe: sheet, into: "art", as: "frog" });
  assert.equal(got.status, 0, got.stdout);
  assert.deepEqual(JSON.parse(got.stdout.split("\nPicture: ")[0]).loops, ["walk"]);
});
