// Draws the same lit stacks in Chromium and in Godot, compares the two pictures pixel by
// pixel, then times 200 turning things on the canvas.
//   GODOT=/path/to/godot node tests/same_look.cjs [folder for the pictures]
// Needs playwright, python3 with the kit's packages, and xvfb-run for Godot.
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const root = path.join(__dirname, "..");
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "same-look-"));
const [WIDTH, HEIGHT, BACK] = [1440, 400, "#86ab5c"];
const NEAR = 24; // two pixels this close in every channel look the same
const MOST_FAR = 0.02; // share of the pixels that may differ more: the jagged edges of turned slices

// The example of the guide, with windows that glow at night and a lattice beside the wall.
const recipe = JSON.parse(/```json\n([\s\S]*?)```/.exec(fs.readFileSync(path.join(root, "RECIPES.md"), "utf8"))[1]);
recipe.parts.push(
  { name: "window", shape: "box", at: [21, 8, 4], size: [1, 4, 4], colour: "#f0cd74", mirror: "x", glow: true },
  { name: "trellis", shape: "lattice", at: [5, 2, 0], size: [13, 1, 10], colour: "cream" },
);
fs.writeFileSync(path.join(out, "shed.json"), JSON.stringify(recipe));
execFileSync("python3", [path.join(root, "recipe.py"), path.join(out, "shed.json"), "--out", path.join(out, "shed_strip.png")]);

const things = [];
for (let i = 0; i < 16; i += 1) {
  things.push({
    strip: path.join(out, "shed_strip.png"), x: 90 + 180 * (i % 8), y: i < 8 ? 145 : 335,
    turn: (i * 5 * Math.PI) / 32, scale: i < 8 ? 5 : 4, tint: i < 8 ? [1, 1, 1] : [0.4, 0.46, 0.78],
  });
}
const job = { out: path.join(out, "godot.png"), width: WIDTH, height: HEIGHT, back: BACK, things };

const server = http.createServer((req, res) => {
  const name = path.basename(req.url);
  const file = [path.join(root, "site", name), path.join(out, name)].find((f) => name && fs.existsSync(f));
  if (!file) return res.writeHead(200, { "content-type": "text/html" }).end("<body style='margin:0'><canvas id=c></canvas>");
  const type = { ".js": "text/javascript", ".json": "application/json", ".png": "image/png" }[path.extname(file)];
  res.writeHead(200, { "content-type": type }).end(fs.readFileSync(file));
});

async function inPage({ job, near }) {
  const { drawLit } = await import("/lit.js");
  const load = (src) => new Promise((good, bad) => {
    const img = new Image();
    img.onload = () => good(img);
    img.onerror = bad;
    img.src = src;
  });
  const meta = await (await fetch("/shed_strip.json")).json();
  const [img, light, godot] = await Promise.all([load("/shed_strip.png"), load(`/${meta.light}`), load("/godot.png")]);
  const canvas = Object.assign(document.getElementById("c"), { width: job.width, height: job.height });
  const ctx = canvas.getContext("2d");
  const clear = () => { ctx.fillStyle = job.back; ctx.fillRect(0, 0, job.width, job.height); };
  clear();
  for (const t of job.things) drawLit(ctx, img, light, meta, t.x, t.y, t.turn, t.scale, { tint: t.tint });
  const ours = ctx.getImageData(0, 0, job.width, job.height).data;
  const picture = canvas.toDataURL();
  const other = Object.assign(document.createElement("canvas"), { width: job.width, height: job.height }).getContext("2d");
  other.drawImage(godot, 0, 0);
  const theirs = other.getImageData(0, 0, job.width, job.height).data;
  let far = 0;
  for (let i = 0; i < ours.length; i += 4) {
    if (Math.max(...[0, 1, 2].map((c) => Math.abs(ours[i + c] - theirs[i + c]))) > near) far += 1;
  }
  const time = (rounds, turnOf, options = {}) => {
    const times = [];
    for (let n = 0; n < rounds; n += 1) {
      const start = performance.now();
      clear();
      for (let i = 0; i < 200; i += 1) {
        drawLit(ctx, img, light, meta, 40 + (i % 20) * 70, 60 + Math.floor(i / 20) * 34, turnOf(i, n), 2, options.fresh ? { tint: [1, 1, 1 - n * 0.01] } : {});
      }
      ctx.getImageData(0, 0, 1, 1); // wait until it is really drawn
      times.push(performance.now() - start);
    }
    return times.sort((x, y) => x - y)[Math.floor(rounds / 2)];
  };
  // The worst case: every thing at its own angle, and no picture can be used again (new tint).
  const turning = time(20, (i, n) => i * 0.0314 + n * 0.0245, { fresh: true });
  const still = time(20, (i) => i * 0.0314);
  return { far: far / (ours.length / 4), turning, still, picture };
}

(async () => {
  fs.writeFileSync(path.join(out, "job.json"), JSON.stringify(job));
  execFileSync("xvfb-run", ["-a", process.env.GODOT || "godot", "--path", root, "--audio-driver", "Dummy", "--rendering-driver",
    "opengl3", "--script", "res://tests/lit_picture.gd", "--", path.join(out, "job.json")], { stdio: "ignore" });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const got = await page.evaluate(inPage, { job, near: NEAR });
  fs.writeFileSync(path.join(out, "canvas.png"), Buffer.from(got.picture.split(",")[1], "base64"));
  console.log(`${(got.far * 100).toFixed(2)} % of the pixels differ by more than ${NEAR} of 255`);
  console.log(`canvas: 200 things, ${got.turning.toFixed(1)} ms a picture when all 200 must be drawn anew, ${got.still.toFixed(1)} ms when the pictures are kept`);
  const ok = got.far <= MOST_FAR;
  console.log(ok ? "SAME LOOK: PASS" : `SAME LOOK: FAIL, see ${out}`);
  await browser.close();
  server.close();
  process.exit(ok ? 0 : 1);
})();
