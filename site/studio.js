// site/studio.html: say what you want, paste your AI's answer, see or hear it, collect
// several and download one pack for Godot. Everything runs on the person's own device.
import { buildPack, enginesFrom, GODOT_FILES, kindOf, MAX_ITEMS, problemOf } from "./pack.js";
import { parseAIAnswer } from "./ai-handoff.js";
import { exportRecipe } from "./recipe-export.js";
import { drawLit, newScreen } from "./lit.js";
import { catalogue, findHero, findReady, paint, saying } from "./studio-find.js";
import { kitUrl } from "./kit-paths.js";

let sheet, report, build, view, model, render, sfx, buildPrompt;
// Each engine is fetched only when something needs it, so the first picture comes early.
const NEEDS = { hero: [], thing: [], pixel: ["sheet"], part: ["report", "build", "view"], sound: ["render", "sfx"], song: ["render", "sfx"] };
async function loadEngines(kind) {
  const get = async (path) => import(await kitUrl(path));
  const want = kind ? NEEDS[kind] : ["sheet", "report", "build", "view", "model", "render", "sfx"];
  if (want.includes("sheet")) sheet ||= await get("./pixel/sheet.mjs");
  if (want.includes("report")) report ||= await get("./mech/report.mjs");
  if (want.includes("build")) build ||= await get("./mech/build.mjs");
  if (want.includes("view")) view ||= await get("./mech/view.mjs");
  if (want.includes("model")) model ||= await get("./mech/model.mjs");
  if (want.includes("render")) render ||= await get("./audio/render.mjs");
  if (want.includes("sfx")) sfx ||= await get("./audio/sfx.mjs");
  engines = enginesFrom({ sheet: sheet || {}, report: report || {}, build, view, model: model || {}, render: render || {}, sfx: sfx || {} }, godot);
  engines.heroFiles = async (item) => (await openHero()).files(item);
}
import { turnGif } from "./gif-thing.js";

const byId = (id) => document.getElementById(id);
const STORE = "comet-pack";
const NAMES = { hero: "Hero", thing: "3D thing", pixel: "Pixel art", part: "Machine part", sound: "Sound", song: "Song" };
let engines = null;
let godot = {}; // the Godot files of a pack, fetched when one is made
let heroStage = null; // the 3D stage, made the first time a hero is wanted
let ready = null; // the catalogue of ready things
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const kindNow = () => document.querySelector?.("input[name=kind]:checked")?.value || "thing";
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

function openHero() {
  heroStage ||= import("./studio-hero.js").then((m) => m.openHeroStage(byId("stage"))).catch((err) => { heroStage = null; throw err; });
  return heroStage;
}

/** The hero's own controls show only while a hero is in the preview. */
function heroControls(item) {
  for (const id of ["stage", "looks", "to-workshop"]) byId(id).hidden = !item;
  for (const b of byId("looks").children) b.setAttribute("aria-pressed", String(b.getAttribute("data-look") === item?.look));
}

/** What to hand to the AI for one kind, with the wish at the end. */
async function promptFor(kind, wish) {
  if (kind === "sound" || kind === "song") buildPrompt ||= (await import(await kitUrl("./audio/prompt.mjs"))).buildPrompt;
  if (kind === "sound" || kind === "song") return `${buildPrompt(current && ["sound", "song"].includes(kindOf(current)) ? current : undefined)}\n\nMake a ${kind}: ${wish}`;
  const guide = await text(await kitUrl({ thing: "RECIPES.md", pixel: "./pixel/GUIDE.md", part: "./mech/GUIDE.md" }[kind]));
  return `${guide}\nMake: ${wish}`;
}

function canvasFrom({ rgba, width, height }) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length), width, height), 0, 0);
  return canvas;
}

function fit(canvas) {
  const height = canvas.clientHeight || 300;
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
  canvas.hidden = sound || kind === "hero";
  if (kind !== "hero") heroControls(null);
  canvas.classList.toggle("cleared", false);
  byId("audio").hidden = !sound;
  if (kind === "hero") {
    heroControls(recipe);
    const stage = await openHero();
    stage.show(recipe);
    return { about: "Drag to turn it. It walks in the pack.", draw: (time) => stage.walk(time, still()) };
  }
  if (kind === "thing") {
    const made = exportRecipe(recipe);
    const [img, light] = [canvasFrom(made.strip), canvasFrom(made.light)];
    const across = Math.hypot(made.meta.slice_w, made.meta.slice_h);
    const frames = made.meta.frames ?? 1;
    return {
      about: `${recipe.size.join(" x ")} voxels, ${recipe.parts.length} parts.`,
      draw: (time) => {
        const ctx = fit(canvas);
        const tall = across * made.meta.squash + made.meta.count * made.meta.spacing;
        const scale = Math.max(1, Math.floor(Math.min(canvas.width / across, canvas.height / tall) * 0.9));
        const y = Math.round(canvas.height / 2 + (made.meta.count * made.meta.spacing * scale) / 2);
        drawLit(ctx, img, light, made.meta, canvas.width / 2, y, still() ? 0.6 : time / 1400, scale, { frame: still() ? 0 : Math.floor((time / 1000) * (made.meta.fps ?? 1)) % frames, steps: 32 });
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
        const ctx = fit(canvas);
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
        const ctx = fit(canvas);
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
  byId("poster").hidden = true;
  byId("found").textContent = "";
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
  heroControls(null);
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

// `ours`: a shipped recipe, already checked by the tests, so it is not checked again here.
async function use(recipe, ours = false) {
  const id = ++useId;
  say("status", "Making it...");
  let problem = "";
  try {
    await loadEngines(kindOf(recipe));
    problem = ours ? "" : await problemOf(recipe, engines);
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
  byId("poster").hidden = true;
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
    hero: "a hero saves as a walking sheet and a GLB model",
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
    open.addEventListener("click", () => { byId("found").textContent = ""; use(recipe); });
    drop.addEventListener("click", () => keep(listed.filter((_, n) => n !== i)));
    row.append(open, drop);
    box.append(row);
  });
  byId("download").disabled = !listed.length;
  byId("zip").hidden = true;
}

byId("copy").addEventListener("click", async () => {
  const wish = byId("wish").value.trim();
  if (!wish) {
    say("status", "First say what you want in the box at the top.", true);
    return byId("wish").focus?.();
  }
  const prompt = await promptFor(kindNow(), wish);
  try {
    await navigator.clipboard.writeText(prompt);
    byId("by-hand").hidden = true;
    say("status", "Copied. Send it to your AI, then paste its answer in step 3.");
  } catch {
    byId("prompt").value = prompt;
    byId("by-hand").hidden = false;
    say("status", "Your browser did not let me copy. Press Select all under the steps, then copy.");
  }
});
byId("select-all").addEventListener("click", () => byId("prompt").select());

const check = (kind) => { for (const card of document.querySelectorAll("input[name=kind]")) card.checked = card.value === kind; };
const heroItem = (hero, look = current?.look || "blocks") => ({ kind: "hero", name: hero.name, look, hero });

// Choosing the Hero card shows the saved hero; the other cards wait for words.
byId("kinds").addEventListener("change", async () => {
  if (kindNow() !== "hero") return;
  const { readHero, deviceStore } = await import("./hero-store.js");
  const kept = readHero(deviceStore());
  byId("found").textContent = "";
  await use(heroItem(kept.recipe, kept.look), true);
});
for (const b of byId("looks").children) b.addEventListener("click", () => use({ ...current, look: b.getAttribute("data-look") }, true));
byId("to-workshop").addEventListener("click", async (event) => {
  event.preventDefault();
  const [{ readHero, writeHero, deviceStore }, { createHistory }] = await Promise.all([import("./hero-store.js"), import("./hero-history.js")]);
  const store = deviceStore(), before = readHero(store);
  createHistory(store).push({ recipe: before.recipe, start: before.start, look: before.look }); // Undo there brings it back
  if (!writeHero(store, { recipe: current.hero, start: current.hero, look: current.look })) return say("status", "This browser would not keep the hero for the workshop.", true);
  location.href = "./workshop.html";
});

/** Make the closest ready thing for the words, at once and with no AI. */
async function makeFromWords() {
  const wish = byId("wish").value.trim();
  if (!wish) return say("found", "Say what you want first, like: a green barn.");
  ready ||= import(await kitUrl("./audio/templates.mjs")).then(async ({ TEMPLATES }) => catalogue(async (path) => text(await kitUrl(path)), TEMPLATES));
  const person = findHero(wish, kindNow());
  if (person) {
    check("hero");
    say("found", person.said);
    return use(heroItem(person.recipe), true);
  }
  const find = findReady(wish, await ready, kindNow() === "hero" ? "thing" : kindNow());
  if (!find) {
    say("found", "Nothing ready fits those words, so nothing changed. Ask your AI: the steps are open.");
    byId("ask").open = true;
    return;
  }
  check(find.item.kind);
  const recipe = paint(await find.item.load(), find);
  say("found", saying(find));
  await use(recipe, true);
  if (find.item.kind === "sound" || find.item.kind === "song") byId("audio").play?.().catch(() => {});
}
byId("say").addEventListener("submit", (event) => {
  event.preventDefault();
  makeFromWords().catch((err) => say("found", `That did not work: ${err.message}`, true));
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
  await loadEngines();
  // The published layout keeps the Godot files under godot/. Served from the repo
  // root they sit at the root itself. Try the right one first, the other as a fallback.
  const fromRepo = (await kitUrl("")).startsWith("../");
  godot = Object.fromEntries(await Promise.all(GODOT_FILES.map(async ([to, from]) => {
    const [first, second] = fromRepo ? [from, `godot/${from}`] : [`godot/${from}`, from];
    try { return [to, await text(await kitUrl(first))]; }
    catch { return [to, await text(await kitUrl(second))]; }
  })));
  await loadEngines();
  const made = await buildPack(listed, engines);
  if (made.problems.length) return say("status", made.problems.join("\n"), true);
  if (zipUrl) URL.revokeObjectURL(zipUrl);
  zipUrl = URL.createObjectURL(new Blob([made.zip], { type: "application/zip" }));
  Object.assign(byId("zip"), { href: zipUrl, hidden: false, textContent: `Save the pack (${(made.zip.length / 1e6).toFixed(1)} MB)` });
  say("status", "Your pack is ready: unzip it and open the folder in Godot.");
});

function tick(time) {
  if (!document.hidden) {
    newScreen(8);
    show(time);
  }
  requestAnimationFrame(tick);
}

async function start() {
  listed = saved();
  drawList();
  requestAnimationFrame(tick);
  const index = JSON.parse(await text(await kitUrl("templates/index.json")));
  await use(JSON.parse(await text(await kitUrl(`templates/${index.templates[0].recipe}`))), true);
}
start().catch((err) => say("status", `The studio did not load: ${err.message}`, true));

// A person in four steps, at studio.html#sculpt: loaded only when it is opened, and the rest of the Studio waits behind it.
let steps = null;
async function showSteps() {
  const on = globalThis.location?.hash === "#sculpt";
  document.body?.classList?.toggle("in-steps", on);
  for (const [id, show] of [["sculpt", on], ["from-steps", on]]) if (byId(id)) byId(id).hidden = !show;
  if (on) steps ||= import("./smooth/sculpt/step-ui.js").then((m) => m.openSculpt(byId("sculpt"))).catch((err) => { steps = null; byId("sculpt").textContent = `The four steps did not load: ${err.message}`; });
}
globalThis.addEventListener?.("hashchange", showSteps);
showSteps();
