// The door to the 2D backgrounds (backdrop/). The nine scenes by day are ready; every other one is drawn by backdrop/make.py in Python: the
// computer's own in the AI app and the terminal, python-worker.js in a browser. Where neither can be had, the person gets the sentence for it.
import { measureLayers } from "./layers.js";
import { kitBytes, progress, workerAt } from "./kit.js";
import { unzipped } from "./unzip.js";

export const SCENES = { meadow: "a windmill, a path, flowers, a balloon, a rainbow by day", forest: "a great tree with lanterns, pines", mountains: "a castle on a hill, pines, birds", desert: "pyramids, palms, cactus, dunes", seaside: "a lighthouse, boats, islands", town: "houses, a clock tower, lamps, a fence", snow: "an igloo, a snowman, snowy pines", underwater: "a sunken ship with treasure, sea plants, fish", space: "a rocket, planets, strange rocks" };
export const MOODS = ["day", "sunset", "night", "snow", "dream"], LOOKS = ["flat", "paper", "paint", "crayon", "pixel"];
const READY_TOO = ["meadow-sunset"]; // beside all scenes by day; backdrop/web_page.py writes them
const FIELDS = ["kind", "name", "scene", "mood", "look", "seed"], inNode = typeof document === "undefined" && typeof process !== "undefined";

async function decoded(bytes) {
  if (inNode) { const p = (await import("../../mcp/read_picture.mjs")).readPicture(bytes); return { data: p.rgba, width: p.width, height: p.height }; }
  const b = await createImageBitmap(new Blob([bytes], { type: "image/png" })), d = Object.assign(document.createElement("canvas"), { width: b.width, height: b.height }).getContext("2d", { willReadFrequently: true });
  d.drawImage(b, 0, 0); b.close(); return d.getImageData(0, 0, d.canvas.width, d.canvas.height);
}
let painter = null; // the worker with Python in it, kept for the next one
/** The same in a browser: our Python files run there in a worker. null when Python can not be had, as without the network. */
const drawnInPage = (how) => new Promise((done) => {
  painter ??= new Worker(workerAt(/\/site\/create\//.test(new URL(import.meta.url).pathname) ? "site/create/python-worker.js" : "create/python-worker.js"), { type: "module" });
  let late; const end = (files) => { clearTimeout(late); if (!files) { painter?.terminate(); painter = null; } done(files); }, wait = () => { clearTimeout(late); late = setTimeout(() => end(null), 180000); };
  painter.onmessage = ({ data }) => { if (data.say) { progress.say(data.say); wait(); } else end(data.files ?? null); };
  painter.onerror = () => end(null); wait(); painter.postMessage(how);
});
/** The files of one scene from the Python maker, or null where there is no Python with numpy and pillow. */
async function drawnHere({ scene, mood, look, seed }) {
  if (!inNode) return drawnInPage({ scene, mood, look, seed });
  const [{ spawn }, fs, os, path, { fileURLToPath }] = await Promise.all(["child_process", "fs/promises", "os", "path", "url"].map((m) => import(`node:${m}`))), out = await fs.mkdtemp(path.join(os.tmpdir(), "comet-background-"));
  try {
    const maker = fileURLToPath(new URL("../../backdrop/make.py", import.meta.url)), code = await new Promise((done) => { const run = spawn(process.env.COMET_PYTHON || "python3", [maker, scene, "--mood", mood, "--look", look, "--seed", String(seed), "--out", out], { stdio: "ignore" }), clock = setTimeout(() => run.kill(), 60000), end = (code) => { clearTimeout(clock); done(code); }; run.on("error", () => end(1)); run.on("close", end); });
    if (code !== 0) return null;
    const stem = `${scene}-${look}-${mood}`, names = (await fs.readdir(out)).filter((n) => n !== `${stem}.png`); return Promise.all(names.map(async (name) => ({ name, bytes: new Uint8Array(await fs.readFile(path.join(out, name))) })));
  } finally { await fs.rm(out, { recursive: true, force: true }); }
}

export async function make(recipe) {
  if (recipe?.kind !== "background") return { problem: 'a background begins with "kind": "background"' };
  const { scene, mood = "day", look = "flat", seed = 1 } = recipe, odd = Object.keys(recipe).filter((k) => !FIELDS.includes(k));
  if (!Object.hasOwn(SCENES, String(scene))) return { problem: `"scene" is one of ${Object.keys(SCENES).join(", ")}` };
  if (!MOODS.includes(mood)) return { problem: `"mood" is one of ${MOODS.join(", ")}` };
  if (!LOOKS.includes(look)) return { problem: `"look" is one of ${LOOKS.join(", ")}` };
  if (!Number.isInteger(seed) || seed < 0 || seed > 99999) return { problem: '"seed" is a whole number from 0 to 99999' };
  const ready = (mood === "day" || READY_TOO.includes(`${scene}-${mood}`)) && look === "flat" && seed === 1, file = mood === "day" ? scene : `${scene}-${mood}`, files = ready ? await unzipped(await kitBytes(inNode ? `site/backgrounds/${file}.zip` : await readyPath(file))) : await drawnHere({ scene, mood, look, seed });
  const command = `python3 backdrop/make.py ${scene} --mood ${mood} --look ${look} --seed ${seed}`;
  if (!files) return { problem: `The ${scene} by day, with flat colours, is ready here. This one (${mood}, ${look}, seed ${seed}) needs Python, and ${inNode ? "there is none with numpy and pillow on this computer" : "it did not load here"}, so nothing was made. ${inNode ? "" : "Try again with a better network, or paste"}${inNode ? "Paste" : ""} this sentence into the AI app on your computer:`, sentence: `In my Comet Kit folder run "${command}" (it needs Python with numpy and pillow; backdrop/GUIDE.md says more) and show me the picture and the layers in build/backdrops.`, page: "backgrounds.html" };
  const list = JSON.parse(new TextDecoder().decode(files.find((f) => f.name.endsWith(".json")).bytes)), stem = `${scene}-${look}-${mood}`;
  const layers = await Promise.all(list.layers.map(async ({ file, ...how }) => { const bytes = files.find((f) => f.name === file)?.bytes; return bytes && { ...how, name: file.slice(stem.length + 1, -4), file, bytes, picture: await decoded(bytes) }; })), there = layers.filter(Boolean);
  const facts = { scene, mood, look, seed, ...measureLayers(there, { step: look === "pixel" ? 5 : 1 }), width: there[0]?.picture.width, height: there[0]?.picture.height, particles: there.at(-1)?.particles, "words not understood": odd.length };
  const called = String(recipe.name || stem).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || stem;
  return { facts, size: `${facts.layers} layers of ${facts.width} x ${facts.height} dots`, warnings: odd.map((k) => `"${k}" is no field of a background`), show: { kind: "layers", layers: there, size: [facts.width, facts.height] }, find: (fact) => (Object.hasOwn(facts, fact) ? facts[fact] : undefined),
    files: { PNG: [`${called}-layers.zip`, (await import("../zip.js")).zipBytes(files)], JSON: [`${called}.json`, `${JSON.stringify(list, null, 1)}\n`], Godot: [`${called}-godot.zip`, async () => (await import("./background-pack.js")).backgroundZip({ name: called, layers: there, size: list.size })] } };
}
const readyPath = async (scene) => (/\/site\/create\//.test(new URL(import.meta.url).pathname) ? `site/backgrounds/${scene}.zip` : `backgrounds/${scene}.zip`);

export const guide = () => `You choose a 2D game background in seven layers that scroll past each other and repeat sideways for ever. A background is JSON. Reply with one JSON object only, no other words.

{"kind": "background", "scene": "forest", "mood": "day", "look": "flat", "seed": 1}

- scene, each with its own big thing:
${Object.entries(SCENES).map(([name, has]) => `  ${name}: ${has}`).join("\n")}
- mood: day, sunset, night (northern lights, falling star, fireflies, windows shine), snow (snow lies and falls), dream (violet and pink, sparkles).
- look: flat (clean shapes), paper (cut paper), paint (brush), crayon, pixel (pixel art).
- seed: another whole number arranges the same scene in another way. 1 when left out.
What flies in front comes by itself: petals in the meadow, leaves in the forest and the town, seeds in the mountains, sand in the desert, sparkles by the sea, bubbles under water, stardust in space.
Write exactly what the person wants, also when it is not by day: Python draws the others, which takes a little longer; never change the wish because of that. Leave mood, look and seed out when nothing is said about them.
There is no other scene, no rain and no thunderstorm, no people and no animals except birds and fish, and single things can not be added, moved or coloured. When the heart of the wish is not there, say that you can not.`;
export const factWords = 'scene, mood, look, seed, particles (petals, leaves, seeds, snow, fireflies, bubbles, sand, sparkles, stardust), layers (always 7), width and height (always 1920 and 1080), brightness (0 to 100, about 55 to 80 by day)';
