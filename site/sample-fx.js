// Effects of the game sample. They answer to the one contact event and nothing else:
// a miss shows nothing. Counted in fixed steps; the hit area never changes.
import { onScreen } from "./sample-view.js";

// steps: how long; push and squash in body heights; size: the flash; bits: how many.
export const LOOKS = {
  hit: { steps: 24, flash: 6, push: 0.09, squash: 0.1, size: 0.2, bits: 11 },
  block: { steps: 18, flash: 8, push: 0.03, squash: 0, size: 0.17, bits: 5 },
};
const PUSH_STEPS = 14;

export function createEffects() {
  let live = [];
  return {
    /** colours: the target's own; reduced: the person asked for less motion. */
    add(event, colours, reduced = false) {
      const look = event.type === "contact" && LOOKS[event.outcome];
      if (!look) return;
      const count = reduced ? Math.floor(look.bits / 3) : look.bits;
      live.push({
        kind: event.outcome, on: event.on, x: event.x, height: event.height, age: 0, reduced,
        away: event.on === "foe" ? 1 : -1, // the hero stands on the left, the foe on the right
        size: look.size * (reduced ? 0.6 : 1),
        bits: Array.from({ length: count }, (_, i) => ({ angle: (i * 2.4) % (Math.PI * 2), speed: 0.008 + (i % 4) * 0.003, colour: colours[i % colours.length] })),
      });
    },
    step() {
      for (const e of live) e.age += 1;
      live = live.filter((e) => e.age < LOOKS[e.kind].steps);
    },
    clear() { live = []; },
    list: () => live,
    /** How `side` gives way right now, or null. */
    push(side) {
      const e = live.findLast((one) => one.on === side && !one.reduced && one.age < PUSH_STEPS);
      if (!e) return null;
      const left = 1 - e.age / PUSH_STEPS;
      return { dx: e.away * LOOKS[e.kind].push * left, squash: LOOKS[e.kind].squash * left };
    },
  };
}

function star(ctx, at, radius) {
  ctx.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const r = i % 2 ? radius * 0.38 : radius, a = (i * Math.PI) / 8;
    ctx.lineTo(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** A hit: a white star and falling bits. A block: a curved shield line and a few bits. */
export function drawEffects(ctx, effects) {
  for (const e of effects) {
    const at = onScreen(ctx.canvas, e.x, e.height);
    for (const bit of e.bits) {
      const way = e.size / 2 + bit.speed * e.age * (e.reduced ? 0.3 : 1);
      const x = at.x + Math.cos(bit.angle) * way * at.body;
      const y = at.y + (Math.sin(bit.angle) * way + (e.reduced ? 0 : 0.0005 * e.age ** 2)) * at.body;
      const side = at.body * 0.045;
      ctx.fillStyle = "#22282a";
      ctx.fillRect(x - side / 2 - 1, y - side / 2 - 1, side + 2, side + 2);
      ctx.fillStyle = bit.colour;
      ctx.fillRect(x - side / 2, y - side / 2, side, side);
    }
    if (e.age >= LOOKS[e.kind].flash) continue;
    const radius = e.size * at.body;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#22282a";
    ctx.lineWidth = Math.max(2, at.body * 0.015);
    if (e.kind === "hit") star(ctx, at, radius);
    else {
      const from = e.away > 0 ? Math.PI * 0.65 : -Math.PI * 0.35; // the bow faces the one who struck
      ctx.beginPath();
      ctx.arc(at.x + e.away * radius * 0.5, at.y, radius, from, from + Math.PI * 0.7);
      ctx.lineWidth = at.body * 0.075;
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = at.body * 0.045;
      ctx.stroke();
    }
  }
}
