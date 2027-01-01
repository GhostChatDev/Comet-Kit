// Things: pick a thing and a look. It turns in 3D and saves as a model file; without 3D its picture shows.
import { withPalette } from "./create/palette.js";
import { finished } from "./create/retint.js";
import { createView } from "./things-view.js";

const byId = (id) => document.getElementById(id);
const say = (text) => { byId("said").textContent = text; };
const LOOKS = { toy: "Toy", anime: "Anime", paint: "Paint brush", low: "Low poly", pixel: "Pixel", smooth: "Smooth", blocks: "Blocks", clay: "Clay", paper: "Paper craft", candy: "Candy", crayon: "Crayon", felt: "Felt" };
const title = (name) => name[0].toUpperCase() + name.slice(1);
let show = null, list = null, thing = "chair", look = "toy", turn = 0, ready = "";
try { show = createView(byId("view")); } catch { show = null; }

const button = (into, text, press) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn"; b.textContent = text; b.addEventListener("click", press);
  into.append(b);
  return b;
};

async function pick() {
  const mine = (turn += 1), name = `${title(thing)}, ${LOOKS[look].toLowerCase()}`, picture = byId("picture"), view = byId("view"), save = byId("save");
  for (const b of document.querySelectorAll("#looks .btn")) b.setAttribute("aria-pressed", String(b.dataset.look === look));
  for (const b of document.querySelectorAll("#things .btn")) b.setAttribute("aria-pressed", String(b.dataset.thing === thing));
  byId("who").textContent = name;
  history.replaceState(null, "", `#${thing}-${look}`);
  picture.src = `./things/${thing}-${look}.webp`; picture.alt = name; picture.hidden = false; view.hidden = true;
  save.hidden = !list.models.includes(look);
  URL.revokeObjectURL(ready); ready = "";
  if (save.hidden) return say(`${name}: a picture.`);
  save.href = `./things/${thing}-${look}.glb`; save.download = `${thing}-${look}.glb`;
  try {
    const file = await (await fetch(save.href)).arrayBuffer(), saved = await withPalette(finished(new Uint8Array(file))); // its colours as a picture, which Godot reads too
    if (mine !== turn) return;
    ready = URL.createObjectURL(new Blob([saved], { type: "model/gltf-binary" }));
    if (!show) return say(`${name}: this browser can not show 3D. You can still save the file.`);
    view.hidden = false; picture.hidden = true; show(file, look === "pixel", list.turn?.[thing]);
    say(`${name}: ${Math.round(saved.length / 1024)} KB. Drag to turn it.`);
  } catch { say(`${name}: the 3D file did not load, so here is its picture.`); }
}

// What is saved is the file with its colours as a picture; the plain file is the address until that is ready.
byId("save").addEventListener("click", (e) => {
  if (!ready) return;
  e.preventDefault(); const link = document.createElement("a"); link.href = ready; link.download = byId("save").download; link.click();
});

async function start() {
  list = await (await fetch("./things/list.json")).json();
  const [t, l] = location.hash.slice(1).split("-");
  if (list.things.includes(t)) thing = t;
  if (list.looks.includes(l)) look = l;
  for (const id of Object.keys(LOOKS).filter((k) => list.looks.includes(k))) button(byId("looks"), LOOKS[id], () => { look = id; pick(); }).dataset.look = id;
  for (const name of list.things) {
    const b = button(byId("things"), "", () => { thing = name; pick(); }), img = document.createElement("img"), span = document.createElement("span");
    b.classList.add("card-one"); b.dataset.thing = name; img.src = `./things/${name}-toy.webp`; img.alt = ""; img.width = 90; img.height = 90; span.textContent = title(name);
    b.append(img, span);
  }
  await pick();
}
start().catch((err) => say(`The things did not load: ${err.message}`));
