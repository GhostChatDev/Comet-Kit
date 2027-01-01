// The whole figure, dressed, painted and drawn in a browser, against the numbers of his picture. Needs Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { compare } from "../likeness/compare.mjs";
import { readPicture } from "../photo/read.mjs";

const need = createRequire(import.meta.url); let chromium = null;
try { ({ chromium } = need("playwright")); } catch { /* not installed */ }
const read = (name) => JSON.parse(fs.readFileSync(new URL(`../likeness/figures/${name}.json`, import.meta.url), "utf8"));

test("the wanderer stays as near to his picture as he was, and is painted the same every time", { skip: chromium ? false : "no playwright here", timeout: 120000 }, async () => {
  const { draw, openPage } = need("../tools/likeness.cjs"), browser = await chromium.launch();
  try {
    const page = await openPage(browser), once = async () => (await page.evaluate(draw, { form: read("wanderer"), tall: 776, only: true })).out.front, first = await once();
    assert.ok(first === (await once()), "the same form gives the same picture");
    const got = compare(read("wanderer.goal"), readPicture(Buffer.from(first.split(",")[1], "base64")));
    assert.ok(got.outline > 94, `outline ${got.outline}`); assert.ok(got.proportions > 94, `proportions ${got.proportions}`); assert.ok(got.colour > 80, `colour ${got.colour}`);
    for (const [part, least] of [["hands", 70], ["gloves", 85]]) { const { colour } = got.parts.find((p) => p.name === part); assert.ok(colour > least, `${part} ${colour}`); }
    // The coat is cut in clear planes of light and dark, about as strong as in the picture.
    for (const part of ["chest", "sleeves", "skirt"]) assert.ok(got.planes[part] > 0.8 && got.planes[part] < 1.3, `${part}: light and dark ${got.planes[part]} of the picture's`);
  } finally { await browser.close(); }
});
