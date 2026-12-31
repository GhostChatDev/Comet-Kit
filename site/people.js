// site/people.html: choices on the left hand, one person on the right. The person is kept on this
// device only; every change can be undone.
import { SLIDERS, MOODS, CHOICES, HAIR_TINT, readKit, cleanPerson } from "./person-kit.js";
import { MOVES } from "./person-moves.js";
import { createHistory } from "./hero-history.js";
import { createStage } from "./people-stage.js";

const $ = (id) => document.getElementById(id), said = $("said"), ask = new URLSearchParams(location.search), KEY = "comet.person";
const NAMES = { ranger: "Ranger", courier: "Courier", tail: "Tail", bob: "Bob", crop: "Short", fair: "Fair", tan: "Tan", deep: "Deep", calm: "Calm", glad: "Glad", angry: "Angry", afraid: "Afraid", tired: "Tired", idle: "Stand", walk: "Walk", strike: "Punch" };
const COLOURS = { skin: { fair: [216, 172, 143], tan: [178, 126, 92], deep: [122, 82, 60] }, eyes: { brown: [98, 62, 38], green: [72, 112, 74], blue: [74, 112, 150] }, hairColour: HAIR_TINT };
const keep = { getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* full or blocked: it lives until the page closes */ } } };
// The same undo as the hero pages, in its own drawer.
const past = createHistory({ getItem: () => keep.getItem("comet.person.past"), setItem: (_, v) => keep.setItem("comet.person.past", v) });
const load = () => { try { return cleanPerson(JSON.parse(keep.getItem(KEY))); } catch { return cleanPerson({}); } };

let person = load(), move = "idle", kit = null, stage = null, tab = "look", held = null;
const copy = (p) => JSON.parse(JSON.stringify(p));

function button(cls, name, html, click) {
  const b = document.createElement("button");
  b.type = "button"; b.className = cls; b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", name); b.title = name;
  b.append(...html); b.addEventListener("click", click);
  return b;
}
const picture = (src) => Object.assign(document.createElement("img"), { src, alt: "", width: 160, height: 160, loading: "lazy" });
const text = (t) => Object.assign(document.createElement("span"), { textContent: t });

function build() {
  for (const box of document.querySelectorAll("[data-pick]")) {
    const id = box.dataset.pick, list = id === "mood" ? MOODS : CHOICES[id];
    for (const value of list) {
      const pick = () => change({ ...person, [id]: value }), name = NAMES[value] || value[0].toUpperCase() + value.slice(1);
      let b;
      if (box.className === "cards") b = button("card", name, [picture(`./assets/people/pick-${value}.jpg`), text(name)], pick);
      else if (box.className === "dots") { const i = document.createElement("i"); i.style.background = `rgb(${COLOURS[id][value]})`; b = button("dot", `${name} ${{ skin: "skin", eyes: "eyes", hairColour: "hair" }[id]}`, [i], pick); }
      else b = button("btn", name, [name], () => { if (id === "mood" && value !== "calm") stage?.look("face"), closer(true); pick(); });
      b.dataset.value = value; box.append(b);
    }
  }
  for (const id of MOVES) { const b = button("btn", NAMES[id], [NAMES[id]], () => { move = id; stage?.setMove(id); stage?.look("body"); closer(false); marks(); }); b.dataset.value = id; document.querySelector("[data-move]").append(b); }
  for (const s of SLIDERS) {
    const row = document.createElement("label"), input = Object.assign(document.createElement("input"), { type: "range", min: -1, max: 1, step: 0.05, id: `slide-${s.id}` });
    row.className = "slide"; row.append(Object.assign(document.createElement("b"), { textContent: s.name }), input, text(s.low), text(s.high));
    // One undo step for one pull, however far it goes.
    input.addEventListener("input", () => { held ||= copy(person); person.sliders[s.id] = Number(input.value); later(); });
    input.addEventListener("change", () => { if (held) { past.push(held); held = null; } settle(); });
    $(s.face ? "panel-face" : "panel-body").append(row);
  }
}
let queued = false;
function later() { if (queued) return; queued = true; requestAnimationFrame(() => { if (!queued) return; queued = false; stage?.show(kit, person, move, true); }); }

function marks() {
  for (const box of document.querySelectorAll("[data-pick]")) for (const b of box.children) b.setAttribute("aria-pressed", String(b.dataset.value === person[box.dataset.pick]));
  for (const b of document.querySelector("[data-move]").children) b.setAttribute("aria-pressed", String(b.dataset.value === move));
  for (const s of SLIDERS) { const i = $(`slide-${s.id}`), v = person.sliders[s.id]; i.value = v; i.setAttribute("aria-valuetext", v === 0 ? "middle" : `${Math.round(Math.abs(v) * 100)} percent ${(v < 0 ? s.low : s.high).toLowerCase()}`); }
  const can = past.can(); $("undo").disabled = !can.undo; $("redo").disabled = !can.redo;
}
function settle() { queued = false; keep.setItem(KEY, JSON.stringify(person)); marks(); stage?.show(kit, person, move); }
function change(next) { past.push(copy(person)); person = cleanPerson(next); settle(); }
function closer(on) { $("closer").setAttribute("aria-pressed", String(on)); }

$("undo").addEventListener("click", () => { const was = past.undo(copy(person)); if (was) { person = cleanPerson(was); settle(); } });
$("redo").addEventListener("click", () => { const was = past.redo(copy(person)); if (was) { person = cleanPerson(was); settle(); } });
$("closer").addEventListener("click", () => { const on = $("closer").getAttribute("aria-pressed") !== "true"; closer(on); stage?.look(on ? "face" : "body"); });
$("view").addEventListener("keydown", (e) => { const a = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key]; if (a) { e.preventDefault(); stage?.turnBy(a); } });

const tabs = ["look", "body", "face", "move"];
function open(id, focus) {
  tab = id;
  for (const t of tabs) { const on = t === id; $(`tab-${t}`).setAttribute("aria-selected", String(on)); $(`tab-${t}`).tabIndex = on ? 0 : -1; $(`panel-${t}`).hidden = !on; }
  if (focus) $(`tab-${id}`).focus();
  if (id === "face" || id === "body") { closer(id === "face"); stage?.look(id); }
}
for (const t of tabs) {
  $(`tab-${t}`).addEventListener("click", () => open(t));
  $(`tab-${t}`).addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); open(tabs[(tabs.indexOf(tab) + d + 4) % 4], true); } });
}

$("save").addEventListener("click", async () => {
  $("save").disabled = true; said.textContent = "Making your file...";
  stage.hold(true);
  try {
    const { personGlb } = await import("./person-glb.js");
    const got = await personGlb(kit, person, async (file) => { const r = await fetch(`./${file}`); if (!r.ok) throw new Error(`${file} did not load`); return new Uint8Array(await r.arrayBuffer()); });
    const url = URL.createObjectURL(new Blob([got.glb], { type: "model/gltf-binary" })), a = Object.assign(document.createElement("a"), { href: url, download: "comet-person.glb" });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    said.textContent = `Saved comet-person.glb, ${(got.glb.length / 1048576).toFixed(1)} MB. Drag it into a Godot 4 project.`;
  } catch (e) { said.textContent = `The file could not be made: ${e.message}`; }
  stage.hold(false);
  $("save").disabled = false;
});

build(); marks();
try {
  const r = await fetch("./assets/people/kit.glb");
  if (!r.ok) throw new Error(`answer ${r.status}`);
  kit = readKit(await r.arrayBuffer());
  stage = createStage($("view"), { still: ask.has("still") });
  stage.show(kit, person, move); stage.look(tab === "face" ? "face" : "body", true);
  await stage.ready();
  said.textContent = "Drag to turn.";
  $("save").disabled = false;
} catch (e) { said.textContent = `The 3D view could not start: ${e.message}. Try again, or another browser.`; }
// For the tests: what is shown and at which moment.
window.people = { stage, get person() { return copy(person); }, show: (p, m = "idle", at = "body") => { person = cleanPerson(p); move = m; stage.show(kit, person, m); stage.look(at, true); marks(); } };
document.documentElement.dataset.ready = stage ? "yes" : "no";
