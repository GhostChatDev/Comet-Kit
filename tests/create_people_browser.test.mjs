// People on the create page, on a phone and a computer: a clay hero who waves, a detailed person, a painted person who can be painted on,
// each from one sentence, one of them changed by a second; a made-up AI answers behind OpenRouter's address.   node --test tests/create_people_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const line = (says, fact, want) => ({ says, fact, want }), good = { good: true, opinion: "Clear at once." }, SHOTS = process.env.SHOTS;
const knight = (show, look = "clay") => ({ kind: "hero", words: "knight with a cape", look, colours: { cape: "#2f5fa8" }, show }), mara = { kind: "people", name: "Mara", tall: 1.8, hair: "bob", hairColour: "silver" }, baker = { kind: "painted", who: "baker", age: 40, apron: ["#f4efe2"], hat: ["#ffffff", "toque"], item: ["#a8743f", "peel"], show: "wave" };
// The clay is kneaded on the computer only: it is the slowest of all.
const ANSWERS = {
  hero: (look) => [{ tool: "hero", why: "A clay hero." }, { plan: [line(`made of ${look}`, "look", look), line("a cape", "has cape", true)], recipe: knight("idle", look) }, good, { plan: [line("he waves", "plays first", "wave")], recipe: knight("wave", look) }, good],
  people: () => [{ tool: "people", why: "A fine person." }, { plan: [line("1.8 m", "height", 1.8)], recipe: { ...mara, tall: 1.6 } }, { plan: [line("1.8 m", "height", 1.8)], recipe: mara }, good],
  painted: () => [{ tool: "painted", why: "A painting." }, { plan: [line("a white hat", "hat colour", "#ffffff")], recipe: baker }, good],
};

// One page after the other: they draw without a graphics card, and side by side each waits for the other.
// The phone goes from one kind of person to the next through all three, the computer, which has the slow clay and the whole sheet, in two halves.
for (const [device, width, height, kinds] of [["a phone", 390, 844, ["hero", "people", "painted"]], ["a computer", 1280, 860, ["hero", "people"]], ["a computer", 1280, 860, ["people", "painted"]]]) test(`create on ${device}, ${kinds.join(", then ")}: they move, and are what is downloaded`, { skip: !chromium, timeout: 180000 }, async () => {
  await withSite(async (browser, url) => {
    const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), errors = [], left = kinds.flatMap((kind) => ANSWERS[kind](width > 860 ? "clay" : "blocks")), asked = [];
    page.setDefaultTimeout(60000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await context.route((u) => u.hostname !== "127.0.0.1", async (route) => {
      const order = route.request(), json = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
      if (!order.url().startsWith("https://openrouter.ai/api/v1/")) { errors.push(`asked ${order.url()}`); return route.abort(); }
      if (order.url().endsWith("/models")) return json({ data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] });
      asked.push(order.postDataJSON()); return json({ choices: [{ message: { content: JSON.stringify(left.shift()) } }], usage: { cost: 0.01 } });
    });
    const idle = () => page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false"), status = () => page.textContent("#status"), still = (id) => page.evaluate((i) => document.getElementById(i).toDataURL(), id);
    const type = async (words) => { await page.fill("#idea", words); await page.click("#go"); await idle(); return status(); }, pressed = () => page.$$eval('#moves [aria-pressed="true"]', (all) => all.map((b) => b.dataset.move));
    const moves = async (id) => { const one = await still(id); await page.waitForFunction(([i, before]) => document.getElementById(i).toDataURL() !== before, [id, one], { timeout: 15000 }); }, more = async () => { if (width < 861) await page.click("#more"); };
    const take = async (kind) => { const [got] = await Promise.all([page.waitForEvent("download"), page.click(`[data-file="${kind}"]`)]); const b = fs.readFileSync(await got.path()); await idle(); return b; };
    const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/people_${name}_${width}.png` }); }, glb = (b) => JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
    await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady);
    await page.evaluate(() => { document.getElementById("ai").open = true; }); await page.fill("#key", "made-up-for-this-test"); await page.locator("#key").blur();

    for (const kind of kinds) {
      if (kind !== kinds[0]) await page.click("#fresh");
      if (kind === "hero") {
        assert.match(await type("a knight made of clay"), /^Finished/); assert.equal(await page.locator("#moves button").count(), 25); await moves("moving");
        assert.ok(asked[2].messages[1].content.some((c) => c.type === "image_url"), "the AI sees him"); assert.match(JSON.stringify(asked[2].messages), /two moments of the walk/);
        assert.match(await type("let him wave"), /^Finished/); assert.deepEqual(await pressed(), ["wave"]); await shot("hero"); await page.click('[data-move="run"]'); assert.deepEqual(await pressed(), ["run"]); await moves("moving");
        await more(); assert.match(await page.textContent("#changed"), /show "idle" → "wave"/); assert.equal(glb(await take("GLB")).animations.length, 25); assert.equal((await take("Godot")).subarray(0, 2).toString(), "PK"); await more();
      }
      if (kind === "people") {
        assert.match(await type("a realistic woman, 1.8 m"), /^Finished/); assert.match(JSON.stringify(asked.at(-2).messages), /WRONG\] 1.8 m: wanted 1.8, measured 1.6/); await shot("person"); await page.click('[data-move="walk"]'); await moves("moving");
      }
      if (kind === "painted") {
        assert.match(await type("a painted baker who waves"), /^Finished/); assert.equal(left.length, 0); assert.deepEqual(await pressed(), ["wave"]); await shot("painted"); await moves("painted");
        await more(); if (width > 860) { const json = JSON.parse(await take("JSON")), png = await take("PNG"); assert.deepEqual(json.rows.map((r) => r.clip), ["idle", "walk", "run", "strike", "hurt", "wave"]); assert.equal(png.readUInt32BE(16), json.cell[0] * Math.max(...json.rows.map((r) => r.frames))); }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        // "Paint on them": the painted page opens with this very person, and the one painted there before is one Undo away.
        await page.evaluate(() => localStorage.setItem("comet-painted", "who: old friend\nage: 30")); await page.click('[data-file="Paint on them"]'); await page.waitForURL(/painted\.html/);
        await page.waitForFunction(() => /baker/.test(localStorage.getItem("comet-painted") ?? "")); await page.click("#undo"); await page.waitForFunction(() => /old friend/.test(localStorage.getItem("comet-painted")));
      }
    }
    assert.equal(left.length, 0); assert.deepEqual(errors, []);
  });
});
