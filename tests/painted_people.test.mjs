// The painted people: the same picture every time, no piece that floats or has a hole, feet on one line, shadows never grey.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { C } from "../painted/people/walker-colours.js";
import { FIVE } from "../painted/people/five.js";
import { readRecipe } from "../painted/people/recipe.js";
import { twoBones } from "../painted/people/bones.js";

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

test("a recipe: what it does not know is said and left out, never a crash", () => {
  const r = readRecipe("who: tester\nage: 300\nhat: #ff00aa, crown\nwings: two\nnonsense\nbuild: strong\nbuild: constructor\n__proto__: x");
  assert.equal(r.age, 95); assert.equal(r.build.style, "strong"); assert.equal(r.hat.colour, "#ff00aa");
  assert.equal(r.warnings.length, 6, r.warnings.join("; "));
  for (const [name, text] of Object.entries(FIVE)) assert.deepEqual(readRecipe(text).warnings, [], name);
  assert.deepEqual(readRecipe(FIVE.baker), readRecipe(FIVE.baker));
});

test("every colour of the five gets a shadow that is bluer than green and not grey", async () => {
  const { three } = await import("../painted/people/tones.js");
  for (const text of Object.values(FIVE)) for (const base of text.match(/#[0-9a-f]{6}/g)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(three(base)[1].slice(i, i + 2), 16));
    assert.ok(b > g && (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b) > .2, `${base} -> ${three(base)[1]}`);
  }
});

test("arms bend like arms: bones keep their length", () => {
  for (const goal of [[300, 0], [10, 10], [-80, 60], [0, -150]]) for (const side of [-1, 1]) {
    const [joint, end] = twoBones([0, 0], goal, 118, 106, side);
    assert.ok(Math.abs(Math.hypot(...joint) - 118) < .01); assert.ok(Math.abs(Math.hypot(end[0] - joint[0], end[1] - joint[1]) - 106) < .01);
  }
});

// Runs in the page: paints a figure and measures the see-through part of every piece.
const measure = async ([who, whole, only]) => {
  const { layers, stackUp } = await import("./stack.js"), { FIVE } = await import("./five.js"), { person } = await import("./person.js");
  const figure = who === "walker" ? (await import("./walker.js")).walker : person(FIVE[who]);
  const dots = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  const print = async (c) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", dots(c)))].map((v) => v.toString(16).padStart(2, "0")).join("");
  const wide = 660, list = layers(figure, wide, { only }), all = stackUp(list), out = { print: await print(all), prints: {} };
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
  const m = mask(all), masks = list.map((p) => mask(p.canvas)), k = wide / figure.at[2];
  out.bodies = areas(m, 1).length;
  const edge = (i) => i % wide === 0 || i % wide === wide - 1 || i < wide || i >= wide * (high - 1);
  out.cut = m.filter((v, i) => v && edge(i)).length;
  out.holes = areas(m, 0).filter((a) => !a.some(edge)).map((a) => ({ dots: a.length, x: a[0] % wide, y: Math.floor(a[0] / wide) }));
  out.floating = [];
  masks.forEach((own, i) => { for (const a of areas(own, 1)) if (!a.some((d) => masks.some((o, j) => j !== i && o[d]))) out.floating.push(list[i].name); });
  out.soles = Object.fromEntries(["far leg", "near leg", ...(["walker", "baker", "grandmother"].includes(who) ? ["item"] : [])].map((name) => { const own = masks[list.findIndex((p) => p.name === name)]; return [name, Math.floor(own.lastIndexOf(1) / wide) / k + figure.at[1]]; }));
  out.ground = figure.ground;
  return out;
};

test("the people, painted in the browser", { skip: !chromium && "needs playwright" }, async (t) => {
  const { openPage } = need("../tools/paint_people.cjs"), browser = await chromium.launch(), seen = new Set();
  const run = async (...args) => { const page = await openPage(browser); try { return await page.evaluate(measure, args); } finally { await page.close(); } };
  const names = ["walker", ...Object.keys(FIVE)], got = {};
  try {
    for (let i = 0; i < names.length; i += 2) await Promise.all(names.slice(i, i + 2).map(async (who) => { got[who] = await Promise.all([run(who, true), run(who, false), run(who, false, ["face", "hands"])]); }));
  } finally { await browser.close(); }
  for (const who of names) await t.test(who, async (t) => {
    const [one, two, alone] = got[who];
    await t.test("the same picture, dot for dot, in two pages", () => assert.deepEqual([one.print, one.prints], [two.print, two.prints]));
    await t.test("a piece painted alone has the same strokes as in the whole", () => { for (const name of ["face", "hands"]) assert.equal(alone.prints[name], one.prints[name]); });
    await t.test("one body: no piece floats", () => { assert.deepEqual(one.floating, []); assert.equal(one.bodies, 1); });
    await t.test("no small hole between the pieces", () => assert.deepEqual(one.holes.filter((h) => h.dots < 150), []));
    await t.test("nothing is cut off at the edge", () => assert.equal(one.cut, 0));
    await t.test("feet, and a staff if there is one, stand on one line", () => { for (const [name, y] of Object.entries(one.soles)) assert.ok(Math.abs(y - one.ground) <= 5, `${name} ends at ${y}, the ground is ${one.ground}`); });
    await t.test("not the picture of another", () => { assert.ok(!seen.has(one.print)); seen.add(one.print); });
  });
});

test("the soft shadows of a small picture are painted small: never rougher than it is shown, never much larger", { skip: !chromium && "needs playwright" }, async () => {
  const { openPage } = need("../tools/paint_people.cjs"), browser = await chromium.launch();
  try {
    const got = await (await openPage(browser)).evaluate(async () => {
      const { layers } = await import("./stack.js"), { LAYER } = await import("./brush.js"), { person } = await import("./person.js"), { FIVE } = await import("./five.js"), figure = person(FIVE.baker);
      return [0.3, 0.45, 0.74, 1.4].map((k) => { layers(figure, Math.round(figure.at[2] * k), { only: ["face"] }); return [k * 2, LAYER.soft, LAYER.S]; });
    });
    for (const [needed, soft, form] of got) assert.ok(soft >= needed && soft < needed + 1 && form >= Math.max(2, soft), `needed ${needed} times the figure's own size, painted ${soft} times, the forms ${form} times`);
  } finally { await browser.close(); }
});
