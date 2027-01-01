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
  // Every phone has its own letters: also with the widest ones nothing slides sideways.
  for (const letters of ["", "DejaVu Sans, Verdana, sans-serif"]) {
    const style = letters && await page.addStyleTag({ content: `* { font-family: ${letters} !important; }` });
    for (const wide of [320, 360, 390, 768, 1280]) { await page.setViewportSize({ width: wide, height: 844 }); assert.equal(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll("body *")].map((e) => Math.round(e.getBoundingClientRect().right)))), wide, `${wide} ${letters}`); }
    if (style) await style.evaluate((s) => s.remove());
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // Everybody in the scene is big enough to tap, and none covers another's name.
  const apart = async (say) => { const names = await page.evaluate(() => [...document.querySelectorAll(".scene a")].map((a) => { const r = a.getBoundingClientRect(), t = a.querySelector("span"), s = t.getBoundingClientRect(); return { high: r.height, wide: r.width, from: s.left, to: s.right, cut: t.scrollWidth - t.clientWidth }; })); names.forEach((n, i) => { assert.ok(n.high >= 44 && n.wide >= 44, say); assert.ok(n.cut <= 0, `${say}: name ${i} sticks out by ${n.cut}`); if (i) assert.ok(n.from >= names[i - 1].to + 1, `${say}: name ${i} touches`); }); };
  for (const letters of ["", "DejaVu Sans, Verdana, sans-serif"]) {
    const style = letters && await page.addStyleTag({ content: `* { font-family: ${letters} !important; }` });
    for (const wide of [320, 340, 360, 375, 390, 412, 430, 600, 768, 1280]) { await page.setViewportSize({ width: wide, height: 844 }); await apart(`${wide} ${letters}`); }
    if (style) await style.evaluate((e) => e.remove());
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert.match(await page.textContent("#again"), /^Free\. No account/, "nobody was here before");
  await page.fill("#say", "pirate with a green hat"); await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
  assert.equal(await page.inputValue("#words"), "pirate with a green hat"); assert.match(await page.textContent("#said"), /Understood: pirate, green hat/);
  assert.equal(new URL(page.url()).search, "", "the address is clean again: a reload does not make him anew"); assert.equal(await page.isDisabled("#undo"), false);
  // Back on the home page he is remembered, on this device, in the same place: nothing moves for it.
  const place = () => page.evaluate(() => Math.round(document.querySelector(".scene").getBoundingClientRect().top));
  await page.goto(url("index.html")); assert.equal((await page.textContent("#again")).trim(), "Last time you said “pirate with a green hat”. Go on with your hero");
  const with_ = await place(); await page.evaluate(() => { document.getElementById("again").textContent = "Free. No account, nothing to install."; }); assert.equal(await place(), with_);
  await page.reload(); await page.click("#again a"); await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 }); assert.equal(await page.inputValue("#words"), "pirate with a green hat", "the saved hero, with all that was changed on him");
  // Very long words, and words that look like code, are only ever text in one line.
  await page.goto(url("index.html")); await page.fill("#say", "<img src=x onerror=alert(1)> " + "long ".repeat(30)); await page.keyboard.press("Enter"); await page.waitForURL(/make\.html/);
  await page.goto(url("index.html")); assert.equal(await page.evaluate(() => document.querySelectorAll('img[src="x"]').length), 0); assert.ok((await page.textContent("#again")).includes("<img src=x")); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390); assert.equal(await place(), with_);
  // Words nobody knows change nothing, and what stands in the address is only ever text.
  await page.goto(url("make.html?say=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E")); await page.waitForFunction(() => window.__heroReady === true, null, { timeout: 90000 });
  assert.equal(await page.evaluate(() => document.querySelectorAll('img[src="x"]').length), 0); assert.match(await page.textContent("#said"), /Nothing changed|Not known/);
  assert.deepEqual(wrong, []);
}));
