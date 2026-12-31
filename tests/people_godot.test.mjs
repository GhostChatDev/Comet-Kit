// The saved person opened by the real Godot 4: bones, sliders, moods and moves are all there.
// Needs godot on the path (or GODOT); without it this one test says that it was skipped.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { readKit, LIVE, MOODS } from "../site/person-kit.js";
import { MOVES } from "../site/person-moves.js";
import { personGlb } from "../site/person-glb.js";

const godot = process.env.GODOT || "godot", here = spawnSync(godot, ["--version"]).status === 0;

test("Godot opens the saved person with bones, sliders, moods and moves", { skip: here ? false : "no godot here" }, async () => {
  const site = new URL("../site/", import.meta.url), b = fs.readFileSync(new URL("assets/people/kit.glb", site)), kit = readKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const { glb, triangles } = await personGlb(kit, { sliders: { shape: -0.5 } }, async (f) => new Uint8Array(fs.readFileSync(new URL(f, site))));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "person-"));
  try {
    fs.writeFileSync(path.join(dir, "project.godot"), 'config_version=5\n\n[application]\nconfig/name="Person"\n');
    fs.writeFileSync(path.join(dir, "person.glb"), glb);
    fs.copyFileSync(new URL("people_check.gd", import.meta.url), path.join(dir, "check.gd"));
    const made = spawnSync(godot, ["--headless", "--path", dir, "--import"], { encoding: "utf8", timeout: 100000 });
    assert.equal(made.status, 0, made.stderr);
    assert.ok(!/ERROR/.test(made.stderr), made.stderr);
    const ran = spawnSync(godot, ["--headless", "--path", dir, "--script", "res://check.gd"], { encoding: "utf8", timeout: 60000 }), line = /RESULT (.*)/.exec(ran.stdout);
    assert.ok(line, ran.stdout + ran.stderr);
    const got = JSON.parse(line[1]);
    console.log(got);
    assert.equal(got.bones, kit.bones.length);
    assert.equal(got.triangles, triangles);
    for (const m of MOVES) assert.ok(got.moves.includes(m), m);
    for (const s of [...LIVE, ...MOODS.slice(1), "blink"]) assert.ok(got.shapes.includes(s), s);
    assert.ok(got.step > 0.25, "the foot walks"); assert.ok(got.blink > 0.9, "the eyes close");
    assert.ok(got.loops, "walk goes round, strike does not");
    assert.ok(got.pictures >= 9);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
