// The smooth look of the character library: every person has a file that is whole and small enough for a phone, and the page shows, moves and saves them.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CAST as ALL, hasSmooth } from "../site/facet/cast.js";
import { chromium } from "./studio_site.mjs";

// Who is made from a recipe, and the martial artists that came later, are low poly only; the page says so.
const CAST = ALL.filter(hasSmooth);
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

test("one file and one picture for each of the 32 people of this look, and nothing else", () => {
  assert.equal(CAST.length, 32);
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
  const moves = json.animations.map((m) => m.name); for (const move of ["idle", "walk", "run", "jump", "strike", "talk", "wave"]) assert.ok(moves.includes(move), move);
  for (const move of json.animations) for (const { input, output } of move.samplers) { const times = list(input); assert.ok(times.every((t, i) => !i || t > times[i - 1]), "time runs on"); assert.ok(list(output).every(Number.isFinite)); }
});

const apartBy = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** What hangs together by faces, as lists of corners; corners at one place are one. */
function parts(places, index) {
  const n = places.length / 3, same = new Map(), root = new Int32Array(n).map((_, i) => i);
  const find = (a) => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; };
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(places[i * 3 + j] * 2e4)).join(); if (same.has(k)) root[i] = find(same.get(k)); else same.set(k, i); }
  for (let t = 0; t < index.length; t += 3) for (const j of [1, 2]) root[find(index[t + j])] = find(index[t]);
  const out = new Map(); for (let t = 0; t < index.length; t += 3) { const k = find(index[t]); if (!out.has(k)) out.set(k, []); out.get(k).push(t); }
  return [...out.values()].sort((a, b) => b.length - a.length);
}
/** Parts that reach the biggest one over no chain of neighbours. Every face is filled with dots `step` apart, two parts touch when their dots do. */
function floating(places, index, air = 0.014, step = 0.006) {
  const groups = parts(places, index), cell = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, root = groups.map((_, i) => i);
  const find = (a) => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; };
  groups.forEach((faces, g) => { for (const t of faces) {
    const [a, b, c] = [0, 1, 2].map((j) => [...places.subarray(index[t + j] * 3, index[t + j] * 3 + 3)]), long = Math.max(apartBy(a, b), apartBy(b, c), apartBy(c, a)), m = Math.max(1, Math.ceil(long / step));
    for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) {
      const p = a.map((v, k) => v + (b[k] - v) * i / m + (c[k] - v) * j / m), k = key(...p.map((v) => Math.floor(v / air)));
      let here = cell.get(k); if (!here) cell.set(k, here = new Map()); if (!here.has(g)) here.set(g, p);
    }
  } });
  for (const [k, here] of cell) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
    const there = cell.get(k + dx * 1048576 + dy * 1024 + dz); if (!there) continue;
    for (const [g, p] of here) for (const [h, q] of there) if (g < h && find(g) !== find(h) && apartBy(p, q) < air * 1.5) root[find(g)] = find(h);
  }
  // A leg goes up into a gown, a wrist into a sleeve: no touch, but round its top there is something on six of eight sides.
  const dots = groups.map(() => []); for (const here of cell.values()) for (const [g, p] of here) dots[g].push(p);
  const round = (g, near) => { const top = dots[g].reduce((a, b) => (b[1] > a[1] ? b : a)), sides = new Set(); for (const q of near) if (Math.abs(q[1] - top[1]) < air && apartBy(q, top) < 0.4) sides.add(Math.floor((Math.atan2(q[2] - top[2], q[0] - top[0]) / Math.PI + 1) * 4) % 8); return sides.size >= 6; };
  const all = groups.map((_, g) => g), loose = () => all.filter((g) => find(g) !== find(0)), fixed = () => all.filter((g) => find(g) === find(0));
  for (let again = true; again;) {
    again = false; const body = fixed().flatMap((g) => dots[g]);
    for (const g of loose()) if (find(g) !== find(0) && (round(g, body) || fixed().some((h) => round(h, dots[g])))) { root[find(g)] = find(0); again = true; }
  }
  return groups.filter((_, i) => find(i) !== find(0)).map((faces) => ({ faces: faces.length, at: [...places.subarray(index[faces[0]] * 3, index[faces[0]] * 3 + 3)].map((v) => +v.toFixed(2)) }));
}

test("the measure itself: a piece that touches is fine, a piece in the air is found", () => {
  const plate = (x) => [x, 0, 0, x + 0.1, 0, 0, x, 0.1, 0, x + 0.1, 0.1, 0], index = [0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6];
  assert.equal(floating(new Float32Array([...plate(0), ...plate(0.105)]), index).length, 0);
  assert.deepEqual(floating(new Float32Array([...plate(0), ...plate(0.14)]), index), [{ faces: 2, at: [0.14, 0, 0] }]);
  // a tube 0.2 wide and a stick that goes up into it without touching; the same stick beside the tube
  const tube = [], faces = []; for (let i = 0; i < 16; i++) { for (const y of [0, 0.3]) tube.push(Math.cos(i * Math.PI / 8) * 0.1, y, Math.sin(i * Math.PI / 8) * 0.1); const a = i * 2, b = (i + 1) % 16 * 2; faces.push(a, b, a + 1, b, b + 1, a + 1); }
  const stick = (x) => [x, -0.2, 0, x + 0.02, -0.2, 0, x, 0.1, 0], both = [...faces, 32, 33, 34];
  assert.equal(floating(new Float32Array([...tube, ...stick(0)]), both).length, 0, "worn inside"); assert.equal(floating(new Float32Array([...tube, ...stick(0.3)]), both).length, 1, "beside it");
});

for (const { id } of CAST) test(`${id}, smooth, opens the mouth in talk, and no part floats`, () => {
  const { json, list } = open(id), [part] = json.meshes[0].primitives, a = part.attributes, names = json.skins[0].joints.map((j) => json.nodes[j].name);
  const jaw = names.indexOf("jaw"); assert.ok(jaw >= 0, "a jaw bone"); assert.equal(json.nodes[json.nodes.findIndex((n) => n.children?.includes(json.skins[0].joints[jaw]))].name, "head", "it hangs on the head");
  const joints = list(a.JOINTS_0), shares = list(a.WEIGHTS_0); let along = 0; for (let i = 0; i < joints.length; i++) if (joints[i] === jaw && shares[i] > 127) along++;
  assert.ok(along > 100, `chin, lower lip and lower teeth go along: ${along} corners`);
  const turns = (move) => { const m = json.animations.find((x) => x.name === move), c = m.channels.find((x) => x.target.node === json.skins[0].joints[jaw] && x.target.path === "rotation"), rest = json.nodes[json.skins[0].joints[jaw]].rotation || [0, 0, 0, 1];
    if (!c) return [0]; const q = list(m.samplers[c.sampler].output), out = []; for (let i = 0; i < q.length; i += 4) out.push(2 * Math.acos(Math.min(1, Math.abs(rest.reduce((s, v, k) => s + v * q[i + k], 0)))) * 180 / Math.PI); return out; };
  const talk = turns("talk"); assert.ok(Math.max(...talk) >= 6, `opens ${Math.max(...talk).toFixed(1)} degrees`); assert.ok(Math.min(...talk) < 1.5, "and shuts again"); assert.ok(Math.max(...turns("idle")) < 2, "shut while standing");
  assert.ok(talk.filter((v, i) => i && (v > 4) !== (talk[i - 1] > 4)).length >= 6, "more than one word");
  assert.deepEqual(floating(list(a.POSITION), list(part.indices)), []);
});

// The owner hid this look on 2027-01-01: the files stay as a model for better low poly people, and only ?look=smooth in the address opens them.
test("a visitor sees low poly only: no Smooth button, no smooth file is fetched", { skip, timeout: 120000 }, () => withPage(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), fetched = [];
  page.on("request", (r) => { if (r.url().includes("/assets/smooth-people/")) fetched.push(r.url()); });
  await page.goto(url("library.html#chef")); await page.waitForFunction(() => document.getElementById("said").textContent.startsWith("Chef: "), null, { timeout: 60000 });
  for (const look of ["low", "smooth"]) assert.equal(await page.locator(`[data-look="${look}"]`).isVisible(), false, `the button ${look} is hidden`);
  await page.click('[data-id="king"]'); await page.waitForFunction(() => document.getElementById("said").textContent.startsWith("King: "), null, { timeout: 60000 });
  assert.doesNotMatch(await page.locator("body").innerText(), /smooth/i); assert.deepEqual(fetched, []);
}));

test("on a phone: the smooth look comes, moves, saves, and the low-poly look is still there", { skip, timeout: 180000 }, () => withPage(async (browser, url) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await context.newPage(), wrong = [];
  page.on("pageerror", (e) => wrong.push(e.message)); page.on("console", (m) => { if (m.type() === "error") wrong.push(m.text()); });
  const says = (text) => page.waitForFunction((t) => document.getElementById("said").textContent.includes(t), text, { timeout: 60000 });
  const shot = () => page.evaluate(() => { const c = document.createElement("canvas"); c.width = 78; c.height = 112; const d = c.getContext("2d"); d.drawImage(document.getElementById("view"), 0, 0, 78, 112); return [...d.getImageData(0, 0, 78, 112).data]; });
  const apart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  await page.goto(url("library.html#chef")); await says("Chef: "); await page.waitForTimeout(300); const low = await shot();
  await page.goto(url("library.html?look=smooth#chef")); await says("Chef, smooth: "); await page.waitForTimeout(300); const smooth = await shot();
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
  await page.click('[data-look="smooth"]'); await says("Robot, smooth: "); await page.click('[data-look="low"]'); await says("Robot: ");
  assert.deepEqual(wrong, []);
}));
