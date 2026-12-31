// The low-poly page on a phone: the library shows, words make a person, it walks and saves. Needs Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";
import { LIBRARY } from "../site/lowpoly/library.mjs";

test("Low poly people: library, words, moves, choices and a GLB on a phone", { skip: chromium ? false : "no playwright here", timeout: 120000 }, () => withSite(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), wrong = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  await page.goto(url("lowpoly.html"));
  await page.waitForFunction((n) => [...document.querySelectorAll("#library img")].filter((i) => i.src.startsWith("data:image/png")).length === n, LIBRARY.length, { timeout: 60000 });
  await page.fill("#words", "red witch with a sword and a banana");
  await page.click("#ask button");
  assert.equal(await page.textContent("#said"), "Made: witch, red outfit, sword. Left out: banana.");
  assert.equal(await page.inputValue("#hand"), "sword");
  await page.getByRole("button", { name: "Walk" }).click();
  const first = await page.evaluate(() => document.getElementById("view").toDataURL());
  await page.waitForTimeout(400);
  assert.notEqual(await page.evaluate(() => document.getElementById("view").toDataURL()), first, "it walks");
  await page.selectOption("#hat", "no hat");
  assert.match(await page.textContent("#said"), /^Changed/);
  await page.locator('#library button[data-name="old_sage"]').click();
  assert.equal(await page.textContent("#said"), "Old sage.");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(download.suggestedFilename(), "old_sage.glb");
  assert.equal(fs.readFileSync(await download.path()).subarray(0, 4).toString(), "glTF");
  assert.deepEqual(wrong, []);
}));
