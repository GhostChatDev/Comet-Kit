// The painted fighters, scenes and items: every finished file is whole, as big as the list says, opens in Godot, and the two pages show and save it.
// GODOT=godot NODE_PATH=$(npm root -g) node --test tests/painted_library.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { readGlb } from "../site/smooth-people.js";
import { PAINTED } from "../site/facet/cast-painted.js";
import { CAST } from "../site/facet/cast.js";
import { chromium, withSite } from "./studio_site.mjs";

const site = new URL("../site/", import.meta.url), at = (file) => new URL(file, site);
const read = (file) => { const b = fs.readFileSync(at(file)); return { ...readGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), size: b.length }; };
const { things } = JSON.parse(fs.readFileSync(at("assets/world/index.json"), "utf8"));
const NINE = ["block", "cross", "guard", "hit", "idle", "jab", "kick", "strike", "walk"];

/** Every mesh part is sound: numbers are numbers, normals have length one, no corner that is not there, the pictures are inside. */
function sound({ json, numbers }, name) {
  let triangles = 0; const seen = new Map();
  for (const [i, mesh] of json.meshes.entries()) for (const p of mesh.primitives) {
    const place = numbers(p.attributes.POSITION), normal = numbers(p.attributes.NORMAL), uv = numbers(p.attributes.TEXCOORD_0), index = numbers(p.indices), points = place.length / 3;
    assert.ok([place, normal, uv].every((l) => l.every(Number.isFinite)), `${name}: numbers`); assert.ok(index.every((v) => v < points), `${name}: corners`);
    for (let k = 0; k < normal.length; k += 3) assert.ok(Math.abs(Math.hypot(normal[k], normal[k + 1], normal[k + 2]) - 1) < 0.02, `${name}: a normal`);
    let low = Infinity, high = -Infinity; for (let k = 1; k < place.length; k += 3) { low = Math.min(low, place[k]); high = Math.max(high, place[k]); }
    const own = seen.get(i) || { triangles: 0, low: Infinity, high: -Infinity }; seen.set(i, { triangles: own.triangles + index.length / 3, low: Math.min(own.low, low), high: Math.max(own.high, high) });
    assert.ok(json.images[json.textures[json.materials[p.material].pbrMetallicRoughness.baseColorTexture.index].source].bufferView !== undefined, `${name}: its picture is inside`);
  }
  for (const n of json.nodes) if (n.mesh !== undefined) triangles += seen.get(n.mesh).triangles;
  return { triangles, seen };
}

test("every painted fighter is whole: bones, nine moves, a dressed adult's height, feet on the ground", () => {
  assert.ok(PAINTED.length >= 1); assert.equal(new Set([...PAINTED, ...CAST].map((c) => c.id)).size, PAINTED.length + CAST.length, "no address twice");
  for (const { id, file, picture } of PAINTED) {
    const glb = read(file), { triangles, seen } = sound(glb, id), [body] = seen.values();
    assert.ok(triangles > 8000 && triangles < 45000, `${id}: ${triangles} triangles`); assert.ok(glb.size < 8e6, `${id}: ${glb.size} bytes`);
    assert.deepEqual(glb.json.animations.map((a) => a.name.replace(/-loop$/, "")).sort(), NINE, id); assert.equal(glb.json.skins[0].joints.length, 37, id);
    assert.ok(body.high > 1.6 && body.high < 2.1, `${id}: ${body.high} m high`); assert.ok(Math.abs(body.low) < 0.02, `${id}: lowest at ${body.low}`);
    assert.ok(fs.statSync(at(picture)).size > 1000, `${id}: a little picture`);
  }
});

const LIGHT = PAINTED.filter((p) => p.phone);
test("a phone version is the same fighter with fewer triangles and a smaller file", () => {
  assert.ok(LIGHT.length >= 1);
  for (const { id, file, phone } of LIGHT) {
    const full = read(file), glb = read(phone), { triangles, seen } = sound(glb, `${id} phone`), [body] = seen.values(), [fine] = sound(full, id).seen.values();
    assert.ok(triangles > 8000 && triangles < 14000, `${id} phone: ${triangles} triangles`); assert.ok(glb.size < 2.5e6 && glb.size < full.size / 2, `${id} phone: ${glb.size} bytes`);
    assert.deepEqual(glb.json.animations.map((a) => a.name).sort(), full.json.animations.map((a) => a.name).sort(), `${id} phone: moves`); assert.equal(glb.json.skins[0].joints.length, 37, `${id} phone`);
    assert.ok(Math.abs(body.high - fine.high) < 0.03 && Math.abs(body.low) < 0.02, `${id} phone: from ${body.low} to ${body.high} m`);
  }
});

test("every scene and item is whole, and the list tells the truth about it", () => {
  assert.equal(new Set(things.map((t) => t.id)).size, things.length); assert.ok(things.some((t) => t.group === "scene") && things.some((t) => t.group === "item"));
  for (const t of things) {
    assert.match(t.id, /^[a-z0-9-]+$/); assert.ok(["scene", "item", "hall", "street", "roof", "dock"].includes(t.group), t.id);
    const glb = read(`assets/world/${t.id}.glb`), { triangles, seen } = sound(glb, t.id), scene = t.group === "scene";
    assert.equal(triangles, t.triangles, `${t.id}: triangles`); assert.equal(glb.size, t.bytes, `${t.id}: bytes`);
    assert.ok(triangles < (scene ? 90000 : 3500), `${t.id}: ${triangles} triangles`); assert.ok(glb.size < (scene ? 12e6 : 2e6), `${t.id}: ${glb.size} bytes`);
    assert.ok(fs.statSync(at(`assets/world/${t.id}.webp`)).size > 500, `${t.id}: a little picture`);
    if (scene) { assert.equal(glb.json.nodes.length, t.pieces, `${t.id}: pieces`); assert.equal(t.view.at.length, 3); assert.equal(t.view.stand.length, 3); }
    else if (!t.held && !t.hangs) assert.ok(Math.abs([...seen.values()][0].low) < 0.03, `${t.id} stands on the ground: ${[...seen.values()][0].low}`);
  }
  const files = fs.readdirSync(at("assets/world")).filter((f) => f.endsWith(".glb")).map((f) => f.slice(0, -4)).sort();
  assert.deepEqual(files, things.map((t) => t.id).sort(), "no file is forgotten");
});

const GODOT = process.env.GODOT || "godot", noGodot = spawnSync(GODOT, ["--version"]).status !== 0 && "no Godot here";
test("they all open in Godot, and the fighters move", { skip: noGodot, timeout: 300000 }, (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-painted-")); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ["people", "world"]) fs.mkdirSync(path.join(dir, d));
  fs.writeFileSync(path.join(dir, "project.godot"), 'config_version=5\n\n[application]\nconfig/name="Painted"\n');
  fs.copyFileSync(new URL("./painted_check.gd", import.meta.url), path.join(dir, "check.gd"));
  for (const p of PAINTED) fs.copyFileSync(at(p.file), path.join(dir, "people", `${p.id}.glb`));
  for (const p of LIGHT) fs.copyFileSync(at(p.phone), path.join(dir, "people", `${p.id}-phone.glb`));
  for (const w of things) fs.copyFileSync(at(`assets/world/${w.id}.glb`), path.join(dir, "world", `${w.id}.glb`));
  const run = (...args) => spawnSync(GODOT, ["--headless", "--path", dir, ...args], { encoding: "utf8", timeout: 240000 });
  run("--import", "--quit"); const out = run("--script", "res://check.gd"), said = `${out.stdout}${out.stderr}`;
  assert.match(said, new RegExp(`PAINTED: PASS, ${PAINTED.length + LIGHT.length} people, ${things.length} things`), said); assert.equal(out.status, 0, said);
});

test("the two pages show them on a phone and save the very files, the lighter one too", { skip: !chromium && "no Playwright here", timeout: 180000 }, () => withSite(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), bad = []; page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error") bad.push(m.text()); });
  const says = (start) => page.waitForFunction((s) => document.getElementById("said").textContent.startsWith(s), start, { timeout: 60000 });
  const narrow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing sticks out at the side");
  const saved = async (file, button = "#save") => { const [got] = await Promise.all([page.waitForEvent("download"), page.click(button)]); assert.ok(fs.readFileSync(await got.path()).equals(fs.readFileSync(at(file))), file); };
  const who = PAINTED[0]; await page.goto(url(`library.html#${who.id}`)); await says(`${who.name}: `); await narrow();
  for (const move of NINE) { await page.click(`[data-move="${move}"]`); assert.equal(await page.getAttribute(`[data-move="${move}"]`, "aria-pressed"), "true"); }
  await saved(who.file);
  for (const p of PAINTED) { // the button for the lighter file is there only for those who have one
    await page.click(`.card-one[data-id="${p.id}"]`); await says(`${p.name}: `); await narrow();
    assert.equal(await page.isVisible("#save-phone"), Boolean(p.phone), p.id);
    if (p.phone) { await saved(p.phone, "#save-phone"); await says(`Saved ${p.id}-phone.glb: `); await narrow(); }
  }
  await Promise.all([page.waitForURL(/world\.html/), page.click("#to-world")]);
  const scene = things.find((t) => t.group === "scene"), item = things.find((t) => t.group === "item"); await says(`${scene.name}: `); await narrow();
  const shot = async () => { await page.waitForTimeout(400); return (await page.locator("#view").screenshot()).toString("base64"); };
  const empty = await shot(); await page.click("#fighter"); await page.waitForTimeout(1500); assert.notEqual(await shot(), empty, "the fighter stands in the scene");
  await page.click("#light"); await page.click(`[data-id="${item.id}"]`); await says(`${item.name}: `); assert.ok(await page.isHidden("#fighter")); await saved(`assets/world/${item.id}.glb`);
  assert.deepEqual(bad, []);
}));
