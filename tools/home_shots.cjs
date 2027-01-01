// Takes the pictures that only a browser can draw, for tools/home_pictures.py (needs Playwright):
//   node tools/home_shots.cjs OUT_FOLDER      wanderer.png viking.png painted.png gear.png photo.png
const { chromium } = require("playwright"), http = require("node:http"), fs = require("node:fs"), path = require("node:path"), { openPage } = require("./likeness.cjs");
const root = path.join(__dirname, ".."), site = path.join(root, "dist", "site"), out = process.argv[2];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const keep = (name, url) => fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(url.split(",")[1], "base64"));

/** The wanderer on nothing, a little turned. */
const wanderer = async (form) => {
  const at = (f) => import(`https://likeness.test/likeness/${f}`), [{ dress }, { layOut }, { paintAll }, { stage }] = await Promise.all(["wardrobe.mjs", "atlas.mjs", "paint.js", "draw.js"].map(at));
  const figure = dress(form), layout = layOut({ ...figure, pose: form.pose }), { shot } = stage(layout, paintAll(layout, figure.colours, { name: form.name, form }));
  return shot({ yaw: -32, view: [-0.5, -0.03, 0.5, 1.97], w: 480, h: 960 }).toDataURL();
};
async function main() {
  if (!out) { console.error("node tools/home_shots.cjs OUT_FOLDER"); process.exit(2); }
  const server = http.createServer((q, r) => { const f = path.join(site, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(site) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end(); return r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }).end(fs.readFileSync(f)); });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch(), url = (p) => `http://127.0.0.1:${server.address().port}/${p}`, open = async (p) => { const page = await browser.newPage({ viewport: { width: 700, height: 900 }, deviceScaleFactor: 2 }); await page.goto(url(p)); return page; };
  const canvas = (page, id) => page.evaluate((i) => document.getElementById(i).toDataURL(), id);
  try {
    await Promise.all([
      (async () => keep("wanderer", await (await openPage(browser)).evaluate(wanderer, JSON.parse(fs.readFileSync(path.join(root, "likeness/figures/wanderer.json"), "utf8")))))(),
      (async () => { const page = await open("library.html"); await page.waitForFunction(() => document.querySelector('.card-one[data-id="viking"] img')?.src.startsWith("data:"), null, { timeout: 60000 }); keep("viking", await page.evaluate(() => document.querySelector('.card-one[data-id="viking"] img').src)); })(),
      (async () => { const page = await open("painted.html"); await page.waitForFunction(() => document.getElementById("view").width > 300, null, { timeout: 60000 }); await page.waitForTimeout(2500); keep("painted", await canvas(page, "view")); })(),
      (async () => { const page = await open("parts.html"); await page.waitForTimeout(2500); const gear = page.getByRole("button", { name: /gear/i }).first(); if (await gear.count()) { await gear.click(); await page.waitForTimeout(2500); } keep("gear", await canvas(page, "stage")); })(),
      (async () => { const page = await open("photo3d.html"); await page.setInputFiles("#file", path.join(root, "tests/photos/bird.jpg")); await page.waitForFunction(() => /^(Done|Only)/.test(document.getElementById("status").textContent), null, { timeout: 60000 }); await page.waitForTimeout(400); keep("photo", await canvas(page, "view")); })(),
    ]);
  } finally { await browser.close(); server.close(); }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
