// The People page in a real browser: phone, tablet and desktop. Needs Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";
import { SLIDERS } from "../site/person-kit.js";

test("People: big view, sliders with undo, swaps, moves, saving, and it is still there after a refresh", { skip: chromium ? false : "no playwright here", timeout: 180000 }, () => withSite(async (browser, url) => {
  for (const [width, height] of [[390, 844], [820, 1180], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height } }), wrong = [];
    page.on("pageerror", (e) => wrong.push(e.message)); page.on("response", (r) => { if (r.status() >= 400) wrong.push(r.url()); });
    await page.goto(url("people.html?still"));
    await page.locator("html[data-ready=yes]").waitFor({ state: "attached" });
    const seen = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, tall: document.getElementById("view").clientHeight / innerHeight }));
    assert.equal(seen.wide, width); assert.ok(seen.tall >= 0.5, `the view is ${seen.tall} of the screen`);
    const small = await page.evaluate(() => [...document.querySelectorAll("button, a, input")].filter((e) => e.offsetParent).map((e) => [e.id || e.textContent.trim(), e.getBoundingClientRect()]).filter(([, r]) => r.width < 43.9 || r.height < 43.9).map(([n]) => n));
    assert.deepEqual(small, [], "every button is big enough for a thumb");
    if (width === 390) await onPhone(page);
    assert.deepEqual(wrong, []);
    await page.close();
  }
}));

async function onPhone(page) {
  const now = () => page.evaluate(() => window.people.person), picture = () => page.evaluate(() => window.people.stage.picture());
  const before = await now();
  for (const { id, face } of SLIDERS) {
    await page.click(face ? "#tab-face" : "#tab-body");
    const was = await picture();
    await page.locator(`#slide-${id}`).fill("1");
    assert.equal((await now()).sliders[id], 1, id);
    await page.waitForFunction((old) => window.people.stage.picture() !== old, was);
    await page.click("#undo");
    assert.equal((await now()).sliders[id], 0, `${id} undone`);
    assert.equal(await picture(), was, `${id}: undo shows the same person again`);
  }
  assert.deepEqual(await now(), before);
  await page.click("#tab-look");
  for (const pick of ["outfit", "hair", "hairColour", "skin", "eyes"]) {
    const looks = new Set(), buttons = page.locator(`[data-pick=${pick}] button`), n = await buttons.count();
    assert.ok(n >= (pick === "outfit" ? 2 : 3));
    for (let i = 0; i < n; i += 1) { await buttons.nth(i).click(); assert.equal(await buttons.nth(i).getAttribute("aria-pressed"), "true"); await page.evaluate(() => window.people.stage.ready()); looks.add(await picture()); }
    assert.equal(looks.size, n, `${pick}: each one looks different`);
  }
  await page.click("#tab-move");
  for (const name of ["Walk", "Punch", "Stand"]) { await page.getByRole("button", { name, exact: true }).click(); assert.equal(await page.getByRole("button", { name, exact: true }).getAttribute("aria-pressed"), "true"); }
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#save")]), glb = fs.readFileSync(await file.path());
  assert.equal(file.suggestedFilename(), "comet-person.glb"); assert.equal(glb.toString("latin1", 0, 4), "glTF"); assert.ok(glb.length < 3 * 1024 * 1024);
  const kept = await now();
  await page.reload();
  await page.locator("html[data-ready=yes]").waitFor({ state: "attached" });
  assert.deepEqual(await now(), kept, "kept after a refresh");
}
