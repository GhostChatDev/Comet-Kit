// Draws a 2D background with the kit's own Python (backdrop/), in the browser. Python itself is Pyodide with numpy and pillow, the same pinned
// one as on the builder page; it comes from its official address, once, and the browser keeps it. This worker never sees the AI key or the idea.
import { kitText } from "./kit.js";

const FROM = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const FILES = ["backdrop/draw.py", "backdrop/looks.py", "backdrop/make.py", "backdrop/marks.py", "backdrop/particles.py", "backdrop/scenes.py", "backdrop/things2d.py", "backdrop/wonders.py", "backdrop/worlds.py", "things/sky.py"];
const say = (text) => postMessage({ say: text });
let ready = null;

async function begin() {
  say("Getting Python for this one: about 17 MB, only the first time...");
  const { loadPyodide } = await import(`${FROM}pyodide.mjs`), python = await loadPyodide({ indexURL: FROM });
  await python.loadPackage(["numpy", "pillow"]);
  for (const folder of ["/kit/backdrop", "/kit/things", "/out"]) python.FS.mkdirTree(folder);
  await Promise.all(FILES.map(async (file) => python.FS.writeFile(`/kit/${file}`, await kitText(file))));
  python.runPython('import sys\nfrom pathlib import Path\nsys.path.insert(0, "/kit/backdrop")\nimport make');
  return python;
}
self.onmessage = async ({ data: { scene, mood, look, seed } }) => {
  try {
    ready ??= begin(); const python = await ready; say("Python draws the seven layers...");
    const stem = python.globals.get("make").save(scene, mood, look, seed, python.globals.get("Path")("/out")), names = python.FS.readdir("/out").filter((n) => n.startsWith(`${stem}-`) || n === `${stem}.json`);
    const files = names.map((name) => ({ name, bytes: python.FS.readFile(`/out/${name}`) }));
    for (const name of python.FS.readdir("/out")) if (!name.startsWith(".")) python.FS.unlink(`/out/${name}`);
    postMessage({ files }, files.map((f) => f.bytes.buffer));
  } catch (err) { ready = null; postMessage({ failed: String(err?.message || err).slice(-300) }); }
};
