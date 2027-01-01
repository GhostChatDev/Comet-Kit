// site/painted.html: words become a person, the sheet is whole, the colours stay, and the page works with a finger on a phone.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { FIVE } from "../painted/people/five.js";
import { MORE } from "../painted/people/more.js";
import { readRecipe, writeRecipe } from "../painted/people/recipe.js";
import { toPixels, lookOf } from "../painted/people/pixels.js";
import { personFromWords, answer } from "../site/painted-words.js";

const root = path.join(import.meta.dirname, ".."), need = createRequire(import.meta.url);
let chromium = null; try { ({ chromium } = need("playwright")); } catch { /* not installed */ }
const PEOPLE = Object.fromEntries(Object.entries({ ...FIVE, ...MORE }).map(([k, t]) => [k, readRecipe(t)]));
const say = (text, now = PEOPLE.baker) => personFromWords(text, now, PEOPLE);

test("a recipe written down and read again is the same recipe", () => {
  for (const [who, r] of Object.entries(PEOPLE)) { assert.deepEqual(r.warnings, [], who); assert.deepEqual(readRecipe(writeRecipe(r)), r, who); }
});

test("words become a person; what is not known is said", () => {
  const a = say("an old smith with a red beard and no apron, holding a sword").recipe;
  assert.deepEqual([a.who, a.age, a.beard.style, a.apron.on, a.item.style, a.build.style], ["smith", 76, "full", false, "sword", "strong"]); assert.notEqual(a.beard.colour, PEOPLE.smith.beard.colour);
  const b = say("a girl with blond hair and a dark green skirt").recipe; assert.deepEqual([b.age, b.legs.style, b.hair.colour], [7, "skirt", "#e0b45c"]); assert.equal(b.top.colour, PEOPLE.child.top.colour);
  const c = say("red hat"); assert.deepEqual([c.fresh, c.recipe.who, c.recipe.hat.style, c.recipe.hat.colour], [false, "baker", "toque", "#c8433a"]); assert.equal(PEOPLE.baker.hat.colour, "#f4ecdc", "the people themselves do not change");
  const d = say("grandmother without glasses and stick").recipe; assert.deepEqual([d.eyes.with, d.item.style], [[], null]);
  assert.equal(say("purpel boots").recipe.shoes.style, "boots"); assert.equal(say("a 12 year old boy").recipe.age, 12);
  const none = say("a wizard with a wand"); assert.deepEqual([none.understood, none.left], [[], ["wizard", "wand"]]); assert.match(answer(none, "baker"), /^I do not know: wizard, wand\. Nothing changed/);
  for (const odd of ["", "!!!", "no", "red", "without", "constructor toString __proto__", "x".repeat(5000), "дед", "1e9 years old"]) { const r = say(odd).recipe; assert.deepEqual(readRecipe(writeRecipe(r)).warnings, [], odd); }
});

test("pixel art: full or empty dots, colours of the look only, no crumbs, no pinholes", () => {
  const W = 24, H = 24, big = new Uint8ClampedArray(W * H * 64), put = (x, y, c) => { for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) big.set([...c, 255], ((y * 4 + v) * W * 4 + x * 4 + u) * 4); };
  for (let y = 4; y < 20; y++) for (let x = 4; x < 16; x++) if (x !== 9 || y !== 9) put(x, y, y < 12 ? [200, 60, 50] : [60, 90, 170]);
  put(21, 2, [250, 240, 90]);
  const look = lookOf([{ rgba: big, W, H }], 8), out = toPixels(big, W, H, look), at = (x, y) => [...out.slice((y * W + x) * 4, (y * W + x) * 4 + 4)], known = new Set(look.colours.map(String));
  for (let i = 0; i < W * H; i++) { const c = at(i % W, Math.floor(i / W)); assert.ok(c[3] === 0 || (c[3] === 255 && known.has(String(c.slice(0, 3)))), `dot ${i}: ${c}`); }
  assert.equal(at(21, 2)[3], 0, "a crumb"); assert.equal(at(9, 9)[3], 255, "a pinhole"); assert.ok(at(6, 6)[0] > at(6, 6)[2] && at(6, 15)[2] > at(6, 15)[0]);
});

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".json": "application/json" };
const server = http.createServer((q, r) => { const f = path.join(root, new URL(q.url, "http://x").pathname); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f)); });
let browser = null, home = "";
if (chromium) { await new Promise((done) => server.listen(0, "127.0.0.1", done)); home = `http://127.0.0.1:${server.address().port}`; browser = await chromium.launch(); }
after(async () => { await browser?.close(); server.close(); });
const skip = !chromium && "playwright is not installed";

// Any mix of clothes and things: in every picture one body in one piece, feet on one line, one palette for all moves.
const MIXES = ["a strong woman with brown skin, a hammer and a long scarf", "a stout child with a hood and a hammer", "an old ninja with a stick", "bald woman with a green shawl, a peel and shorts", "a slim grandmother without scarf and apron, messy hair, a pinwheel, boots", "a man", "a stout farmer with a sword and a skirt"];
const whole = async ([recipe, clips]) => {
  const { lookFor, frame, boardAt } = await import("/painted/people/sheet.js"), { framesOf } = await import("/painted/people/moves.js"), { person } = await import("/painted/people/person.js");
  const look = lookFor(recipe, 96), known = new Set(look.colours.map(String)), ground = boardAt(96).pivot[1], wrong = [], again = [lookFor(recipe, 96), frame(recipe, "walk", 1, 96, look)];
  if (JSON.stringify(again[0]) !== JSON.stringify(look)) wrong.push("another palette the second time");
  for (const clip of clips) for (let i = 0; i < framesOf(person(recipe).recipe, clip).at.length; i++) {
    const { rgba, x, y, w, h } = frame(recipe, clip, i, 96, look), seen = new Uint8Array(w * h); let bodies = 0;
    if (clip === "walk" && i === 1 && String(again[1].rgba) !== String(rgba)) wrong.push("another picture the second time");
    for (let s = 0; s < w * h; s++) {
      if (!rgba[s * 4 + 3]) continue; if (!known.has(String([...rgba.slice(s * 4, s * 4 + 3)]))) wrong.push(`${clip} ${i}: a strange colour`);
      if (seen[s]) continue; bodies++; const line = [s]; seen[s] = 1;
      for (const k of line) for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = k % w + u, b = (k - k % w) / w + v, n = b * w + a; if (a >= 0 && b >= 0 && a < w && b < h && rgba[n * 4 + 3] && !seen[n]) { seen[n] = 1; line.push(n); } }
    }
    if (bodies !== 1) wrong.push(`${clip} ${i}: ${bodies} pieces`);
    if (clip !== "run" && y + h !== ground) wrong.push(`${clip} ${i}: soles at ${y + h}, ground ${ground}`); if (x < 1 || y < 1) wrong.push(`${clip} ${i}: cut off`);
  }
  return [...new Set(wrong)];
};
test("any mix of clothes and things is whole in every move", { skip }, async (t) => {
  const jobs = MIXES.flatMap((m) => [[m, ["stand", "walk", "run"]], [m, ["strike", "hit", "wave"]]]);
  const hand = async () => { const page = await browser.newPage(); await page.goto(`${home}/site/comet.css`); for (let job = jobs.shift(); job; job = jobs.shift()) { const [words, clips] = job, wrong = await page.evaluate(whole, [writeRecipe(say(words).recipe), clips]); await t.test(`${words}: ${clips.join(", ")}`, () => assert.deepEqual(wrong, [])); } await page.close(); };
  await Promise.all([hand(), hand(), hand(), hand()]);
});

test("the page with a finger on a phone: words, taps, undo, moves, pixel art, the sheet, Godot", { skip, timeout: 240000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, acceptDownloads: true }), page = await context.newPage(), bad = [];
  page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error") bad.push(m.text()); });
  const ready = (text) => page.waitForFunction((t) => document.getElementById("status").textContent === t, text, { timeout: 90000 }), tap = (name, box = "main") => page.locator(box).getByRole("button", { name, exact: true }).tap(), text = () => page.evaluate(() => localStorage.getItem("comet-painted"));
  await page.goto(`${home}/site/painted.html`); await ready("Baker, stand");
  await page.fill("#words", "a ninja with a green scarf"); await tap("Paint"); await ready("Ninja, stand"); assert.match(await page.textContent("#heard"), /^Painted: ninja, green scarf\.$/); assert.match(await text(), /scarf: #5c8f4e, tails/);
  await tap("Hands", "#panel"); await tap("Hammer", "#panel"); await ready("Ninja, stand"); assert.match(await text(), /item: hammer/); await tap("Undo"); assert.match(await text(), /item: sword/);
  await tap("Clothes", "#panel"); await page.locator('#panel [aria-label="Top #c8433a"]').tap(); assert.match(await text(), /top: #c8433a, long, wrap/);
  await tap("Walk", "#moves"); await ready("Ninja, walk"); await tap("Make pixel art of it"); await ready("Ninja, walk, pixel art");
  const small = await page.evaluate(() => [...document.querySelectorAll("button, select, input, a")].filter((e) => e.offsetParent && (e.offsetHeight < 43.5 || e.offsetWidth < 43.5)).map((e) => e.id || e.textContent)); assert.deepEqual(small, [], "too small for a finger");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "scrolls sideways");
  await tap("Make the sheet"); await page.waitForSelector("#files:not([hidden])", { timeout: 120000 });
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "painted-")), files = [];
  for (const id of ["png", "json"]) { const [file] = await Promise.all([page.waitForEvent("download"), page.tap(`#${id}`)]); files.push(path.join(folder, file.suggestedFilename())); await file.saveAs(files.at(-1)); }
  const meta = JSON.parse(fs.readFileSync(files[1], "utf8")), png = fs.readFileSync(files[0]); assert.deepEqual(files.map((f) => path.basename(f)), ["ninja_pixel.png", "ninja_pixel.json"]);
  assert.deepEqual(meta.rows.map((r) => [r.clip, r.frames]), [["idle", 8], ["walk", 12], ["run", 8], ["strike", 10], ["hurt", 8], ["wave", 14]]); assert.ok(meta.rows.every((r) => r.ticks.length === r.frames && r.fps > 0) && meta.rows[1].stride > 0);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [meta.cell[0] * 14, meta.cell[1] * 6]); assert.deepEqual(readRecipe(meta.recipe).warnings, []);
  await page.reload(); await ready("Ninja, stand"); assert.deepEqual(bad, []); await context.close();
  let godot = process.env.GODOT; if (!godot) { try { godot = execFileSync("which", ["godot"], { encoding: "utf8" }).trim(); } catch { return console.log("Godot is not here: the sheet was not played"); } }
  const run = spawnSync(godot, ["--headless", "--path", root, "--script", "res://tests/test_painted_sheet.gd", "--", ...files], { encoding: "utf8", timeout: 120000 }); assert.match(run.stdout, /PAINTED SHEET: PASS/, run.stdout + run.stderr);
});
