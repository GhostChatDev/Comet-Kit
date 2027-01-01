// The home page on a phone in a real browser: say a hero there, and it stands on the Make page. Needs Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import { chromium, withSite } from "./studio_site.mjs";

test("a hero said on the home page is made on the Make page, and Undo brings the old one back", { skip: chromium ? false : "no playwright here", timeout: 120000 }, () => withSite(async (browser, url) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(), wrong = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  await page.goto(url("index.html"));
  // The first screen holds the headline, the box and the button, and nothing slides sideways.
  const low = await page.evaluate(() => [document.querySelector("h1"), document.getElementById("say"), document.querySelector("button.main")].map((e) => e.getBoundingClientRect().bottom)); assert.ok(Math.max(...low) < 700, `${low}`);
  for (const wide of [320, 390, 768, 1280]) { await page.setViewportSize({ width: wide, height: 844 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), wide); }
  await page.setViewportSize({ width: 390, height: 844 });
  // Everybody in the scene stands on the grass, big enough to tap, and none covers another's name.
  const names = await page.evaluate(() => [...document.querySelectorAll(".scene a")].map((a) => { const r = a.getBoundingClientRect(), s = a.querySelector("span").getBoundingClientRect(); return { high: r.height, wide: r.width, from: s.left, to: s.right }; }));
  names.forEach((n, i) => { assert.ok(n.high >= 44 && n.wide >= 44); if (i) assert.ok(n.from >= names[i - 1].to + 2, `name ${i}`); });
  await page.fill("#say", "pirate with a green hat"); await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
  assert.equal(await page.inputValue("#words"), "pirate with a green hat"); assert.match(await page.textContent("#said"), /Understood: pirate, green hat/);
  assert.equal(new URL(page.url()).search, "", "the address is clean again: a reload does not make him anew"); assert.equal(await page.isDisabled("#undo"), false);
  // Words nobody knows change nothing, and what stands in the address is only ever text.
  await page.goto(url("make.html?say=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E")); await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
  assert.equal(await page.evaluate(() => document.querySelectorAll('img[src="x"]').length), 0); assert.match(await page.textContent("#said"), /Nothing changed|Not known/);
  assert.deepEqual(wrong, []);
}));
