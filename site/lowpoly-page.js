// The low-poly page: the library, words to a person, the moves, and saving.
import * as THREE from "./vendor/three/three.bundle.min.js";
import { LIBRARY } from "./lowpoly/library.mjs";
import { build, clipsOf, posed } from "./lowpoly/make.mjs";
import { HUES, fromWords, wear } from "./lowpoly/words.mjs";
import { personGlb } from "./lowpoly/glb.mjs";
import { stage } from "./lowpoly-stage.js";
import { addGestures } from "./stage-touch.js";

const $ = (id) => document.getElementById(id);
const view = stage(THREE, $("view"));
const MOVE_NAMES = { "": "Stand", walk: "Walk", run: "Run", jump: "Jump", strike: "Strike", dash: "Dash", hurt: "Hurt", win: "Win", block: "Block" };
let recipe = LIBRARY[0], model, clips, move = "idle", since = performance.now();

function show(next, said) {
  recipe = next;
  model = build(recipe);
  clips = clipsOf(model);
  view.show(posed(model));
  // Block is there for whoever carries a shield.
  const block = $("moves").querySelector('[data-move="block"]');
  if (block) block.hidden = !clips.some((c) => c.id === "block");
  if (move === "block" && block?.hidden) $("moves").querySelector('[data-move="idle"]').click();
  if (said !== undefined) $("said").textContent = said;
  for (const b of $("library").children) b.setAttribute("aria-pressed", String(b.dataset.name === recipe.name));
  $("hat").value = recipe.hat?.type ?? "no hat";
  $("hand").value = recipe.gear?.find((g) => g.type === "staff" || (g.type === "sword" && g.at === "hand"))?.type ?? "empty hands";
  $("outfit").value = $("hair").value = "";
}

function frame(now) {
  requestAnimationFrame(frame);
  const clip = clips.find((c) => c.id === move);
  if (clip) {
    // A move that does not go round waits a moment at its end.
    const passed = ((now - since) / 1000) % (clip.seconds + (clip.loop ? 0 : 0.7));
    view.move(posed(model, clip.pose(Math.min(1, passed / clip.seconds))));
  }
  view.draw();
}

for (const [id, name] of Object.entries(MOVE_NAMES)) {
  const b = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: name });
  const mine = id || "idle";
  b.dataset.move = mine;
  b.setAttribute("aria-pressed", String(mine === move));
  b.onclick = () => {
    [move, since] = [mine, performance.now()];
    for (const other of $("moves").children) other.setAttribute("aria-pressed", String(other === b));
  };
  $("moves").append(b);
}

const options = (id, list) => $(id).append(...list.map(([value, text]) => new Option(text, value)));
const colours = [["", "as it is"], ...Object.keys(HUES).filter((h) => !["gray", "violet", "golden"].includes(h)).map((h) => [h, h])];
options("hat", [["no hat", "no hat"], ["witch", "pointed, wide"], ["cone", "cone"], ["hood", "hood"], ["headband", "headband"]]);
options("hand", [["empty hands", "nothing"], ["sword", "sword"], ["staff", "staff"]]);
options("outfit", colours);
options("hair", colours);
const changed = (next) => show({ ...next, name: "my_person", title: "My person" }, "Changed. Save it when you like it.");
$("hat").onchange = (e) => {
  const type = e.target.value, colour = recipe.hat?.colour ?? recipe.coat?.colour ?? recipe.shirt;
  changed(type === "no hat" ? wear(recipe, "no hat") : { ...recipe, hat: { type, colour } });
};
$("hand").onchange = (e) => changed(wear(recipe, e.target.value));
$("outfit").onchange = (e) => e.target.value && changed(wear(recipe, "outfit", HUES[e.target.value]));
$("hair").onchange = (e) => e.target.value && changed(wear(recipe, "hair", HUES[e.target.value]));

$("ask").onsubmit = (e) => {
  e.preventDefault();
  const { recipe: next, understood, leftOut } = fromWords($("words").value);
  const left = leftOut.length ? ` Left out: ${leftOut.join(", ")}.` : "";
  if (!next) $("said").textContent = `I did not understand that. Try "blue ninja" or "old sage with a sword".${left}`;
  else show(next, `Made: ${understood.join(", ")}.${left}`);
};
$("dice").onclick = () => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const hue = pick(Object.values(HUES));
  changed(wear(structuredClone(pick(LIBRARY)), "outfit", hue));
};

function download(name, href) {
  Object.assign(document.createElement("a"), { download: name, href }).click();
}
$("save").onclick = async () => {
  const { glb, triangles, bones } = await personGlb(model);
  const url = URL.createObjectURL(new Blob([glb], { type: "model/gltf-binary" }));
  download(`${recipe.name}.glb`, url);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  $("said").textContent = `Saved ${recipe.name}.glb: ${triangles} triangles, ${bones} bones, ${clips.length} moves.`;
};
$("picture").onclick = () => download(`${recipe.name}.png`, view.picture());

addGestures($("view"), view);
for (const r of LIBRARY) {
  const b = Object.assign(document.createElement("button"), { type: "button" });
  b.dataset.name = r.name;
  b.append(Object.assign(document.createElement("img"), { alt: "", width: 150, height: 200 }), r.title);
  b.onclick = () => { show(r, `${r.title}.`); $("view").scrollIntoView({ behavior: "smooth", block: "center" }); };
  $("library").append(b);
}
show(recipe);
requestAnimationFrame(frame);

// The little pictures, one person each frame so the page stays quick.
const small = stage(THREE, Object.assign(document.createElement("canvas"), { width: 300, height: 400 }), { fixed: [300, 400], ground: false });
let next = 0;
(function thumbnail() {
  if (next >= LIBRARY.length) return small.free();
  small.show(posed(build(LIBRARY[next])));
  small.draw();
  $("library").children[next].querySelector("img").src = small.picture();
  next += 1;
  requestAnimationFrame(thumbnail);
})();
