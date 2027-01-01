// site/painted.html: a person painted by code. Say who it is or tap them together, see them move, save a sheet for a game.
// The painting is in painted/people/. Everything runs on the person's own device.
import { kitUrl } from "./kit-paths.js";
import { pngBytes } from "./png.js";
import { paint, giveUp } from "./painted-crew.js";
import { personFromWords, answer } from "./painted-words.js";
import { panel, surprise } from "./painted-panel.js";
import { stage } from "./painted-stage.js";
import { handBrush, thingOf } from "./painted-brush.js";
import { aiBox, notes } from "./ai-box.js";
import { paintedGuide, readPainted } from "./ai-guides.js";

const load = async (name) => import(await kitUrl(`./painted/people/${name}.js`));
const [{ FIVE }, { MORE }, { readRecipe, writeRecipe, WORDS }, { framesOf }, { boardAt, strideFor, sheetOf, GROWN, FEET }] = await Promise.all(["five", "more", "recipe", "moves", "sheet"].map(load));
const byId = (id) => document.getElementById(id), make = (tag, how) => Object.assign(document.createElement(tag), how), title = (s) => s[0].toUpperCase() + s.slice(1);
const MOVES = { stand: "Stand", walk: "Walk", run: "Run", strike: "Strike", hit: "Get hit", wave: "Wave" }, SIZES = { painted: [[192, "Small, 192 dots"], [256, "Medium, 256 dots"], [384, "Large, 384 dots"]], pixel: [[64, "Small, 64 dots"], [96, "Medium, 96 dots"], [128, "Large, 128 dots"]] }, KEY = "comet-painted";
const PEOPLE = Object.fromEntries(Object.entries({ ...FIVE, ...MORE }).map(([k, t]) => [k, readRecipe(t)]));
const now = { r: null, text: "", clip: "stand", pixel: false, before: [], turn: 0, saving: 0, wait: 0 }, show = stage(byId("view")), links = [];
const say = (text, bad = false) => { byId("status").textContent = text; byId("status").className = bad ? "error" : ""; };
const press = (box, value) => { for (const b of byId(box).children) b.setAttribute("aria-pressed", String(b.dataset.value === value)); };
const high = () => (now.pixel ? Number(byId("size").value) : Math.min(640, Math.round(420 * Math.min(2, devicePixelRatio || 1))));

// All pictures of a move; each() hears of every one as it is done.
async function pictures(clip, size, pixel, group, each, start = 0) {
  const recipe = now.text, { ticks } = framesOf(now.r, clip), n = ticks.length, look = pixel ? (await paint({ want: "look", recipe, high: size }, { group, first: group === "view" })).look : undefined, list = Array(n);
  await Promise.all(list.fill(0).map(async (_, k) => { const i = (start + k) % n; list[i] = undefined; list[i] = await paint({ want: "frame", recipe, clip, i, high: size, look }, { group }); each?.(list, i); }));
  return list;
}

// Painting by hand: they stand still, as the recipe says, until it is over.
async function byHand() {
  const turn = ++now.turn, { at, wide } = brush.wish(), high = GROWN * wide / at[2], [x, y] = [0, 1].map((i) => (at[i] - FEET[i]) * wide / at[2]); giveUp("view"); say("Painting...");
  try { const done = await paint({ want: "hand", recipe: now.text, at, wide }, { group: "view", first: true }); if (turn !== now.turn) return; show.set({ high, pivot: [0, 0], ticks: [60], stride: 0, pixel: false, pictures: [{ ...done, x, y }] }, true); brush.arrived(); say(`${title(now.r.who)}, painted by hand`); } catch (e) { if (turn === now.turn) say(`This did not work: ${e.message}`, true); }
}

async function repaint(again) {
  if (brush.on()) return byHand();
  const turn = ++now.turn, { clip, pixel } = now, size = high(), { ticks } = framesOf(now.r, clip), done = [], start = again ? show.index() % ticks.length : 0; giveUp("view");
  const play = { high: size, pivot: boardAt(size).pivot, ticks, stride: strideFor(now.text, clip), pixel, pictures: Array(ticks.length) };
  say(pixel ? "Choosing the colours..." : "Painting...");
  try {
    await pictures(clip, size, pixel, "view", (list, i) => { if (turn !== now.turn) return; play.pictures[i] = list[i]; done.push(i); if (done.length === 1) show.set(play, again); say(done.length < ticks.length ? `Painting picture ${done.length} of ${ticks.length}` : `${title(now.r.who)}, ${MOVES[clip].toLowerCase()}${pixel ? ", pixel art" : ""}`); }, start);
  } catch (e) { if (turn === now.turn) say(`This did not work: ${e.message}`, true); }
}

function forget() { now.saving++; giveUp("sheet"); byId("files").hidden = true; byId("make").disabled = false; byId("made").textContent = "A picture with every move, and a small JSON file that tells Godot how to play it."; while (links.length) URL.revokeObjectURL(links.pop()); }
// A new person on the stage. quick = a colour is being dragged: wait a moment, keep the panel as it is.
function wear(r, { quick = false, back = false, fresh = false } = {}) {
  // a new colour for the trousers counts for all of them, also for a leg that was filled by hand
  if (now.r && !back && !fresh) r.paint = r.paint.filter((one) => !one.fill || now.r[thingOf(one.on)]?.colour === r[thingOf(one.on)]?.colour);
  const text = writeRecipe(r); if (text === now.text) return;
  if (now.text && !back && !(quick && now.quick)) { now.before.push(now.text); if (now.before.length > 100) now.before.shift(); }
  now.quick = quick; clearTimeout(now.calm); if (quick) now.calm = setTimeout(() => { now.quick = false; }, 900);
  now.r = r; now.text = text; byId("undo").disabled = !now.before.length; forget(); press("people", r.who);
  try { localStorage.setItem(KEY, text); } catch { /* no room or not allowed: nothing is lost on the page */ }
  brush.wear(r); if (!quick) tools.show(r); clearTimeout(now.wait); now.wait = setTimeout(() => repaint(!fresh), quick ? 120 : 0);
}
const tools = panel(byId("panel"), (edit, quick) => { const r = structuredClone(now.r); edit(r); wear(r, { quick }); });
const brush = handBrush(byId("view"), show, byId("brush"), { change: (paint) => wear({ ...structuredClone(now.r), paint }), closer: () => repaint() });
function paintOn(yes) { brush.open(yes); byId("hold").hidden = yes; byId("paint").setAttribute("aria-pressed", String(yes)); byId("paint").textContent = yes ? "Done painting" : "Paint on them"; }
byId("paint").addEventListener("click", () => { paintOn(!brush.on()); repaint(); if (brush.on()) byId("paint").parentNode.scrollIntoView({ block: "start" }); });
const move = (clip) => { if (brush.on()) paintOn(false); now.clip = clip; press("moves", clip); repaint(false); };
function sizes() { byId("size").replaceChildren(...SIZES[now.pixel ? "pixel" : "painted"].map(([value, text], i) => make("option", { value, text, selected: i === 1 }))); }

async function sheet() {
  forget(); const turn = now.saving, size = Number(byId("size").value), { pixel, text, r } = now, clips = byId("which").value === "all" ? Object.keys(MOVES) : [now.clip], told = byId("made"); byId("make").disabled = true;
  const all = clips.reduce((n, clip) => n + framesOf(r, clip).ticks.length, 0); let done = 0; told.textContent = `Painting ${all} pictures...`;
  try {
    const rows = await Promise.all(clips.map(async (clip) => ({ clip, pictures: await pictures(clip, size, pixel, "sheet", () => { done++; if (turn === now.saving) told.textContent = `Painting picture ${done} of ${all}`; }) })));
    const { rgba, width, height, meta } = sheetOf(text, rows, size, pixel), png = await pngBytes({ rgba: new Uint8Array(rgba.buffer), width, height }); if (turn !== now.saving) return;
    const name = `${r.who.replace(/[^a-z0-9]+/gi, "_").toLowerCase() || "somebody"}_${pixel ? "pixel" : "painted"}`;
    for (const [id, end, type, bytes] of [["png", "png", "image/png", png], ["json", "json", "application/json", `${JSON.stringify(meta, null, 1)}\n`]]) { const href = URL.createObjectURL(new Blob([bytes], { type })); links.push(href); Object.assign(byId(id), { href, download: `${name}.${end}` }); }
    byId("files").hidden = false; told.textContent = `Ready: ${all} pictures, ${width} x ${height} dots. Save both files into your Godot folder; sheet_sprite.gd plays them.`;
  } catch (e) { if (turn === now.saving) told.textContent = `The sheet was not made: ${e.message}`; }
  if (turn === now.saving) byId("make").disabled = false;
}

for (const name of Object.keys(PEOPLE)) { const b = make("button", { type: "button", className: "btn", textContent: title(name) }); b.dataset.value = name; b.addEventListener("click", () => { wear(structuredClone(PEOPLE[name]), { fresh: true }); byId("heard").textContent = `${title(name)}. Change them below, or say what should be different.`; }); byId("people").append(b); }
const odd = make("button", { type: "button", className: "btn", textContent: "Surprise me" }); odd.addEventListener("click", () => wear(surprise(PEOPLE), { fresh: true })); byId("people").prepend(odd);
for (const [clip, text] of Object.entries(MOVES)) { const b = make("button", { type: "button", className: "btn", textContent: text }); b.dataset.value = clip; b.addEventListener("click", () => move(clip)); byId("moves").append(b); }
byId("say").addEventListener("submit", (e) => { e.preventDefault(); const said = personFromWords(byId("words").value, now.r, PEOPLE), who = now.r.who; byId("heard").textContent = answer(said, who); if (said.understood.length) { wear(said.recipe, { fresh: said.fresh }); byId("words").blur(); } });
byId("undo").addEventListener("click", () => { const text = now.before.pop(); if (text) wear(readRecipe(text), { back: true }); });
const hold = (still) => { show.hold(still); byId("hold").textContent = still ? "Play" : "Pause"; byId("hold").setAttribute("aria-pressed", String(still)); };
byId("hold").addEventListener("click", () => hold(!show.still()));
byId("pixel").addEventListener("click", () => { if (brush.on()) paintOn(false); now.pixel = !now.pixel; byId("pixel").setAttribute("aria-pressed", String(now.pixel)); byId("pixel").textContent = now.pixel ? "Back to the painting" : "Make pixel art of it"; sizes(); forget(); repaint(true); });
byId("size").addEventListener("change", () => { forget(); if (now.pixel) repaint(true); });
byId("which").addEventListener("change", forget);
byId("make").addEventListener("click", sheet);

let first = null; try { first = localStorage.getItem(KEY); } catch { /* not allowed */ }
sizes(); hold(show.still()); press("moves", now.clip); wear(readRecipe(first || FIVE.baker), { fresh: true });
// Somebody made on the create page comes in to be painted on; who stood here before is one Undo away.
try { const guest = sessionStorage.getItem("comet-painted-guest"); if (guest) { sessionStorage.removeItem("comet-painted-guest"); wear(readRecipe(guest), { fresh: true }); } } catch { /* not allowed */ }

aiBox(byId("ai"), {
  example: "a shy gardener with freckles and a straw basket", guide: () => paintedGuide(WORDS, now.text),
  take(answer) { const got = readPainted(answer); if (got.problem) return got; const r = readRecipe(got.text); if (brush.on()) paintOn(false); wear(r, { fresh: true }); return { text: `${title(r.who)} is being painted.${notes(r.warnings.map((w) => w.replace(/^line \d+: /, "")))}` }; },
});
