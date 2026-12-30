// The hero pages in a real browser, on a phone. Skipped where Playwright is not installed.
// node --test tests/hero_browser.test.mjs     (SHOTS=folder keeps pictures)
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { /* not installed */ }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), site = path.join(root, "dist", "site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };

export async function withSite(run) {
  execFileSync("python3", [path.join(root, "tools", "make_site.py")], { stdio: "pipe" });
  const server = http.createServer((req, res) => {
    const file = path.join(site, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!file.startsWith(site) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch();
  try {
    await run(browser, (name) => `http://127.0.0.1:${server.address().port}/${name}`);
  } finally {
    await browser.close();
    server.close();
  }
}

// Count what the graphics card is asked to draw.
const COUNT = () => {
  window.__draws = 0;
  for (const name of ["drawElements", "drawArrays"]) {
    const real = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function counted(...args) { window.__draws += 1; return real.apply(this, args); };
  }
};

test("on a phone each hero page shows the same big hero and draws nothing while still", { skip: !chromium, timeout: 240000 }, async () => {
  await withSite(async (browser, url) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.addInitScript(COUNT);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    for (const name of ["make.html", "character.html", "workshop.html"]) {
      await page.goto(url(name));
      await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
      const box = await page.locator(".hero-stage > canvas").first().boundingBox();
      assert.ok(box.height >= 844 / 2 && box.y + box.height <= 844, `${name}: the hero at ${box.y}, ${box.height} tall`);
      if (name === "character.html") await page.click("#play"); // it moves until you pause it
      await page.waitForTimeout(800);
      const before = await page.evaluate(() => window.__draws);
      await page.waitForTimeout(1000);
      assert.equal(await page.evaluate(() => window.__draws) - before, 0, `${name}: draws while nothing moves`);
      assert.ok(before > 0, name);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways scroll`);
    }
    await page.goto(url("make.html"));
    await page.waitForFunction(() => window.__heroReady === true);
    // Typing is enough; the line says what was read; Save gives the files; Undo goes back.
    await page.fill("#words", "green pirate jetpack");
    await page.waitForFunction(() => /pirate/.test(localStorage.getItem("comet.workshop") || ""));
    assert.equal(await page.locator("#said").textContent(), "Understood: green, pirate. Not known yet: jetpack.");
    await page.click("#save");
    for (const [kind, file] of [["glb", /\.glb$/], ["picture", /pirate_hero\.png$/], ["sheet", /_walk\.png$/], ["godot", /godot\.zip$/], ["recipe", /pirate_hero\.json$/]]) {
      const [got] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click(`[data-save="${kind}"]`)]);
      assert.match(got.suggestedFilename(), file);
    }
    await page.keyboard.press("Escape");
    await page.click('[data-preset="wizard"]');
    await page.click('[data-look="voxels"]');
    await page.click("#undo");
    await page.click("#undo");
    assert.match(await page.evaluate(() => localStorage.getItem("comet.workshop")), /pirate_hero/);
    await page.goto(url("workshop.html"));
    await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
    assert.match(await page.locator("#status").textContent(), /saved hero is ready/);
    assert.match(await page.evaluate(() => localStorage.getItem("comet.workshop")), /pirate_hero/);
    // One press of the slider pulls a block hero apart, and it stays apart.
    await page.goto(url("workshop.html"));
    await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
    const top = () => page.evaluate(() => window.__workshop.boxes().head.y0);
    const together = await top();
    await page.locator("#apart").press("End");
    assert.ok(Math.abs(await top() - together) > 8, `the head stayed at ${together}`);
    // A sheet in any move: the right size, and the feet of the standing hero on the pivot's line.
    for (const look of ["blocks", "classic"]) {
      const got = await page.evaluate(async (look) => {
        const { createHeroStage } = await import("./hero-stage.js");
        const { heroSheet } = await import("./hero-sheet.js");
        const { heroOf } = await import("./cast.js");
        const canvas = document.body.appendChild(Object.assign(document.createElement("canvas"), { style: "width:200px;height:200px" }));
        const stage = await createHeroStage(canvas);
        const drawn = stage.show(heroOf("knight"), look);
        const { canvas: sheet, meta } = heroSheet(stage.viewer, drawn, { id: "idle", frames: 8, seconds: 2 }, 8);
        const data = sheet.getContext("2d").getImageData(0, 0, 128, 128).data;
        let low = 0, high = 127, edge = false;
        for (let y = 0; y < 128; y += 1) for (let x = 0; x < 128; x += 1) {
          if (data[(y * 128 + x) * 4 + 3] < 128) continue;
          low = Math.max(low, y);
          high = Math.min(high, y);
          if (x === 0 || x === 127 || y === 0 || y === 127) edge = true;
        }
        return { size: [sheet.width, sheet.height], rows: meta.rows.length, pivot: meta.pivot, low, high, edge };
      }, look);
      assert.deepEqual([got.size, got.rows], [[1024, 1024], 8], look);
      assert.ok(Math.abs(got.low - got.pivot[1]) <= 12 && !got.edge && got.low - got.high > 60, `${look}: ${JSON.stringify(got)}`);
    }
    // Moves: every move changes the picture, a step shows one picture, and both files are saved.
    await page.goto(url("character.html"));
    await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
    await page.click("#play");
    const shot = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(document.getElementById("stage").toDataURL())))));
    for (const move of ["walk", "run", "jump", "strike", "dash", "hurt", "win", "idle"]) {
      await page.click(`[data-move="${move}"]`);
      const first = await shot();
      await page.click("#on");
      await page.click("#on");
      await page.click("#on");
      assert.notEqual(await shot(), first, `${move}: a step on changes the picture`);
      assert.match(await page.locator("#said").textContent(), /picture 4 of/);
    }
    await page.selectOption("#sides", "8");
    await page.click("#turn");
    await page.click('[data-look="classic"]');
    for (const [id, file] of [["save-png", /_idle\.png$/], ["save-json", /_idle\.json$/], ["save-recipe", /hero\.json$/]]) {
      const [got] = await Promise.all([page.waitForEvent("download", { timeout: 120000 }), page.click(`#${id}`)]);
      assert.match(got.suggestedFilename(), file);
      if (id === "save-json") assert.equal(JSON.parse(fs.readFileSync(await got.path())).rows.length, 8);
    }
    // Make: the look buttons show the hero you have, not always a knight.
    await page.goto(url("make.html"));
    await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
    const looks = async (hero) => {
      const old = await page.evaluate(() => [...document.querySelectorAll("#looks img")].map((i) => i.src));
      await page.click(`[data-preset="${hero}"]`);
      await page.waitForFunction((was) => [...document.querySelectorAll("#looks img")].every((i, n) => i.src.startsWith("data:") && i.src !== was[n]), old, { timeout: 60000 });
      return page.evaluate(() => [...document.querySelectorAll("#looks img")].map((i) => i.src));
    };
    const all = [...await looks("small hero"), ...await looks("pirate")];
    assert.equal(new Set(all).size, 6, "three looks of two heroes: six pictures");
    // The workshop: no page scroll, choices are pictures, and Ctrl+Z goes both ways.
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      await page.goto(url("workshop.html"));
      await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${width}: the page does not scroll`);
      const tools = await page.locator(".tools").boundingBox();
      assert.ok(tools.y + tools.height <= height, `${width}: the tools are on the screen`);
      await page.click('[data-go="swap"]');
      await page.click('[data-place="headwear"]');
      await page.waitForFunction(() => [...document.querySelectorAll("#choices button")].every((b) => !b.querySelector("img") || b.querySelector("img").src.startsWith("data:")), null, { timeout: 120000 });
      const hats = await page.evaluate(() => [...document.querySelectorAll("#choices img")].map((i) => i.src));
      assert.ok(hats.length >= 9 && new Set(hats).size === hats.length, `${width}: every hat has its own picture`);
      const hero = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("comet.workshop")).recipe.parts));
      const before = await hero();
      await page.click('[data-choice="wizard"]');
      const after = await hero();
      await page.locator("#stage").focus();
      await page.keyboard.press("Control+z");
      assert.equal(await hero(), before, `${width}: Ctrl Z takes it back`);
      await page.keyboard.press("Control+Shift+z");
      assert.equal(await hero(), after, `${width}: and Redo brings it again`);
      const box = await page.locator("#stage").boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= height, `${width}: the hero stays on screen`);
    }
    assert.deepEqual(errors, []);
  });
});
