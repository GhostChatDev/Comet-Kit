// The hero and 3D pages in a hurry, in two tabs, with a full device and a lost picture.   node --test tests/break_hero_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const how = { skip: !chromium, timeout: 170000 }, save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("comet.workshop")));
const ready = (page) => page.waitForFunction(() => window.__heroReady, null, { timeout: 60000 }), said = (page, id) => page.textContent(`#${id}`);
const open = async (on, url) => { const page = await on.newPage(); page.setDefaultTimeout(40000); await page.goto(url); await ready(page); return page; };
const wide = { viewport: { width: 1200, height: 800 }, acceptDownloads: true };
const PAINT = { v: 1, fills: [["head", 0, "#c8372d"]] };

test("two tabs: the later hero stays, and no step of Undo is lost", how, async () => withSite(async (browser, url) => {
  const both = await browser.newContext(wide), b = await open(both, url("character.html")), a = await open(both, url("make.html?say=ninja"));
  for (const one of ["robot", "chef"]) { await a.fill("#words", one); await a.press("#words", "Enter"); }
  await b.waitForFunction(() => window.__heroReady && JSON.parse(localStorage.getItem("comet.workshop")).recipe.name === "chef_hero"); await b.waitForTimeout(1500); await ready(b);
  await b.click('#looks [data-look="voxels"]'); assert.equal((await save(b)).recipe.name, "chef_hero", "a new look in the other tab is for the new hero");
  const past = () => b.evaluate(() => JSON.parse(localStorage.getItem("comet.past")).past.map((h) => h.recipe.name)), before = await past();
  await b.click("#heroes button >> nth=1"); assert.deepEqual(await past(), [...before, "chef_hero"]);
}));

test("Workshop: another hero wears no old paint, Undo brings back the look, and Clay stays chosen", how, async () => withSite(async (browser, url) => {
  const on = await browser.newContext(wide), page = await open(on, url("make.html?say=wizard"));
  await page.click("#clay"); assert.equal((await save(page)).clay, true); await page.goto(url("workshop.html")); await ready(page); assert.equal((await save(page)).clay, true, "only looking changes nothing");
  await page.goto(url("make.html")); await ready(page); await page.click('#more-looks [data-look="anime"]'); await page.click("#paint"); await page.click('#brush button[title="Red"]'); const s = await page.locator("#stage").boundingBox();
  await page.mouse.move(s.x + s.width / 2 - 20, s.y + s.height * 0.5); await page.mouse.down(); await page.mouse.move(s.x + s.width / 2 + 20, s.y + s.height * 0.5, { steps: 6 }); await page.mouse.up();
  const paint = (await save(page)).brush; assert.ok(paint, "painted");
  await page.goto(url("workshop.html?hero=robot&look=voxels")); await ready(page); let now = await save(page);
  assert.deepEqual([now.recipe.name, now.start.name, now.look, now.brush], ["robot_hero", "robot_hero", "voxels", undefined]);
  await page.click("#undo"); now = await save(page); assert.deepEqual([now.recipe.name, now.look, JSON.stringify(now.brush)], ["wizard_hero", "anime", JSON.stringify(paint)]);
  await page.click("#surprise"); assert.equal((await save(page)).brush, undefined);
  await page.fill("#split-words", "head, constructor"); await page.press("#split-words", "Enter"); assert.match(await said(page, "status"), /don't know: constructor/);
}));

test("Make: a stroke given up is in no file, the last words count, and a device that keeps nothing is told", how, async () => withSite(async (browser, url) => {
  const page = await open(await browser.newContext(wide), url("make.html?say=wizard")), file = async (kind) => { await page.click("#save"); const [got] = await Promise.all([page.waitForEvent("download"), page.click(`[data-save=${kind}]`)]); await page.waitForFunction(() => /^Saved/.test(document.getElementById("saved").textContent)); await page.click("#close"); return { name: got.suggestedFilename(), bytes: fs.readFileSync(await got.path()).length }; };
  const first = await file("glb"); await page.click("#paint"); await page.click('#brush button[title="Red"]');
  await page.evaluate(async () => {
    const s = document.getElementById("stage"), { left, top, width, height } = s.getBoundingClientRect(), x = left + width / 2, y = top + height * 0.45, wait = () => new Promise((d) => setTimeout(d, 60)); s.setPointerCapture = () => {};
    const go = (type, id, dx, dy) => s.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x + dx, clientY: y + dy, button: 0, bubbles: true, pointerType: "touch" }));
    go("pointerdown", 1, -40, 0); await wait(); for (let i = 0; i < 8; i += 1) { go("pointermove", 1, -40 + i * 8, i * 3); await wait(); } go("pointerdown", 2, 90, 90); await wait(); go("pointerup", 2, 90, 90); go("pointerup", 1, 40, 30); await wait();
  });
  assert.equal((await file("glb")).bytes, first.bytes); await page.click("#brush .primary");
  await page.fill("#words", "pirate"); assert.match((await file("glb")).name, /^pirate/, "typed a moment before Save");
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("full"); }; }); await page.click("#presets button >> nth=1"); assert.match(await said(page, "said"), /will not save it/);
}));

test("Moves: a Clay sheet ends, also when the look changes meanwhile", how, async () => withSite(async (browser, url) => {
  const page = await open(await browser.newContext(wide), url("character.html")); await page.click("#clay"); await page.click("#save-png"); await page.waitForTimeout(150); await page.click('#looks [data-look="voxels"]');
  await page.waitForFunction(() => /nothing was saved/.test(document.getElementById("said").textContent)); await Promise.all([page.waitForEvent("download"), page.click("#save-png")]);
}));

test("a lost picture of the graphics card comes back by itself", how, async () => withSite(async (browser, url) => {
  const page = await open(await browser.newContext(wide), url("make.html")), colours = (id) => page.evaluate((name) => { const s = document.getElementById(name), c = Object.assign(document.createElement("canvas"), { width: 200, height: 200 }), x = c.getContext("2d"); x.drawImage(s, 0, 0, 200, 200); return new Set(new Uint32Array(x.getImageData(0, 0, 200, 200).data.buffer)).size; }, id);
  const lose = (id) => page.evaluate(async (name) => { const gl = document.getElementById(name).getContext("webgl2"), lost = gl.getExtension("WEBGL_lose_context"); lost.loseContext(); await new Promise((d) => setTimeout(d, 500)); lost.restoreContext(); await new Promise((d) => setTimeout(d, 1500)); }, id);
  assert.ok((await colours("stage")) > 20); await lose("stage"); assert.ok((await colours("stage")) > 20, "Make");
  await page.goto(url("newface.html")); await page.waitForTimeout(4000); assert.ok((await colours("view")) > 20); await lose("view"); assert.ok((await colours("view")) > 20, "New face");
}));

test("Photo to 3D: an emptied field changes nothing, and a broken picture never hides a later good one", how, async () => withSite(async (browser, url) => {
  const page = await (await browser.newContext(wide)).newPage(); page.setDefaultTimeout(40000); await page.goto(url("photo3d.html")); await page.waitForTimeout(1000);
  const good = await page.evaluate(() => { const c = Object.assign(document.createElement("canvas"), { width: 300, height: 400 }), x = c.getContext("2d"); x.fillStyle = "#00ff00"; x.fillRect(0, 0, 300, 400); x.fillStyle = "#803020"; x.fillRect(100, 60, 100, 280); return c.toDataURL("image/png").split(",")[1]; });
  const picture = { name: "a.png", mimeType: "image/png", buffer: Buffer.from(good, "base64") }, broken = { name: "b.png", mimeType: "image/png", buffer: Buffer.concat([picture.buffer.subarray(0, 60), Buffer.alloc(12e6)]) };
  await page.setInputFiles("#file", picture); await page.setInputFiles("#file", []); await page.waitForFunction(() => /^(Done|Only a try)/.test(document.getElementById("status").textContent));
  await page.setInputFiles("#file", broken); await page.setInputFiles("#file", picture); await page.waitForTimeout(4000); assert.match(await said(page, "status"), /^(Done|Only a try)/);
}));

test("a phone 320 dots wide: nothing sticks out at the side; keys do what a finger does", how, async () => withSite(async (browser, url) => {
  const small = await browser.newContext({ viewport: { width: 320, height: 640 } });
  await Promise.all(["create.html", "painted.html", "people.html"].map(async (name) => { const page = await small.newPage(); await page.goto(url(name)); await page.waitForTimeout(2000); const wide = () => page.evaluate(() => document.documentElement.scrollWidth); assert.ok((await wide()) <= 320, name);
    // the letters of another computer are wider: the page gives way, it does not count on one font
    await page.addStyleTag({ content: "* { letter-spacing: 2px !important; }" }); assert.ok((await wide()) <= 320, `${name}, wide letters`); await page.close(); }));
  const farm = await small.newPage(); await farm.goto(url("myfarm.html")); await farm.waitForFunction(() => /empty/.test(document.getElementById("status").textContent)); await farm.click("#add"); await farm.click("#add");
  const at = () => farm.evaluate(() => JSON.stringify(Object.entries(localStorage))), before = await at(); await farm.focus("#view"); await farm.keyboard.press("Escape"); await farm.keyboard.press("n"); assert.match(await said(farm, "status"), /chosen/); await farm.keyboard.press("ArrowRight"); assert.notEqual(await at(), before);
}));
