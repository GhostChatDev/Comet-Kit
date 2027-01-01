// Everybody in the low poly library, and one person of every build with a sword in the hand, in Godot itself.
// GODOT=godot node --test tests/person_godot.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { CAST } from "../site/facet/cast.js";
import { BODY, BUILD } from "../site/facet/person-words.js";
import { makePerson } from "../site/facet/person-make.js";
import { build, fileOf } from "../site/facet/hero.js";

const GODOT = process.env.GODOT || "godot";
const noGodot = spawnSync(GODOT, ["--version"]).status !== 0 && "no Godot here";
test("they open, stand, walk and strike in Godot", { skip: noGodot, timeout: 180000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-people-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "people"));
  fs.writeFileSync(path.join(dir, "project.godot"), 'config_version=5\n\n[application]\nconfig/name="People"\n');
  fs.copyFileSync(new URL("./low_poly_check.gd", import.meta.url), path.join(dir, "check.gd"));
  const all = Object.fromEntries(CAST.map((c) => [c.id, c.make()]));
  for (const body of Object.keys(BODY)) for (const how of Object.keys(BUILD)) all[`${body}_${how}`] = makePerson({ kind: "person", body, build: how, right: { style: "sword" } }).person;
  for (const [name, person] of Object.entries(all)) fs.writeFileSync(path.join(dir, "people", `${name}.glb`), await fileOf(build(person), name));
  const run = (...args) => spawnSync(GODOT, ["--headless", "--path", dir, ...args], { encoding: "utf8", timeout: 120000 });
  run("--import", "--quit");
  const out = run("--script", "res://check.gd"), said = `${out.stdout}${out.stderr}`;
  assert.match(said, new RegExp(`LOW POLY: PASS, ${Object.keys(all).length} people`), said);
  assert.equal(out.status, 0, said);
});
