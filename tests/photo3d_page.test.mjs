// The Photo to 3D page on a phone: a picture becomes a model that saves, and a busy one is refused. Needs Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, withSite } from "./studio_site.mjs";
import { encodePng } from "../mcp/png.mjs";
import { frogViews, paper } from "./photo_views_things.mjs";

const file = (name, p) => ({ name, mimeType: "image/png", buffer: Buffer.from(encodePng(p.width, p.height, p.rgba)) });

test("Photo to 3D: views become a model and a GLB, a busy background gets a plain message", { skip: chromium ? false : "no playwright here", timeout: 120000 }, () => withSite(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), wrong = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  await page.goto(url("photo3d.html"));
  assert.equal(await page.locator("#view").isVisible(), false, "no empty box before a picture");
  await page.setInputFiles("#file", file("frog.png", frogViews()));
  await page.getByText("Done, from 3 views.").waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.screenshot({ path: "/tmp/photo3d-phone.png", fullPage: true });
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  const saved = fs.readFileSync(await download.path());
  assert.equal(saved.toString("ascii", 0, 4), "glTF");
  // The picture is in the file, as a texture that the material uses; no colours on the points.
  const doc = JSON.parse(saved.toString("utf8", 20, 20 + saved.readUInt32LE(12))), png = 28 + saved.readUInt32LE(12) + doc.bufferViews[doc.images[0].bufferView].byteOffset;
  assert.equal(saved.toString("latin1", png + 1, png + 4), "PNG");
  assert.deepEqual(Object.keys(doc.meshes[0].primitives[0].attributes), ["POSITION", "NORMAL", "TEXCOORD_0"]);
  assert.equal(doc.materials[0].pbrMetallicRoughness.baseColorTexture.index, 0);
  const busy = paper(120, 120);
  for (let x = 0; x < 120; x += 8) busy.box(x, 0, x + 4, 120, [20, 20, 20]);
  await page.setInputFiles("#file", file("busy.png", busy));
  await page.getByText("The background is not plain.").waitFor();
  assert.equal(await page.locator("#save").isDisabled(), true);
  assert.equal(await page.locator("#view").isVisible(), false, "the old model is gone");
  // A white shirt on white is whole; a shirt the background swallows is never "Done".
  await page.setInputFiles("#file", fileURLToPath(new URL("./photos/figure_white_views.jpg", import.meta.url)));
  await page.getByText("Done, from 3 views.").waitFor();
  // A thin stick in the hand: the page says what became of it.
  const stick = paper(400, 600); stick.box(0, 0, 400, 600, [30, 200, 80]); stick.box(150, 120, 250, 560, [150, 70, 60]); stick.oval(200, 80, 40, 50, [205, 150, 120]); stick.box(245, 200, 300, 230, [150, 70, 60]); stick.box(296, 60, 299, 300, [90, 60, 40]);
  await page.setInputFiles("#file", file("stick.png", stick));
  await page.getByText("made thicker so that it holds").waitFor();
  assert.match(await page.locator("#status").textContent(), /^Only a try, from one picture: the sides and the back are a guess\. .*three views/);
  const torn = paper(200, 300);
  torn.oval(100, 50, 30, 35, [200, 150, 120]); torn.box(60, 180, 140, 280, [60, 80, 140]);
  await page.setInputFiles("#file", file("torn.png", torn));
  await page.getByText("Parts of the figure came loose").waitFor();
  assert.match(await page.locator("#status").textContent(), /green background/);
  assert.equal(await page.locator("#save").isDisabled(), true);
  assert.equal(await page.locator("#view").isVisible(), false);
  assert.deepEqual(wrong, []);
}));
