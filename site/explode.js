// Where each piece of a hero goes when it is pulled apart. Pure: boxes and names in, moves out.
// Recipe coordinates: x right, y front, z up.
import { BODY } from "./part-groups.js";

const GAP = 1; // voxels between any two pieces when fully apart
const TOP = ["helm", "crest", "brim", "hat_top", "hair_top", "antenna", "tip"];
const FAMILY = {
  head: "crown", eye_l: "crown", eye_r: "crown", mouth: "crown", ...Object.fromEntries(TOP.map((n) => [n, "crown"])),
  ...Object.fromEntries(BODY.map((n) => [n, "body"])), cape: "back", hair: "back", staff: "held", orb: "held", sword: "held", shield: "held", tool: "held",
};
const familyOf = (name) => FAMILY[name]
  || (/^(arm|fore|hand)_[lr]$/.test(name) ? "arm" : /^(leg|shin|boot)_[lr]$/.test(name) ? "leg" : "front");
// A sword and a shield are in different hands, so they leave on their own.
const sideOf = (family, name) => (family === "arm" || family === "leg" ? name.slice(-1) : { sword: "r", tool: "r", shield: "l" }[name] || "");

/** The box of the named parts, from the recipe: every part fills exactly at..at+size. In the hero's own units. */
function boxOf(recipe, names) {
  const parts = recipe.parts.filter((p) => !p.cut && names.includes(p.name));
  return {
    min: [0, 1, 2].map((i) => Math.min(...parts.map((p) => p.at[i])) / (recipe.unit || 1)),
    max: [0, 1, 2].map((i) => Math.max(...parts.map((p) => p.at[i] + p.size[i])) / (recipe.unit || 1)),
  };
}

/**
 * The pieces that move on their own: [{ group, names, rest, min, max }]. A group that spans both
 * sides (Arms) or two places (cape and staff) comes apart into them; "Rest" stays whole.
 */
export function piecesOf(recipe, groups) {
  return groups.flatMap((group) => {
    const rest = group.id === "rest";
    const split = new Map();
    for (const name of group.names) {
      const family = familyOf(name), key = rest ? "rest" : `${family} ${sideOf(family, name)}`;
      split.set(key, [...(split.get(key) || []), name]);
    }
    return [...split.values()].map((names) => ({ group: group.id, names, rest, ...boxOf(recipe, names) }));
  });
}

const has = (piece, ...names) => piece.names.some((n) => names.includes(n));
function roleOf(piece) {
  if (has(piece, "head")) return "head";
  if (has(piece, ...TOP)) return "top";
  if (has(piece, "eye_l", "eye_r", "mouth")) return "face";
  return familyOf(piece.names[0]);
}

// Placing order: each piece keeps clear of the ones placed before it. Held things come last,
// so that one staff does not push one arm further out than the other.
const ORDER = ["body", "front", "leg", "arm", "back", "head", "face", "top", "held"];
const LEAST = { body: 3, front: 3, leg: 3, arm: 3, back: 3, head: 4, face: 2, top: 2, held: 3 };
const RANK = { arm: 0, leg: 0, hips: 0, chest: 1, fore: 1, shin: 1, hand: 2, boot: 2 };
const rankOf = (piece) => Math.min(...piece.names.map((n) => RANK[n.split("_")[0]] ?? 0));

/** The smallest t >= least at which `box`, moved by base + t * dir, is GAP away from all placed. */
function clearance(box, base, dir, least, placed) {
  const blocked = placed.map((other) => {
    let from = -Infinity, to = Infinity;
    for (let i = 0; i < 3; i += 1) {
      const lo = other.min[i] - GAP - (box.max[i] + base[i]), hi = other.max[i] + GAP - (box.min[i] + base[i]);
      if (!dir[i]) { if (!(lo < -1e-9 && hi > 1e-9)) return null; continue; }
      from = Math.max(from, Math.min(lo / dir[i], hi / dir[i]));
      to = Math.min(to, Math.max(lo / dir[i], hi / dir[i]));
    }
    return from < to ? [from, to] : null;
  }).filter(Boolean);
  let t = least;
  for (let hit; (hit = blocked.find(([from, to]) => t > from + 1e-9 && t < to - 1e-9));) t = hit[1];
  return t;
}

/** A chest or hips half on its own (only Detailed, or a half named in words). */
const half = (piece) => piece.names.length === 1 && /^(chest|hips)_[lr]$/.test(piece.names[0]);

/** The move [x, y, z] of each piece with everything fully apart. */
function fullMoves(pieces) {
  if (!pieces.length) return [];
  // What stays: "Rest", else the middle of the body (the body, the torso or the belt; never one half).
  const anchor = pieces.find((p) => p.rest) || pieces.find((p) => familyOf(p.names[0]) === "body" && !half(p)) || pieces[0];
  const centre = (p, i) => (p.min[i] + p.max[i]) / 2;
  const moves = new Map([[anchor, [0, 0, 0]]]);
  const shifted = (p, m) => ({ min: p.min.map((v, i) => v + m[i]), max: p.max.map((v, i) => v + m[i]) });
  const placed = [shifted(anchor, [0, 0, 0])];
  const holder = (name) => moves.get(pieces.find((p) => has(p, name))) || [0, 0, 0];

  const plan = (piece) => {
    const role = roleOf(piece);
    // Left goes left by its name: "Rest" with a staff in it does not sit in the middle.
    const side = piece.names[0].endsWith("_l") ? -1 : piece.names[0].endsWith("_r") ? 1
      : Math.sign(centre(piece, 0) - centre(anchor, 0)) || -1;
    const dir = {
      head: [0, 0, 1], top: [0, 0, 1], face: [0, 1, 0], back: [0, -1, 0], body: [0, 1, 0], front: [0, 1, 0],
      arm: [side, 0, 0], held: [side, 0, 0], leg: [side * 0.5, 0, -1],
    }[role];
    // Halves of the body part sideways; the chest goes up too, clear of the hips.
    if (half(piece)) return { role, dir: piece.names[0].startsWith("chest") ? [side * 0.5, 0, 1] : [side, 0, 0], base: [0, 0, 0] };
    // Eyes and hats leave from where the head went, the orb from where the staff went.
    if (role === "face" || role === "top") return { role, dir, base: holder("head") };
    if (piece.names.join() === "orb") return { role, dir: [0, 0, 1], base: holder("staff") };
    return { role, dir, base: [0, 0, 0] };
  };

  const mirrorOf = (piece) => piece.names.map((n) => n.replace(/_l$/, "_r")).join();
  const waiting = pieces.filter((p) => p !== anchor)
    .sort((a, b) => ORDER.indexOf(roleOf(a)) - ORDER.indexOf(roleOf(b)) || rankOf(a) - rankOf(b));
  for (const piece of waiting) {
    if (moves.has(piece)) continue;
    // A left and a right piece go equally far.
    const pair = [piece, ...waiting.filter((q) => q !== piece && !moves.has(q)
      && (q.names.join() === mirrorOf(piece) || mirrorOf(q) === piece.names.join()))];
    const plans = pair.map(plan);
    const t = Math.max(...pair.map((p, i) => clearance(p, plans[i].base, plans[i].dir, LEAST[plans[i].role], placed)));
    pair.forEach((p, i) => {
      const move = plans[i].base.map((v, axis) => v + t * plans[i].dir[axis]);
      moves.set(p, move);
      placed.push(shifted(p, move));
    });
  }
  // Nothing goes below the ground: the whole model rises instead.
  const lift = Math.max(0, ...pieces.map((p) => -(p.min[2] + moves.get(p)[2])));
  return pieces.map((p) => { const [x, y, z] = moves.get(p); return [x, y, z + lift]; });
}

/** Each piece's move at `amount` from 0 (together) to 1 (apart), in the order of `pieces`. */
export function explodeOffsets(pieces, amount) {
  const a = Math.min(1, Math.max(0, Number(amount) || 0));
  return fullMoves(pieces).map((move) => move.map((v) => v * a + 0)); // + 0: never -0
}
