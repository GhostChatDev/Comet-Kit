// site/studio.html: say what you want, paste your AI's answer, see or hear it, collect
// several and download one pack for Godot. Everything runs on the person's own device.
import { buildPack, enginesFrom, GODOT_FILES, kindOf, MAX_ITEMS, problemOf } from "./pack.js";
import { parseAIAnswer } from "./ai-handoff.js";
import { exportRecipe } from "./recipe-export.js";
import { drawLit } from "./lit.js";
import * as sheet from "./pixel/sheet.mjs";
import * as report from "./mech/report.mjs";
import * as build from "./mech/build.mjs";
import * as view from "./mech/view.mjs";
import * as model from "./mech/model.mjs";
import * as render from "./audio/render.mjs";
import * as sfx from "./audio/sfx.mjs";
import { buildPrompt } from "./audio/prompt.mjs";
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
  const node = byId(id);
  if (!node) return;
  node.textContent = message;
  node.className = bad ? "bad" : "";
}

const text = async (path) => (await fetch(path)).text();

async function promptFor(kind, wish) {
  const guide = await text({ thing: "./RECIPES.md", pixel: "./pixel/GUIDE.md", part: "./mech/GUIDE.md" }[kind]);
  return `${guide}\n\nMake: ${wish || "a thing"}`;
}

function canvasFrom(picture) {
  const canvas = document.createElement("canvas");
  canvas.width = picture.w;
  canvas.height = picture.h;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(picture.w, picture.h);
  image.data.set(picture.pixels);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function fit(canvas, height) {
  canvas.style.height = `${height}px`;
  canvas.style.width = "auto";
  canvas.style.imageRendering = "pixelated";
}

async function preview(recipe) {
  const kind = kindOf(recipe);
  byId("view").hidden = false;
  byId("view").classList.remove("cleared");
  byId("audio").hidden = true;
  if (kind === "thing") {
    const made = exportRecipe(recipe);
    const strip = canvasFrom(made.picture);
    const canvas = byId("view");
    fit(canvas, Math.min(220, made.picture.h * 4));
    let angle = 0;
    return {
      about: `${recipe.name ?? "thing"}: ${recipe.size.join(" x ")} voxels, ${recipe.parts.length} part(s). Drag to turn.`,
      draw: () => {
        angle = (angle + 0.02) % (Math.PI * 2);
        drawLit(canvas, strip, made.size, angle);
      },
    };
  }
  if (kind === "pixel") {
    const made = sheet.drawSheet(recipe);
    const strip = canvasFrom(made.picture);
    const canvas = byId("view");
    fit(canvas, Math.min(220, made.picture.h * 4));
    let frame = 0, next = 0;
    const frames = made.frames;
    return {
      about: `${recipe.name ?? "pixel"}: ${recipe.size.join(" x ")} pixels, ${made.frames.length} frame(s).`,
      draw: (now) => {
        if (now > next) {
          frame = (frame + 1) % frames.length;
          next = now + (frames[frame]?.hold ?? 8) * 16;
        }
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const at = frames[frame] ?? { x: 0, y: 0, w: canvas.width, h: canvas.height };
        ctx.drawImage(strip, at.x, at.y, at.w, at.h, 0, 0, canvas.width, canvas.height);
      },
    };
  }
  if (kind === "part") {
    const solids = model.buildSolids(recipe);
    const drawn = view.drawViews(solids, { scale: 3 });
    const canvas = byId("view");
    fit(canvas, Math.min(220, drawn.h));
    canvas.width = drawn.w;
    canvas.height = drawn.h;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(drawn.w, drawn.h);
    image.data.set(drawn.pixels);
    ctx.putImageData(image, 0, 0);
    const textReport = report.textReport(recipe);
    return { about: textReport.split("\n")[0] ?? "", draw: () => {} };
  }
  if (kind === "sound" || kind === "song") {
    byId("view").hidden = true;
    byId("audio").hidden = false;
    const rendered = render.render(recipe);
    if (soundUrl) URL.revokeObjectURL(soundUrl);
    soundUrl = URL.createObjectURL(new Blob([rendered.wavBytes], { type: "audio/wav" }));
    byId("audio").src = soundUrl;
    return { about: `${NAMES[kind]} (${rendered.duration.toFixed(2)}s). Press play below.`, draw: () => {} };
  }
  throw new Error("I do not know what kind of thing that recipe is.");
}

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
  if (id !== useId) return;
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
  byId("gif-link").hidden = true;
  if (gifUrl) {
    URL.revokeObjectURL(gifUrl);
    gifUrl = null;
  }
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
    localStorage.setItem(STORE, JSON.stringify(list.slice(0, MAX_ITEMS)));
  } catch {}
}

function drawList() {
  const list = saved();
  const root = byId("pack-list");
  root.innerHTML = "";
  for (const [index, item] of list.entries()) {
    const row = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = `${NAMES[kindOf(item)] ?? "Thing"}: ${item.name ?? `#${index + 1}`}`;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Remove";
    button.addEventListener("click", () => {
      const remaining = saved().filter((_, i) => i !== index);
      keep(remaining);
      drawList();
    });
    row.append(label, button);
    root.appendChild(row);
  }
  byId("make-pack").disabled = list.length === 0;
}

function tick(time) {
  show(time);
  requestAnimationFrame(tick);
}

async function start() {
  engines = await enginesFrom({
    pixelRules: await text("./pixel/rules.mjs"),
    partRules: await text("./mech/rules.mjs"),
    soundRules: sfx.RULES,
  });
  let kind = "thing";
  for (const button of document.querySelectorAll(".pick-btn")) {
    button.addEventListener("click", () => {
      for (const other of document.querySelectorAll(".pick-btn")) other.classList.remove("active");
      button.classList.add("active");
      kind = button.dataset.kind;
      byId("answer").value = "";
      clearPreview();
      say("status", `Make a ${NAMES[kind]}. Tap "Copy for your AI" to start.`);
    });
  }
  byId("copy-instruction").addEventListener("click", async () => {
    const wish = byId("wish").value.trim();
    let promptText = "";
    if (kind === "sound" || kind === "song") {
      promptText = buildPrompt(kind, wish);
    } else {
      promptText = await promptFor(kind, wish);
    }
    await navigator.clipboard.writeText(promptText);
    say("status", "Instruction copied. Paste it into your AI.");
  });
  byId("make").addEventListener("click", async () => {
    const answer = byId("answer").value;
    const parsed = parseAIAnswer(answer);
    if (!parsed.ok) {
      clearPreview();
      say("status", parsed.message, true);
      return;
    }
    await use(parsed.recipe);
  });
  byId("gif").addEventListener("click", () => {
    if (!current || kindOf(current) !== "thing") return;
    say("gif-status", "Making the GIF (24 frames)...");
    const link = byId("gif-link");
    try {
      const made = turnGif(current);
      if (gifUrl) URL.revokeObjectURL(gifUrl);
      gifUrl = URL.createObjectURL(new Blob([made.bytes], { type: "image/gif" }));
      const kb = (made.bytes.length / 1024).toFixed(0);
      Object.assign(link, { href: gifUrl, download: `${current.name ?? "thing"}.gif`, hidden: false });
      link.textContent = "Save the GIF";
      say("gif-status", `Ready: ${made.w} x ${made.h} px, ${made.frames} frames, ${kb} KB.`);
    } catch (err) {
      link.hidden = true;
      say("gif-status", `Could not make the GIF: ${err.message}`, true);
    }
  });
  byId("add").addEventListener("click", () => {
    if (!current) return;
    const list = saved();
    if (list.length >= MAX_ITEMS) {
      say("status", `Your pack is full (${MAX_ITEMS} things). Remove one to add this.`);
      return;
    }
    list.push(current);
    keep(list);
    drawList();
    say("status", `Added to your pack. (${list.length}/${MAX_ITEMS})`);
  });
  byId("make-pack").addEventListener("click", async () => {
    const list = saved();
    if (list.length === 0) return;
    say("status", "Making your Godot pack...");
    const files = await buildPack(list, {
      godotFiles: async () => {
        const out = {};
        for (const name of GODOT_FILES) out[name] = await text(`./godot/${name}`);
        return out;
      },
    });
    const zip = await exportZip(files);
    if (zipUrl) URL.revokeObjectURL(zipUrl);
    zipUrl = URL.createObjectURL(new Blob([zip], { type: "application/zip" }));
    const link = byId("pack-link");
    Object.assign(link, { href: zipUrl, download: "comet-pack.zip", hidden: false });
    link.textContent = `Download comet-pack.zip (${zip.length} bytes)`;
    say("status", "Your Godot pack is ready.");
  });
  drawList();
  say("status", "Make a 3D thing. Tap \"Copy for your AI\" to start.");
  requestAnimationFrame(tick);
}

start();
