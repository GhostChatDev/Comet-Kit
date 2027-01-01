// The smooth look of the character library: every person has a file that is whole and small enough for a phone, and the page shows, moves and saves them.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CAST as ALL } from "../site/facet/cast.js";
import { chromium } from "./studio_site.mjs";

// The three made from a recipe are low poly only; the page says so.
const CAST = ALL.filter((c) => !c.recipe);
const folder = new URL("../site/assets/smooth-people/", import.meta.url), skip = chromium ? false : "no playwright here";
const KIND = { 5121: [Uint8Array, 1], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function open(id) {
  const glb = fs.readFileSync(new URL(`${id}.glb`, folder)), data = new Uint8Array(glb).buffer, long = glb.readUInt32LE(12), json = JSON.parse(glb.toString("utf8", 20, 20 + long));
  const list = (n) => { const a = json.accessors[n], v = json.bufferViews[a.bufferView], [Kind, size] = KIND[a.componentType], at = 28 + long + v.byteOffset; assert.equal(at % size, 0, "numbers start where they may"); return new Kind(data, at, a.count * WIDE[a.type]); };
  return { glb, json, list };
}

/** The page straight from site/: nothing is built, so the tests beside this one keep their built site. */
async function withPage(run) {
  const site = fileURLToPath(new URL("../site/", import.meta.url)), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png" };
  const server = http.createServer((ask, answer) => {
    const file = path.join(site, decodeURIComponent(new URL(ask.url, "http://x").pathname));
    if (!file.startsWith(site) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return answer.writeHead(404).end();
    answer.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch();
  try { await run(browser, (name) => `http://127.0.0.1:${server.address().port}/${name}`); } finally { await browser.close(); server.close(); }
}

test("one file and one picture for everybody in the library, and nothing else", () => {
  assert.deepEqual(fs.readdirSync(folder).sort(), CAST.flatMap(({ id }) => [`${id}.glb`, `${id}.webp`]).sort());
});

for (const { id, name } of CAST) test(`${id}, smooth, is whole and light`, () => {
  const { glb, json, list } = open(id), [part] = json.meshes[0].primitives, a = part.attributes;
  assert.equal(glb.toString("latin1", 0, 4), "glTF"); assert.equal(glb.readUInt32LE(8), glb.length);
  assert.ok(glb.length <= 3 * 1024 * 1024, `${glb.length} bytes`); assert.equal(json.meshes[0].name, name);
  const places = list(a.POSITION), normals = list(a.NORMAL), uv = list(a.TEXCOORD_0), joints = list(a.JOINTS_0), shares = list(a.WEIGHTS_0), index = list(part.indices), n = places.length / 3;
  for (const numbers of [places, normals, uv]) assert.ok(numbers.every(Number.isFinite), "no broken numbers");
  assert.ok(index.every((i) => i < n)); assert.ok(joints.every((j) => j < json.skins[0].joints.length));
  for (let i = 0; i < n * 4; i += 4) assert.equal(shares[i] + shares[i + 1] + shares[i + 2] + shares[i + 3], 255, "the shares of the bones add up to one");
  let low = Infinity; for (let i = 1; i < places.length; i += 3) low = Math.min(low, places[i]); assert.ok(Math.abs(low) < 0.03, `stands on the floor: ${low}`);
  assert.equal(json.images.length, 2, "the paint and the relief are inside");
  const moves = json.animations.map((m) => m.name); for (const move of ["idle", "walk", "strike", "talk"]) assert.ok(moves.includes(move), move);
  for (const move of json.animations) for (const { input, output } of move.samplers) { const times = list(input); assert.ok(times.every((t, i) => !i || t > times[i - 1]), "time runs on"); assert.ok(list(output).every(Number.isFinite)); }
});

test("on a phone: the smooth look comes, moves, saves, and the low-poly look is still there", { skip, timeout: 180000 }, () => withPage(async (browser, url) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await context.newPage(), wrong = [];
  page.on("pageerror", (e) => wrong.push(e.message)); page.on("console", (m) => { if (m.type() === "error") wrong.push(m.text()); });
  const says = (text) => page.waitForFunction((t) => document.getElementById("said").textContent.includes(t), text, { timeout: 60000 });
  const shot = () => page.evaluate(() => { const c = document.createElement("canvas"); c.width = 78; c.height = 112; const d = c.getContext("2d"); d.drawImage(document.getElementById("view"), 0, 0, 78, 112); return [...d.getImageData(0, 0, 78, 112).data]; });
  const apart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  await page.goto(url("library.html#chef")); await says("Chef: "); await page.waitForTimeout(300); const low = await shot();
  await page.click('[data-look="smooth"]'); await says("Chef, smooth: "); await page.waitForTimeout(300); const smooth = await shot();
  assert.ok(apart(low, smooth) > 3, "another figure stands there"); assert.ok(smooth.filter((v, i) => i % 4 === 3 && v > 200).length > 800, "he is on the stage");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, "no sideways scroll");
  await page.waitForFunction(() => [...document.querySelectorAll(".card-one img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 60000 });
  for (const move of ["walk", "run", "strike"]) { await page.click(`[data-move="${move}"]`); await page.waitForTimeout(200); const a = await shot(); await page.waitForTimeout(230); assert.ok(apart(a, await shot()) > 0.5, move); assert.equal(await page.getAttribute(`[data-move="${move}"]`, "aria-pressed"), "true"); }
  const [got] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(got.suggestedFilename(), "chef-smooth.glb"); assert.ok(fs.readFileSync(await got.path()).equals(fs.readFileSync(new URL("chef.glb", folder))));
  // Two quick taps: the last one counts, whichever file comes first.
  await page.evaluate(() => { document.querySelector('[data-id="king"]').click(); document.querySelector('[data-id="robot"]').click(); }); await says("Robot, smooth: "); await page.waitForTimeout(600);
  assert.equal(await page.textContent("#who"), "Robot"); assert.match(await page.textContent("#said"), /^Robot, smooth/); assert.match(page.url(), /look=smooth#robot$/);
  await page.reload(); await says("Robot, smooth: ");
  await page.click('[data-look="low"]'); await says("Robot: "); assert.equal(await page.locator('[data-move="run"]').count(), 0, "the low-poly people have their own three moves");
  assert.deepEqual(wrong, []);
}));
