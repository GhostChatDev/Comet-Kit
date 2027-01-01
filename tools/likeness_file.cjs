// Saves a figure of likeness/figures/ on our bones with all his moves (needs Playwright):
//   node tools/likeness_file.cjs OUT_FOLDER wanderer       wanderer.glb
const { chromium } = require("playwright");
const fs = require("node:fs"), path = require("node:path"), { openPage } = require("./likeness.cjs");

const make = async (form) => {
  const { fileOf } = await import("https://likeness.test/likeness/file.js"), { glb, ...told } = await fileOf(form); let text = "";
  for (let i = 0; i < glb.length; i += 32768) text += String.fromCharCode(...glb.subarray(i, i + 32768));
  return { ...told, glb: btoa(text) };
};
/** { glb: Buffer, triangles, bones, chains, moves } */
async function fileIn(page, form) { const made = await page.evaluate(make, form); return { ...made, glb: Buffer.from(made.glb, "base64") }; }
async function main() {
  const [folder, who] = process.argv.slice(2);
  if (!who) { console.error("node tools/likeness_file.cjs OUT_FOLDER wanderer"); process.exit(2); }
  const form = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "likeness", "figures", `${who}.json`), "utf8")), browser = await chromium.launch();
  try { const { glb, ...told } = await fileIn(await openPage(browser), form); fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(path.join(folder, `${who}.glb`), glb); console.log(`${who}.glb: ${(glb.length / 1e6).toFixed(2)} MB`, JSON.stringify(told)); } finally { await browser.close(); }
}
module.exports = { fileIn };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
