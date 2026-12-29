// Your farm as a list of things, kept on this device. Pure: no page needed.
export const STORAGE_KEY = "comet.myfarm";
export const LIMIT = 60;
export const HALF = [150, 130]; // things stay on the grass
export const PITCH = 0.62;

const clamp = (v, half) => Math.max(-half, Math.min(half, Math.round(v)));

export function makeThing(thing, x, y, turn = 0) {
  return { thing, x: clamp(x, HALF[0]), y: clamp(y, HALF[1]), turn: ((turn % 360) + 360) % 360 };
}

/** The saved things; broken text or unknown names are left out instead of breaking the page. */
export function readFarm(text, known) {
  let saved;
  try { saved = JSON.parse(text); } catch { return []; }
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((t) => t && known.includes(t.thing) && [t.x, t.y, t.turn].every(Number.isFinite))
    .slice(0, LIMIT)
    .map((t) => makeThing(t.thing, t.x, t.y, t.turn));
}

/** Farm point -> screen offset in farm units, for a view turned by `turn` radians. */
export function placed(x, y, turn) {
  return [x * Math.cos(turn) - y * Math.sin(turn), (x * Math.sin(turn) + y * Math.cos(turn)) * PITCH];
}

/** The other way: the farm point under a screen offset. */
export function unplaced(sx, sy, turn) {
  const y = sy / PITCH;
  return [sx * Math.cos(turn) + y * Math.sin(turn), -sx * Math.sin(turn) + y * Math.cos(turn)];
}
