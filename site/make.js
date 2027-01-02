// site/make.html: say it, see it. The words change the hero; pictures choose a ready one, a look
// or a surprise; Save offers the game files. The hero is the one Moves and Workshop show.
import { createHeroStage } from "./hero-stage.js";
import { deviceStore, followHero, goodHero, NOT_KEPT, readHero, writeHero } from "./hero-store.js";
import { CLAY_SAYS } from "./clay-stage.js";
import { dress, isSoft, lookIn, lookNow, lookOf } from "./looks.js";
import { createBrushPanel } from "./brush-panel.js";
import { createHistory } from "./hero-history.js";
import { understand, spoken } from "./hero-words.js";
import { savers, download } from "./hero-save.js";
import { heroOf, castLibrary } from "./cast.js";
import { surprise } from "./part-swap.js";
import { createPictures } from "./workshop-pictures.js";
import { heroAI } from "./ai-hero.js";

const byId = (id) => document.getElementById(id);
const store = deviceStore(), history = createHistory(store, goodHero);
let stage, pictures, painter, hero, drawn, waiting = 0, session = false; // session: one Undo step for one spell of typing
let saving = false; // one file at a time: the Godot project takes a few seconds

const lookButtons = () => [...byId("looks").children, byId("clay"), ...byId("more-looks").children];
const say = (text) => { byId("said").textContent = text; };

function show(next, keepView = false) {
  if (next !== hero) painter.load(next.brush);
  hero = next;
  const look = lookIn(hero), painting = painter.on();
  drawn = stage.show(hero.recipe, lookNow(hero, painting), { keepView, brush: painter.now() });
  for (const b of lookButtons()) b.setAttribute("aria-pressed", String(b.dataset.look === look));
  if (isSoft(look) && painting) byId("clay-said").textContent = "You paint on the blocks. Press Done and it turns soft again, with your colours.";
  else if (isSoft(look)) {
    byId("clay-said").textContent = CLAY_SAYS.start;
    stage.clay.show(hero.recipe, (step, why = "") => { byId("clay-said").textContent = `${CLAY_SAYS[step]} ${why}`.trim(); }, hero.brush);
  } else byId("clay-said").textContent = "";
  byId("undo").disabled = !history.can().undo;
  pictures.looks([...byId("looks").children, ...byId("more-looks").children], hero.recipe, painter.now()); // the looks of this very hero
}

const keepHero = (text) => say(writeHero(store, hero) ? text : `${text} ${NOT_KEPT}`);

/** A new hero takes the old one's place; Undo brings the old one back. */
function change(next, text, { keep = true, keepView = false } = {}) {
  if (keep) history.push(hero);
  show({ look: hero.look, clay: hero.clay, start: next.recipe || hero.recipe, ...next }, keepView);
  keepHero(text);
}

// A stroke, a fill, or Undo of the brush: kept with the hero at once.
function painted(again) {
  hero.brush = painter.kept();
  if (!writeHero(store, hero)) say(NOT_KEPT);
  if (again) show(hero, true);
  else drawn = { ...drawn, brush: painter.now() };
}

function read(typing) {
  clearTimeout(waiting);
  waiting = 0;
  const words = byId("words").value;
  if (typing && !words.trim()) return;
  const got = understand(words, { typing });
  if (got.hero && JSON.stringify(got.hero) !== JSON.stringify(hero.recipe)) {
    change({ recipe: got.hero, words: words.trim() }, spoken(got), { keep: !session });
    session = true;
  } else say(spoken(got));
}

function choose(recipe, text) {
  session = false;
  byId("words").value = "";
  change({ recipe }, text);
}

function wire() {
  byId("words").addEventListener("input", () => {
    clearTimeout(waiting);
    waiting = setTimeout(() => read(true), 500);
  });
  byId("words").addEventListener("keydown", (e) => { if (e.key === "Enter") read(false); });
  byId("words").addEventListener("blur", () => { session = false; });
  for (const b of byId("presets").children) b.addEventListener("click", () => choose(heroOf(b.dataset.preset), `${b.title}.`));
  for (const b of lookButtons()) b.addEventListener("click", () => change({ ...hero, ...lookOf(b.dataset.look), start: hero.start }, `${b.title} look.`, { keepView: true }));
  heroAI(byId("ai"), { now: () => byId("words").value.trim(), wear(got) {
    session = false;
    byId("words").value = got.words;
    change({ recipe: got.hero, words: got.words, ...(got.look ? lookOf(got.look) : {}) }, got.text);
  } });
  const library = castLibrary();
  byId("surprise").addEventListener("click", () => {
    const seed = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 999999);
    choose(surprise(seed, { library }), `Surprise hero number ${seed}.`);
  });
  byId("undo").addEventListener("click", () => {
    const before = history.undo(hero);
    if (!before) return;
    session = false;
    byId("words").value = before.words || "";
    show(before);
    keepHero("Undone.");
  });
  byId("save-dialog").addEventListener("cancel", (e) => { if (saving) e.preventDefault(); }); // Escape waits too
  byId("save").addEventListener("click", () => {
    if (waiting) read(true); // the last words count, and nothing changes behind the dialog
    byId("saved").textContent = "";
    byId("save-dialog").showModal();
  });
  for (const b of byId("save-dialog").querySelectorAll("[data-save]")) b.addEventListener("click", async () => {
    if (saving) return;
    saving = true;
    byId("close").disabled = true; // the hero must stay as it is until the file is made
    byId("saved").textContent = "Making your file...";
    try {
      await new Promise((done) => setTimeout(done, 30)); // the words show before the work starts
      const [bytes, name, type] = await savers(stage, hero.recipe, drawn, isSoft(lookIn(hero)))[b.dataset.save]();
      download(bytes, name, type);
      byId("saved").textContent = `Saved ${name}.`;
    } catch (err) { byId("saved").textContent = `Could not save: ${err.message}`; }
    saving = false;
    byId("close").disabled = false;
  });
}

createHeroStage(byId("stage")).then((made) => {
  stage = made;
  pictures = createPictures({ ...stage, box: byId("looks") });
  painter = createBrushPanel({ viewer: stage.viewer, canvas: byId("stage"), place: byId("painter"), changed: painted, opened: () => show(hero, true),
    raw: () => dress(hero.recipe, lookNow(hero, painter.on())) });
  const saved = readHero(store);
  byId("words").value = saved.words || "";
  show(saved);
  say(saved.problem || (saved.older ? "Your Workshop hero. Press Enter in the box to make your words again." : "Type and the hero changes, or tap a picture."));
  wire();
  followHero(store);
  // Words that came along from the home page; Undo brings the old hero back.
  const asked = new URLSearchParams(location.search).get("say")?.trim().slice(0, 200);
  if (asked) { byId("words").value = asked; read(false); session = false; window.history.replaceState(null, "", location.pathname); }
  byId("save").disabled = false;
  window.__heroReady = true;
}).catch((err) => {
  say(`The hero did not load: ${err.message}`);
  console.error(err);
});
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }); // another page changed the hero
