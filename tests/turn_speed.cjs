// Times a scene of 40 lit things that turns once, twice, on a phone-size page with the
// processor slowed 4 times.   node tests/turn_speed.cjs [folder with other strips]
// Needs playwright. Without a folder it makes ten coloured sheds from the guide's example.
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const root = path.join(__dirname, "..");
const given = process.argv[2];
const dir = given || fs.mkdtempSync(path.join(os.tmpdir(), "turn-speed-"));
if (!given) {
  const guide = JSON.parse(/```json\n([\s\S]*?)```/.exec(fs.readFileSync(path.join(root, "RECIPES.md"), "utf8"))[1]);
  for (let i = 0; i < 10; i += 1) {
    const recipe = { ...guide, name: `shed${i}`, palette: { ...guide.palette, slate: `#4d58${40 + i * 5}` } };
    fs.writeFileSync(path.join(dir, `shed${i}.json`), JSON.stringify(recipe));
    execFileSync("python3", [path.join(root, "recipe.py"), path.join(dir, `shed${i}.json`), "--out", path.join(dir, `shed${i}_strip.png`)]);
  }
}
const names = fs.readdirSync(dir).filter((f) => f.endsWith("_strip.json")).map((f) => f.slice(0, -5));
const server = http.createServer((req, res) => {
  const name = path.basename(req.url);
  const file = [path.join(root, "site", name), path.join(dir, name)].find((f) => name && fs.existsSync(f));
  if (!file) return res.writeHead(200, { "content-type": "text/html" }).end("<body style='margin:0'><canvas id=c></canvas>");
  const type = { ".js": "text/javascript", ".json": "application/json", ".png": "image/png" }[path.extname(file)];
  res.writeHead(200, { "content-type": type }).end(fs.readFileSync(file));
});

async function inPage(names) {
  const { drawLit, drawShadow, newScreen } = await import("/lit.js");
  const load = async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; };
  const kinds = await Promise.all(names.map(async (name) => {
    const meta = await (await fetch(`/${name}.json`)).json();
    return [await load(`/${name}.png`), await load(`/${meta.light}`), meta];
  }));
  const canvas = Object.assign(document.getElementById("c"), { width: 780, height: 1000 });
  const ctx = canvas.getContext("2d");
  const rounds = [];
  for (let round = 0; round < 2; round += 1) {
    const times = [];
    for (let n = 0; n < 240; n += 1) { // four seconds for one turn
      await new Promise(requestAnimationFrame);
      const start = performance.now();
      newScreen();
      ctx.fillStyle = "#86ab5c";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const paint of [drawShadow, drawLit]) {
        for (let i = 0; i < 40; i += 1) {
          paint(ctx, ...kinds[i % kinds.length], 80 + (i % 6) * 120, 130 + Math.floor(i / 6) * 120,
            (n / 240) * Math.PI * 2 + (i % 4) * (Math.PI / 2), 2, { steps: 64, shadow: false });
        }
      }
      times.push(performance.now() - start);
    }
    times.splice(0, round ? 0 : 1).forEach((ms) => rounds.push(`first screen ${ms.toFixed(1)} ms`));
    times.sort((a, b) => a - b);
    const at = (share) => times[Math.floor((times.length - 1) * share)].toFixed(1);
    rounds.push(`turn ${round + 1}: ${at(0.5)} ms a screen, 95 of 100 under ${at(0.95)} ms, slowest ${at(1)} ms`);
  }
  return rounds;
}

(async () => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  console.log(`40 things of ${names.length} kinds, processor slowed 4 times (16.7 ms is 60 screens a second)`);
  (await page.evaluate(inPage, names)).forEach((line) => console.log(line));
  await browser.close();
  server.close();
})();
