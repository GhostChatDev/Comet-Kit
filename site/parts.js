// site/parts.html: a part recipe -> 3D view, named sizes to change, print report, downloads.
// Everything runs on the person's own device.
import { createViewer } from "./three-scene.mjs";
import { parseAIAnswer } from "./ai-handoff.js";
import { kitUrl } from "./kit-paths.js";

let makePart;
async function loadEngines() {
  if (makePart) return;
  ({ makePart } = await import(await kitUrl("./mech/report.mjs")));
}

const byId = (id) => document.getElementById(id);
const EXAMPLE = {
  kind: "part", name: "bracket", material: "pla", params: { width: 60, thick: 5, screw: 5.5 },
  parts: [
    { name: "plate", shape: "box", size: ["width", 30, "thick"], round: 4 },
    { name: "wall", shape: "box", size: ["width", "thick", 30], at: [0, "15-thick/2", 0] },
    { name: "screws", shape: "hole", d: "screw", at: ["-width/2+10", -4, "thick"], countersink: 10, grid: { count: [2, 1], step: ["width-20", 0] } },
  ],
};
const LINK_IDS = ["dl-step", "dl-stl", "dl-glb", "dl-json"];
let recipe = structuredClone(EXAMPLE), wanted = recipe; // wanted: with every change of the boxes, also those not built yet
let viewer = null;
let report = null;
let buildId = 0;
let tapped = null; // the file tapped while its part was still being built: it is given when the part is there
let exactOnce = false; // the exact maker is 23 MB: it is fetched when a part is made or a file is wanted, not when the page opens
const urls = [];

function say(text, bad = false) {
  byId("status").textContent = text;
  byId("status").className = bad ? "status error" : "status";
}

function clearOffer(id) {
  const link = byId(id);
  link.removeAttribute("href");
  link.removeAttribute("download");
  link.removeAttribute("data-building");
  link.setAttribute("aria-disabled", "true");
}

function clearLinks() {
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  LINK_IDS.forEach(clearOffer);
}

function clearPreview() {
  const stage = byId("stage");
  stage.hidden = true;
  try { viewer?.setModel([], { palette: {} }); } catch { /* preview is already hidden */ }
  byId("size").textContent = "";
  byId("warnings").textContent = "";
  byId("params").textContent = "";
  clearLinks();
}

function fail(message) {
  buildId += 1;
  tapped = null;
  clearPreview();
  say(message, true);
}

function offer(id, data, file, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  urls.push(url);
  const link = byId(id);
  Object.assign(link, { href: url, download: file });
  link.removeAttribute("aria-disabled");
}

/** The files of the last part that worked. */
function offerAll() {
  const { files, name } = report;
  clearLinks();
  offer("dl-step", files.step, `${name}.step`, "model/step");
  offer("dl-stl", files.stl, `${name}.stl`, "model/stl");
  offer("dl-glb", files.glb, `${name}.glb`, "model/gltf-binary");
  offer("dl-json", `${JSON.stringify(recipe, null, 1)}\n`, `${name}.json`, "application/json");
}

/** The body as the viewer wants it: it expects the sprite kit's left-handed space, so mirror once and scale to fit. */
function forViewer(solid, part) {
  const { min, max } = solid.boundingBox();
  const fit = 20 / Math.max(...max.map((v, i) => v - min[i]));
  const mirrored = solid.mirror([0, 1, 0]);
  const shown = { name: part.name, colour: part.colour, solid: mirrored.scale([fit, fit, fit]) };
  mirrored.delete();
  return shown;
}

/** What was measured on the true shape, in one line. */
function measuredLine({ volumeMm3, holes, posts, rounds }) {
  const say = (list, word, size) => list.length && `${word} ${list.map((one) => `${one.count} x ${one[size]} mm`).join(", ")}`;
  return ["Measured: " + `${volumeMm3} mm³`, say(holes, "holes", "d"), say(posts, "round posts", "d"), rounds.length && `round edges ${rounds.map((one) => `${one.count} x radius ${one.r} mm`).join(", ")}`].filter(Boolean).join("; ");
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
      if (input.value === "" || !Number.isFinite(next) || wanted.params?.[name] === next) return;
      wanted = { ...wanted, params: { ...wanted.params, [name]: next } }; // all boxes together: an earlier one may still be building
      use(wanted, false, name);
    });
    label.append(input);
    box.append(label);
  }
}

// `size`: the box being changed. A size that does not work leaves the boxes and the last good part.
// `quick`: the first look when the page opens, by the old maker.
async function use(next, newFields = true, size = null, quick = false) {
  const id = ++buildId;
  clearLinks(); // the files of the part before are not those of the boxes
  if (!quick) LINK_IDS.forEach((link) => { byId(link).setAttribute("data-building", ""); });
  let shown = null;
  if (!next || typeof next !== "object" || Array.isArray(next)) {
    if (id === buildId) fail("I could not read that as a part recipe. Paste the whole answer of your AI.");
    return false;
  }
  say(quick || exactOnce ? "Building..." : "Fetching the exact maker, only this once...");
  try {
    const made = await makePart(next, { files: true, maker: quick ? "flat" : "exact", seen: (solid, part) => { shown = forViewer(solid, part); } });
    if (made.maker === "exact") exactOnce = true;
    if (id !== buildId) return false;
    if (!made.ok && size) {
      const other = Object.keys(next.params).filter((k) => next.params[k] !== recipe.params?.[k]);
      tapped = null;
      offerAll();
      say(`${other.length > 1 ? `${other.map((k) => `${k} ${next.params[k]}`).join(" and ")} do not work together` : `${size} cannot be ${next.params[size]}`}. Try another number. The picture and the files show the last size that worked.`, true);
      return false;
    }
    if (!made.ok) {
      fail(made.problems.join("\n"));
      return false;
    }
    recipe = wanted = next;
    report = made;
    offerAll();
    byId("size").textContent = `${made.size.join(" x ")} mm, ${made.volumeCm3} cm³, about ${made.grams} g in ${made.material.toUpperCase()}${made.measured ? `\n${measuredLine(made.measured)}` : ""}`;
    byId("warnings").textContent = made.warnings.join("\n") || "No print warnings.";
    if (newFields) sizeFields();
    viewer.setModel([shown], { palette: {} });
    byId("stage").hidden = false;
    say("Ready. Drag the picture to turn it.");
    setTimeout(() => { if (tapped && id === buildId) { const link = byId(tapped); tapped = null; link.click(); } });
    return true;
  } catch (err) {
    if (id === buildId) fail(err && err.message ? String(err.message) : "The part could not be built. Check the recipe and try again.");
    return false;
  } finally {
    shown?.solid.delete();
  }
}

byId("copy").addEventListener("click", async () => {
  try {
    const guide = await (await fetch(await kitUrl("./mech/GUIDE.md"))).text();
    const wish = byId("wish").value.trim() || "(say what you want here)";
    const text = `${guide}\nMy part now:\n${JSON.stringify(recipe)}\n\nMake: ${wish}`;
    try {
      await navigator.clipboard.writeText(text);
      say("Copied. Paste it into your AI, then paste the answer below.");
    } catch {
      byId("answer").value = text;
      say("Your browser did not let me copy. The text is in the box below: copy it from there.");
    }
  } catch (err) {
    say(`The guide could not be loaded: ${err.message}`, true);
  }
});

byId("use").addEventListener("click", () => {
  const result = parseAIAnswer(byId("answer").value);
  if (!result.ok) {
    if (result.reason === "instruction") {
      fail(result.message);
    } else {
      fail("I could not read that as a part recipe. Paste the whole answer of your AI.");
    }
    return;
  }
  use(result.recipe);
});

// A sentence -> a part. What was guessed is said, so the person can say it better or change the size.
byId("say-it").addEventListener("submit", async (event) => {
  event.preventDefault();
  const heard = byId("heard"), tell = (text, bad = false) => { heard.textContent = text; heard.className = bad ? "status error" : "status"; };
  try {
    await loadEngines();
    const { partFromWords } = await import(await kitUrl("./mech/words.mjs"));
    const read = partFromWords(byId("words").value);
    if (read.problem) return tell(read.problem, true);
    if (!(await use(read.recipe))) return tell("That part could not be built. The reason is under the picture.", true);
    const lines = [read.guessed.length ? `I guessed: ${read.guessed.join(", ")}. Say it, or change it under the picture.` : read.unknown.length ? "Made, but not everything you said is in it." : "Made just as you said."];
    if (read.unknown.length) lines.push(`Not in it, because I did not understand or this part has no place for it: ${read.unknown.join(", ")}.`);
    tell([...lines, ...read.notes].join("\n"));
  } catch (err) {
    tell(`That did not work: ${err.message}`, true);
  }
});

function sampleButton(sample) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn sample";
  button.textContent = sample.title;
  button.title = sample.words;
  button.setAttribute("aria-label", `${sample.title}: ${sample.words}`);
  button.addEventListener("click", async () => {
    const id = ++buildId;
    button.disabled = true;
    say(`Loading ${sample.title}...`);
    try {
      const response = await fetch(await kitUrl(`./mech/samples/${sample.file}`));
      if (!response.ok) throw new Error(`the sample could not be loaded (${response.status})`);
      const next = await response.json();
      if (id !== buildId) return;
      const built = await use(next);
      if (built && id === buildId) say(`${sample.title} ready. Change its sizes or download a file.`);
    } catch (err) {
      if (id === buildId) fail(`${sample.title} did not load: ${err.message}`);
    } finally {
      button.disabled = false;
    }
  });
  return button;
}

async function loadSamples() {
  const response = await fetch(await kitUrl("./mech/samples/index.json"));
  if (!response.ok) throw new Error(`the samples could not be loaded (${response.status})`);
  const samples = await response.json();
  if (!Array.isArray(samples)) throw new Error("the sample list is not a list");
  const row = byId("samples");
  for (const sample of samples) {
    if (!sample || typeof sample.file !== "string" || !/^[A-Za-z0-9_-]+\.json$/.test(sample.file)
      || typeof sample.title !== "string" || typeof sample.words !== "string") {
      throw new Error("one sample has a missing or wrong file, title or words");
    }
    row.append(sampleButton(sample));
  }
  byId("samples-status").textContent = "Tap a part to build it. Every size can be changed.";
}

async function start() {
  await loadEngines();
  viewer = createViewer(byId("stage"));
  await use(recipe, true, null, true);
  // Leaving a size box by tapping a file starts the new part: the tap waits for it.
  for (const id of LINK_IDS) byId(id).addEventListener("click", (event) => { if (!byId(id).hasAttribute("data-building")) return; event.preventDefault(); tapped = id; say("Building, then your file comes..."); });
  // A file is always made by the exact maker: a tap on the first example makes it once more, then gives the file.
  for (const id of LINK_IDS.slice(0, 3)) byId(id).addEventListener("click", async (event) => {
    if (!report || report.maker === "exact" || report.asked || !byId(id).hasAttribute("href")) return;
    event.preventDefault();
    if (!(await use(recipe))) return;
    report.asked = true; // also when the old maker had to step in: then its file is given, and the page says so
    if (tapped === id) tapped = null; // tapped twice: one file
    byId(id).click();
  });
  try {
    await loadSamples();
  } catch (err) {
    byId("samples-status").textContent = `Samples did not load: ${err.message}. The part builder still works.`;
  }
}
start().catch((err) => {
  clearPreview();
  say(`The parts page did not load: ${err.message}`, true);
});
