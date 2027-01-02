// Faults of the pages that a bug scan found by using them on purpose in a hurry, with a bad network or odd input.   node --test tests/break_pages_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const how = { skip: !chromium, timeout: 170000 }, lines = (page, id) => page.textContent(`#${id}`);
const saved = async (page, click) => { const [file] = await Promise.all([page.waitForEvent("download"), page.click(click)]); return { name: file.suggestedFilename(), bytes: fs.readFileSync(await file.path()) }; };
const PLATE = (d) => ({ kind: "part", name: `plate${d}`, parts: [{ name: "plate", shape: "box", size: [60, 30, 5] }, { name: "hole", shape: "hole", d, at: [0, 0, 5] }] }), plan = (d) => [{ says: `a hole of ${d} mm`, fact: `hole ${d}`, want: 1 }];

test("create: any limit works; what is on the stage is what is saved; Stop stops; another kind is a new thing", how, async () => {
  await withSite(async (browser, url) => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage(), asked = []; let next = []; page.setDefaultTimeout(40000);
    await page.route((u) => u.hostname !== "127.0.0.1", async (route) => {
      const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
      if (route.request().url().endsWith("/models")) return json({ data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] });
      if (route.request().method() === "OPTIONS") return json({});
      asked.push(JSON.stringify(route.request().postDataJSON())); const one = next.shift();
      if (one === "hang") return undefined; if (typeof one === "number") return json({}, one);
      return json({ choices: [{ message: { content: JSON.stringify(one) } }], usage: { cost: 0.001 } });
    });
    const idle = () => page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false"), type = async (words) => { await page.fill("#idea", words); await page.click("#go"); await idle(); return lines(page, "status"); };
    await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady); await page.evaluate(() => { document.getElementById("ai").open = true; });
    await page.fill("#limit", "0.25"); await page.fill("#key", "made-up"); await page.locator("#key").blur();

    next = [{ tool: "part", why: "holes" }, { plan: plan(6), recipe: PLATE(6) }, { good: true, opinion: "Good." }]; assert.match(await type("a plate with a 6 mm hole"), /^Finished/, "a limit of 0.25 works");
    next = [{ plan: plan(8), recipe: PLATE(8) }, 429]; assert.match(await type("8 mm"), /Not finished.*Too many requests/s); // the AI fails at the look
    assert.match(await lines(page, "lines"), /8 mm/); assert.match((await saved(page, '[data-file="STEP"]')).name, /plate8/, "the file is the one on the stage"); assert.equal(await page.locator("#versions button").count(), 2);

    next = ["hang"]; await page.fill("#idea", "9 mm"); await page.click("#go"); await page.waitForFunction(() => /Writing/.test(document.getElementById("status").textContent)); await page.waitForTimeout(300);
    await page.click("#stop"); await page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false", null, { timeout: 4000 }); assert.match(await lines(page, "status"), /Stopped/); assert.match(await lines(page, "lines"), /8 mm/);

    await page.click('#shortcuts [data-tool="sound"]'); next = [{ plan: [], recipe: { kind: "coin" } }, { good: true, opinion: "Good." }]; await type("a bright coin"); assert.match(asked.at(-1), /Make: a bright coin/); assert.doesNotMatch(asked.at(-1), /The thing now/);

    await page.click("#fresh"); await page.click('[data-example="ninja"]'); await idle(); const before = await page.locator("#lines li").count(); await page.click("#tab-code"); await page.click("#run"); await idle(); assert.equal(await page.locator("#lines li").count(), before, "Run keeps the plan");
  });
});

test("machine parts: two sizes in a hurry are both kept, and a file is never the part before", how, async () => {
  await withSite(async (browser, url) => {
    const page = await browser.newPage(); page.setDefaultTimeout(60000); await page.goto(url("parts.html")); await page.waitForFunction(() => /^Ready/.test(document.getElementById("status").textContent));
    const ids = await page.$$eval("#params input", (all) => all.map((i) => i.id)), set = async (id, v) => { await page.fill(`#${id}`, String(v)); await page.dispatchEvent(`#${id}`, "change"); }, was = await page.$eval(`#${ids[0]}`, (i) => Number(i.value));
    const ready = () => page.waitForFunction(() => /^Ready/.test(document.getElementById("status").textContent)), file = async () => JSON.parse((await saved(page, "#dl-json")).bytes).params;
    const second = await page.$eval(`#${ids[1]}`, (i) => Number(i.value));
    await page.evaluate(([[a, x], [b, y]]) => { for (const [id, v] of [[a, x], [b, y]]) { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); } }, [[ids[0], was + 10], [ids[1], second + 1]]); await ready();
    const both = await file(); assert.deepEqual([both[ids[0].slice(2)], both[ids[1].slice(2)]], [was + 10, second + 1]);
    const at = await page.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change")); return document.getElementById("dl-stl").getAttribute("aria-disabled"); }, [ids[0], was + 20]); assert.equal(at, "true", "no file while the new part is built"); await ready(); assert.equal((await file())[ids[0].slice(2)], was + 20);
    await set(ids[0], -5); await page.waitForFunction(() => /cannot be|do not work/.test(document.getElementById("status").textContent)); assert.equal((await file())[ids[0].slice(2)], was + 20, "the last part that worked can be saved");
    // Type a size and tap the file at once, without leaving the box first: the tap waits for the new part.
    await page.fill(`#${ids[0]}`, String(was + 30)); assert.equal((await file())[ids[0].slice(2)], was + 30, "the tap is not lost"); await ready();
    await page.fill(`#${ids[0]}`, String(was + 40)); await page.dispatchEvent(`#${ids[0]}`, "change"); await ready(); const text = (await saved(page, "#dl-step")).bytes.toString(); assert.ok(text.startsWith("ISO-10303-21;")); assert.match(await page.textContent("#size"), new RegExp(`^${was + 40} x`));
  });
});

test("3D page: a recipe with nothing to see is refused at once, and the last tap wins", how, async () => {
  await withSite(async (browser, url) => {
    const page = await browser.newPage(); page.setDefaultTimeout(20000); await page.goto(url("3d.html")); await page.waitForFunction(() => /ready/.test(document.getElementById("status")?.textContent ?? "")); const before = await page.locator("#parts .part-row").count();
    const box = (more) => ({ name: "a", size: [8, 8, 8], palette: {}, parts: [{ name: "b", shape: "box", at: [1, 1, 1], size: [4, 4, 4], colour: "red", ...more }] });
    for (const recipe of [{ ...box(), parts: [] }, box({ cut: true }), box({ size: [0, 4, 4] }), box({ at: [60, 1, 1] }), { ...box(), size: [10000, 8, 8] }, { ...box(), size: ["a", 8, 8] }, { ...box(), name: undefined }]) {
      await page.evaluate(() => { document.getElementById("status").textContent = ""; }); await page.fill("#recipe-input", JSON.stringify(recipe)); await page.click("#build-recipe"); await page.waitForFunction(() => /Could not build/.test(document.getElementById("status").textContent), null, { timeout: 5000 }); assert.equal(await page.locator("#parts .part-row").count(), before, "the old thing stays whole");
    }
    await page.route("**/templates/barn/recipe.json", async (route) => { await new Promise((go) => { setTimeout(go, 1500); }); await route.continue(); });
    await page.click('[data-template="barn"]'); await page.click('[data-template="well"]'); await page.waitForTimeout(2500); assert.match(await lines(page, "status"), /^well/);
  });
});

test("sounds: the saved sound is the sound, also after a song, and every length slider works", how, async () => {
  await withSite(async (browser, url) => {
    const page = await browser.newPage(); page.setDefaultTimeout(60000); await page.goto(url("audio/index.html"));
    await page.click("#play-btn"); await page.waitForFunction(() => /^(Playing|Sound rendered)/.test(document.getElementById("audio-status").textContent)); const sound = await saved(page, "#download-btn");
    await page.click("#make-music-btn"); await page.waitForFunction(() => /music|Music rendered/.test(document.getElementById("audio-status").textContent) && !document.getElementById("make-music-btn").disabled); const again = await saved(page, "#download-btn"); assert.equal(again.name, sound.name); assert.ok(again.bytes.equals(sound.bytes), `${again.bytes.length} bytes, not ${sound.bytes.length}`);
    for (const kind of await page.$$eval(".sound-btn", (all) => all.map((b) => b.dataset.kind))) { await page.evaluate((k) => document.querySelector(`.sound-btn[data-kind="${k}"]`).click(), kind); const { max, value } = await page.$eval("#in-length", (i) => ({ max: Number(i.max), value: Number(i.value) })); assert.ok(max > 0 && max <= 15 && value > 0 && value <= max, `${kind}: ${value} of ${max}`); assert.doesNotMatch(await lines(page, "out-length"), /NaN/); }
  });
});

test("studio: my own thing stays when the first one loads late; a pack that fails says so; a broken saved list opens", how, async () => {
  await withSite(async (browser, url) => {
    const page = await browser.newPage(); page.setDefaultTimeout(30000); await page.addInitScript(() => { for (const k of ["comet-pack"]) if (!localStorage.getItem(k)) localStorage.setItem(k, "[null]"); });
    await page.route("**/templates/index.json", async (route) => { await new Promise((go) => { setTimeout(go, 2000); }); await route.continue(); }); await page.goto(url("studio.html"));
    await page.evaluate(() => { document.getElementById("ask").open = true; }); await page.fill("#answer", JSON.stringify({ kind: "coin", seed: 3 })); await page.click("#use"); await page.waitForTimeout(3500); assert.ok(await page.isVisible("#audio"), "the coin is still there");
    await page.click("#add"); await page.route("**/*.gd", (route) => route.abort()); await page.click("#download"); await page.waitForFunction(() => /could not be made/.test(document.getElementById("status").textContent)); assert.equal(await page.isDisabled("#download"), false);
  });
});
