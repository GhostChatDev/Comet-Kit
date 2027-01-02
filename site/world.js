// Scenes and items: pick one, look around in it, save the file for a game. The list is assets/world/index.json.
import { createWorld } from "./world-view.js";
import { PAINTED } from "./facet/cast-painted.js";

const byId = (id) => document.getElementById(id), say = (text) => { byId("said").textContent = text; };
const GROUPS = [["scene", "Scenes"], ["item", "Weapons and items"], ["hall", "Training hall, piece by piece"], ["street", "Market street, piece by piece"], ["roof", "Night rooftop, piece by piece"], ["dock", "Harbour yard, piece by piece"]];
const where = (id, kind) => `./assets/world/${id}.${kind}`;
let world = null, asked = 0, chosen = null;
try { world = createWorld(byId("view")); } catch { say("This browser can not show 3D. You can still save the files."); }

async function pick(thing) {
  const turn = ++asked; chosen = thing;
  for (const b of document.querySelectorAll(".card-one")) b.setAttribute("aria-pressed", String(b.dataset.id === thing.id));
  byId("who").textContent = thing.name; byId("fighter").hidden = thing.group !== "scene";
  Object.assign(byId("save"), { href: where(thing.id, "glb"), download: `${thing.id}.glb` });
  history.replaceState(null, "", `#${thing.id}`);
  const facts = `${thing.triangles.toLocaleString("en")} triangles, ${(thing.bytes / 1e6).toFixed(1)} MB.`;
  if (!world) return;
  say(`${thing.name} is on the way...`);
  try {
    const reply = await fetch(where(thing.id, "glb"));
    if (!reply.ok) throw new Error(String(reply.status));
    const file = await reply.arrayBuffer();
    if (turn !== asked) return;
    await world.show(file, thing);
    if (turn === asked) say(`${thing.name}: ${facts}${thing.group === "scene" ? ` ${thing.pieces} pieces.` : ""} Drag to look around.`);
  } catch { if (turn === asked) say(`${thing.name} did not load. Look at your connection and tap the picture again.`); }
}

function shelf(title, of) {
  const h = document.createElement("h2"), list = document.createElement("div");
  h.textContent = title; list.className = of[0].group === "scene" ? "shelf wide" : "shelf"; list.setAttribute("role", "group"); list.setAttribute("aria-label", title);
  for (const thing of of) {
    const b = document.createElement("button"), img = document.createElement("img"), name = document.createElement("span"), wide = thing.group === "scene";
    b.type = "button"; b.className = "btn card-one"; b.dataset.id = thing.id; b.setAttribute("aria-pressed", "false");
    Object.assign(img, { alt: "", loading: "lazy", width: wide ? 480 : 90, height: wide ? 270 : 90, src: where(thing.id, "webp") }); name.textContent = thing.name;
    b.append(img, name); b.addEventListener("click", () => { pick(thing); byId("view").scrollIntoView({ block: "nearest" }); }); list.append(b);
  }
  byId("shelves").append(h, list);
}

byId("light").addEventListener("click", () => { const on = byId("light").getAttribute("aria-pressed") !== "true"; byId("light").setAttribute("aria-pressed", String(on)); world?.evening(on); });
byId("fighter").addEventListener("click", async () => {
  const on = byId("fighter").getAttribute("aria-pressed") !== "true"; byId("fighter").setAttribute("aria-pressed", String(on));
  try { await world?.fighter(on ? PAINTED[0].file : null); } catch { byId("fighter").setAttribute("aria-pressed", "false"); say("The fighter did not load. Look at your connection and tap again."); }
});
byId("save").addEventListener("click", () => { if (chosen) say(`Saved ${chosen.id}.glb. It opens in Godot.`); });

try {
  const { things } = await (await fetch("./assets/world/index.json")).json();
  for (const [group, title] of GROUPS) { const of = things.filter((t) => t.group === group); if (of.length) shelf(title, of); }
  pick(things.find((t) => `#${t.id}` === location.hash) || things[0]);
} catch { say("The list did not load. Look at your connection and open the page again."); }
