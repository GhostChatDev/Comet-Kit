// Recipe -> ordered list of named parts with colour and non-overlapping Manifold solids.
// Later parts take their space from earlier ones; `cut` only takes space away.
// `noise` and `seed` change sprite pixels only, so they are ignored here.
import { partSolid } from "./shapes.mjs";

function chain(m, fn) {
  const next = fn(m);
  m.delete();
  return next;
}

function spinAbout(m, axis, pivot, degrees) {
  if (!degrees || degrees % 360 === 0) return m;
  const rot = [0, 0, 0];
  rot[{ x: 0, y: 1, z: 2 }[axis]] = degrees;
  m = chain(m, (s) => s.translate(pivot.map((p) => -p)));
  m = chain(m, (s) => s.rotate(rot));
  return chain(m, (s) => s.translate(pivot));
}

function mirrorGrid(m, grid, flipX, flipY) {
  if (flipX) {
    m = chain(m, (s) => s.mirror([1, 0, 0]));
    m = chain(m, (s) => s.translate([grid[0], 0, 0]));
  }
  if (flipY) {
    m = chain(m, (s) => s.mirror([0, 1, 0]));
    m = chain(m, (s) => s.translate([0, grid[1], 0]));
  }
  return m;
}

function* copies(part) {
  const mirror = part.mirror || "";
  const count = part.repeat?.count || 1;
  for (const flipX of mirror.includes("x") ? [false, true] : [false]) {
    for (const flipY of mirror.includes("y") ? [false, true] : [false]) {
      for (let n = 0; n < count; n += 1) yield { flipX, flipY, n };
    }
  }
}

function placedCopies(M, part, grid, pose) {
  const rep = part.repeat || {};
  const turn = part.turn || {};
  const degrees = (turn.from || 0) + pose * ((turn.to ?? turn.from ?? 0) - (turn.from || 0));
  const out = [];
  for (const c of copies(part)) {
    let m = partSolid(M, part);
    const move = (rep.step || [0, 0, 0]).map((s) => s * c.n);
    if (move.some((v) => v !== 0)) m = chain(m, (s) => s.translate(move));
    m = spinAbout(m, rep.axis || "z", rep.pivot || [0, 0, 0], (rep.turn || 0) * c.n);
    m = mirrorGrid(m, grid, c.flipX, c.flipY);
    m = spinAbout(m, turn.axis || "z", turn.pivot || [0, 0, 0], degrees);
    out.push(m);
  }
  return out;
}

function unionAll(solids) {
  if (!solids.length) return null;
  let acc = solids[0];
  for (let i = 1; i < solids.length; i += 1) {
    const next = acc.add(solids[i]);
    if (i > 1) acc.delete();
    solids[i].delete();
    acc = next;
  }
  return acc;
}

/**
 * Build parts for one state (default: parts with no "in", or listed in state).
 * Returns [{ name, colour, solid }] in recipe order. Cut parts are not returned.
 * `whole: true` keeps every part's full shape (to show or save parts apart); cuts still cut.
 * Caller owns every .solid and must call .delete() when done.
 */
export function buildParts(M, recipe, { state, pose = 0, whole = false } = {}) {
  if (state === undefined) state = recipe.states?.length ? recipe.states[0] : null;
  const grid = recipe.size;
  const kept = [];

  for (const part of recipe.parts || []) {
    if (state !== null && !(part.in || [state]).includes(state)) continue;
    const own = unionAll(placedCopies(M, part, grid, pose));
    if (part.cut) {
      for (const item of kept) {
        const next = item.solid.subtract(own);
        item.solid.delete();
        item.solid = next;
      }
      own.delete();
      continue;
    }
    // A later part takes its space away from every earlier part.
    for (const item of whole ? [] : kept) {
      const next = item.solid.subtract(own);
      item.solid.delete();
      item.solid = next;
    }
    kept.push({ name: part.name, colour: part.colour, solid: own });
  }
  return kept;
}
