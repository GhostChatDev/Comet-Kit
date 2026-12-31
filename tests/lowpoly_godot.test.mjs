// A low-poly person opened by the real Godot 4: bones, moves and size are all there.
// Needs godot on the path (or GODOT); without it this one test says that it was skipped.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { byName } from "../site/lowpoly/library.mjs";
import { build } from "../site/lowpoly/make.mjs";
import { personGlb } from "../site/lowpoly/glb.mjs";

const godot = process.env.GODOT || "godot", here = spawnSync(godot, ["--version"]).status === 0;

test("Godot opens a low-poly person with bones and moves that go round", { skip: here ? false : "no godot here" }, async () => {
  const made = await personGlb(build(byName("old_sage")));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lowpoly-"));
  try {
    fs.writeFileSync(path.join(dir, "project.godot"), 'config_version=5\n\n[application]\nconfig/name="Person"\n');
    fs.writeFileSync(path.join(dir, "person.glb"), made.glb);
    fs.copyFileSync(new URL("lowpoly_check.gd", import.meta.url), path.join(dir, "check.gd"));
    const imported = spawnSync(godot, ["--headless", "--path", dir, "--import"], { encoding: "utf8", timeout: 100000 });
    assert.equal(imported.status, 0, imported.stderr);
    assert.ok(!/ERROR/.test(imported.stderr), imported.stderr);
    const ran = spawnSync(godot, ["--headless", "--path", dir, "--script", "res://check.gd"], { encoding: "utf8", timeout: 60000 }), line = /RESULT (.*)/.exec(ran.stdout);
    assert.ok(line, ran.stdout + ran.stderr);
    const got = JSON.parse(line[1]);
    assert.equal(got.bones, made.bones);
    assert.equal(got.triangles, made.triangles);
    for (const m of made.moves) assert.ok(got.moves.includes(m), `${m} in ${got.moves}`);
    assert.ok(got.loops, "walk goes round, strike does not");
    assert.ok(got.height > 1.6 && got.height < 2.3, `height ${got.height}`);
    assert.ok(got.step > 0.15, `the boot walks: ${got.step}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
