// The painted people: the same picture every time, no piece that floats or has a hole, feet on one line, shadows never grey.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { C } from "../painted/people/walker-colours.js";

const need = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = need("playwright")); } catch { /* not installed */ }

test("shadows go to blue violet or wine, never grey", () => {
  for (const [name, [, dark]] of Object.entries(C)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(dark.slice(i, i + 2), 16)), most = Math.max(r, g, b);
    assert.ok(b > g, `${name}: the dark ${dark} has more blue than green`);
    assert.ok((most - Math.min(r, g, b)) / most > .2, `${name}: the dark ${dark} is a colour`);
  }
});

// Runs in the page: paints the figure and measures the see-through part of every piece.
const measure = async (whole) => {
  const { layers, stackUp } = await import("./stack.js"), { walker } = await import("./walker.js");
  const dots = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  const print = async (c) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", dots(c)))].map((v) => v.toString(16).padStart(2, "0")).join("");
  const wide = 660, list = layers(walker, wide), all = stackUp(list), out = { print: await print(all), prints: {} };
  for (const p of list) out.prints[p.name] = await print(p.canvas);
  if (!whole) return out;
  const high = all.height, mask = (c) => { const d = dots(c), m = new Uint8Array(wide * high); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127; return m; };
  const areas = (m, value) => {                                   // connected areas, each as a list of dots
    const seen = new Uint8Array(m.length), found = [];
    for (let s = 0; s < m.length; s++) {
      if (seen[s] || m[s] !== value) continue;
      const a = [s]; seen[s] = 1;
      for (let i = 0; i < a.length; i++) { const x = a[i] % wide; for (const n of [x ? a[i] - 1 : -1, x < wide - 1 ? a[i] + 1 : -1, a[i] - wide, a[i] + wide]) if (n >= 0 && n < m.length && !seen[n] && m[n] === value) { seen[n] = 1; a.push(n); } }
      found.push(a);
    }
    return found;
  };
  const m = mask(all), masks = list.map((p) => mask(p.canvas)), k = wide / walker.at[2];
  out.bodies = areas(m, 1).length;
  const edge = (i) => i % wide === 0 || i % wide === wide - 1 || i < wide || i >= wide * (high - 1);
  out.cut = m.filter((v, i) => v && edge(i)).length;
  out.holes = areas(m, 0).filter((a) => !a.some(edge)).map((a) => ({ dots: a.length, x: a[0] % wide, y: Math.floor(a[0] / wide) }));
  out.floating = [];
  masks.forEach((own, i) => { for (const a of areas(own, 1)) if (!a.some((d) => masks.some((o, j) => j !== i && o[d]))) out.floating.push(list[i].name); });
  out.soles = Object.fromEntries(["far leg", "near leg", "item"].map((name) => { const own = masks[list.findIndex((p) => p.name === name)]; return [name, Math.floor(own.lastIndexOf(1) / wide) / k + walker.at[1]]; }));
  out.ground = walker.ground;
  return out;
};

test("the lamp walker, painted in the browser", { skip: !chromium && "needs playwright" }, async (t) => {
  const { openPage } = need("../tools/paint_people.cjs"), browser = await chromium.launch();
  try {
    const [one, two, hat] = await Promise.all([
      openPage(browser).then((p) => p.evaluate(measure, true)),
      openPage(browser).then((p) => p.evaluate(measure, false)),
      openPage(browser).then((p) => p.evaluate(async () => {
        const { layers } = await import("./stack.js"), { walker } = await import("./walker.js"), c = layers(walker, 660, { only: ["hat"] })[0].canvas;
        return [...new Uint8Array(await crypto.subtle.digest("SHA-256", c.getContext("2d").getImageData(0, 0, c.width, c.height).data))].map((v) => v.toString(16).padStart(2, "0")).join("");
      })),
    ]);
    await t.test("the same picture, dot for dot, in two pages", () => assert.deepEqual([one.print, one.prints], [two.print, two.prints]));
    await t.test("a piece painted alone has the same strokes as in the whole", () => assert.equal(hat, one.prints.hat));
    await t.test("one body: no piece floats", () => { assert.deepEqual(one.floating, []); assert.equal(one.bodies, 1); });
    await t.test("no small hole between the pieces", () => assert.deepEqual(one.holes.filter((h) => h.dots < 150), []));
    await t.test("nothing is cut off at the edge", () => assert.equal(one.cut, 0));
    await t.test("both feet and the staff stand on one line", () => { for (const [name, y] of Object.entries(one.soles)) assert.ok(Math.abs(y - one.ground) <= 5, `${name} ends at ${y}, the ground is ${one.ground}`); });
  } finally { await browser.close(); }
});
