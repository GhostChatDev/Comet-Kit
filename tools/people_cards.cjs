// Takes the little pictures of the People page (outfits and hair) from the page itself:
//   node tools/people_cards.cjs      (needs playwright; run it after people/make.mjs)
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");

const site = path.join(__dirname, "..", "site"), out = path.join(site, "assets", "people");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
const CARDS = [["ranger", { outfit: "ranger" }, "body"], ["courier", { outfit: "courier" }, "body"], ...["tail", "bob", "crop"].map((hair) => [hair, { hair }, "face"])];

(async () => {
  const server = http.createServer((q, r) => {
    const file = path.join(site, decodeURIComponent(q.url.split("?")[0]));
    if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.statusCode = 404; r.end(); return; }
    r.setHeader("content-type", TYPES[path.extname(file)] || "application/octet-stream"); r.end(fs.readFileSync(file));
  }).listen(0);
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 420, height: 420 } });
  await page.goto(`http://localhost:${server.address().port}/people.html?still`);
  await page.waitForSelector("html[data-ready=yes]", { timeout: 60000 });
  await page.addStyleTag({ content: "#view{position:fixed!important;inset:0;width:420px!important;height:420px!important;background:radial-gradient(circle at 50% 40%,#47706f,#1b393b)} .look,#said{display:none!important} .stage{position:static!important;z-index:9}" });
  for (const [name, person, at] of CARDS) {
    await page.evaluate(async ([p, look]) => { window.people.show(p, "idle", look); await window.people.stage.ready(); }, [person, at]);
    await page.waitForTimeout(150);
    await page.locator("#view").screenshot({ path: path.join(out, `pick-${name}.jpg`), type: "jpeg", quality: 82 });
  }
  await browser.close(); server.close();
})();
