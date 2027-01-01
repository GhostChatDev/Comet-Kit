// Any 3D object and any place from a recipe: make_thing and make_place. The AI writes it; things/make.py and things/place.py check and build it.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const THINGS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "things");
const NO_BLENDER = "The recipe is right and saved, but not built: Blender is not here as a Python module (python3 -m pip install bpy==5.3.1, Python 3.13).";
const PLACE_LOOKS = ["toy", "low", "smooth", "blocks", "clay", "candy", "felt", "anime", "paint", "crayon", "paper", "pixel"];
const LOOKS = ["toy", "anime", "paint", "low", "pixel", "smooth", "blocks", "clay", "paper", "candy", "crayon", "felt"];

export const thingSpecs = (recipeProp) => [
  { name: "make_thing", description: "Build ANY 3D object (furniture, house, chest, tree, vehicle, prop) from a recipe of simple shapes: saves a GLB and a picture from four sides in one of twelve looks. Read get_guide with kind object first, look at the picture, mend and make again. Building needs Blender as a Python module; without it the recipe is only checked and saved. Example: {\"recipe\":{\"name\":\"stool\",\"colours\":{\"wood\":\"#b5733c\"},\"parts\":[{\"name\":\"seat\",\"shape\":\"tube\",\"size\":[0.4,0.4,0.08],\"at\":[0,0,0.38],\"colour\":\"wood\"},{\"name\":\"legs\",\"shape\":\"box\",\"size\":[0.07,0.07,0.36],\"at\":[0.11,0.11,0.18],\"mirror\":\"xy\",\"colour\":\"wood\"}]}}", inputSchema: { type: "object", properties: { recipe: recipeProp("Thing recipe: name, colours, parts"), look: { type: "string", enum: LOOKS, description: "How it is drawn (default toy); pixel gives a picture only" } }, required: ["recipe"], additionalProperties: false } },
  { name: "make_place", description: "Build a place: ground with hills, water and a path, objects standing on it and strewn about. Saves one GLB for the level and a wide 1280x720 picture to use as a background. Read get_guide with kind place first. Without Blender as a Python module the recipe is only checked and saved. Example: {\"recipe\":{\"name\":\"pond\",\"ground\":{\"size\":[5,5],\"flat\":2},\"water\":{\"at\":[1,0],\"radius\":0.8},\"things\":[{\"thing\":\"rock\",\"at\":[-1,0]}]}}", inputSchema: { type: "object", properties: { recipe: recipeProp("Place recipe: name, mood (day, sunset, night, snow, dream), ground, water, path, things, scatter, sky"), look: { type: "string", enum: PLACE_LOOKS, description: "How it is drawn (default toy)" } }, required: ["recipe"], additionalProperties: false } },
];

const run = (python, script, args) => new Promise((done) => {
  execFile(python, [path.join(THINGS, script), ...args], { timeout: 220000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => done({ code: err ? err.code ?? "stopped" : 0, out: String(stdout).trim() }));
});

/** The first Python that starts: the one named in COMET_KIT_PYTHON, else python3, else python. */
async function python(script, args) {
  for (const name of process.env.COMET_KIT_PYTHON ? [process.env.COMET_KIT_PYTHON] : ["python3", "python"]) {
    const answer = await run(name, script, args);
    if (answer.code !== "ENOENT") return answer;
  }
  return null;
}

/** { text, image? } or { problem }. */
export async function runThingTool(args, base, write) {
  const { recipe, look = "toy" } = args;
  if (!recipe || typeof recipe !== "object" || Array.isArray(recipe)) return { problem: "Pass a thing recipe; get_guide with kind object shows one." };
  if (!LOOKS.includes(look)) return { problem: `The looks are ${LOOKS.join(", ")}.` };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-thing-"));
  try {
    const file = path.join(dir, "recipe.thing.json");
    fs.writeFileSync(file, JSON.stringify(recipe));
    const checked = await python("make.py", [file, "--check"]);
    if (!checked) return { problem: "Things need Python 3 on this computer, and it was not found." };
    if (checked.code !== 0) return { problem: checked.out || "The recipe could not be read." };
    const built = await python("make.py", [file, "--look", look, "--out", dir, "--picture", "--sides", "--json"]);
    const saved = { recipePath: write(`${base}.thing.json`, Buffer.from(JSON.stringify(recipe, null, 1))).path };
    if (built.code === 3) return { text: JSON.stringify({ ...saved, built: false, note: NO_BLENDER }) };
    const facts = built.out.split("\n").find((line) => line.startsWith("FACTS "));
    if (built.code !== 0 || !facts) return { problem: built.code === "stopped" ? "This took too long to build; use fewer parts." : "The recipe could not be built; check the sizes and places of its parts." };
    const { size, triangles, notes } = JSON.parse(facts.slice(6));
    const stem = path.join(dir, `${recipe.name ?? "thing"}-${look}`);
    const image = fs.readFileSync(`${stem}.png`);
    const glbPath = look === "pixel" ? undefined : write(`${base}.glb`, fs.readFileSync(`${stem}.glb`)).path;
    return { text: JSON.stringify({ ...saved, glbPath, previewPngPath: write(`${base}-preview.png`, image).path, look, sizeInHeroHeights: size, triangles, notes }), image };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** { text, image? } or { problem }. */
export async function runPlaceTool(args, base, write) {
  const { recipe, look = "toy" } = args;
  if (!recipe || typeof recipe !== "object" || Array.isArray(recipe)) return { problem: "Pass a place recipe; get_guide with kind place shows one." };
  if (!PLACE_LOOKS.includes(look)) return { problem: `The looks for a place are ${PLACE_LOOKS.join(", ")}.` };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-place-"));
  try {
    const file = path.join(dir, "recipe.place.json");
    fs.writeFileSync(file, JSON.stringify(recipe));
    const checked = await python("place.py", [file, "--check"]);
    if (!checked) return { problem: "Places need Python 3 on this computer, and it was not found." };
    if (checked.code !== 0) return { problem: checked.out || "The recipe could not be read." };
    const built = await python("place.py", [file, "--look", look, "--out", dir, "--json"]);
    const saved = { recipePath: write(`${base}.place.json`, Buffer.from(JSON.stringify(recipe, null, 1))).path };
    if (built.code === 3) return { text: JSON.stringify({ ...saved, built: false, note: NO_BLENDER }) };
    const facts = built.out.split("\n").find((line) => line.startsWith("FACTS "));
    if (built.code !== 0 || !facts) return { problem: built.code === "stopped" ? "This took too long to build; use fewer things." : "The place could not be built; check its numbers." };
    const stem = path.join(dir, `${recipe.name ?? "place"}-${look}`);
    const image = fs.readFileSync(`${stem}.png`);
    return { text: JSON.stringify({ ...saved, glbPath: write(`${base}.glb`, fs.readFileSync(`${stem}.glb`)).path, backgroundPngPath: write(`${base}-preview.png`, image).path, look, ...JSON.parse(facts.slice(6)) }), image };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const BACKDROP = path.join("..", "backdrop", "make.py");
const SCENES = ["meadow", "forest", "mountains", "desert", "seaside", "town", "snow", "underwater", "space"];
const MOODS = ["day", "sunset", "night", "snow", "dream"];
const FLAT_LOOKS = ["flat", "paper", "paint", "crayon", "pixel"];

export const backdropSpecs = [
  { name: "make_background", description: "Draw a 2D game background (also snow, under the sea and space) in layers that scroll and repeat sideways: sky, very far, far, middle, near, grass (and snow or fireflies in front), each a 1920x1080 PNG, with a JSON of scroll speeds and one whole picture. Needs only Python with numpy and pillow. Example: {\"scene\":\"meadow\",\"mood\":\"sunset\",\"look\":\"paper\"}", inputSchema: { type: "object", properties: { scene: { type: "string", enum: SCENES }, mood: { type: "string", enum: MOODS }, look: { type: "string", enum: FLAT_LOOKS }, seed: { type: "integer", minimum: 0, maximum: 99999, description: "Another number, another arrangement" } }, required: ["scene"], additionalProperties: false } },
];

/** { text, image? } or { problem }. */
export async function runBackdropTool(args, base, write) {
  const { scene, mood = "day", look = "flat", seed = 1 } = args;
  if (!SCENES.includes(scene)) return { problem: `"scene" is one of ${SCENES.join(", ")}.` };
  if (!MOODS.includes(mood)) return { problem: `"mood" is one of ${MOODS.join(", ")}.` };
  if (!FLAT_LOOKS.includes(look)) return { problem: `"look" is one of ${FLAT_LOOKS.join(", ")}.` };
  if (!Number.isInteger(seed) || seed < 0 || seed > 99999) return { problem: '"seed" is a whole number from 0 to 99999.' };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comet-back-"));
  try {
    const built = await python(BACKDROP, [scene, "--mood", mood, "--look", look, "--seed", String(seed), "--out", dir]);
    if (!built || built.code !== 0) return { problem: "Backgrounds need Python 3 with numpy and pillow (python3 -m pip install numpy pillow)." };
    const plan = JSON.parse(fs.readFileSync(path.join(dir, `${built.out}.json`), "utf8"));
    const layers = plan.layers.map((l) => ({ scroll: l.scroll, path: write(`${base}${l.file.slice(built.out.length)}`, fs.readFileSync(path.join(dir, l.file))).path }));
    const image = fs.readFileSync(path.join(dir, `${built.out}.png`));
    return { text: JSON.stringify({ previewPngPath: write(`${base}-preview.png`, image).path, size: plan.size, repeats: plan.repeats, layers }), image };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
