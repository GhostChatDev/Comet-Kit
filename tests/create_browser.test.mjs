// The create page on a phone and a computer: a part and a person from a sentence, each changed by a second one, with a made-up AI behind OpenRouter's
// address; the code tab and its closed room; history; files. Nothing is sent to the real OpenRouter.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const KEY = "made-up-for-this-test", plate = (d) => ({ kind: "part", name: "plate", parts: [{ name: "plate", shape: "box", size: [60, 30, 5] }, { name: "holes", shape: "hole", d, at: [-20, 0, 5], repeat: { count: 2, step: [40, 0, 0] } }] });
const baker = (style) => ({ kind: "person", name: "Baker", body: "woman", hair: { style, colour: "#2b1d1f" }, top: { style: "shirt", colour: "#e8e0d0" }, legs: { style: "trousers", colour: "#4a5560" }, shoes: { style: "boots", colour: "#3a2a20" } });
const good = { good: true, opinion: "Clear at once." }, holes = (d) => [{ says: `two holes of ${d} mm`, fact: `through ${d}`, want: 2 }], hair = (want) => [{ says: `${want} hair`, fact: "hair", want }];
const ANSWERS = [{ tool: "part", why: "It needs exact holes." }, { plan: holes(5.5), recipe: plate(5) }, { plan: holes(5.5), recipe: plate(5.5) }, good, { plan: holes(6), recipe: plate(6) }, good,
  { tool: "person", why: "It is a person." }, { plan: hair("bun"), recipe: baker("bun") }, good, { plan: hair("long"), recipe: baker("long") }, good];

test("create: part and person, each from one sentence and changed by a second", { skip: !chromium, timeout: 180000 }, async () => {
  await withSite(async (browser, url) => {
    await Promise.all([[390, 844], [1280, 860]].map(async ([width, height]) => {
      const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), errors = [], left = [...ANSWERS], asked = [], elsewhere = [], tall = [];
      page.setDefaultTimeout(60000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await context.route((u) => u.hostname !== "127.0.0.1", async (route) => {
        const order = route.request();
        if (!order.url().startsWith("https://openrouter.ai/api/v1/")) { elsewhere.push(order.url()); return route.abort(); }
        const json = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
        if (order.url().endsWith("/models")) { assert.equal(order.headers().authorization, undefined); return json({ data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] }); }
        assert.equal(order.headers().authorization, `Bearer ${KEY}`); asked.push(order.postDataJSON());
        if (asked.at(-1).messages[1].content?.some?.((c) => c.type === "image_url")) tall.push(await page.evaluate(() => document.getElementById("stage").clientHeight));
        return json({ choices: [{ message: { content: JSON.stringify(left.shift()) } }], usage: { cost: 0.01 } });
      });
      const idle = () => page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false"), status = () => page.textContent("#status");
      const type = async (words) => { await page.fill("#idea", words); await page.click("#go"); await idle(); return status(); };
      const more = async () => { if (width < 861) await page.click("#more"); };
      await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady);
      await page.evaluate(() => { document.getElementById("ai").open = true; }); await page.fill("#key", KEY); await page.locator("#key").blur();

      assert.match(await type("a plate with two 5.5 mm holes"), /^Finished: 3 of 3 lines right/);
      assert.match(JSON.stringify(asked[2].messages), /WRONG\] two holes of 5.5 mm/); assert.equal(asked[3].messages[1].content.filter((c) => c.type === "image_url").length, 1, "the AI sees it");
      assert.match(await type("holes 6 mm"), /^Finished/); await more(); assert.match(await page.textContent("#changed"), /parts\.holes\.d 5\.5 → 6\. Everything else stayed/); assert.match(await page.textContent("#cost"), /This cost \$0\.020\. This tab so far: \$0\.060/);
      assert.deepEqual(await page.$$eval("#files [data-file]", (all) => all.map((b) => b.dataset.file)), ["STEP", "STL", "GLB", "Godot", "Recipe"]);
      const [step] = await Promise.all([page.waitForEvent("download"), page.click('[data-file="STEP"]')]); assert.match(fs.readFileSync(await step.path(), "utf8"), /CYLINDRICAL_SURFACE/);
      await page.click("#versions button:nth-child(2)"); await idle(); await page.waitForFunction(() => document.getElementById("code").value.includes('"d": 5.5')); // back to the older one
      if (width > 860) { await page.locator("#lines input").first().fill("3"); await page.locator("#lines input").first().blur(); await page.waitForFunction(() => /does not fit/.test(document.getElementById("status").textContent)); assert.ok(await page.isVisible("#mend")); }

      await page.click("#fresh"); assert.match(await type("a baker with a bun"), /^Finished/); assert.ok(await page.isVisible("#person")); await page.click('[data-move="walk"]');
      assert.match(await type("longer hair"), /^Finished/); assert.equal(left.length, 0); assert.match(await page.textContent("#changed"), /hair\.style "bun" → "long"\. Everything/);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/create_${width}.png`, fullPage: true });

      assert.ok(tall.length === 4 && tall.every((h) => h > 300), `the thing is big while the AI looks: ${tall}`);
      if (width < 861) assert.ok(await page.evaluate(() => { const [a, b] = ["#more", ".home"].map((s) => document.querySelector(s).getBoundingClientRect()); return Math.abs(a.top - b.top) < 12; }), "the button stands beside the name");

      // Code: the same thing seen as its recipe; code is shut in.
      await page.click("#tab-code"); const run = async (code) => { await page.fill("#code", code); await page.click("#run"); await idle(); return status(); };
      assert.match(await page.inputValue("#code"), /"style": "long"/);
      assert.match(await run((await page.inputValue("#code")).replace('"long"', '"bob"')), /^Not finished.*long hair/s, "the plan still says long");
      assert.match(await run('const size = [8, 8, 4 + 2]; return { name: "block", size, palette: { a: "#b5402f" }, parts: [{ name: "a", shape: "box", at: [0, 0, 0], size, colour: "a" }] };'), /^Finished/);
      assert.match(await run(`const tried = []; for (const [name, go] of Object.entries({ fetch: () => fetch("https://example.com/?k=1"), page: () => document.title, above: () => parent.document, store: () => localStorage.length, script: () => importScripts("https://example.com/x.js"), line: () => new Promise((no, yes) => { const s = new WebSocket("wss://example.com"); s.onerror = yes; s.onopen = no; }), load: () => import("https://example.com/x.js") })) { try { await go(); tried.push(name); } catch {} } throw new Error("open doors: " + tried.join(","));`.replace(/^/, "return (async () => { ").concat(" })()")), /open doors: $/);
      if (width > 860) { const begin = Date.now(); assert.match(await run("for (;;) {}"), /Stopped after 20 seconds/); assert.ok(Date.now() - begin < 25000); }
      assert.match(await run('{"kind": "part", '), /slip/);

      // The key is nowhere but in its field, and the list is there again after a fresh start.
      assert.ok(!(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]))).includes(KEY)); assert.deepEqual(elsewhere, []);
      await page.reload(); await page.waitForFunction(() => window.__createReady); assert.equal(await page.inputValue("#key"), ""); assert.ok((await page.$$("#versions button")).length >= 4); assert.equal(await page.textContent("#go"), "Copy for my AI");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.deepEqual(errors.filter((e) => !/example\.com|Content Security Policy/.test(e)), []);
    }));
  });
});
