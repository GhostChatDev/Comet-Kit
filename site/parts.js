// site/parts.html: a part recipe -> 3D view, named sizes to change, print report, downloads.
// Everything runs on the person's own device.
import { buildPart } from "./mech/build.mjs";
import { makePart } from "./mech/report.mjs";
import { createViewer } from "./three-scene.mjs";

const byId = (id) => document.getElementById(id);
const EXAMPLE = {
  kind: "part", name: "bracket", material: "pla", params: { width: 60, thick: 5, screw: 5.5 },
  parts: [
    { name: "plate", shape: "box", size: ["width", 30, "thick"], round: 4 },
    { name: "wall", shape: "box", size: ["width", "thick", 30], at: [0, "15-thick/2", 0] },
    { name: "screws", shape: "hole", d: "screw", at: ["-width/2+10", -4, "thick"], countersink: 10, grid: { count: [2, 1], step: ["width-20", 0] } },
  ],
};
let recipe = structuredClone(EXAMPLE);
let viewer = null;
let report = null;
const urls = [];

function say(text, bad = false) {
  byId("status").textContent = text;
  byId("status").className = bad ? "status error" : "status";
}

function offer(id, data, file, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  urls.push(url);
  Object.assign(byId(id), { href: url, download: file });
}

async function show3d() {
  const { solid, part } = await buildPart(recipe);
  const { min, max } = solid.boundingBox();
  const fit = 20 / Math.max(...max.map((v, i) => v - min[i]));
  // The viewer expects the sprite kit's left-handed space, so mirror once and scale to fit.
  const mirrored = solid.mirror([0, 1, 0]);
  const shown = mirrored.scale([fit, fit, fit]);
  viewer.setModel([{ name: part.name, colour: part.colour, solid: shown }], { palette: {} });
  [solid, mirrored, shown].forEach((s) => s.delete());
}

function sizeFields() {
  const box = byId("params");
  box.textContent = "";
  for (const [name, value] of Object.entries(recipe.params ?? {})) {
    if (typeof value !== "number") continue;
    const label = document.createElement("label");
    label.className = "field";
    label.textContent = name;
    const input = Object.assign(document.createElement("input"), { type: "number", value, step: "0.5", id: `p-${name}` });
    input.addEventListener("change", () => {
      const next = Number(input.value);
      if (input.value === "" || !Number.isFinite(next)) return;
      use({ ...recipe, params: { ...recipe.params, [name]: next } }, false);
    });
    label.append(input);
    box.append(label);
  }
}

async function use(next, newFields = true) {
  say("Building...");
  const made = await makePart(next, { files: true });
  if (!made.ok) {
    say(made.problems.join("\n"), true);
    return false;
  }
  recipe = next;
  report = made;
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  offer("dl-step", made.files.step, `${made.name}.step`, "model/step");
  offer("dl-stl", made.files.stl, `${made.name}.stl`, "model/stl");
  offer("dl-glb", made.files.glb, `${made.name}.glb`, "model/gltf-binary");
  offer("dl-json", `${JSON.stringify(recipe, null, 1)}\n`, `${made.name}.json`, "application/json");
  byId("size").textContent = `${made.size.join(" x ")} mm, ${made.volumeCm3} cm³, about ${made.grams} g in ${made.material.toUpperCase()}`;
  byId("warnings").textContent = made.warnings.join("\n") || "No print warnings.";
  if (newFields) sizeFields();
  await show3d();
  say("Ready. Drag the picture to turn it.");
  return true;
}

byId("copy").addEventListener("click", async () => {
  const guide = await (await fetch("./mech/GUIDE.md")).text();
  const wish = byId("wish").value.trim() || "(say what you want here)";
  const text = `${guide}\nMy part now:\n${JSON.stringify(recipe)}\n\nMake: ${wish}`;
  try {
    await navigator.clipboard.writeText(text);
    say("Copied. Paste it into your AI, then paste the answer below.");
  } catch {
    byId("answer").value = text;
    say("Your browser did not let me copy. The text is in the box below: copy it from there.");
  }
});

byId("use").addEventListener("click", () => {
  const text = byId("answer").value;
  let next;
  try {
    next = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  } catch {
    say("I could not read that as a part recipe. Paste the whole answer of your AI.", true);
    return;
  }
  use(next);
});

async function start() {
  viewer = createViewer(byId("stage"));
  await use(recipe);
}
start().catch((err) => say(`The parts page did not load: ${err.message}`, true));
