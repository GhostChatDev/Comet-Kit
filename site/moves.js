// site/character.html, the Moves page: the same hero plays every move, one picture at a time
// or at any speed, faces 4 or 8 sides, and gives the sheet of any move in any look.
import { createHeroStage } from "./hero-stage.js";
import { deviceStore, followHero, goodHero, NOT_KEPT, readHero, writeHero } from "./hero-store.js";
import { ALL_MOVES } from "./moves-more.js";
import { MORE_MOVES } from "./moves-borrowed.js";
import { CLAY_SAYS } from "./clay-stage.js";
import { dress, isSoft, lookIn, lookNow, lookOf } from "./looks.js";
import { CAST, MORE_CAST, heroOf } from "./cast.js";
import { createBrushPanel } from "./brush-panel.js";
import { createHistory } from "./hero-history.js";
import { rigFor, poseHero, heroSheet } from "./hero-sheet.js";
import { download } from "./hero-save.js";
import { heroAI } from "./ai-hero.js";
import { createPictures } from "./workshop-pictures.js";

const byId = (id) => document.getElementById(id);
const store = deviceStore(), history = createHistory(store, goodHero);
const SHEET = 24; // pictures in a sheet row at most: wider ones do not open on every phone
const EVERY = [...ALL_MOVES, ...MORE_MOVES.map((m) => ({ ...m, frames: Math.min(SHEET, m.frames) }))];
const ROOM = { jump: 1.45, dash: 1.42, strike: 1.3, win: 1.3, ...Object.fromEntries(MORE_MOVES.map((m) => [m.id, 1.3])) }; // how far the stage steps back; the others stay near
let stage, pictures, painter, hero, drawn, rig, move = ALL_MOVES[0], t = 0, speed = 1, side = 0, ticking = 0, last = 0;

const lookButtons = () => [...byId("looks").children, byId("clay"), ...byId("more-looks").children];
const moveButtons = () => [...byId("moves").children, ...byId("more-moves").children];
const picture = () => Math.round(t * move.frames) % move.frames;
const say = (text) => { byId("said").textContent = text; };
const pose = () => poseHero(stage.viewer, rig, drawn, move.id, t, move.play && ((now) => move.play(rig, move.id, now)));

function run(on) {
  cancelAnimationFrame(ticking);
  ticking = 0;
  byId("play").textContent = on ? "Pause" : "Play";
  if (!on) return;
  last = 0;
  const tick = (now) => {
    t = (t + (last ? Math.min(0.1, (now - last) / 1000) : 0) / move.seconds * speed) % 1;
    last = now;
    pose();
    ticking = requestAnimationFrame(tick);
  };
  ticking = requestAnimationFrame(tick);
}

function choose(next) {
  painter.open(false);
  [move, t] = [next, 0];
  stage.viewer.setRoom(ROOM[move.id] || 1.12);
  for (const b of moveButtons()) b.setAttribute("aria-pressed", String(b.dataset.move === move.id));
  pose();
  say(`${move.label}: ${move.frames} pictures.`);
}

function step(by) {
  painter.open(false);
  run(false);
  const next = (picture() + by + move.frames) % move.frames;
  t = next / move.frames;
  pose();
  say(`${move.label}: picture ${next + 1} of ${move.frames}.`);
}

function show() {
  const look = lookIn(hero), painting = painter.on();
  drawn = stage.show(hero.recipe, lookNow(hero, painting), { keepView: Boolean(drawn), brush: painter.now() });
  rig = rigFor(drawn);
  for (const b of lookButtons()) b.setAttribute("aria-pressed", String(b.dataset.look === look));
  if (!painting) pose(); // it stands still to be painted
  if (isSoft(look) && painting) return say("You paint on the blocks. Press Done and it turns soft again, with your colours.");
  if (!isSoft(look)) return;
  say(CLAY_SAYS.start);
  stage.clay.show(hero.recipe, (step, why = "") => say(`${CLAY_SAYS[step]} ${why}`.trim()), hero.brush);
}

const lookPictures = () => pictures.looks([...byId("looks").children, ...byId("more-looks").children], hero.recipe, painter.now());

// A stroke, a fill, or Undo of the brush: kept with the hero at once.
function painted(again) {
  hero.brush = painter.kept();
  if (!writeHero(store, hero)) say(NOT_KEPT);
  if (again) show();
  else drawn = { ...drawn, brush: painter.now() };
}

// Painting wants the hero still and near; after it the move goes on.
function painting(on) {
  run(false);
  show();
  if (on) return;
  lookPictures();
  run(!matchMedia("(prefers-reduced-motion: reduce)").matches);
}

// Another ready hero takes this one's place; Undo on the Make page brings the old one back.
function meet(words, label) { wear({ recipe: heroOf(words) }, label); }

function wear(next, label) {
  painter.open(false);
  history.push(hero);
  hero = { look: hero.look, clay: hero.clay, start: next.recipe, ...next };
  painter.load(null);
  const kept = writeHero(store, hero);
  show();
  lookPictures();
  if (!kept) say(`${label}. ${NOT_KEPT}`);
  else if (!isSoft(lookIn(hero))) say(`${label}.`);
}

async function saveSheet(kind) {
  painter.open(false);
  const playing = Boolean(ticking);
  run(false);
  say("Drawing the sheet...");
  await new Promise((done) => setTimeout(done, 30)); // let the words show first
  const asked = hero, look = lookIn(hero);
  if (isSoft(look)) await stage.clay.whole(); // never half a sheet in blocks
  if (hero !== asked || lookIn(hero) !== look) { run(playing); return say("You changed the hero while its sheet was made, so nothing was saved. Press Save again."); }
  const { canvas, meta } = heroSheet(stage.viewer, drawn, move, Number(byId("sides").value));
  const name = `${hero.recipe.name}_${move.id}.${kind}`;
  if (kind === "png") canvas.toBlob((blob) => download(blob, name, "image/png"), "image/png");
  else download(JSON.stringify(meta, null, 2), name, "application/json");
  pose();
  run(playing);
  say(`Saved ${name}.`);
}

function wire() {
  byId("more-moves").replaceChildren(...MORE_MOVES.map(({ id, label }) => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: label });
    b.dataset.move = id;
    return b;
  }));
  for (const b of moveButtons()) b.addEventListener("click", () => choose(EVERY.find((m) => m.id === b.dataset.move)));
  for (const b of lookButtons()) b.addEventListener("click", () => {
    Object.assign(hero, lookOf(b.dataset.look));
    const kept = writeHero(store, hero);
    show();
    if (!kept) say(`${b.title} look. ${NOT_KEPT}`);
    else if (!isSoft(lookIn(hero))) say(`${b.title} look.`);
  });
  byId("heroes").replaceChildren(...[...CAST, ...MORE_CAST].map(([label, words]) => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "pic", title: label });
    b.setAttribute("aria-label", label);
    b.append(Object.assign(document.createElement("img"), { src: `./assets/heroes/${words.split(" ")[0]}.png`, alt: "", width: 72, height: 72, loading: "lazy" }));
    b.addEventListener("click", () => meet(words, label));
    return b;
  }));
  heroAI(byId("ai"), { now: () => hero.words || "", wear: (got) => wear({ recipe: got.hero, words: got.words, ...(got.look ? lookOf(got.look) : {}) }, "Your hero") });
  byId("play").addEventListener("click", () => { painter.open(false); run(!ticking); });
  byId("back").addEventListener("click", () => step(-1));
  byId("on").addEventListener("click", () => step(1));
  byId("speed").addEventListener("input", (e) => {
    speed = Number(e.target.value) / 100;
    e.target.setAttribute("aria-valuetext", `${e.target.value}%`);
  });
  byId("turn").addEventListener("click", () => {
    const sides = Number(byId("sides").value);
    side = (side + 1) % sides;
    stage.viewer.home();
    stage.viewer.turnBy((side * 2 * Math.PI) / sides + 0.55, 0); // home is turned 0.55 the other way
    say(`Side ${side + 1} of ${sides}.`);
  });
  byId("save-png").addEventListener("click", () => saveSheet("png"));
  byId("save-json").addEventListener("click", () => saveSheet("json"));
  byId("save-recipe").addEventListener("click", () => download(`${JSON.stringify(hero.recipe, null, 1)}\n`, `${hero.recipe.name}.json`, "application/json"));
}

createHeroStage(byId("stage")).then((made) => {
  stage = made;
  hero = readHero(store);
  pictures = createPictures({ ...stage, box: byId("looks") });
  painter = createBrushPanel({ viewer: stage.viewer, canvas: byId("stage"), place: byId("painter"), changed: painted, opened: painting,
    raw: () => dress(hero.recipe, lookNow(hero, painter.on())) });
  painter.load(hero.brush);
  lookPictures();
  show();
  wire();
  followHero(store);
  choose(move);
  run(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  byId("save-png").disabled = byId("save-json").disabled = false;
  if (hero.problem) say(hero.problem);
  window.__heroReady = true;
}).catch((err) => {
  say(`The hero did not load: ${err.message}`);
  console.error(err);
});
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }); // another page changed the hero
