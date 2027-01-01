// Draws a figure of likeness/figures/ and saves the pictures to judge him by (needs Playwright):
//   node tools/likeness.cjs OUT_FOLDER wanderer            front.png, parts.png, eight.png, face.png, paint.png, score.json
//   node tools/likeness.cjs OUT_FOLDER wanderer woman      the same clothes on another of our bodies
const { chromium } = require("playwright");
const fs = require("node:fs"), path = require("node:path"), root = path.join(__dirname, "..");
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };

/** A page that reads this repository's files, without a server. */
async function openPage(browser) {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  await page.route("https://likeness.test/**", (route) => {
    const file = path.join(root, decodeURIComponent(new URL(route.request().url()).pathname));
    if (file.startsWith(root + path.sep) && TYPES[path.extname(file)] && fs.existsSync(file)) return route.fulfill({ contentType: TYPES[path.extname(file)], body: fs.readFileSync(file) });
    return route.fulfill({ contentType: "text/html", body: "<body></body>" });
  });
  await page.goto("https://likeness.test/");
  return page;
}
const draw = async ({ form, build, tall, only }) => {
  const at = (f) => import(`https://likeness.test/${f}`), [{ dress }, { layOut }, { paintAll }, { stage }] = await Promise.all(["likeness/wardrobe.mjs", "likeness/atlas.mjs", "likeness/paint.js", "likeness/draw.js"].map(at));
  const figure = dress(form, build), layout = layOut({ ...figure, pose: form.pose }), picture = paintAll(layout, figure.colours, { name: form.name, form }), { shot, names } = stage(layout, picture);
  const ys = layout.triangles.flatMap((t) => t.p.map((p) => p[1])), xs = layout.triangles.flatMap((t) => t.p.map((p) => p[0])), low = Math.min(...ys), high = Math.max(...ys), left = Math.min(...xs), right = Math.max(...xs), k = tall / (high - low), w = Math.round((right - left) * k);
  // The front stands in its own box, dot for dot as high as the goal.
  const view = [left, low, left + w / k, high], out = { front: shot({ view, w, h: tall }).toDataURL(), parts: shot({ view, w, h: tall, parts: true }).toDataURL() }, report = { triangles: layout.triangles.length, names, dotsPerMetre: Math.round(layout.dotsPerMetre), high: high - low, box: [left, low, right, high] };
  if (!only) {
    const sheet = (cols, rows, cw, ch, paint) => { const c = document.createElement("canvas"), d = c.getContext("2d"); c.width = cols * cw; c.height = rows * ch; d.fillStyle = "#e9ebe6"; d.fillRect(0, 0, c.width, c.height); for (let i = 0; i < cols * rows; i += 1) d.drawImage(paint(i), (i % cols) * cw, Math.floor(i / cols) * ch); return c.toDataURL(); };
    out.eight = sheet(4, 2, 480, 900, (i) => shot({ yaw: i * 45, view: [-0.52, low - 0.06, 0.52, low - 0.06 + 1.95], w: 480, h: 900 }));
    const H = figure.body.frame.head, m = H.at[1] + H.high * 0.3; out.face = sheet(3, 1, 700, 840, (i) => shot({ yaw: [0, 40, 90][i], view: [-0.2, m - 0.24, 0.2, m + 0.24], w: 700, h: 840 })); out.paint = picture.toDataURL();
  }
  return { out, report };
};
const save = (folder, out) => { fs.mkdirSync(folder, { recursive: true }); for (const [n, url] of Object.entries(out)) fs.writeFileSync(path.join(folder, `${n}.png`), Buffer.from(url.split(",")[1], "base64")); };

const say = (s) => {
  console.log(`score ${s.score}: outline ${s.outline}, proportions ${s.proportions}, colour ${s.colour}`);
  console.log(`worst: ${s.worst.part}, ${s.worst.what} ${s.worst.points}${s.worst.what === "outline" ? `, ${Math.abs(s.worst.wider)} mm too ${s.worst.wider > 0 ? "wide" : "narrow"}` : `, ${s.worst.ours} instead of ${s.worst.goal}`}`);
  for (const z of s.zones) console.log(`  ${z.name.padEnd(18)} outline ${String(z.outline).padStart(5)}  ${z.wider > 0 ? "+" : ""}${z.wider} mm`);
  for (const p of [...s.parts].sort((a, b) => a.colour - b.colour)) console.log(`  ${p.name.padEnd(18)} colour  ${String(p.colour).padStart(5)}  ours ${p.ours}  goal ${p.goal}`);
};
async function main() {
  const [folder, who, build] = process.argv.slice(2);
  if (!who) { console.error("node tools/likeness.cjs OUT_FOLDER wanderer [man|woman|sturdy|broad]"); process.exit(2); }
  const form = JSON.parse(fs.readFileSync(who.endsWith(".json") ? who : path.join(root, "likeness", "figures", `${who}.json`), "utf8")), { checkForm } = await import("../likeness/form.mjs"), { WARDROBE } = await import("../likeness/wardrobe.mjs"), got = checkForm(form, { wardrobe: WARDROBE });
  for (const line of [...got.problems, ...got.missing, ...got.guesses, ...got.notes]) console.log(line);
  if (got.problems.length) process.exit(1);
  const browser = await chromium.launch();
  try { const { out, report } = await (await openPage(browser)).evaluate(draw, { form, build, tall: 776 }); save(folder, out); fs.writeFileSync(path.join(folder, "report.json"), JSON.stringify(report)); console.log(`${report.triangles} triangles, ${report.high.toFixed(2)} m high`);
    const goal = path.join(root, "likeness", "figures", `${form.name}.goal.json`);
    if (fs.existsSync(goal)) { const { compare } = await import("../likeness/compare.mjs"), { readPicture } = await import("../photo/read.mjs"), score = compare(JSON.parse(fs.readFileSync(goal, "utf8")), readPicture(fs.readFileSync(path.join(folder, "front.png")))); fs.writeFileSync(path.join(folder, "score.json"), JSON.stringify(score, null, 1)); say(score); }
  } finally { await browser.close(); }
}
module.exports = { openPage, draw, save };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
