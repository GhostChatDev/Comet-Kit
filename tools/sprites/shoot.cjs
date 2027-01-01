// Opens the stage in one hidden browser, a few pages side by side, and saves the pictures of each job:
//   node tools/sprites/shoot.cjs OUT knight:base:medieval/knight knight:more:medieval/knight ...
// A job that is ready is told on a line of its own: "ready knight base".
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const [, , OUT, ...jobs] = process.argv, SITE = path.resolve(__dirname, "../../site");
const KIND = { html: "text/html", js: "text/javascript", json: "application/json" };
const server = http.createServer((q, r) => {
  const url = decodeURIComponent(q.url.split("?")[0]), base = url.startsWith("/stage/") ? __dirname : SITE, file = path.join(base, url.replace(/^\/stage\//, "/"));
  if (url === "/favicon.ico") { r.writeHead(204); return r.end(); }
  if (!file.startsWith(base) || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": KIND[file.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(file).pipe(r);
});
// Playwright's own browser first, then any version of it already on this computer, and the everyday Chrome last:
// another program that quits Chrome would close ours with it.
function cached() {
  const home = path.join(os.homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache", "ms-playwright");
  if (!fs.existsSync(home)) return [];
  return fs.readdirSync(home).filter((n) => n.startsWith("chromium_headless_shell-")).sort().reverse().flatMap((n) => fs.readdirSync(path.join(home, n)).map((d) => path.join(home, n, d, "chrome-headless-shell"))).filter((f) => fs.existsSync(f));
}
async function open() {
  const args = process.platform === "darwin" ? ["--use-angle=metal"] : [];
  for (const how of [{}, ...cached().map((executablePath) => ({ executablePath })), { channel: "chrome" }]) try { return await chromium.launch({ ...how, args }); } catch { /* the next one */ }
  throw new Error("no browser: npx playwright install chromium");
}
const taken = new Map(); // rows already on disk: if the browser is closed under us, a new one goes on from there
let browser, opening;
const live = async () => { if (!browser?.isConnected()) { opening ||= open().then((b) => { browser = b; opening = null; }); await opening; } return browser; };
async function shoot(job) {
  const [name, sheet, who] = job.split(":"), [group, key] = who.split("/"), out = path.join(OUT, `${name}-${sheet}`), page = await (await live()).newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/stage/stage.html#${key}/${group}/${sheet}`);
  await page.waitForFunction(() => document.title === "ready", null, { timeout: 60000 }).catch((e) => { throw new Error(`${job}: ${errors.join(" | ") || e.message}`); });
  const facts = await page.evaluate(() => window.facts); fs.mkdirSync(out, { recursive: true });
  for (const [n, row] of facts.rows.entries()) {
    if (taken.has(`${job}${n}`)) { row.faces = taken.get(`${job}${n}`); continue; }
    row.faces = [];
    const shots = await page.evaluate(([a, b]) => Array.from({ length: b }, (_, i) => window.shoot(a, i)), [n, row.frames]);
    shots.forEach(({ png, face }, i) => { fs.writeFileSync(path.join(out, `${row.view}_${row.clip}${i}.png`), Buffer.from(png.split(",")[1], "base64")); row.faces.push(face); });
    taken.set(`${job}${n}`, row.faces);
  }
  if (errors.length) throw new Error(`${job}: ${errors.join(" | ")}`);
  fs.writeFileSync(path.join(out, "facts.json"), JSON.stringify(facts)); await page.close(); console.log(`ready ${name} ${sheet}`);
}
server.listen(0, "127.0.0.1", async () => {
  const left = [...jobs]; let bad = 0, again = 12;
  await Promise.all([0, 1, 2].map(async () => { while (left.length && !bad) { const job = left.shift(); await shoot(job).catch((e) => { if (/closed|crashed/i.test(e.message) && again) { again -= 1; left.unshift(job); } else { console.error(e.message); bad = 1; } }); } }));
  await browser?.close().catch(() => {}); server.close(); process.exit(bad);
});
