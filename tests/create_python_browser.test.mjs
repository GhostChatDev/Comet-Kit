// Python in the create page: a background by night is drawn by our own Python files inside the browser, dot for dot what the computer's Python
// draws. Pyodide comes from its address; COMET_PYODIDE may name a folder with its files.   node --test tests/create_python_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { readPicture } from "../mcp/read_picture.mjs";
import { makeAndMeasure } from "../site/create/makers.js";
import { chromium, withSite } from "./studio_site.mjs";

const HERE = process.env.COMET_PYODIDE, python = spawnSync("python3", ["-c", "import numpy, PIL"]).status === 0, wish = { kind: "background", scene: "seaside", mood: "sunset" };
const KIND = { mjs: "text/javascript", json: "application/json", wasm: "application/wasm" };

test("a seaside at sunset, drawn by Python in the page", { skip: !chromium || !python, timeout: 180000 }, async () => {
  await withSite(async (browser, url) => {
    const context = await browser.newContext(), page = await context.newPage(), errors = [], from = new Set();
    page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await context.route((u) => u.hostname !== "127.0.0.1", (route) => {
      const u = new URL(route.request().url()), file = HERE && path.join(HERE, path.basename(u.pathname)); from.add(u.origin);
      return HERE ? route.fulfill({ body: fs.readFileSync(file), contentType: KIND[file.split(".").pop()] || "application/octet-stream", headers: { "access-control-allow-origin": "*" } }) : route.continue();
    });
    await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady);
    const got = await page.evaluate(async (recipe) => {
      const { makeAndMeasure } = await import("./create/makers.js"), made = await makeAndMeasure("background", recipe, [{ says: "at sunset", fact: "mood", want: "sunset" }]); if (made.problem) return made;
      return { wrong: made.lines.filter((l) => l.ok !== true).map((l) => l.says), layers: made.show.layers.map((l) => l.bytes.toBase64?.() ?? btoa(Array.from(l.bytes, (c) => String.fromCharCode(c)).join(""))) };
    }, wish);
    assert.equal(got.problem, undefined); assert.deepEqual(got.wrong, []); assert.deepEqual(errors, []); assert.deepEqual([...from], ["https://cdn.jsdelivr.net"], "nobody else is asked");
    const here = await makeAndMeasure("background", wish); assert.equal(got.layers.length, 7);
    got.layers.forEach((text, i) => assert.equal(Buffer.compare(Buffer.from(readPicture(Buffer.from(text, "base64")).rgba), Buffer.from(here.show.layers[i].picture.data)), 0, here.show.layers[i].name));
  });
});

test("the page keeps its strict rule: only the worker may fetch Python, and it is the same version as on the builder page", () => {
  const read = (f) => fs.readFileSync(new URL(`../site/${f}`, import.meta.url), "utf8"), address = (s) => s.match(/https:\/\/cdn\.jsdelivr\.net\/pyodide\/[^"]+/)[0];
  assert.ok(!/jsdelivr/.test(read("create.html"))); assert.equal(address(read("create/python-worker.js")), address(read("build-worker.js")));
  assert.ok(!/sessionStorage|localStorage|openrouter/i.test(read("create/python-worker.js")));
});
