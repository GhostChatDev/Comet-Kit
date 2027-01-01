// The Parts page and the exact maker: fetched only when a part is made or a file is wanted, and the files are exact.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const PLATE = { kind: "part", name: "plate", parts: [{ name: "plate", shape: "box", size: [60, 30, 5], round: 4 }, { name: "boss", shape: "cylinder", d: 20, h: 15 }, { name: "holes", shape: "hole", d: 5.5, at: [-20, 0, 5], repeat: { count: 2, step: [40, 0, 0] } }, { name: "soft", shape: "fillet", edges: "plate+boss", r: 2 }] };
test("Parts makes exact parts on a phone and a computer", { skip: !chromium, timeout: 120000 }, async () => {
  await withSite(async (browser, url) => {
    await Promise.all([[390, 844], [1280, 860]].map(async ([width, height]) => {
      const page = await (await browser.newContext({ viewport: { width, height } })).newPage(), errors = [], big = [];
      page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("request", (r) => /\/mech\/engine\//.test(r.url()) && big.push(r.url()));
      const ready = () => page.waitForFunction(() => document.getElementById("status").textContent.startsWith("Ready"), null, { timeout: 60000 }), size = () => page.textContent("#size");
      await page.goto(url("parts.html")); await ready();
      assert.equal(big.length, 0, "opening the page does not fetch the engine");
      const [first] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click("#dl-step")]);
      assert.match(fs.readFileSync(await first.path(), "utf8"), /CYLINDRICAL_SURFACE/, "a file of the first example is exact too");
      assert.ok(big.some((u) => u.endsWith(".wasm"))); assert.match(await size(), /^60 x 30 x 30 mm[\s\S]*Measured: [\d.]+ mm³; holes 2 x 5.5 mm/);
      await page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
      await page.fill("#answer", JSON.stringify(PLATE)); await page.click("#use");
      await page.waitForFunction(() => /^60 x 30 x 15 mm/.test(document.getElementById("size").textContent), null, { timeout: 60000 }); await ready();
      assert.match(await size(), /holes 2 x 5.5 mm; round posts 1 x 20 mm; round edges 4 x radius 4 mm/);
      const [file] = await Promise.all([page.waitForEvent("download"), page.click("#dl-step")]);
      assert.match(fs.readFileSync(await file.path(), "utf8"), /TOROIDAL_SURFACE/, "the soft foot of the boss is a true round");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.deepEqual(errors, []);
      if (process.env.SHOTS) { await page.locator("#stage").scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/parts_${width}.png` }); }
    }));
  });
});
