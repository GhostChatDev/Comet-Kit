// The toy brick look: the block hero in shiny plastic, with a round stud on every flat top. Pure: a recipe in, a recipe out.
import { cellsOf } from "./voxels.js";

const STEP = 4, WIDE = 2.6; // one stud for each 4 by 4 cells
const NONE = /^(eye_|mouth$|orb$|tip$)/;

/** The studs for this drawn recipe: [{ name, stud, at, size, colour }], each on a top with nothing over it. */
export function studsOf(drawn) {
  const cells = new Map(cellsOf(drawn).map((c) => [`${c.x},${c.y},${c.z}`, c])), at = (x, y, z) => cells.get(`${x},${y},${z}`), out = [];
  const taken = new Set();
  for (const c of cells.values()) {
    if (NONE.test(c.name) || c.x % STEP || (c.y + 2) % STEP) continue;
    const { x, y, z, name, colour } = c, square = [0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].map((j) => [x + i, y + j]));
    if (at(x, y, z + 1)) continue;
    // The inner four cells must be one flat colour and the whole square flat, with room for the stud above it.
    if (!square.every(([a, b]) => at(a, b, z)?.name === name && !at(a, b, z + 1) && !at(a, b, z + 2))) continue;
    if (!square.every(([a, b]) => at(a, b, z).colour === colour) || taken.has(`${x},${y},${z}`)) continue;
    taken.add(`${x},${y},${z}`);
    out.push({ name, shape: "cylinder", along: "z", stud: true, at: [x + 2 - WIDE / 2, y + 2 - WIDE / 2, z + 1], size: [WIDE, WIDE, 1], colour });
  }
  return out;
}

/** Bricks have hard, hardly rounded edges and shine like plastic. */
export function bricked(drawn) {
  const hard = { ...drawn, parts: drawn.parts.map((p) => (p.round && !/^(orb|tip)$/.test(p.name) ? { ...p, round: 0.4 } : p)) };
  return { ...hard, shine: 0.22, parts: [...hard.parts, ...studsOf(hard)] };
}
