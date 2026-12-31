// The Photo to 3D page on a phone: a picture becomes a model that saves, and a busy one is refused. Needs Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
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
  assert.equal(fs.readFileSync(await download.path()).toString("ascii", 0, 4), "glTF");
  const busy = paper(120, 120);
  for (let x = 0; x < 120; x += 8) busy.box(x, 0, x + 4, 120, [20, 20, 20]);
  await page.setInputFiles("#file", file("busy.png", busy));
  await page.getByText("The background is not plain.").waitFor();
  assert.equal(await page.locator("#save").isDisabled(), true);
  assert.equal(await page.locator("#view").isVisible(), false, "the old model is gone");
  assert.deepEqual(wrong, []);
}));
