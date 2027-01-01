// The flying logo and the number on the create page: it only grows, and it says 100 only when the thing is finished.   node --test tests/create_comet.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { counter, STEPS } from "../site/create/comet.js";
import { chromium, withSite } from "./studio_site.mjs";

const grows = (list) => list.every((n, i) => !i || n >= list[i - 1]);

test("the number grows through every step, also over three tries, and never says 100 by itself", () => {
  const clock = counter(), seen = [];
  for (const step of ["pick", "write", "make", "measured", "make", "measured", "look", "make", "measured", "look"]) { clock.step(step); for (let i = 0; i < 400; i += 1) seen.push(clock.after(0.1)); }
  assert.ok(grows(seen)); assert.ok(seen.at(-1) < 100); assert.ok(seen.at(-1) > 90); assert.ok(seen.every(Number.isInteger));
  const quick = counter(); quick.step("pick"); quick.after(0.01); quick.step("look"); assert.ok(quick.after(0) >= STEPS.look[0], "a later step begins at its own place");
});

test("the logo file still has the parts that the page moves", () => {
  const body = fs.readFileSync(new URL("../site/assets/comet-kit.svg", import.meta.url), "utf8").replace(/<defs>[\s\S]*?<\/defs>/, ""); let deep = 0; const top = [];
  for (const [, close, tag, self] of body.matchAll(/<(\/?)(svg|g|path|circle|ellipse)\b[^>]*?(\/?)>/g)) { if (close) { deep -= 1; continue; } if (deep === 1) top.push(tag); if (!self) deep += 1; }
  assert.deepEqual(top, ["g", "path", "path", "path", "g", "circle", "path", "g", "g", "path", "circle", "circle"], "site/create-comet.css names them by this order");
});

test("create: the comet flies on the empty stage and counts while something is made", { skip: !chromium, timeout: 120000 }, async () => {
  const roof = { plan: [{ says: "the roof is blue", fact: "roof colour", want: "#3f6fa8" }], recipe: { kind: "house", of: "cottage", look: "low", colours: { roof: "#3f6fa8" } } };
  await withSite(async (browser, url) => {
    await Promise.all([[390, 844], [1280, 860]].map(async ([width, height]) => {
      const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), errors = [], left = [{ tool: "house", why: "A house." }, roof, { good: true, opinion: "Clear." }, { cannot: "That is not a thing." }];
      page.setDefaultTimeout(60000); page.on("pageerror", (e) => errors.push(e.message));
      await context.route((u) => u.hostname !== "127.0.0.1", async (route) => {
        const json = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
        if (route.request().url().endsWith("/models")) return json({ data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] });
        await new Promise((r) => setTimeout(r, 700)); return json({ choices: [{ message: { content: JSON.stringify(left.shift()) } }], usage: { cost: 0.01 } });
      });
      const state = () => page.evaluate(() => { const box = document.getElementById("comet"), shown = (q) => getComputedStyle(box.querySelector(q)).display !== "none"; return { flies: getComputedStyle(box).visibility === "visible", words: shown("h2"), number: shown(".count"), ready: document.getElementById("ready").getClientRects().length > 0 }; });
      const type = async (words) => { await page.evaluate(() => { const box = document.querySelector(".percent"); window.seen = []; window.watch?.disconnect(); window.watch = new MutationObserver(() => window.seen.push(parseInt(box.textContent, 10))); window.watch.observe(box, { childList: true }); }); await page.fill("#idea", words); await page.click("#go"); };
      const idle = () => page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false"), seen = () => page.evaluate(() => window.seen);
      await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady && document.querySelector("#comet svg"));
      assert.deepEqual(await state(), { flies: true, words: true, number: false, ready: true }); assert.ok(await page.evaluate(() => document.getElementById("comet").getAnimations({ subtree: true }).length) > 20, "it moves");
      await page.evaluate(() => { document.getElementById("ai").open = true; }); await page.fill("#key", "made-up-for-this-test"); await page.locator("#key").blur();

      await type("a low poly cottage with a blue roof"); await page.waitForFunction(() => window.seen.at(-1) > 5);
      assert.deepEqual(await state(), { flies: true, words: false, number: true, ready: true }); assert.match(await page.textContent(".count"), /\d+%Comet is generating your prompt/); assert.ok(Number(await page.getAttribute("#comet .bar", "aria-valuenow")) > 0);
      assert.ok(await page.evaluate(() => { const r = document.getElementById("stage").getBoundingClientRect(); return r.top > -40 && r.top < innerHeight / 2; }), "the stage is in sight");
      await idle(); const all = await seen(); assert.ok(grows(all), all.join(" ")); assert.equal(all.at(-1), 100); assert.equal(all.filter((n) => n === 100).length, 1); assert.ok(all.length > 15, "it moves on while it waits");
      await page.waitForFunction(() => getComputedStyle(document.getElementById("comet")).visibility === "hidden"); assert.match(await page.textContent("#status"), /^Finished/); assert.equal((await state()).ready, false);

      await type("and now a cloud of nothing"); await page.waitForFunction(() => window.seen.at(-1) > 11); assert.equal((await state()).flies, true); await idle(); assert.ok(!(await seen()).includes(100), "nothing was made, so it never says 100"); assert.match(await page.textContent("#status"), /Nothing was changed/);
      await page.waitForFunction(() => getComputedStyle(document.getElementById("comet")).visibility === "hidden");
      // Made, but not what the plan says: it is shown, and it is not called 100.
      await page.click("#tab-code"); await page.fill("#code", JSON.stringify({ ...roof.recipe, colours: { roof: "#3f8a4a" } })); await page.evaluate(() => { window.seen = []; }); await page.click("#run"); await page.waitForFunction(() => window.seen.length > 1); await idle();
      assert.match(await page.textContent("#status"), /^Not finished/); assert.ok(!(await seen()).includes(100), "not finished is not 100"); await page.click("#tab-prompt"); await page.waitForFunction(() => getComputedStyle(document.getElementById("comet")).visibility === "hidden");

      await page.click("#fresh"); await page.waitForFunction(() => getComputedStyle(document.getElementById("comet")).visibility === "visible"); assert.deepEqual(await state(), { flies: true, words: true, number: false, ready: true });
      await page.emulateMedia({ reducedMotion: "reduce" }); assert.equal(await page.evaluate(() => document.getElementById("comet").getAnimations({ subtree: true }).length), 0, "it stands still for who asks for calm");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); assert.deepEqual(errors, []); await context.close();
    }));
  });
});
