// The Studio in a real browser, on a phone. Skipped where Playwright is not installed.
// node --test tests/studio_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { chromium, withSite } from "./studio_site.mjs";

test("the Studio shows a ready thing at once and makes things from words", { skip: !chromium, timeout: 180000 }, async () => {
  await withSite(async (browser, url) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [], asked = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("request", (r) => r.method() === "GET" && asked.push(new URL(r.url()).pathname));
    await page.goto(url("studio.html"));
    const starts = (id, words) => page.waitForFunction(([i, w]) => document.getElementById(i).textContent.startsWith(w), [id, words], { timeout: 60000 });
    await starts("status", "3D thing ready");
    assert.deepEqual(asked.filter((p) => /^\/(audio|mech|pixel|cad)\//.test(p)), [], "no engine is fetched for the first picture");
    const box = await page.locator("#view").boundingBox();
    assert.ok(box.y + box.height <= 844, `the picture is on the first screen: ${box.y} + ${box.height}`);
    const make = async (wish) => { await page.fill("#wish", wish); await page.press("#wish", "Enter"); };
    await make("a green barn");
    await starts("found", "Closest ready thing: Barn, painted green.");
    await starts("status", "3D thing ready");
    await make("a boss fight");
    await starts("status", "Song ready");
    assert.equal(await page.locator("input[name=kind]:checked").getAttribute("value"), "song");
    await make("a purple dragon");
    await starts("found", "Nothing ready fits");
    assert.ok(await page.locator("#answer").isVisible(), "the AI steps open");
    assert.ok(await page.locator("#audio").isVisible(), "what was there stays");
    await page.fill("#wish", "");
    await page.click("#copy");
    await starts("status", "First say what you want");
    await page.fill("#wish", "a purple dragon");
    await page.click("#copy"); // this browser gives no leave to copy
    await starts("status", "Your browser did not let me copy");
    assert.equal(await page.inputValue("#answer"), "", "the answer box stays for the answer");
    assert.match(await page.inputValue("#prompt"), /Make a song: a purple dragon$/);
    const small = await page.evaluate(() => [...document.querySelectorAll("a, button, summary, input[type=text], .kinds label")]
      .filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 44).map((e) => e.outerHTML.slice(0, 60)));
    assert.deepEqual(small, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []);
  });
});

test("a hero has three looks, goes into the pack with its walk and opens in the workshop", { skip: !chromium, timeout: 240000 }, async () => {
  await withSite(async (browser, url) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(url("studio.html"));
    const starts = (id, words) => page.waitForFunction(([i, w]) => document.getElementById(i).textContent.startsWith(w), [id, words], { timeout: 90000 });
    await starts("status", "3D thing ready");
    await page.fill("#wish", "a red wizard");
    await page.press("#wish", "Enter");
    await starts("status", "Hero ready");
    assert.ok(await page.locator("#stage").isVisible() && !(await page.locator("#view").isVisible()));
    await page.click("[data-look=voxels]");
    await starts("status", "Hero ready");
    assert.equal(await page.getAttribute("[data-look=voxels]", "aria-pressed"), "true");
    await page.click("#add");
    await page.click("#download");
    await starts("status", "Your pack is ready");
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#zip")]);
    const zip = (await import("node:fs")).readFileSync(await download.path());
    assert.ok(zip.includes("items/wizard_hero/wizard_hero_walk.png") && zip.includes("items/wizard_hero/wizard_hero.glb"));
    await page.click("#to-workshop");
    await page.waitForFunction(() => window.__workshopReady === true, null, { timeout: 90000 });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("comet.workshop")));
    assert.deepEqual([saved.recipe.name, saved.look], ["wizard_hero", "voxels"]);
    assert.ok(await page.locator("#undo").isEnabled(), "Undo brings the hero before back");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(errors, []);
  });
});
