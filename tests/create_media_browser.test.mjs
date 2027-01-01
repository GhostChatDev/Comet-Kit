// A song, a sheet, a sprite person and a background on the create page, on a phone and a computer, each from one sentence; a made-up AI answers
// behind OpenRouter's address. Python has no network here: that is said, and nothing is pretended.   node --test tests/create_media_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const line = (says, fact, want, more) => ({ says, fact, want, ...more }), good = { good: true, opinion: "Clear at once." }, SHOTS = process.env.SHOTS;
const song = (loop) => ({ kind: "music", style: "calm", tempo: 96, length: 10, loop }), chef = (apron) => ({ kind: "sprite", who: "chef", colours: { apron }, show: "walk" });
const ANSWERS = [{ tool: "song", why: "It is music." }, { plan: [line("10 seconds", "length", 10), line("it loops", "loop", true)], recipe: song(false) }, { plan: [line("10 seconds", "length", 10), line("it loops", "loop", true)], recipe: song(true) },
  { tool: "sheet", why: "A thing from all sides." }, { plan: [line("8 sides", "directions", 8)], recipe: { kind: "sheet", of: "cart", directions: 8 } }, good, { tool: "sprites", why: "Pixel people." }, { plan: [line("a green apron", "apron colour", "#3f8a4a")], recipe: chef("#3f8a4a") }, good,
  { tool: "background", why: "Layers." }, { plan: [line("a forest", "scene", "forest")], recipe: { kind: "background", scene: "forest" } }, good, { plan: [line("at night", "mood", "night")], recipe: { kind: "background", scene: "forest", mood: "night" } }];

test("create: a song that loops, a cart from 8 sides, a green chef and a forest", { skip: !chromium, timeout: 180000 }, async () => {
  await withSite(async (browser, url) => {
    await Promise.all([[390, 844], [1280, 860]].map(async ([width, height]) => {
      const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), errors = [], left = [...ANSWERS], asked = [], python = [];
      page.setDefaultTimeout(60000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await context.route((u) => u.hostname !== "127.0.0.1", async (route) => {
        const order = route.request(), json = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
        if (order.url().startsWith("https://cdn.jsdelivr.net/pyodide/v314.0.8/full/")) { python.push(order.url()); return route.abort(); }
        if (!order.url().startsWith("https://openrouter.ai/api/v1/")) { errors.push(`asked ${order.url()}`); return route.abort(); }
        if (order.url().endsWith("/models")) return json({ data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] });
        asked.push(order.postDataJSON()); return json({ choices: [{ message: { content: JSON.stringify(left.shift()) } }], usage: { cost: 0.01 } });
      });
      const idle = () => page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false"), type = async (words) => { await page.fill("#idea", words); await page.click("#go"); await idle(); return page.textContent("#status"); };
      const still = (id) => page.evaluate((i) => document.getElementById(i).toDataURL(), id), moves = async (id) => { const one = await still(id); await page.waitForFunction(([i, before]) => document.getElementById(i).toDataURL() !== before, [id, one], { timeout: 15000 }); };
      const more = async () => { if (width < 861) await page.click("#more"); }, seen = () => asked.at(-1).messages[1].content.some?.((c) => c.type === "image_url"), shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/media_${name}_${width}.png` }); };
      const take = async (kind) => { await more(); const [got] = await Promise.all([page.waitForEvent("download"), page.click(`[data-file="${kind}"]`)]); const b = fs.readFileSync(await got.path()); await idle(); await more(); return b; };
      await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady);
      await page.evaluate(() => { document.getElementById("ai").open = true; }); await page.fill("#key", "made-up-for-this-test"); await page.locator("#key").blur();

      assert.match(await type("calm music, 10 seconds, as a loop"), /^Finished.*nobody listened yet/); assert.match(JSON.stringify(asked[2].messages), /WRONG\] it loops: wanted yes, measured no/); assert.equal(asked.length, 3, "a song is not looked at");
      // The player needs a moment to open the file; before that it knows no length.
      await page.waitForFunction(() => document.getElementById("audio").readyState >= 1);
      assert.deepEqual(await page.$eval("#audio", (a) => [a.loop, Math.round(a.duration)]), [true, 10]); assert.equal((await take("WAV")).subarray(0, 4).toString(), "RIFF"); await shot("song");

      await page.click("#fresh"); assert.match(await type("the cart from 8 sides"), /^Finished/); assert.ok(seen(), "the AI sees it"); await moves("pixels"); await page.focus("#pixels"); await page.keyboard.press("ArrowRight"); await shot("sheet");
      assert.equal((await take("Godot")).subarray(0, 2).toString(), "PK");

      await page.click("#fresh"); assert.match(await type("the chef with a green apron, walking"), /^Finished/); assert.equal(await page.locator("#moves button").count(), 9); assert.equal(await page.getAttribute('[data-move="walk"]', "aria-pressed"), "true"); await moves("pixels");
      await page.click('[data-move="jump"]'); await moves("pixels"); await shot("sprites"); assert.equal((await take("PNG")).readUInt32BE(16) % JSON.parse(await take("JSON")).cell[0], 0);

      await page.click("#fresh"); assert.match(await type("a forest with falling leaves"), /^Finished/); assert.ok(seen()); await moves("scenery"); await shot("background"); assert.equal((await take("Godot")).subarray(0, 2).toString(), "PK");
      // By night Python draws it, and that does not load: it is said, with the sentence to copy, and the forest by day stays on the stage.
      assert.deepEqual(errors, []); assert.match(await type("by night"), /needs Python, and it did not load here, so nothing was made.*--mood night.*still the one from before/s);
      assert.ok(python.length); assert.ok(errors.every((e) => /^Failed to load resource/.test(e)), errors.join()); errors.length = 0; assert.equal(await page.locator("#versions button").count(), 4); await moves("scenery"); assert.match(await page.textContent("#plan-title ~ #lines"), /a forest/);
      assert.equal(left.length, 0); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); assert.deepEqual(errors, []);
    }));
  });
});
