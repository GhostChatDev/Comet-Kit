// site/sample.html: one hero from the hero maker, one foe, one gray room. Runs on the device.
import { createFight, phaseOf, stepFight } from "./sample-rules.js";
import { FOE, HERO, STEPS_PER_SECOND } from "./sample-moves.js";
import { poseFor } from "./sample-poses.js";
import { BODY, ROOM_WIDE, drawFighter, drawRoom, drawSigns, fighterPictures } from "./sample-view.js";
import { sampleInput } from "./sample-input.js";
import { heroFromWords } from "./character-words.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("room"), ctx = canvas.getContext("2d");
const DEFAULT_WORDS = "blue knight with a red cape and helmet";
const FOE_WORDS = "big purple robot";
const SAYS = {
  hero: { hit: "Hit!", block: "The foe covered it.", miss: "You missed." },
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

let fight = createFight(1), seed = 1, slow = false, pictures = null, scale = 0;
const walked = { hero: 0, foe: 0 }, walking = { hero: 0, foe: 0 }; // ground covered in voxels, and which way
let owed = 0, last = 0;

const say = (text) => { byId("status").textContent = text; };
const input = sampleInput({ onReset: reset, onTouch: () => {} });

function reset() {
  fight = createFight((seed += 1));
  Object.assign(walked, { hero: 0, foe: 0 });
  Object.assign(walking, { hero: 0, foe: 0 });
  owed = 0;
  input.release();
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

function step() {
  const before = fight;
  const made = stepFight(fight, input.take());
  fight = made.state;
  for (const side of ["hero", "foe"]) {
    const forward = (fight[side].x - before[side].x) * fight[side].facing;
    walking[side] = Math.sign(forward);
    walked[side] += forward * BODY;
  }
  for (const event of made.events) {
    if (event.type === "contact") { say(SAYS[event.by][event.outcome]); health(); }
    if (event.type === "over") say(event.winner === "hero" ? "You win. Reset to play again." : "The foe wins. Reset to try again.");
  }
}

/** Fit the canvas to its place; a new size means new pictures at a whole number of pixels a voxel. */
function fit() {
  const ratio = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
  if (!w || (canvas.width === w && canvas.height === h)) return;
  Object.assign(canvas, { width: w, height: h });
  const next = Math.max(2, Math.min(8, Math.round(w / ROOM_WIDE / BODY)));
  if (next === scale) return;
  scale = next;
  pictures = { hero: fighterPictures(heroFromWords(heroWords()), 1, scale), foe: fighterPictures(heroFromWords(FOE_WORDS), -1, scale) };
}

function draw() {
  drawRoom(ctx);
  for (const side of ["foe", "hero"]) {
    const who = fight[side];
    const down = !who.health && -who.facing;
    const name = down ? "hurt" : poseFor(fight, side, walking[side], walked[side]);
    drawFighter(ctx, pictures[side].get(name), who.x, { down });
  }
  drawSigns(ctx, fight.foe);
  canvas.dataset.step = String(fight.step);
  canvas.dataset.foe = `${phaseOf(fight.foe) ?? fight.foe.act} ${fight.foe.t}`; // for the browser check
}

function frame(now) {
  requestAnimationFrame(frame);
  fit();
  if (!pictures) return;
  owed += Math.min(0.1, (now - (last || now)) / 1000) * STEPS_PER_SECOND * (slow ? 0.35 : 1);
  last = now;
  while (owed >= 1) {
    step();
    owed -= 1;
  }
  draw();
}

byId("reset").addEventListener("click", reset);
byId("slow").addEventListener("click", () => {
  slow = !slow;
  byId("slow").setAttribute("aria-pressed", String(slow));
});
document.addEventListener("visibilitychange", () => { last = 0; input.release(); });

health();
fit();
pictures?.hero.all();
pictures?.foe.all();
say("Ready.");
requestAnimationFrame(frame);
