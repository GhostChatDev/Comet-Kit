// The character library: pick a person, see them move, save the file for a game.
import { build, fileOf } from "./facet/hero.js";
import { CAST as BUILT, GROUPS, hasSmooth } from "./facet/cast.js";
import { PAINTED, asShown } from "./facet/cast-painted.js";
import { createView, createCards } from "./library-view.js";
import { makePerson } from "./facet/person-make.js";
import { personGuide } from "./facet/person-guide.js";
import { aiBox, notes } from "./ai-box.js";
import { fileFor, pictureFor, personFrom, lamps } from "./smooth-people.js";

const CAST = [...PAINTED, ...BUILT]; // the painted ones are ready files, the others are built here
const byId = (id) => document.getElementById(id);
const say = (text) => { byId("said").textContent = text; };
const built = new Map(), madeOf = (entry) => { if (!built.has(entry.id)) built.set(entry.id, build(entry.make())); return built.get(entry.id); };
let view = null, cards = null, chosen = null, move = "idle";
let look = new URLSearchParams(location.search).get("look") === "smooth" ? "smooth" : "low", smooth = null, asked = 0;
// The smooth look is hidden: its files are a model for better low poly people. Only ?look=smooth in the address opens it.
byId("looks").hidden = look !== "smooth";
const LOW_MOVES = ["idle", "walk", "strike"], NAMES = { run: "Run", jump: "Jump", talk: "Talk", wave: "Wave", cast: "Spell", guard: "Guard", jab: "Jab", cross: "Cross", kick: "Kick", block: "Block", hit: "Get hit" };
try { view = createView(byId("view"), { setup: lamps }); cards = createCards(); } catch { say("This browser can not show 3D. You can still save the files."); }

const press = (all, on) => { for (const b of document.querySelectorAll(all)) b.setAttribute("aria-pressed", String(on(b))); };
function play(name) { move = name; view?.play(name); press("[data-move]", (b) => b.dataset.move === name); }
/** every move after the first three gets a button of its own */
function moreMoves(names) {
  byId("more-moves").replaceChildren(...names.filter((n) => !LOW_MOVES.includes(n)).map((n) => Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: NAMES[n] || n, onclick: () => play(n) })));
  names.filter((n) => !LOW_MOVES.includes(n)).forEach((n, k) => { byId("more-moves").children[k].dataset.move = n; });
  play(names.includes(move) ? move : "idle");
}

async function pick(entry) {
  const turn = ++asked;
  chosen = entry; smooth = null; byId("save-phone").hidden = true;
  const seen = !entry.file && hasSmooth(entry) ? look : "low"; // not everybody has a smooth file
  press(".card-one", (b) => b.dataset.id === entry.id); press("[data-look]", (b) => b.dataset.look === seen);
  byId("who").textContent = entry.name;
  history.replaceState(null, "", `${location.pathname}${seen === "smooth" ? "?look=smooth" : ""}#${entry.id}`);
  if (seen === "low" && !entry.file) {
    const made = madeOf(entry);
    view?.show(made); moreMoves(made.report.moves); byId("save").disabled = false;
    return say(`${entry.name}: ${made.report.triangles.toLocaleString("en")} triangles, ${made.report.colours} colours, ${made.report.bones} bones.${look === "smooth" ? " Only in low poly." : ""}`);
  }
  byId("save").disabled = true; say(`${entry.name} is on the way...`);
  try {
    const reply = await fetch(entry.file || fileFor(entry.id));
    if (!reply.ok) throw new Error(String(reply.status));
    const file = await reply.arrayBuffer(), got = await personFrom(file), person = entry.file ? asShown(got) : got;
    if (turn !== asked) return;
    smooth = { file, moves: person.report.moves, name: entry.file ? entry.id : `${entry.id}-smooth` };
    view?.show(person); moreMoves(person.report.moves); byId("save").disabled = false; byId("save-phone").hidden = !entry.phone;
    say(`${entry.name}${entry.file ? "" : ", smooth"}: ${person.report.triangles.toLocaleString("en")} triangles, ${person.report.bones} bones, ${(file.byteLength / 1e6).toFixed(1)} MB.`);
  } catch { if (turn === asked) say(`${entry.name} did not load. Look at your connection and tap the picture again.`); }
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

for (const b of document.querySelectorAll("[data-move]")) b.addEventListener("click", () => play(b.dataset.move));
for (const b of document.querySelectorAll("[data-look]")) b.addEventListener("click", () => { look = b.dataset.look; shelves(); pick(chosen); });

/** the bytes become a file on the visitor's device */
function give(file, name, moves, note = "") {
  const url = URL.createObjectURL(new Blob([file], { type: "model/gltf-binary" })), link = document.createElement("a");
  link.href = url; link.download = `${name}.glb`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  say(`Saved ${name}.glb: ${Math.round(file.length / 1024)} KB${note}, moves ${moves.join(", ")}. It opens in Godot.`);
}
byId("save").addEventListener("click", async () => {
  const made = smooth ? null : madeOf(chosen), file = smooth ? new Uint8Array(smooth.file) : await fileOf(made, chosen.id);
  give(file, smooth?.name || chosen.id, smooth ? smooth.moves : made.report.moves);
});
// The lighter file of a painted fighter is fetched only when somebody asks for it.
byId("save-phone").addEventListener("click", async () => {
  const { id, name, phone } = chosen, { moves } = smooth;
  try {
    const reply = await fetch(phone);
    if (!reply.ok) throw new Error(String(reply.status));
    give(new Uint8Array(await reply.arrayBuffer()), `${id}-phone`, moves, ", lighter for phones");
  } catch { say(`The phone version of ${name} did not load. Look at your connection and tap the button again.`); }
});

// A person your own AI designs: it stays on this device, as its recipe.
const KEY = "comet-kit-person", keep = (recipe) => { try { localStorage.setItem(KEY, JSON.stringify(recipe)); } catch { /* no room or not allowed: it still shows */ } };
const ownOf = (recipe) => { const got = makePerson(recipe); if (got.problem) return got; return { ...got, entry: { id: `yours-${got.recipe.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "person"}`, name: got.recipe.name, recipe, make: () => got.person } }; };
const back = document.createElement("button"); back.type = "button"; back.className = "btn"; back.id = "yours"; back.hidden = true;
let yours = null;
function own(got) { yours = got.entry; built.delete(yours.id); back.hidden = false; back.textContent = `Your person: ${yours.name}`; }
back.addEventListener("click", () => pick(yours));
aiBox(byId("ai"), {
  example: "a strong old fisherman in a yellow coat", guide: () => personGuide(chosen?.recipe),
  take(recipe) { const got = ownOf(recipe); if (got.problem) return got; own(got); keep(recipe); pick(yours); byId("view").scrollIntoView({ block: "center" }); return { text: `${yours.name} is ready.${notes(got.warnings)} Want a change? Say it in step 1 and copy again.` }; },
});
byId("ai").append(back);
try { const got = ownOf(JSON.parse(localStorage.getItem(KEY))); if (!got.problem) own(got); } catch { /* nothing kept */ }


// The cards' pictures: the smooth ones are files, the low-poly ones are drawn one at a time, so the page stays quick.
const drawn = new Map(), pictureOf = (entry) => document.querySelector(`.card-one[data-id="${entry.id}"] img`);
function shelves() { for (const entry of CAST) { const img = pictureOf(entry), src = entry.file ? entry.picture : look === "smooth" && hasSmooth(entry) ? pictureFor(entry.id) : drawn.get(entry.id); if (src) img.src = src; else img.removeAttribute("src"); } }
let next = 0;
const paintCard = () => {
  if (!cards || next >= BUILT.length) return;
  const entry = BUILT[next++];
  drawn.set(entry.id, cards(madeOf(entry)));
  if (look === "low" || !hasSmooth(entry)) pictureOf(entry).src = drawn.get(entry.id);
  setTimeout(paintCard, 20);
};
shelves();
pick(CAST.find((c) => `#${c.id}` === location.hash) || (yours && `#${yours.id}` === location.hash ? yours : BUILT[0])); // first a light one: a painted file is loaded only when it is asked for
setTimeout(paintCard, 60);
