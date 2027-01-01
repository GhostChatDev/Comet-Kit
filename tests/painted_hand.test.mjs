// Painting by hand on a painted person: paint stays on its piece in every move, and the page does it with a finger.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { FIVE } from "../painted/people/five.js";
import { MORE } from "../painted/people/more.js";
import { readRecipe, writeRecipe } from "../painted/people/recipe.js";

const root = path.join(import.meta.dirname, ".."), need = createRequire(import.meta.url);
let chromium = null; try { ({ chromium } = need("playwright")); } catch { /* not installed */ }

test("paint is a line of the recipe; what makes no sense is said and left out", () => {
  const text = `${FIVE.smith}\npaint: near leg/shoes/0, #C8433A\npaint: head, #3f6fa8, 20, -102 -251 102 0, -38 -106, 10 -90`, r = readRecipe(text);
  assert.deepEqual(r.warnings, []); assert.deepEqual(r.paint, [{ on: "near leg/shoes/0", fill: "#c8433a" }, { on: "head", colour: "#3f6fa8", size: 20, box: [-102, -251, 102, 0], line: [[-38, -106], [10, -90]] }]);
  assert.deepEqual(readRecipe(writeRecipe(r)), r);
  for (const bad of ["", "head", "head, red", "<b>, #c8433a", "head, #c8433a, 20", "head, #c8433a, 20, 0 0 9 9", "head, #c8433a, 0, 0 0 9 9, 1 1", "head, #c8433a, 20, 0 0 9, 1 1", "head, #c8433a, 20, 0 0 9 9, 1 x", "head, #c8433a, 20, 0 0 9 9, 1 1e9"]) { const b = readRecipe(`paint: ${bad}`); assert.equal(b.paint.length, 0, bad); assert.equal(b.warnings.length, 1, bad); }
  assert.equal(readRecipe("paint: head, #c8433a\n".repeat(500)).paint.length, 400);
});

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".json": "application/json" };
const server = http.createServer((q, r) => { const f = path.join(root, new URL(q.url, "http://x").pathname); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f)); });
let browser = null, home = "";
if (chromium) { await new Promise((done) => server.listen(0, "127.0.0.1", done)); home = `http://127.0.0.1:${server.address().port}`; browser = await chromium.launch(); }
after(async () => { await browser?.close(); server.close(); });
const skip = !chromium && "playwright is not installed";

// Every form gets a spot in the middle of its upper and of its lower half (not in the crook of an arm: that goes under the cuff when it bends the other way). Then every picture of every move with and without the spots.
const spots = async ([text, clips]) => {
  const at = "/painted/people/", { readRecipe } = await import(`${at}recipe.js`), T = await import(`${at}touch.js`), { person } = await import(`${at}person.js`), { layers } = await import(`${at}stack.js`), { framesOf } = await import(`${at}moves.js`), { box } = await import(`${at}brush.js`);
  const r = readRecipe(text), forms = T.formsOf(person(r)), wrong = [], names = (fig) => T.formsOf(fig).map((f) => f.key).filter((k) => !k.endsWith("hand")).sort().join();
  const biggest = new Map(); for (const f of forms) { const [a, b, c, d] = box(f.line), old = biggest.get(f.key); if (!old || (c - a) * (d - b) > old.area) biggest.set(f.key, { f, area: (c - a) * (d - b) }); }
  const inmost = (f, half) => { const [a, b, c, d] = box(f.line); let best = null; for (let v = .5; v < 8; v++) for (let u = .5; u < 16; u++) { const p = [a + (c - a) * u / 16, b + (d - b) * (v / 16 + half / 2)], bare = { ...f, m: [1, 0, 0, 1, 0, 0] }; if (!T.formAt([bare], p, 0)) continue; const room = Math.min(...f.line.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))); if (!best || room > best.room) best = { p, room }; } return best; };
  const COLOUR = "#00ff40", paint = [...biggest.values()].flatMap(({ f }) => [0, 1].map((half) => inmost(f, half)).filter(Boolean).map(({ p, room }) => T.brushed(f, COLOUR, Math.max(10, room * 1.2), [[p[0] - f.off[0], p[1] - f.off[1]]])));
  const painted = { ...r, paint }, dots = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data, W = 420, green = (d, i) => d[i + 1] > 110 && d[i + 1] > d[i] * 1.5 && d[i + 1] > d[i + 2] * 1.4;
  const count = (fig, plain) => { const a = layers(fig, W, { big: 1 }), b = layers(plain, W, { big: 1 }); return a.map((p, i) => { const x = dots(p.canvas), y = dots(b[i].canvas); let n = 0, holes = 0; for (let k = 0; k < x.length; k += 4) { if (x[k + 3] !== y[k + 3]) holes++; if (x[k + 3] > 200 && green(x, k) && !green(y, k)) n++; } return { name: p.name, n, holes }; }); };
  const still = new Map(count(person(painted), person(r)).map((p) => [p.name, p.n])), all = names(person(r));
  for (const clip of clips) { const { at: when } = framesOf(r, clip); for (let i = 0; i < when.length; i += 2) {
    const fig = person(painted, clip, when[i]); if (names(fig) !== all) wrong.push(`${clip} ${i}: other forms than standing`);
    for (const { name, n, holes } of count(fig, person(r, clip, when[i]))) { if (holes) wrong.push(`${clip} ${i}: ${name} got another edge`); const was = still.get(name) * (person(r).at[2] / fig.at[2]) ** 2; if (was > 25 && (n < was * .45 || n > was * 2.2)) wrong.push(`${clip} ${i}: ${name} has ${n} painted dots, standing ${Math.round(was)}`); }
  } }
  return wrong;
};
test("a spot on every piece is there in every move, and no edge changes", { skip, timeout: 600000 }, async (t) => {
  const jobs = Object.entries(FIVE).flatMap(([who, text]) => [["walk", "strike"], ["run", "hit", "wave"]].map((clips) => [who, text, clips]));
  const hand = async () => { const page = await browser.newPage(); await page.goto(`${home}/site/comet.css`); for (let job = jobs.shift(); job; job = jobs.shift()) { const [who, text, clips] = job, wrong = await page.evaluate(spots, [text, clips]); await t.test(`${who}: ${clips.join(", ")}`, () => assert.deepEqual(wrong, [])); } await page.close(); };
  await Promise.all([hand(), hand(), hand(), hand()]);
});

test("both sides, what lies on top, a colour taken, and only the touched piece is painted anew", { skip }, async () => {
  const page = await browser.newPage(); await page.goto(`${home}/site/comet.css`);
  const out = await page.evaluate(async (text) => {
    const at = "/painted/people/", { readRecipe, writeRecipe } = await import(`${at}recipe.js`), T = await import(`${at}touch.js`), { person } = await import(`${at}person.js`), { handPicture } = await import(`${at}hand.js`), { box } = await import(`${at}brush.js`);
    const r = readRecipe(text), forms = T.formsOf(person(r)), get = (k) => forms.find((f) => f.key === k), middle = (f) => { const [a, b, c, d] = box(f.line); return T.toBoard(f, [(a + c) / 2, (b + d) / 2]); };
    const boot = get("near leg/shoes/0"), spot = middle(boot), found = T.formAt(forms, spot).key, one = T.brushed(boot, "#3f8f8c", 20, [T.toForm(boot, spot)]), two = T.otherSide(one, forms), face = T.otherSide(T.brushed(forms.findLast((f) => f.key === "head"), "#c8433a", 9, [[-30, -80], [-50, -60]]), forms);
    const board = [-50, 0, 1000, 1100], size = 300, mine = (list) => String(handPicture(writeRecipe({ ...r, paint: list }), board, size).rgba), fill = T.filled(get("clothes/apron/2"), "#5c8f4e");
    const plain = mine([]); mine([one]); mine([one, two]); const quick = mine([fill, two]); mine([]).length; handPicture(text, [0, 0, 500, 500], 50); const fresh = mine([fill, two]);
    const other = get("far leg/shoes/0"), [x0, y0, x1, y1] = box(other.line), [x, y] = two.line[0];
    return { found, on: two.on, inside: x > x0 && x < x1 && y > y0 && y < y1, face: face.line, same: quick === fresh, changed: plain !== quick, back: plain === mine([]), air: T.formAt(forms, [5, 5]), colours: [T.colourAt([one], boot, spot), T.colourAt([T.filled(boot, "#123456")], boot, spot), T.colourAt([], boot, spot)], none: T.otherSide(fill, forms) };
  }, FIVE.smith);
  assert.deepEqual(out, { found: "near leg/shoes/0", on: "far leg/shoes/0", inside: true, face: [[30, -80], [50, -60]], same: true, changed: true, back: true, air: null, colours: ["#3f8f8c", "#123456", readRecipe(FIVE.smith).shoes.colour], none: null });
  await page.close();
});

test("with a finger on a phone: brush, fill, take, both sides, clean, undo, back to the original", { skip, timeout: 300000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await context.newPage(), bad = [];
  page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error") bad.push(m.text()); });
  const ready = (text) => page.waitForFunction((t) => document.getElementById("status").textContent === t, text, { timeout: 60000 }), tap = (name, box = "#brush") => page.locator(box).getByRole("button", { name, exact: true }).tap(), paint = async () => readRecipe(await page.evaluate(() => localStorage.getItem("comet-painted"))).paint;
  await page.goto(`${home}/site/painted.html`); await ready("Baker, stand"); await tap("Smith", "#people"); await ready("Smith, stand"); await tap("Paint on them", "main"); await ready("Smith, painted by hand"); await page.waitForTimeout(150);
  const small = await page.evaluate(() => [...document.querySelectorAll("#brush button, #brush input")].filter((e) => e.offsetHeight < 43.5 || e.offsetWidth < 43.5).length); assert.equal(small, 0, "too small for a finger"); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "scrolls sideways");
  const touch = await context.newCDPSession(page), scrolled = () => page.evaluate(() => scrollY); let view = null;
  const finger = async (type, x, y) => { if (type === "touchStart") view = await page.locator("#view").boundingBox(); await touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: view.x + view.width * x, y: view.y + view.height * y }] }); };
  await tap("Body"); await ready("Smith, painted by hand"); await page.waitForTimeout(150); await tap("Both sides"); const top = await scrolled(); assert.ok(top > 0, "the page can scroll, so the next check means something");
  await finger("touchStart", .1, .2); await finger("touchMove", .12, .25); await finger("touchMove", .14, .32); await finger("touchEnd"); await ready("Smith, painted by hand");
  let now = await paint(); assert.deepEqual(now.map((p) => p.on), ["near arm/skin/0", "far arm/skin/0"]); assert.ok(now[0].line.length > 1); assert.equal(await scrolled(), top, "the page ran away under the finger");
  await tap("Both sides"); await tap("Take a colour"); await finger("touchStart", .12, .25); await finger("touchEnd"); assert.equal(await page.inputValue("#brush input[type=color]"), now[0].colour);
  await tap("Paint #5c8f4e"); await tap("Fill"); await finger("touchStart", .55, .4); await finger("touchEnd"); await ready("Smith, painted by hand"); now = await paint(); assert.equal(now.length, 3); assert.match(now[2].on, /^clothes\/apron\//); assert.equal(now[2].fill, "#5c8f4e");
  await tap("Clean"); await finger("touchStart", .12, .25); await finger("touchEnd"); assert.deepEqual((await paint()).map((p) => p.on.split("/")[0]), ["far arm", "clothes"]); await tap("Undo", "main"); assert.equal((await paint()).length, 3);
  await finger("touchStart", .02, .02); await finger("touchEnd"); await tap("Back to the original"); assert.equal((await paint()).length, 0); await tap("Undo", "main"); assert.deepEqual(await paint(), now);
  await tap("Walk", "#moves"); await ready("Smith, walk"); assert.equal(await page.locator("#brush").isVisible(), false); assert.deepEqual(await paint(), now, "the moves keep the paint");
  await page.reload(); await ready("Smith, stand"); assert.deepEqual(await paint(), now, "it is still there another day"); await tap("Clothes", "#panel"); await page.locator('#panel [aria-label="Apron #c8433a"]').tap(); assert.deepEqual((await paint()).map((p) => p.on), ["near arm/skin/0", "far arm/skin/0"], "a new apron colour is seen");
  assert.deepEqual(bad, []); await context.close();
});

test("a tap right after a stroke counts", { skip, timeout: 120000 }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await context.newPage();
  const ready = (text) => page.waitForFunction((t) => document.getElementById("status").textContent === t, text, { timeout: 60000 });
  await page.goto(`${home}/site/painted.html`); await ready("Baker, stand"); await page.locator("#paint").tap(); await ready("Baker, painted by hand");
  const touch = await context.newCDPSession(page), both = page.locator("#brush").getByRole("button", { name: "Both sides", exact: true }); await both.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  const finger = (type, x, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  for (const on of ["true", "false", "true"]) {
    const view = await page.locator("#view").boundingBox(), b = await both.boundingBox(), x = view.x + 30, y = Math.max(view.y, 5) + 40;
    await finger("touchStart", x, y); await finger("touchMove", x + 10, y + 15); await finger("touchMove", x + 20, y + 40); await finger("touchEnd");
    await finger("touchStart", b.x + b.width / 2, b.y + b.height / 2); await finger("touchEnd"); await page.waitForTimeout(600);
    assert.equal(await both.getAttribute("aria-pressed"), on, "the tap was swallowed as the end of a swipe");
  }
  await context.close();
});
