// The other tool pages in a real browser, on a phone. Skipped where Playwright is not installed.
// node --test tests/tools_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { chromium, withSite } from "./studio_site.mjs";

const phone = async (browser) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  page.setDefaultTimeout(30000);
  return page;
};

test("ready sounds are a short list that opens one at a time", { skip: !chromium, timeout: 120000 }, async () => {
  await withSite(async (browser, url) => {
    const page = await phone(browser);
    await page.goto(url("audio/templates.html"));
    await page.waitForFunction(() => window.__cometTemplatesReady === true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) < 3600, "a short page");
    assert.equal(await page.locator(".wave-canvas:visible").count(), 0);
    assert.equal(await page.locator(".tpl-play:visible").count(), 32, "every sound plays from the list");
    const names = page.locator(".tpl-name");
    await names.nth(0).click();
    await names.nth(1).click();
    assert.equal(await page.locator(".wave-canvas:visible").count(), 1);
    assert.equal(await names.nth(1).getAttribute("aria-expanded"), "true");
    assert.equal(await names.nth(0).getAttribute("aria-expanded"), "false");
    await names.nth(1).click();
    assert.equal(await page.locator(".wave-canvas:visible").count(), 0);
    assert.deepEqual(page.errors, []);
  });
});

test("the phone's Back button closes the thing in the gallery, not the gallery", { skip: !chromium, timeout: 120000 }, async () => {
  await withSite(async (browser, url) => {
    const page = await phone(browser);
    await page.goto(url("index.html"));
    await page.goto(url("gallery.html"));
    const open = async () => { await page.locator("#grid .card").first().click(); await page.locator("#box[open]").waitFor(); };
    await open();
    await page.goBack();
    await page.locator("#box[open]").waitFor({ state: "detached" });
    assert.match(page.url(), /gallery\.html$/);
    await open();
    await page.click("#close");
    await page.waitForFunction(() => !history.state?.open);
    await page.goBack();
    await page.waitForTimeout(500);
    assert.match(page.url(), /index\.html$/, "one more Back leaves");
    assert.deepEqual(page.errors, []);
  });
});

test("a size of nothing keeps the size boxes and the last good part", { skip: !chromium, timeout: 120000 }, async () => {
  await withSite(async (browser, url) => {
    const page = await phone(browser);
    await page.goto(url("parts.html"));
    await page.waitForFunction(() => document.getElementById("status").textContent.startsWith("Ready"));
    const boxes = await page.locator("#params input").count();
    await page.fill("#p-width", "0");
    await page.press("#p-width", "Tab");
    await page.waitForFunction(() => document.getElementById("status").textContent.startsWith("width cannot be 0"));
    assert.equal(await page.locator("#params input").count(), boxes);
    assert.ok(await page.locator("#stage").isVisible());
    assert.ok(await page.getAttribute("#dl-stl", "href"), "the last good part still downloads");
    await page.fill("#p-width", "70");
    await page.press("#p-width", "Tab");
    await page.waitForFunction(() => document.getElementById("status").textContent.startsWith("Ready"));
    assert.deepEqual(page.errors, []);
  });
});
