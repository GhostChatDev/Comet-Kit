// The character library: pick a person, see them move, save the file for a game.
import { build, fileOf } from "./facet/hero.js";
import { CAST, GROUPS } from "./facet/cast.js";
import { createView, createCards } from "./library-view.js";

const byId = (id) => document.getElementById(id);
const say = (text) => { byId("said").textContent = text; };
const built = new Map(), madeOf = (entry) => { if (!built.has(entry.id)) built.set(entry.id, build(entry.make())); return built.get(entry.id); };
let view = null, cards = null, chosen = null;
try { view = createView(byId("view")); cards = createCards(); } catch { say("This browser can not show 3D. You can still save the files."); }

function pick(entry) {
  chosen = entry;
  const made = madeOf(entry);
  view?.show(made);
  for (const b of document.querySelectorAll(".card-one")) b.setAttribute("aria-pressed", String(b.dataset.id === entry.id));
  byId("who").textContent = entry.name;
  say(`${entry.name}: ${made.report.triangles.toLocaleString("en")} triangles, ${made.report.colours} colours, ${made.report.bones} bones.`);
  byId("save").disabled = false;
  history.replaceState(null, "", `#${entry.id}`);
}

for (const [group, title] of GROUPS) {
  const of = CAST.filter((c) => c.group === group);
  if (!of.length) continue;
  const h = document.createElement("h2"), list = document.createElement("div");
  h.textContent = title; list.className = "shelf"; list.setAttribute("role", "group"); list.setAttribute("aria-label", title);
  for (const entry of of) {
    const b = document.createElement("button"), img = document.createElement("img"), name = document.createElement("span");
    b.type = "button"; b.className = "btn card-one"; b.dataset.id = entry.id; b.setAttribute("aria-pressed", "false"); img.alt = ""; img.width = 90; img.height = 116; name.textContent = entry.name;
    b.append(img, name); b.addEventListener("click", () => pick(entry)); list.append(b);
  }
  byId("shelves").append(h, list);
}

for (const b of document.querySelectorAll("[data-move]")) b.addEventListener("click", () => {
  view?.play(b.dataset.move);
  for (const o of document.querySelectorAll("[data-move]")) o.setAttribute("aria-pressed", String(o === b));
});

byId("save").addEventListener("click", async () => {
  const made = madeOf(chosen), file = await fileOf(made, chosen.id), url = URL.createObjectURL(new Blob([file], { type: "model/gltf-binary" })), link = document.createElement("a");
  link.href = url; link.download = `${chosen.id}.glb`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  say(`Saved ${chosen.id}.glb: ${Math.round(file.length / 1024)} KB, moves ${made.report.moves.join(", ")}. It opens in Godot.`);
});

pick(CAST.find((c) => `#${c.id}` === location.hash) || CAST[0]);

// The cards' pictures come one at a time, so the page stays quick.
let next = 0;
const paintCard = () => {
  if (!cards || next >= CAST.length) return;
  const entry = CAST[next++];
  document.querySelector(`.card-one[data-id="${entry.id}"] img`).src = cards(madeOf(entry));
  setTimeout(paintCard, 20);
};
setTimeout(paintCard, 60);
