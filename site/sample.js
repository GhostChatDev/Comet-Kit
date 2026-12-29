// site/sample.html: one hero from the hero maker, one foe, one gray room. Runs on the device.
import { createFight, phaseOf, stepFight } from "./sample-rules.js";
import { FOE, HERO, STEPS_PER_SECOND } from "./sample-moves.js";
import { createTween } from "./sample-tween.js";
import { extent, follow } from "./sample-camera.js";
import { BODY, drawFighter, drawRoom, drawSigns, fighterPictures, lens } from "./sample-view.js";
import { sampleInput } from "./sample-input.js";
import { createEffects, drawEffects } from "./sample-fx.js";
import { cueFor } from "./sample-sounds.js";
import { soundPlayer } from "./sample-player.js";
import { heroFromWords } from "./character-words.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("room"), ctx = canvas.getContext("2d");
const DEFAULT_WORDS = "blue knight with a red cape and helmet";
// The foe never wears your colour.
const foeWords = (mine) => (/purple|violet|wizard/i.test(mine) ? "big orange robot" : "big purple robot");
const SAYS = {
  hero: { hit: "Hit!", block: "Blocked: the foe covered it.", miss: "Missed." },
  foe: { hit: "You were hit.", block: "Guarded! Hit back now.", miss: "The foe missed." },
};

/** Your hero from the hero maker, if you made one there. */
function heroWords() {
  try {
    const saved = JSON.parse(localStorage.getItem("comet.hero") || "null");
    if (typeof saved?.words === "string" && saved.words.trim()) return saved.words;
  } catch { /* bad or closed storage: the default hero */ }
  return DEFAULT_WORDS;
}

let fight = createFight(1), seed = 1, slow = false, pictures = null, loaded = false;
let tweens, shown, cam = null; // cam: where the view is; null jumps to the fitting one
const walked = { hero: 0, foe: 0 }, walking = { hero: 0, foe: 0 }; // ground covered in voxels, and which way
let owed = 0, last = 0;

const say = (text) => { byId("status").textContent = text; };
const effects = createEffects();
const sounds = soundPlayer();
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const input = sampleInput({ onReset: reset, onTouch: () => sounds.unlock() });

function reset() {
  fight = createFight((seed += 1));
  Object.assign(walked, { hero: 0, foe: 0 });
  Object.assign(walking, { hero: 0, foe: 0 });
  owed = 0;
  restage();
  input.release();
  effects.clear();
  health();
  say("Ready.");
}

function health() {
  for (const [id, side, most] of [["hero-health", "hero", HERO.health], ["foe-health", "foe", FOE.health]]) {
    const left = fight[side].health;
    byId(id).textContent = "●".repeat(left) + "○".repeat(most - left);
    byId(id).setAttribute("aria-label", `${left} of ${most}`);
    byId(id).setAttribute("role", "img");
  }
}

/** New tweens and a new view, both standing at the fight as it is. */
function restage() {
  tweens = { hero: createTween(), foe: createTween() };
  shown = { hero: { from: "ready", to: "ready", q: 1 }, foe: { from: "ready", to: "ready", q: 1 } };
  cam = null;
  aimCamera();
}

function step() {
  const before = fight;
  const made = stepFight(fight, input.take());
  fight = made.state;
  for (const side of ["hero", "foe"]) {
    const forward = (fight[side].x - before[side].x) * fight[side].facing;
    walking[side] = Math.sign(forward);
    walked[side] += forward * BODY;
  }
  // Poses and view move by the fight's fixed steps, whatever the screen's frame rate.
  for (const side of ["hero", "foe"]) {
    shown[side] = fight[side].health ? tweens[side].step(fight, side, walking[side], walked[side]) : { from: "hurt", to: "hurt", q: 1 };
  }
  aimCamera();
  effects.step();
  for (const event of made.events) {
    effects.add(event, pictures.colours[event.on ?? "foe"], calm.matches);
    const cue = cueFor(event);
    if (cue && sounds.play(cue)) canvas.dataset.sound = cue; // for the browser check
    if (event.type === "contact") { say(SAYS[event.by][event.outcome]); health(); }
    if (event.type === "over") say(event.winner === "hero" ? "You win. Reset to play again." : "The foe wins. Reset to try again.");
  }
}

function aimCamera() {
  const spans = ["hero", "foe"].map((side) => extent(fight[side].x, !fight[side].health));
  cam = follow(cam, spans, canvas.width, canvas.height);
}

/** Fit the canvas to its place; a new height means new pictures at a whole number of pixels a voxel. */
function fit() {
  const ratio = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
  if (!w || (canvas.width === w && canvas.height === h)) return;
  Object.assign(canvas, { width: w, height: h });
  cam = null;
  aimCamera();
  const scale = Math.max(2, Math.min(6, Math.round((h * 0.6) / BODY)));
  if (scale === pictures?.scale) return;
  pictures?.close();
  const words = heroWords(), both = { hero: words, foe: foeWords(words) };
  const next = fighterPictures(both, { hero: heroFromWords(both.hero), foe: heroFromWords(both.foe) }, scale);
  [pictures, loaded] = [next, false];
  next.ready.then(() => {
    if (pictures !== next) return;
    loaded = true;
    say("Ready.");
  });
}

let drawn = 0, drawTime = 0, drawWorst = 0;

function draw() {
  const started = performance.now(), view = lens(canvas, cam);
  drawRoom(ctx, view);
  for (const side of ["foe", "hero"]) {
    const who = fight[side];
    const down = !who.health && -who.facing;
    drawFighter(ctx, view, pictures.get(side, shown[side]), who.x, { down, push: effects.push(side), scale: pictures.scale });
  }
  drawEffects(ctx, view, effects.list());
  drawSigns(ctx, view, fight.foe);
  const took = performance.now() - started;
  drawn += 1; drawTime += took; drawWorst = Math.max(drawWorst, took);
  // For the browser checks: where the fight is, and what drawing costs.
  canvas.dataset.step = String(fight.step);
  canvas.dataset.foe = `${phaseOf(fight.foe) ?? fight.foe.act} ${fight.foe.t}`;
  canvas.dataset.cost = JSON.stringify({ draw: drawTime / drawn, worst: drawWorst, ...pictures.stats });
}

function frame(now) {
  requestAnimationFrame(frame);
  fit();
  if (!loaded) return;
  owed += Math.min(0.1, (now - (last || now)) / 1000) * STEPS_PER_SECOND * (slow ? 0.35 : 1);
  last = now;
  while (owed >= 1) {
    step();
    owed -= 1;
  }
  draw();
}

byId("reset").addEventListener("click", reset);
byId("sound").addEventListener("click", () => {
  const on = byId("sound").getAttribute("aria-pressed") !== "true";
  byId("sound").setAttribute("aria-pressed", String(on));
  byId("sound").textContent = on ? "Sound on" : "Sound off";
  sounds.on = on;
  if (on) sounds.unlock();
});
byId("slow").addEventListener("click", () => {
  slow = !slow;
  byId("slow").setAttribute("aria-pressed", String(slow));
});
document.addEventListener("visibilitychange", () => { last = 0; input.release(); });

restage();
health();
fit();
requestAnimationFrame(frame);
