// Your farm as a list of things, kept on this device. Pure: no page needed.
export const STORAGE_KEY = "comet.myfarm";
export const LIMIT = 60;
export const HALF = [150, 130]; // things stay on the grass
export const PITCH = 0.62;

const clamp = (v, half) => Math.max(-half, Math.min(half, Math.round(v)));

export function makeThing(thing, x, y, turn = 0) {
  return { thing, x: clamp(x, HALF[0]), y: clamp(y, HALF[1]), turn: ((turn % 360) + 360) % 360 };
}

/** Closest grid point to origin (0,0) that is at least 28 units from every existing thing. */
export function nearestFreeSpot(things, origin = [0, 0], gap = 28) {
  const [ox, oy] = origin;
  let best = null;
  const consider = (x, y) => {
    if (x < -HALF[0] || x > HALF[0] || y < -HALF[1] || y > HALF[1]) return;
    if (things.some((t) => Math.hypot(x - t.x, y - t.y) < gap)) return;
    const far = Math.hypot(x - ox, y - oy);
    if (!best || far < best.far || (far === best.far && (y < best.y || (y === best.y && x < best.x)))) {
      best = { x, y, far };
    }
  };
  // Search every integer grid point in increasing Euclidean distance. Stop only
  // after the current radius is past the best free point found so far.
  const limit = 240;
  const candidates = [];
  for (let x = -limit; x <= limit; x += 1) {
    for (let y = -limit; y <= limit; y += 1) {
      const far = Math.hypot(x, y);
      if (far <= limit) candidates.push({ x, y, far });
    }
  }
  candidates.sort((a, b) => a.far - b.far || a.y - b.y || a.x - b.x);
  for (const point of candidates) {
    consider(Math.round(ox + point.x), Math.round(oy + point.y));
    if (best && point.far > best.far) break;
  }
  if (!best) {
    // Full farm edge fallback: deterministic scan for any free grid slot.
    for (let y = -HALF[1]; y <= HALF[1]; y += gap) {
      for (let x = -HALF[0]; x <= HALF[0]; x += gap) {
        if (!things.some((t) => Math.hypot(x - t.x, y - t.y) < gap)) return [x, y];
      }
    }
    return null;
  }
  return [best.x, best.y];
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
