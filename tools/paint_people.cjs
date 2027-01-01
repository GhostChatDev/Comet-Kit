// Paints a person of painted/people/ and saves the pictures to judge it by:
//   node tools/paint_people.cjs OUT_FOLDER [walker | baker ninja grandmother smith child | my_recipe.txt]      (needs playwright)
// large.png (see-through), face.png, game.png (96, 128 and 192 high, as in a game), black.png (the black patch), pieces.png
const { chromium } = require("playwright");
const fs = require("node:fs"), path = require("node:path");
const folder = path.join(__dirname, "..", "painted", "people");

// A page that can load the modules of painted/people/, without a server.
async function openPage(browser) {
  const page = await browser.newPage();
  await page.route("https://painted.test/**", (route) => {
    const file = path.join(folder, path.basename(new URL(route.request().url()).pathname));
    if (path.extname(file) === ".js" && fs.existsSync(file)) return route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(file) });
    return route.fulfill({ contentType: "text/html", body: "<body></body>" });
  });
  await page.goto("https://painted.test/");
  return page;
}

const draw = async ([who, part]) => {
  const { layers, stackUp, picture, blackPatch } = await import("./stack.js"), { cv } = await import("./brush.js");
  const { FIVE } = await import("./five.js"), { person } = await import("./person.js");
  const figure = who === "walker" ? (await import("./walker.js")).walker : person(FIVE[who] || who), [, , w, h] = figure.at;
  const sheet = (wide, high, colour) => { const c = cv(wide, high), d = c.getContext("2d"); d.fillStyle = colour; d.fillRect(0, 0, wide, high); d.imageSmoothingQuality = "high"; return [c, d]; };
  if (part === "face") { const [c, d] = sheet(870, 990, "#c9cfc6"); d.drawImage(picture(figure, 870, { at: figure.face, only: figure.nearFace }), 0, 0); return { face: c.toDataURL() }; }
  const list = layers(figure, 1200), large = stackUp(list);          // each piece is painted once and used for all pictures
  const [g, d] = sheet(560, 240, "#8fa7a0"); let x = 20;
  for (const high of [96, 128, 192]) { const wide = Math.round(high * w / h); d.drawImage(large, x, 220 - high, wide, high); x += wide + 40; }
  const [b, e] = sheet(1200, large.height, "#ffffff"); e.drawImage(blackPatch(large), 0, 0);
  const cols = 8, cw = 230, tall = Math.round(cw * h / w), ch = tall + 26, [s, f] = sheet(cols * cw, Math.ceil(list.length / cols) * ch, "#c9cfc6"); f.font = "15px sans-serif";
  list.forEach((p, i) => { const px = (i % cols) * cw, py = Math.floor(i / cols) * ch; f.drawImage(p.canvas, px, py + 24, cw, tall); f.fillStyle = "#160d2a"; f.fillText(`${i + 1} ${p.name}`, px + 10, py + 18); });
  return { large: large.toDataURL(), game: g.toDataURL(), black: b.toDataURL(), pieces: s.toDataURL() };
};

async function main() {
  const [out, ...who] = process.argv.slice(2), names = who.length ? who : ["walker"];
  if (!out) { console.error("node tools/paint_people.cjs OUT_FOLDER [who ...]"); process.exit(2); }
  const browser = await chromium.launch();
  try {
    for (let i = 0; i < names.length; i += 3) await Promise.all(names.slice(i, i + 3).map(async (name) => {      // three at a time
      const file = name.endsWith(".txt"), text = file ? fs.readFileSync(name, "utf8") : name, to = names.length > 1 ? path.join(out, path.basename(name, ".txt")) : out;
      const parts = await Promise.all(["all", "face"].map(async (part) => (await openPage(browser)).evaluate(draw, [text, part])));
      fs.mkdirSync(to, { recursive: true });
      for (const [picture, url] of Object.entries(Object.assign({}, ...parts))) fs.writeFileSync(path.join(to, `${picture}.png`), Buffer.from(url.split(",")[1], "base64"));
      console.log("saved", to);
    }));
  } finally { await browser.close(); }
}
module.exports = { openPage };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
