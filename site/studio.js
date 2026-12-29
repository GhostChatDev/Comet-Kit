// site/studio.html: say what you want, paste your AI's answer, see or hear it, collect
// several and download one pack for Godot. Everything runs on the person's own device.
import { buildPack, enginesFrom, GODOT_FILES, kindOf, MAX_ITEMS, problemOf } from "./pack.js";
import { parseAIAnswer } from "./ai-handoff.js";
import { exportRecipe } from "./recipe-export.js";
import { drawLit } from "./lit.js";
import { kitBase, kitUrl } from "./kit-paths.js";

let sheet, report, build, view, model, render, sfx, buildPrompt;
async function loadEngines() {
  if (sheet) return;
  [sheet, report, build, view, model, render, sfx] = await Promise.all([
    import(await kitUrl("./pixel/sheet.mjs")), import(await kitUrl("./mech/report.mjs")),
    import(await kitUrl("./mech/build.mjs")), import(await kitUrl("./mech/view.mjs")),
    import(await kitUrl("./mech/model.mjs")), import(await kitUrl("./audio/render.mjs")),
    import(await kitUrl("./audio/sfx.mjs")),
  ]);
  ({ buildPrompt } = await import(await kitUrl("./audio/prompt.mjs")));
}
import { turnGif } from "./gif-thing.js";

const byId = (id) => document.getElementById(id);
const STORE = "comet-pack";
const NAMES = { thing: "3D thing", pixel: "Pixel art", part: "Machine part", sound: "Sound", song: "Song" };
let engines = null;
let current = null; // the recipe in the preview
let show = () => {}; // draws the preview, once a screen
let soundUrl = null;
let zipUrl = null;
let gifUrl = null;
let useId = 0;

function say(id, message, bad = false) {
  byId(id).textContent = message;
  byId(id).className = bad ? "status error" : "status";
}

const text = async (path) => {
  const reply = await fetch(path);
  if (!reply.ok) throw new Error(`could not load ${path}`);
  return reply.text();
};

/** What to hand to the AI for one kind, with the wish at the end. */
async function promptFor(kind, wish) {
  await loadEngines();
  if (kind === "sound" || kind === "song") return `${buildPrompt(current && ["sound", "song"].includes(kindOf(current)) ? current : undefined)}\n\nMake a ${kind}: ${wish}`;
  const guide = await text(await kitUrl({ thing: "RECIPES.md", pixel: "./pixel/GUIDE.md", part: "./mech/GUIDE.md" }[kind]));
  return `${guide}\nMake: ${wish}`;
}

function canvasFrom({ rgba, width, height }) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length), width, height), 0, 0);
  return canvas;
}

function fit(canvas, height) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(canvas.clientWidth * dpr), h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

/** A function that draws this recipe on the preview canvas, and the words about it. */
async function preview(recipe) {
  const canvas = byId("view");
  const kind = kindOf(recipe);
  const sound = kind === "sound" || kind === "song";
  canvas.hidden = sound;
  canvas.classList.toggle("cleared", false);
  byId("audio").hidden = !sound;
  if (kind === "thing") {
    const made = exportRecipe(recipe);
    const [img, light] = [canvasFrom(made.strip), canvasFrom(made.light)];
    const across = Math.hypot(made.meta.slice_w, made.meta.slice_h);
    const frames = made.meta.frames ?? 1;
    return {
      about: `${recipe.size.join(" x ")} voxels, ${recipe.parts.length} parts.`,
      draw: (time) => {
        const ctx = fit(canvas, 300);
        const tall = across * made.meta.squash + made.meta.count * made.meta.spacing;
        const scale = Math.max(1, Math.floor(Math.min(canvas.width / across, canvas.height / tall) * 0.9));
        const y = Math.round(canvas.height / 2 + (made.meta.count * made.meta.spacing * scale) / 2);
        drawLit(ctx, img, light, made.meta, canvas.width / 2, y, time / 1400, scale, { frame: Math.floor((time / 1000) * (made.meta.fps ?? 1)) % frames, steps: 128 });
      },
    };
  }
  if (kind === "pixel") {
    const made = engines.makeSheet(recipe);
    const img = canvasFrom(made);
    const [w, h] = made.meta.cell;
    const rows = made.meta.rows;
    return {
      about: `${w} x ${h} px, ${rows.length} ${rows.length === 1 ? "row" : "rows"}.`,
      draw: (time) => {
        const ctx = fit(canvas, 300);
        const across = Math.min(4, rows.length), down = Math.ceil(rows.length / across);
        const scale = Math.max(1, Math.floor(Math.min(canvas.width / (w * across), canvas.height / (h * down))));
        rows.forEach((row, i) => {
          const frame = Math.floor((time / 1000) * row.fps) % row.frames;
          ctx.drawImage(img, frame * w, row.y, w, h, Math.round((canvas.width - w * across * scale) / 2) + (i % across) * w * scale,
            Math.floor(i / across) * h * scale, w * scale, h * scale);
        });
      },
    };
  }
  if (kind === "part") {
    const made = await engines.makePart(recipe);
    const picture = canvasFrom(await engines.partPicture(recipe));
    return {
      about: [`${made.size.join(" x ")} mm, about ${made.grams} g in ${made.material.toUpperCase()}.`, ...made.warnings].join("\n"),
      draw: () => {
        const ctx = fit(canvas, 300);
        const side = Math.min(canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(picture, (canvas.width - side) / 2, 0, side, side);
      },
    };
  }
  const made = engines.render(recipe);
  if (soundUrl) URL.revokeObjectURL(soundUrl);
  soundUrl = URL.createObjectURL(new Blob([made.wav], { type: "audio/wav" }));
  Object.assign(byId("audio"), { src: soundUrl, loop: Boolean(recipe.loop) });
  return { about: `${made.duration.toFixed(1)} seconds. Press play.`, draw: () => {} };
}

/**
 * Forget the thing that was showing: no draw callback, an empty canvas, no sound,
 * no "Add to my pack", and no words about the old recipe. The status line is left alone
 * so the reason stays on the page.
 */
function clearPreview() {
  show = () => {};
  current = null;
  const canvas = byId("view");
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  canvas.hidden = true;
  canvas.classList.add("cleared");
  const audio = byId("audio");
  audio.pause();
  audio.removeAttribute("src");
  audio.hidden = true;
  if (soundUrl) {
    URL.revokeObjectURL(soundUrl);
    soundUrl = null;
  }
  byId("about").textContent = "";
  byId("about").className = "";
  byId("add").disabled = true;
  byId("gif").disabled = true;
  byId("gif-link").hidden = true;
  byId("gif-status").textContent = "";
  if (gifUrl) {
    URL.revokeObjectURL(gifUrl);
    gifUrl = null;
  }
}

async function use(recipe) {
  const id = ++useId;
  say("status", "Making it...");
  let problem = "";
  try {
    problem = await problemOf(recipe, engines);
  } catch (err) {
    problem = err?.message || "That recipe could not be made.";
  }
  if (id !== useId) return; // a newer try took over: its result or its error stays on the page
  if (problem) {
    clearPreview();
    say("status", `${problem}\nPaste that line back to your AI and ask for a new answer.`, true);
    return;
  }
  let made;
  try {
    made = await preview(recipe);
  } catch (err) {
    if (id !== useId) return;
    clearPreview();
    say("status", `The preview failed: ${err?.message || "unknown problem"}\nPaste that line back to your AI and ask for a new answer.`, true);
    return;
  }
  if (id !== useId) return;
  byId("gif-link").hidden = true; // the GIF of the thing before
  if (gifUrl) {
    URL.revokeObjectURL(gifUrl);
    gifUrl = null;
  }
  current = recipe;
  show = made.draw;
  say("about", made.about);
  byId("add").disabled = false;
  const kind = kindOf(recipe), thing = kind === "thing";
  const reason = {
    pixel: "pixel art saves as a PNG sheet",
    part: "machine parts save as STEP, STL or GLB",
    sound: "sounds save as WAV",
    song: "songs save as WAV",
  }[kind] ?? "only a 3D thing can turn into one";
  byId("gif").disabled = !thing;
  say("gif-status", thing ? "GIF: 480 x 480 px, 24 frames, one full turn." : `GIF is off: ${reason}.`);
  say("status", `${NAMES[kind]} ready.`);
}

const saved = () => {
  try {
    const list = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(list) ? list.slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
};

function keep(list) {
  try {
    localStorage.setItem(STORE, JSON.stringify(list));
  } catch {
    say("status", "Your browser would not save the list. It lasts until you close the page.", true);
  }
  listed = list;
  drawList();
}

let listed = [];
function drawList() {
  const box = byId("list");
  box.textContent = "";
  listed.forEach((recipe, i) => {
    const row = document.createElement("li");
    const open = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: `${recipe.name ?? recipe.kind} (${NAMES[kindOf(recipe)]})` });
    const drop = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: "Remove" });
    open.addEventListener("click", () => use(recipe));
    drop.addEventListener("click", () => keep(listed.filter((_, n) => n !== i)));
    row.append(open, drop);
    box.append(row);
  });
  byId("download").disabled = !listed.length;
  byId("zip").hidden = true;
}

byId("copy").addEventListener("click", async () => {
  const prompt = await promptFor(byId("kind").value, byId("wish").value.trim() || "(say what you want here)");
  try {
    await navigator.clipboard.writeText(prompt);
    say("status", "Copied. Send it to your AI, then paste its answer in step 3.");
  } catch {
    byId("answer").value = prompt;
    say("status", "Your browser did not let me copy. The text is in the box below: copy it from there.");
  }
});

byId("use").addEventListener("click", () => {
  const result = parseAIAnswer(byId("answer").value);
  if (!result.ok) {
    useId += 1; // an older build still running must not bring its preview back
    const message = result.reason === "instruction"
      ? result.message
      : "I could not read a recipe there. Paste the whole answer of your AI.";
    clearPreview();
    say("status", message, true);
    return;
  }
  use(result.recipe);
});

byId("gif").addEventListener("click", () => {
  if (!current || kindOf(current) !== "thing") return;
  say("gif-status", "Making the GIF...");
  setTimeout(() => { // let the words show before the drawing starts
    try {
      const made = turnGif(current);
      if (gifUrl) URL.revokeObjectURL(gifUrl);
      gifUrl = URL.createObjectURL(new Blob([made.bytes], { type: "image/gif" }));
      const link = byId("gif-link");
      Object.assign(link, { href: gifUrl, download: `${current.name ?? "thing"}.gif`, hidden: false });
      say("gif-status", `${made.width} x ${made.height} px, ${made.frames} frames, one full turn, ${(made.bytes.length / 1024).toFixed(0)} KB. Tap "Save the GIF".`);
    } catch (err) {
      say("gif-status", err?.message || "The GIF could not be made.", true);
    }
  }, 30);
});

byId("add").addEventListener("click", () => {
  if (!current) return say("status", "Make something first, then add it to your pack.", true);
  if (listed.length >= MAX_ITEMS) return say("status", `A pack holds ${MAX_ITEMS} things.`, true);
  keep([...listed, current]);
  say("status", "Added to your pack.");
});

byId("download").addEventListener("click", async () => {
  say("status", "Packing...");
  const made = await buildPack(listed, engines);
  if (made.problems.length) return say("status", made.problems.join("\n"), true);
  if (zipUrl) URL.revokeObjectURL(zipUrl);
  zipUrl = URL.createObjectURL(new Blob([made.zip], { type: "application/zip" }));
  Object.assign(byId("zip"), { href: zipUrl, hidden: false, textContent: `Save the pack (${(made.zip.length / 1e6).toFixed(1)} MB)` });
  say("status", "Your pack is ready: unzip it and open the folder in Godot.");
});

function tick(time) {
  show(time);
  requestAnimationFrame(tick);
}

async function start() {
  await loadEngines();
  // The published layout keeps the Godot files under godot/. Served from the repo
  // root they sit at the root itself. Try the right one first, the other as a fallback.
  const fromRepo = (await kitBase()) === "../";
  const godot = Object.fromEntries(await Promise.all(GODOT_FILES.map(async ([to, from]) => {
    const [first, second] = fromRepo ? [from, `godot/${from}`] : [`godot/${from}`, from];
    try { return [to, await text(await kitUrl(first))]; }
    catch { return [to, await text(await kitUrl(second))]; }
  })));
  engines = enginesFrom({ sheet, report, build, view, model, render, sfx }, godot);
  listed = saved();
  drawList();
  requestAnimationFrame(tick);
  const index = JSON.parse(await text(await kitUrl("templates/index.json")));
  await use(JSON.parse(await text(await kitUrl(`templates/${index.templates[0].recipe}`))));
}
start().catch((err) => say("status", `The studio did not load: ${err.message}`, true));
