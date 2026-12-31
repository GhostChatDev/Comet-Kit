// A block hero as clay. Every box becomes a soft cloud with an exact formula: 1 inside, 0 outside, a slope between.
// The clouds are added up and the skin is where the sum is one half, so boxes that touch melt into one lump
// without a seam and every corner goes round by itself. Directions: x right, y up, z front; lengths in cells.
import { handBoxes, isRobe } from "./clay-loose.mjs";
import { rigFor } from "./hero-sheet.js";

const PIECES = { root: "trunk", hips: "trunk", chest: "trunk", head: "head" };
for (const s of ["l", "r"]) Object.assign(PIECES, { [`arm_${s}`]: `arm_${s}`, [`fore_${s}`]: `arm_${s}`, [`hand_${s}`]: `hand_${s}`, [`leg_${s}`]: `leg_${s}`, [`shin_${s}`]: `leg_${s}`, [`boot_${s}`]: `leg_${s}` });
const HELD = /^(staff|orb|sword|shield|tool)$/;
const BALL = /^(orb|tip)$/; // these are rolled round
const soft = (size) => Math.min(1.5, Math.max(0.3, Math.min(...size) * 0.3)); // how round: big lumps rounder than thin ones

/** The hero in pieces that are not glued to each other: { rig, pieces: [{ name, joints, boxes, bounds }] }. */
export function piecesOf(drawn) {
  const rig = rigFor(drawn), all = new Map(), hip = rig.joints.find((j) => j.name === "leg_l").pivot[1];
  for (const p of drawn.parts) {
    const joint = rig.of[p.name]; let name = p.name === "cape" ? "cape" : HELD.test(p.name) ? `held_${joint.at(-1)}` : PIECES[joint];
    const min = [p.at[0], p.at[2], p.at[1]], size = [p.size[0], p.size[2], p.size[1]];
    const made = { part: p.name, joint, colour: p.colour, min, max: min.map((v, i) => v + size[i]), soft: BALL.test(p.name) ? Math.min(...size) * 0.3 : soft(size) };
    if (isRobe(made, hip)) { // roomier than the legs in it, or they would shine through
      name = "robe";
      for (const i of [0, 2]) { made.min[i] -= 0.8; made.max[i] += 0.8; }
    }
    if (!all.has(name)) all.set(name, []);
    all.get(name).push(made);
  }
  const pieces = [...all].map(([name, given]) => {
    const boxes = name.startsWith("hand_") ? handBoxes(given, name.at(-1)) : given;
    // A box that lies wholly in an earlier one is a patch of colour, not more clay.
    boxes.forEach((b, i) => { b.flat = boxes.slice(0, i).some((a) => b.min.every((v, k) => v >= a.min[k]) && b.max.every((v, k) => v <= a.max[k])); });
    const bounds = [0, 1].map((k) => [0, 1, 2].map((i) => (k ? Math.max(...boxes.map((b) => b.max[i])) + 2 : Math.min(...boxes.map((b) => b.min[i])) - 2)));
    return { name, boxes, clouds: boxes.filter((b) => !b.flat), bounds };
  });
  return { rig, pieces };
}

const step = (v, s) => 1 / (1 + Math.exp((-1.7 * v) / s));
/** How much clay there is at a place: one half on the skin, more inside. */
export function clay(clouds, x, y, z) {
  let sum = 0;
  for (const { min, max, soft: s } of clouds) {
    const r = 3 * s;
    if (x < min[0] - r || x > max[0] + r || y < min[1] - r || y > max[1] + r || z < min[2] - r || z > max[2] + r) continue;
    sum += (step(x - min[0], s) - step(x - max[0], s)) * (step(y - min[1], s) - step(y - max[1], s)) * (step(z - min[2], s) - step(z - max[2], s));
  }
  return sum;
}

/** The way out of the clay at a place, and how steep it is there: [x, y, z, steepness]. */
export function wayOut(clouds, x, y, z, e = 0.15) {
  const g = [clay(clouds, x - e, y, z) - clay(clouds, x + e, y, z), clay(clouds, x, y - e, z) - clay(clouds, x, y + e, z), clay(clouds, x, y, z - e) - clay(clouds, x, y, z + e)];
  const long = Math.hypot(...g) || 1e-9;
  return [g[0] / long, g[1] / long, g[2] / long, long / (2 * e)];
}

/** Which box's colour shows at this place of the skin: the last one laid there, or the nearest. */
export function boxAt(boxes, x, y, z) {
  let best = 0, near = Infinity;
  for (let i = boxes.length - 1; i >= 0; i -= 1) {
    const { min, max } = boxes[i];
    const dx = Math.max(min[0] - x, x - max[0], 0), dy = Math.max(min[1] - y, y - max[1], 0), dz = Math.max(min[2] - z, z - max[2], 0), far = dx * dx + dy * dy + dz * dz;
    if (far === 0) return i;
    if (far < near) [best, near] = [i, far];
  }
  return best;
}

const BLOCK = 3; // cells
/** The same boxes or clouds sorted by place, so that only the near ones are asked: (x, y, z) -> a short list in the same order.
 *  `reach(box)` = how far round itself a box matters; without it the list always holds the nearest box. */
export function nearBy(list, reach) {
  const kept = new Map();
  let last = NaN, lately = null; // dots side by side are mostly in one block
  return (x, y, z) => {
    const a = Math.floor(x / BLOCK), b = Math.floor(y / BLOCK), c = Math.floor(z / BLOCK), key = ((a + 512) * 1024 + b + 512) * 1024 + c + 512;
    if (key === last) return lately;
    last = key;
    lately = kept.get(key);
    if (lately) return lately;
    const far = list.map(({ min, max }) => Math.hypot(...[a, b, c].map((v, i) => Math.max(min[i] - (v + 1) * BLOCK, v * BLOCK - max[i], 0))));
    const edge = reach ? 0 : Math.min(...far) + BLOCK * 1.8;
    lately = list.filter((box, i) => far[i] <= (reach ? reach(box) : edge));
    kept.set(key, lately);
    return lately;
  };
}
/** How far a cloud reaches, for all that is asked of it at one place. */
export const cloudReach = (cloud) => (3 * cloud.soft + 0.2) * 1.8;
