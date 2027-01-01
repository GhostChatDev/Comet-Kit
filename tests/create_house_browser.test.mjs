// A house, a place, what needs Blender and what has a page of its own on the create page, on a phone and a computer; a made-up AI answers behind OpenRouter's address.
// And the things page: its saved file has the colours in a picture.   node --test tests/create_house_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const line = (says, fact, want) => ({ says, fact, want }), good = { good: true, opinion: "Clear at once." }, SHOTS = process.env.SHOTS, blue = [line("the roof is blue", "roof colour", "#3f6fa8")], cottage = (more) => ({ kind: "house", of: "cottage", look: "low", ...more });
const ANSWERS = [{ tool: "house", why: "A house." }, { plan: blue, recipe: cottage() }, { plan: blue, recipe: cottage({ colours: { roof: "#3f6fa8" } }) }, good, { plan: blue, recipe: cottage({ look: "clay", colours: { roof: "#3f6fa8" } }) },
  { tool: "house", why: "A place." }, { plan: [line("a well", "has well", true)], recipe: { kind: "place", of: "farm", look: "low" } }, good, { tool: "bust", why: "A bust." }];
const book = (glb) => JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()), painted = (glb) => { const b = book(glb); assert.equal(glb.subarray(0, 4).toString(), "glTF"); assert.equal(b.images.length, 1); assert.ok(b.meshes.every((m) => m.primitives.every((p) => p.attributes.COLOR_0 === undefined && p.attributes._WHAT === undefined))); };

test("create: a cottage gets its blue roof, clay needs a computer, a bust has its own page, a farm stands", { skip: !chromium, timeout: 120000 }, async () => {
  await withSite(async (browser, url) => {
    await Promise.all([[390, 844], [1280, 860]].map(async ([width, height]) => {
      const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), errors = [], left = [...ANSWERS], asked = [];
      page.setDefaultTimeout(60000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await context.route((u) => u.hostname !== "127.0.0.1", async (route) => {
        const order = route.request(), json = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
        if (!order.url().startsWith("https://openrouter.ai/api/v1/")) { errors.push(`asked ${order.url()}`); return route.abort(); }
        if (order.url().endsWith("/models")) return json({ data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] });
        asked.push(order.postDataJSON()); return json({ choices: [{ message: { content: JSON.stringify(left.shift()) } }], usage: { cost: 0.01 } });
      });
      const idle = () => page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false"), type = async (words) => { await page.fill("#idea", words); await page.click("#go"); await idle(); return page.textContent("#status"); };
      const more = async () => { if (width < 861) await page.click("#more"); }, seen = () => asked.at(-1).messages[1].content.some?.((c) => c.type === "image_url"), shot = async (name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/house_${name}_${width}.png` }); } };
      const take = async (kind) => { await more(); const [got] = await Promise.all([page.waitForEvent("download"), page.click(`[data-file="${kind}"]`)]); const b = fs.readFileSync(await got.path()); await idle(); await more(); return b; };
      await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady);
      await page.evaluate(() => { document.getElementById("ai").open = true; }); await page.fill("#key", "made-up-for-this-test"); await page.locator("#key").blur();

      assert.match(await type("a low poly cottage with a blue roof"), /^Finished/); assert.match(JSON.stringify(asked[2].messages), /WRONG\] the roof is blue/); assert.ok(seen(), "the AI sees it"); assert.match(await page.textContent("#versions button"), /cottage/); await shot("cottage");
      painted(await take("GLB")); assert.equal((await take("Godot")).subarray(0, 2).toString(), "PK");
      const clay = await type("make it of clay"); assert.match(clay, /needs Blender, and a browser has none, so nothing was made/); assert.match(clay, /still the one from before/); assert.match(clay, /things\/make\.py cottage --look clay --colour "roof=#3f6fa8"/); await shot("clay");

      await page.click("#fresh"); assert.match(await type("a small farm with a well"), /^Finished/); assert.match(await page.textContent("#size"), /44 things/); await shot("farm"); painted(await take("GLB"));
      await context.grantPermissions(["clipboard-read", "clipboard-write"]); const stool = { name: "stool", colours: { wood: "#8a5a35" }, parts: Array.from({ length: 12 }, (_, i) => ({ name: `board ${i}`, shape: "box", colour: "wood", size: [0.3, 0.3, 0.05], at: [0, 0, 0.025 + i * 0.05] })) };
      left.unshift({ tool: "house", why: "Own." }, { plan: [], recipe: { kind: "house", of: stool, look: "toy" } }); await page.click("#fresh"); const own = await type("a stool of twelve boards"); assert.match(own, /more letters, the button copies all/); assert.ok(own.length < 900, String(own.length)); await shot("own");
      await page.click("#status button"); assert.ok((await page.evaluate(() => navigator.clipboard.readText())).includes(JSON.stringify(stool)), "the button copies the whole recipe");
      const apart = await type("a bust of a knight"); assert.match(apart, /not joined to this box yet, so nothing was made/); assert.equal(await page.getAttribute("#status a", "href"), "./detailed-3d.html"); await shot("apart");
      assert.equal(left.length, 0); assert.equal(asked.length, 11, "what needs a computer costs no second question"); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);

      await page.goto(url("things.html#chair-toy")); await page.waitForFunction(() => /KB\. Drag/.test(document.getElementById("said").textContent));
      const [got] = await Promise.all([page.waitForEvent("download"), page.click("#save")]); assert.equal(got.suggestedFilename(), "chair-toy.glb"); painted(fs.readFileSync(await got.path())); assert.deepEqual(errors, []);
    }));
  });
});
