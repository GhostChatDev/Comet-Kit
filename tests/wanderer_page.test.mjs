// The page of the wanderer, on a phone: he comes at once, turns under the finger, plays his moves and saves. Needs Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { chromium, withSite } from "./studio_site.mjs";
import { readGlb } from "../site/glb-read.js";

const file = new URL("../site/assets/likeness/wanderer.glb", import.meta.url), skip = chromium ? false : "no playwright here";

test("the file on the page holds what the page needs, and is small enough for a phone", () => {
  const glb = fs.readFileSync(file), him = readGlb(glb); assert.ok(glb.length < 3e6);
  assert.equal(him.bones.length, 73); assert.deepEqual(him.moves.map((m) => m.name), ["stand", "walk", "strike", "hit"]); assert.equal(him.meshes.length, 1);
  const { positions, joints, shares, uv, index } = him.meshes[0], n = positions.length / 3; assert.equal(index.length / 3, 9747);
  assert.ok(joints.length === n * 4 && shares.length === n * 4 && uv.length === n * 2); for (let i = 0; i < n * 4; i += 4) assert.ok(Math.abs(shares[i] + shares[i + 1] + shares[i + 2] + shares[i + 3] - 1) < 1e-5);
  assert.equal(Buffer.from(him.meshes[0].picture).toString("latin1", 1, 4), "PNG");
});

test("the file on the page is the figure of today: make it anew with tools/likeness_file.cjs when this fails", { skip, timeout: 120000 }, async () => {
  const need = createRequire(import.meta.url), { openPage } = need("../tools/likeness.cjs"), { fileIn } = need("../tools/likeness_file.cjs"), browser = await chromium.launch();
  try {
    const page = await openPage(browser), { glb } = await fileIn(page, JSON.parse(fs.readFileSync(new URL("../likeness/figures/wanderer.json", import.meta.url), "utf8"))), now = readGlb(glb), kept = readGlb(fs.readFileSync(file));
    const near = (a, b, most, what) => { assert.equal(a.length, b.length, what); let worst = 0; for (let i = 0; i < a.length; i += 1) worst = Math.max(worst, Math.abs(a[i] - b[i])); assert.ok(worst < most, `${what}: ${worst}`); };
    near(now.meshes[0].positions, kept.meshes[0].positions, 1e-4, "form"); near(now.meshes[0].uv, kept.meshes[0].uv, 1e-4, "places in the picture");
    now.moves.forEach((m, i) => m.tracks.forEach((t, k) => near(t.values, kept.moves[i].tracks[k].values, 1e-3, `${m.name} ${t.bone}`)));
    // The paint, by eye: another browser may set a dot a little differently.
    const off = await page.evaluate(async (two) => { const [a, b] = await Promise.all(two.map(async (text) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${text}`)).blob()), c = new OffscreenCanvas(256, 256).getContext("2d"); c.drawImage(i, 0, 0, 256, 256); return c.getImageData(0, 0, 256, 256).data; })); return a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length; }, [now, kept].map((g) => Buffer.from(g.meshes[0].picture).toString("base64")));
    assert.ok(off < 1.5, `the picture differs by ${off}`);
  } finally { await browser.close(); }
});

test("on a phone: he stands there, turns, moves and saves", { skip, timeout: 120000 }, () => withSite(async (browser, url) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await context.newPage(), wrong = [];
  page.on("pageerror", (e) => wrong.push(e.message)); page.on("console", (m) => { if (m.type() === "error") wrong.push(m.text()); });
  await page.goto(url("wanderer.html")); await page.waitForFunction(() => /Drag to turn/.test(document.getElementById("said").textContent), null, { timeout: 60000 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  // How much of the stage is not the background, and how far two pictures lie apart.
  const shot = () => page.evaluate(() => { const v = document.getElementById("view"), c = document.createElement("canvas"); c.width = 78; c.height = 112; const d = c.getContext("2d"); d.drawImage(v, 0, 0, 78, 112); return [...d.getImageData(0, 0, 78, 112).data]; }), apart = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length, pressed = () => page.evaluate(() => document.querySelector("[data-move][aria-pressed=true]").dataset.move);
  const front = await shot(); assert.ok(front.filter((v, i) => i % 4 === 3 && v > 200).length > 1200, "he is on the stage");
  const box = await page.locator("#view").boundingBox(); await page.mouse.move(box.x + 120, box.y + 200); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 205, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(150);
  assert.ok(apart(front, await shot()) > 3, "a drag turns him");
  await page.click('[data-turn="back"]'); await page.waitForTimeout(700); const back = await shot(); await page.click('[data-turn="front"]'); await page.waitForTimeout(700); assert.ok(apart(back, await shot()) > 3, "back and front");
  await page.click('[data-move="walk"]'); await page.waitForTimeout(200); const a = await shot(); await page.waitForTimeout(260); assert.ok(apart(a, await shot()) > 1, "he walks"); assert.equal(await pressed(), "walk");
  for (const once of ["strike", "hit"]) { await page.click(`[data-move="${once}"]`); assert.equal(await pressed(), once); await page.waitForFunction(() => document.querySelector("[data-move][aria-pressed=true]").dataset.move === "stand", null, { timeout: 15000 }); }
  const [got] = await Promise.all([page.waitForEvent("download"), page.click("#save")]); assert.equal(got.suggestedFilename(), "wanderer.glb"); assert.ok(fs.readFileSync(await got.path()).equals(fs.readFileSync(file)));
  await page.goto(url("library.html")); await Promise.all([page.waitForURL(/wanderer\.html/), page.click("#to-wanderer")]);
  assert.deepEqual(wrong, []);
}));
