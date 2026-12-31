// The clay look on Make and Moves in a real browser, on a phone. Skipped where Playwright is not installed.
// node --test tests/clay_browser.test.mjs     (SHOTS=folder keeps pictures)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium, withSite } from "./studio_site.mjs";

const glb = (file) => { const b = fs.readFileSync(file); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); };
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) }); };

test("clay on a phone: the page stays quick, the hero moves, Save gives the soft model", { skip: !chromium, timeout: 240000 }, async () => {
  await withSite(async (browser, url) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    const ready = () => page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
    const said = (id, words) => page.waitForFunction(([id, words]) => document.getElementById(id).textContent.includes(words), [id, words], { timeout: 90000 });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("comet.workshop")));
    const picture = () => page.evaluate(() => document.getElementById("stage").toDataURL());

    await page.goto(url("make.html"));
    await ready();
    const blocks = await picture();
    // The longest the page could not be touched while the clay was worked.
    await page.evaluate(() => { let last = performance.now(); window.__stuck = 0; setInterval(() => { const now = performance.now(); window.__stuck = Math.max(window.__stuck, now - last - 20); last = now; }, 20); });
    await page.click('[data-look="clay"]');
    assert.match(await page.locator("#clay-said").textContent(), /Kneading/);
    assert.equal(await page.getAttribute('[data-look="clay"]', "aria-pressed"), "true");
    await said("clay-said", "Clay is ready");
    await page.waitForTimeout(400);
    assert.notEqual(await picture(), blocks);
    assert.ok(await page.evaluate(() => window.__stuck) < 4000, `stuck for ${await page.evaluate(() => window.__stuck)} ms`);
    assert.deepEqual([(await saved()).look, (await saved()).clay], ["blocks", true], "the other pages still read a look they know");
    await shot(page, "clay-make");

    await page.click("#save");
    const take = async (kind) => { const [got] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click(`[data-save="${kind}"]`)]); return got.path(); };
    const model = glb(await take("glb"));
    assert.deepEqual([model.skins.length, model.meshes.length, model.animations.length], [1, 1, 25]);
    assert.ok(fs.statSync(await take("scene")).size > 1e6, "the walk scene holds the clay hero");
    await page.keyboard.press("Escape");

    // A new hero stops the work on the old one, and a last tap on Blocks wins over clay that is still being worked.
    await page.click('[data-preset="ninja"]');
    await page.click('[data-preset="wizard"]');
    await said("clay-said", "Clay");
    await page.click('[data-preset="pirate"]');
    await page.click('[data-look="blocks"]');
    await page.waitForTimeout(2500);
    assert.equal(await page.locator("#clay-said").textContent(), "");
    assert.equal((await saved()).clay, undefined);
    await page.click("#undo");
    assert.equal(await page.getAttribute('[data-look="clay"]', "aria-pressed"), "true", "Undo brings the clay back");

    // Moves: the same clay hero, moving; and Workshop, which takes heroes apart, shows it in blocks.
    await page.click('[data-preset="ninja"]');
    await page.goto(url("character.html"));
    await ready();
    await said("said", "Clay is ready");
    await page.click("summary");
    await page.click('[data-move="sprint"]');
    await page.waitForTimeout(500);
    await shot(page, "clay-moves");
    await page.click("#play");
    const one = await picture();
    for (let i = 0; i < 4; i += 1) await page.click("#on");
    await page.waitForTimeout(200);
    assert.notEqual(await picture(), one, "it moves");
    const [sheet] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click("#save-png")]);
    if (process.env.SHOTS) fs.copyFileSync(await sheet.path(), path.join(process.env.SHOTS, "clay-sheet.png"));
    await page.goto(url("workshop.html"));
    await ready();
    assert.match(await page.evaluate(() => localStorage.getItem("comet.workshop")), /ninja_hero/);
    assert.deepEqual(errors, []);
  });
});
