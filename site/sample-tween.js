// How one pose flows into the next. Counted in the fight's fixed steps, never in screen frames.
// step() gives { from, to, q }: the picture is q of the way from one key pose to the other.
import { HERO, MOVES } from "./sample-moves.js";
import { phaseOf } from "./sample-rules.js";
import { WALK_POSES, walkAt } from "./sample-poses.js";

export const STEPS_BETWEEN = 6; // pictures from one key pose to the next
const LEAD = { jab: 3, shove: 4, swing: 6 }; // steps the arm takes to strike: kept fast
const RAISE = { jab: 4, shove: 9, swing: 14 }; // steps into the wind-up, then it is held
const HOLD = 3, SETTLE = 8; // steps the strike stays out, and the last steps back to ready

/** The key pose a fighter is heading for, and how many steps it takes to get there. */
function aim(state, side) {
  const who = state[side];
  if (who.act === "strike") {
    const { windup, active, recover } = MOVES[who.move], lead = LEAD[who.move];
    if (who.t < windup - lead) return [`${who.move}-wind`, RAISE[who.move]];
    if (who.t < windup + active + HOLD) return [`${who.move}-strike`, phaseOf(who) === "windup" ? lead : 1];
    return who.t < windup + active + recover - SETTLE ? [`${who.move}-back`, 6] : ["ready", SETTLE];
  }
  if (who.act === "guard") return ["guard", 2];
  if (who.act === "stun") return who.t < HERO.stun - SETTLE ? ["hurt", 4] : ["ready", SETTLE];
  if (who.act === "reel") {
    if (who.t <= 3) return ["swing-strike", 1]; // the blocked blow is seen where it was stopped
    return who.t < who.length - 10 ? ["reel", 8] : ["ready", 10];
  }
  // A block frees the hero at once, so the raised arms are held a moment for the eye.
  return side === "hero" && state.foe.act === "reel" && state.foe.t < 10 ? ["guard", 2] : ["ready", 8];
}

const ease = (p) => p * p * (3 - 2 * p);
const stepped = (p) => Math.round(p * STEPS_BETWEEN) / STEPS_BETWEEN;
const halves = (p) => Math.round(p * 2) / 2;

export function createTween() {
  let from = "ready", to = "ready", k = 1, over = 1, walked = 0, shown = { from, to, q: 1 }; // walked: steps of walking
  const nearest = () => (shown.q >= 0.5 ? shown.to : shown.from);
  return {
    /** moving: -1, 0 or 1; voxels: ground covered. Call once for each fixed step. */
    step(state, side, moving = 0, voxels = 0) {
      if (moving && state[side].act === "ready") {
        const walk = walkAt(voxels);
        if (!walked) from = nearest();
        walked += 1;
        // Into the walk over a few steps, then from frame to frame with the ground covered.
        if (walked <= 4) return (shown = { from, to: walk.from, q: halves(walked / 4) });
        return (shown = { from: walk.from, to: walk.to, q: halves(walk.q) });
      }
      const [pose, steps] = aim(state, side);
      if (walked || pose !== to) {
        from = nearest();
        [to, over, k, walked] = [pose, steps, 0, 0];
      }
      k = Math.min(over, k + 1);
      const p = ease(k / over);
      // Walk frames are close to each other, so one picture between them is enough.
      return (shown = { from, to, q: from === to ? 1 : from.startsWith("walk") ? halves(p) : stepped(p) });
    },
  };
}

// What each side ever does: its strikes, and the poses that happen to it.
const DOES = {
  hero: { strikes: ["jab", "shove"], more: [["ready", "guard"], ["guard", "ready"], ["ready", "hurt"], ["hurt", "ready"]] },
  foe: { strikes: ["swing"], more: [["swing-strike", "reel"], ["reel", "ready"]] },
};

/** The pictures a fight can ask of one side, so all can be made before they are needed. */
export function warmUp(side) {
  const { strikes, more } = DOES[side], chains = [...more];
  for (const move of strikes) {
    chains.push(["ready", `${move}-wind`], [`${move}-wind`, `${move}-strike`], [`${move}-strike`, `${move}-back`], [`${move}-back`, "ready"]);
  }
  const sixths = Array.from({ length: STEPS_BETWEEN - 1 }, (_, i) => (i + 1) / STEPS_BETWEEN);
  const walks = WALK_POSES.flatMap((pose, i) => [[pose, WALK_POSES[(i + 1) % 8], 0.5], [pose, "ready", 0.5], ["ready", pose, 0.5]]);
  return {
    keys: [...new Set([...chains.flat(), ...WALK_POSES, "hurt"])],
    between: [...chains.flatMap(([from, to]) => sixths.map((q) => [from, to, q])), ...walks],
  };
}
