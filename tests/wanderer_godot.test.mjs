// The wanderer's finished file opened by the real Godot 4: bones, moves, the swinging coat and the picture are all there.
// Needs godot on the path (or GODOT); without it this one test says that it was skipped.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const godot = process.env.GODOT || "godot", here = spawnSync(godot, ["--version"]).status === 0;

test("Godot opens him with bones, moves and picture", { skip: here ? false : "no godot here" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wanderer-"));
  try {
    fs.writeFileSync(path.join(dir, "project.godot"), 'config_version=5\n\n[application]\nconfig/name="Wanderer"\n');
    fs.copyFileSync(new URL("../site/assets/likeness/wanderer.glb", import.meta.url), path.join(dir, "him.glb"));
    fs.copyFileSync(new URL("wanderer_check.gd", import.meta.url), path.join(dir, "check.gd"));
    const first = spawnSync(godot, ["--headless", "--path", dir, "--import"], { encoding: "utf8", timeout: 100000 });
    assert.equal(first.status, 0, first.stderr); assert.ok(!/ERROR/.test(first.stderr), first.stderr);
    const ran = spawnSync(godot, ["--headless", "--path", dir, "--script", "res://check.gd"], { encoding: "utf8", timeout: 60000 }), line = /RESULT (.*)/.exec(ran.stdout);
    assert.ok(line, ran.stdout + ran.stderr);
    const got = JSON.parse(line[1]);
    assert.equal(got.bones, 79); assert.equal(got.triangles, 9747);
    for (const m of ["stand", "walk", "strike", "hit"]) assert.ok(got.moves.includes(m), m);
    assert.deepEqual(got.loops, ["stand", "walk"]);
    assert.ok(got.step > 0.25, "the foot walks"); assert.ok(got.hem > 0.05, `the coat swings ${got.hem}`); assert.ok(got.picture);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
