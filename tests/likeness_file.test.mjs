// The wanderer's file: under 3 MB, the same every time, and opened by the real Godot 4 and by three.js with bones, moves and picture.
// Needs Playwright; the Godot part needs godot on the path (or GODOT), the three.js part THREE, a folder of the npm package three. Without them it says so.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const need = createRequire(import.meta.url); let chromium = null;
try { ({ chromium } = need("playwright")); } catch { /* not installed */ }
const form = JSON.parse(fs.readFileSync(new URL("../likeness/figures/wanderer.json", import.meta.url), "utf8")), BONES = 37 + 9 * 3 + 3 * 3 + 2 * 3, NAMES = ["stand", "walk", "strike", "hit"];
const godot = process.env.GODOT || "godot", three = process.env.THREE || "";
let made = null, again = null, seen = null;

test.before(async () => {
  if (!chromium) return;
  const { openPage } = need("../tools/likeness.cjs"), { fileIn } = need("../tools/likeness_file.cjs"), browser = await chromium.launch();
  try {
    const page = await openPage(browser); made = await fileIn(page, form); again = await fileIn(page, form);
    if (!three) return;
    await page.route("https://three.test/**", (route) => { const u = new URL(route.request().url()).pathname; if (u === "/him.glb") return route.fulfill({ contentType: "model/gltf-binary", body: made.glb }); if (/\.js$/.test(u)) return route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(three, u)) }); return route.fulfill({ contentType: "text/html", body: '<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>' }); });
    await page.goto("https://three.test/");
    seen = await page.evaluate(async () => {
      const T = await import("three"), { GLTFLoader } = await import("/examples/jsm/loaders/GLTFLoader.js"), { scene, animations } = await new GLTFLoader().loadAsync("/him.glb"), mixer = new T.AnimationMixer(scene); let skin = null;
      scene.traverse((o) => { if (o.isSkinnedMesh) skin = o; });
      const foot = skin.skeleton.bones.find((b) => b.name === "foot_l"), at = (t) => { mixer.setTime(t); scene.updateMatrixWorld(true); return foot.getWorldPosition(new T.Vector3()); }, walk = animations.find((a) => a.name.startsWith("walk")); mixer.clipAction(walk).play();
      return { bones: skin.skeleton.bones.length, moves: animations.map((a) => a.name.replace("-loop", "")), step: at(0.02).distanceTo(at(0.5)), picture: skin.material.map?.image.width || 0 };
    });
  } finally { await browser.close(); }
});

test("one small file, the same every time", { skip: chromium ? false : "no playwright here" }, () => {
  const { glb } = made, long = glb.readUInt32LE(12), json = JSON.parse(glb.subarray(20, 20 + long).toString());
  assert.ok(glb.length < 3e6, `${glb.length} bytes`); assert.ok(glb.equals(again.glb), "the same form gives the same file");
  assert.equal(json.skins[0].joints.length, BONES); assert.deepEqual(json.animations.map((a) => a.name.replace("-loop", "")), NAMES);
  assert.equal(json.images.length, 1); assert.equal(json.meshes[0].primitives.length, 1, "one thing to draw");
});

test("Godot opens him with bones, moves and picture", { skip: !chromium ? "no playwright here" : spawnSync(godot, ["--version"]).status === 0 ? false : "no godot here" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "likeness-"));
  try {
    fs.writeFileSync(path.join(dir, "project.godot"), 'config_version=5\n\n[application]\nconfig/name="Likeness"\n'); fs.writeFileSync(path.join(dir, "him.glb"), made.glb); fs.copyFileSync(new URL("likeness_check.gd", import.meta.url), path.join(dir, "check.gd"));
    const first = spawnSync(godot, ["--headless", "--path", dir, "--import"], { encoding: "utf8", timeout: 100000 }); assert.equal(first.status, 0, first.stderr); assert.ok(!/ERROR/.test(first.stderr), first.stderr);
    const ran = spawnSync(godot, ["--headless", "--path", dir, "--script", "res://check.gd"], { encoding: "utf8", timeout: 60000 }), line = /RESULT (.*)/.exec(ran.stdout); assert.ok(line, ran.stdout + ran.stderr);
    const got = JSON.parse(line[1]); console.log("godot", line[1]);
    assert.equal(got.bones, BONES); assert.equal(got.triangles, made.triangles); for (const m of NAMES) assert.ok(got.moves.includes(m), m);
    assert.deepEqual(got.loops, ["stand", "walk"]); assert.ok(got.step > 0.25, "the foot walks"); assert.ok(got.hem > 0.05, `the coat swings ${got.hem}`); assert.ok(got.picture);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("three.js opens him with bones, moves and picture", { skip: !chromium ? "no playwright here" : three ? false : "no THREE here" }, () => {
  console.log("three", JSON.stringify(seen)); assert.equal(seen.bones, BONES); assert.deepEqual(seen.moves, NAMES); assert.ok(seen.step > 0.25); assert.ok(seen.picture >= 1024);
});
