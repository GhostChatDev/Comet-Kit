// The rules of the game sample, without a page: fixed steps, seeded, one contact per strike.
// stepFight(state, input) -> { state, events }. Picture and sound answer only to the events.
// input: { move: -1 | 0 | 1, jab, shove, guard } (the last three: pressed on this step).
import { FOE, GUARD, HERO, MOVES, ROOM, STEPS_PER_SECOND } from "./sample-moves.js";

const fighter = (x, facing, health) => ({ x, facing, health, act: "ready", move: null, t: 0, length: 0, landed: false });

export function createFight(seed = 1) {
  const fight = {
    step: 0, seed: seed >>> 0, over: null,
    hero: fighter(ROOM.heroStart, 1, HERO.health),
    foe: fighter(ROOM.foeStart, -1, FOE.health),
    guard: { open: 0, rest: 0 },
  };
  fight.foe.wait = draw(fight);
  return fight;
}

/** The foe's next wait, from the seed kept in the state. */
function draw(fight) {
  fight.seed = (Math.imul(fight.seed, 1664525) + 1013904223) >>> 0;
  return FOE.waitLeast + Math.floor((fight.seed / 4294967296) * (FOE.waitMost - FOE.waitLeast + 1));
}

/** "windup", "active" or "recover" while striking, else null. */
export function phaseOf(who) {
  if (who.act !== "strike") return null;
  const move = MOVES[who.move];
  if (who.t < move.windup) return "windup";
  return who.t < move.windup + move.active ? "active" : "recover";
}

function begin(who, act, length, move = null) {
  Object.assign(who, { act, length, move, t: 0, landed: false });
}

function strike(who, name) {
  const { windup, active, recover } = MOVES[name];
  begin(who, "strike", windup + active + recover, name);
}

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

function heroActs(fight, input) {
  const { hero, foe, guard } = fight;
  if (input.guard) {
    const can = hero.act === "ready" && guard.rest === 0;
    if (can) { begin(hero, "guard", GUARD.open); guard.open = GUARD.open; }
    guard.rest = GUARD.rest; // a wasted press also starts the rest again: mashing keeps it shut
  }
  if (hero.act !== "ready") return;
  if (input.jab) strike(hero, "jab");
  else if (input.shove) strike(hero, "shove");
  else if (input.move) {
    const to = hero.x + (Math.sign(input.move) * HERO.speed) / STEPS_PER_SECOND;
    hero.x = clamp(to, ROOM.left, foe.x - ROOM.apart);
  }
}

function foeActs(fight) {
  const { hero, foe } = fight;
  if (foe.act !== "ready") return;
  if (foe.x - hero.x > MOVES.swing.reach - 0.12) {
    foe.x = Math.max(hero.x + ROOM.apart, foe.x - FOE.speed / STEPS_PER_SECOND);
  } else if ((foe.wait -= 1) <= 0) {
    strike(foe, "swing");
    foe.wait = draw(fight);
  }
}

/** Is `who` protected against a strike right now? */
function covers(fight, side) {
  const who = fight[side];
  if (side === "hero") return fight.guard.open > 0;
  return who.act === "ready" || ["windup", "active"].includes(phaseOf(who));
}

/** The one place where a strike becomes "miss", "hit" or "block". */
function contact(fight, by, events) {
  const who = fight[by], on = by === "hero" ? "foe" : "hero", other = fight[on];
  if (phaseOf(who) !== "active") return;
  const move = MOVES[who.move];
  if (who.t === move.windup) events.push({ type: "swing", by, move: who.move });
  if (who.landed) return;
  const inReach = Math.abs(other.x - who.x) <= move.reach;
  if (!inReach && who.t < move.windup + move.active - 1) return;
  who.landed = true;
  const outcome = !inReach ? "miss" : covers(fight, on) ? "block" : "hit";
  const damage = outcome === "hit" ? move.damage : 0;
  const x = inReach ? other.x + other.facing * 0.2 : who.x + who.facing * move.reach;
  events.push({ type: "contact", outcome, by, on, move: who.move, x, height: move.height, damage });
  if (outcome === "block" && on === "hero") {
    begin(who, "reel", FOE.reel);
    begin(other, "ready", 0);
    fight.guard.open = 0;
  }
  if (!damage) return;
  other.health = Math.max(0, other.health - damage);
  if (on === "hero") { begin(other, "stun", HERO.stun); fight.guard.open = 0; }
  if (!other.health) { fight.over = by; events.push({ type: "over", winner: by }); }
}

/** One step. The given state is left as it was. */
export function stepFight(state, input = {}) {
  if (state.over) return { state, events: [] };
  const fight = structuredClone(state), events = [];
  heroActs(fight, input);
  foeActs(fight);
  contact(fight, "hero", events);
  if (!fight.over) contact(fight, "foe", events);
  for (const who of [fight.hero, fight.foe]) {
    if (who.act !== "ready" && (who.t += 1) >= who.length) begin(who, "ready", 0);
  }
  fight.guard.open = Math.max(0, fight.guard.open - 1);
  fight.guard.rest = Math.max(0, fight.guard.rest - 1);
  fight.step += 1;
  return { state: fight, events };
}
