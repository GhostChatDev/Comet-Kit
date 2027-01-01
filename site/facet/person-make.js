// A person of a recipe, built: body, bald head, hair, clothes, things, and last the measures of the body (person-body.js).
import { begin, finish, face, arms, hands, holdArm, armTurns } from "./modern-base.js";
import { shortHair, curls, ponytail, bun, bob, sweep, cap, beard, glasses } from "./modern-hair.js";
import { reshape, BODIES } from "./person-body.js";
import { readPerson } from "./person-recipe.js";
import { HATS, BAGS, THINGS } from "./person-things.js";
import { dressTop, dressOver, dressLegs, dressShoes, dressBelt, dressScarf } from "./person-clothes.js";
import { ear, lock } from "./hero-head.js";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const MOST = 12, FIXED = /^(skin|lip|iris)/;
/** Gives a colour its name in the palette. `same` says which colours are drawn as one. */
function paints(p, same) {
  let n = 0;
  return (asked) => {
    if (!asked) return null;
    const c = rgb(same.get(asked) || asked), near = Object.entries(p.palette).find(([k, v]) => !FIXED.test(k) && far(v, c) < 1);
    if (near) return near[0];
    p.palette[`own${(n += 1)}`] = c; return `own${n}`;
  };
}
const hexOf = (c) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
/** Twelve colours at most: the two that look most alike are drawn as one, until they fit. */
function fewer(palette, say) {
  const same = new Map(), left = Object.entries(palette).filter(([k]) => !FIXED.test(k)).map(([k, c]) => ({ own: k.startsWith("own"), c, all: [hexOf(c)] })), room = MOST - (Object.keys(palette).length - left.length);
  while (left.length > room) {
    let best = null;
    for (let i = 0; i < left.length; i += 1) for (let j = i + 1; j < left.length; j += 1) { const d = far(left[i].c, left[j].c); if (left[j].own && (!best || d < best.d)) best = { d, i, j }; }
    const keep = left[best.i], [gone] = left.splice(best.j, 1); keep.all.push(...gone.all);
    for (const hex of gone.all) same.set(hex, hexOf(keep.c));
    if (best.d > 45) say(`too many colours: ${hexOf(gone.c)} is drawn as ${hexOf(keep.c)}. A low poly person has twelve at most, and skin, hair, eyes, lips, black and white are among them`);
  }
  return same;
}

/** Long hair: the swept front and heavy locks down the back. */
function long(p) {
  cap(p); sweep(p, { long: true });
  const soft = (_, r) => { const k = [0, 0, 0.15, 0.5, 0.7][r]; return k ? [["head", 1 - k], ["chest", k]] : [["head", 1]]; };
  for (const [x, w, low] of [[-0.27, 0.13, -0.42], [-0.1, 0.15, -0.62], [0.1, 0.15, -0.55], [0.27, 0.13, -0.38]]) p.put(lock(p.H, [[x * 0.6, 0.98, -0.34, w * 0.8, 0.05], [x * 1.1, 0.62, -0.54, w, 0.1], [x * 1.25, 0.16, -0.58, w, 0.11], [x * 1.3, -0.2, -0.64, w * 0.9, 0.08], [x, low, -0.6, 0.02, 0.02]], { bone: soft }));
}
const HAIRS = { none: () => {}, short: (p) => shortHair(p, "crop"), part: (p) => shortHair(p, "part"), quiff: (p) => shortHair(p, "quiff"), curls: (p) => curls(p, { high: 1.3, size: 1.02 }), ponytail: (p, tie) => ponytail(p, { tie, end: -0.3 }), bun: (p) => bun(p), bob: (p) => bob(p), long };
// Under a hat the hair lies flat on top; what hangs down stays.
const UNDER = { none: () => {}, ponytail: (p, tie) => ponytail(p, { tie, end: -0.3, hat: true }), bob: (p) => bob(p), long };
const flat = (p, make) => { const from = p.out.length, top = p.H.at[1] + 0.9 * p.H.high, mid = p.H.at; make(); for (let i = from; i < p.out.length; i += 1) p.out[i] = { ...p.out[i], points: p.out[i].points.map(([x, y, z]) => (y > mid[1] + 0.86 * p.H.high ? [mid[0] + (x - mid[0]) * 0.9, Math.min(y, top), mid[2] + (z - mid[2]) * 0.88] : [x, y, z])) }; };

/** { person, recipe, warnings } or { problem }. `person` goes to build() of hero.js like every other one. */
export function makePerson(own) {
  const read = readPerson(own);
  if (read.problem) return read;
  const r = read.person, { warnings } = read, same = new Map(), first = draw(r, same);
  const person = Object.keys(first.palette).length <= MOST ? first : draw(r, fewer(first.palette, (t) => warnings.push(t)));
  return { person: reshape(person, { body: r.body, build: r.build, tall: r.tall || BODIES[r.body].tall }), recipe: r, warnings };
}

/** The soft head's own ear is a few planes that look inwards, so only its dark outline showed: here it gets the round one, smaller. */
function softEars(p) {
  const own = (q) => q.points.length === 5 && q.faces.some((f) => f.c === "earIn"), { at, high } = p.H, mid = [0.335, 0.47, -0.02], size = 0.84;
  for (let i = p.out.length - 1; i >= 0; i -= 1) if (own(p.out[i])) p.out.splice(i, 1);
  for (const s of [1, -1]) {
    const one = ear(s), points = one.points.map((v) => v.map((c, k) => { const m = k ? mid[k] : s * mid[0]; return at[k] + (m + (c - m) * size) * high; }));
    p.put({ ...one, points, bones: points.map(() => [["head", 1]]) });
  }
}

function draw(r, same) {
  const skin = rgb(r.skin);
  const woman = BODIES[r.body].drawn === "woman", child = r.body === "child";
  const p = begin({ name: r.name, woman, tone: [skin, skin.map((v, i) => Math.round(v * [0.77, 0.7, 0.68][i]))], hair: rgb(r.hair.colour), lip: woman ? (r.lips ? rgb(r.lips) : skin.map((v, i) => Math.round(v * 0.55 + [150, 40, 50][i] * 0.45))) : undefined, colours: r.eyes ? { iris: rgb(r.eyes) } : {} });
  const paint = paints(p, same), 
    // A colour takes its place only when something is painted with it.
    pair = (it) => { const kept = {}; return it && { style: it.style, sleeves: it.sleeves, pattern: it.pattern, get first() { return (kept.a ||= paint(it.colour)); }, get second() { return (kept.b ||= paint(it.second)); } }; };
  const c = Object.fromEntries(["top", "legs", "over", "shoes", "hat", "bag", "left", "right", "scarf", "belt", "beard", "glasses"].map((k) => [k, pair(r[k])]));
  for (const [side, place] of [["l", c.left], ["r", c.right]]) if (place) holdArm(p, side, THINGS[place.style].hold);

  // Body and head. A child has the softer face on its own neck.
  const head = child ? { ...p, woman: true } : p;
  face(p, { soft: woman || child, brow: r.build === "strong" ? 1.3 : 1.1, frown: 0.35 });
  if (woman || child) softEars(p);
  const hair = r.hair.style;
  if (c.hat) flat(head, () => (UNDER[hair] || ((q) => shortHair(q, "hat")))(head, c.hat.first)); else HAIRS[hair](head, c.top.first);
  if (c.beard) beard(p, c.beard.style, c.beard.first);
  if (c.glasses) glasses(head, c.glasses.first, { round: c.glasses.style === "round" });
  if (c.hat) HATS[c.hat.style](head, c.hat);

  // Clothes from the inside out.
  const covers = ["jacket", "coat"].includes(c.over?.style);
  dressLegs(p, c.legs, c.shoes); dressShoes(p, c.shoes); dressTop(p, c.top, { covers: covers && c.over.first });
  if (c.belt) dressBelt(p, c.belt, c.over);
  if (c.over) dressOver(p, c.over);
  if (c.scarf) dressScarf(p, c.scarf);
  const sleeves = covers ? { style: "over", first: c.over.first, second: c.over.second, sleeves: "long", pattern: "plain" } : c.top;
  arms(p, sleeveRows(p, sleeves));
  hands(p, { left: c.left && !THINGS[c.left.style].open ? "fist" : "open", right: c.right && !THINGS[c.right.style].open ? "fist" : "open" });
  if (c.bag) BAGS[c.bag.style](p, c.bag);
  for (const [side, place] of [["l", c.left], ["r", c.right]]) if (place) THINGS[place.style].make(p, side, place);

  const done = finish(p);
  if (c.right) { done.hold = { ...done.hold, strike: { ...p.hold, ...blowOf(c.right.style) } }; if (!THINGS[c.right.style].swings) for (const bone of ["upperarm_r", "forearm_r"]) delete done.hold.strike[bone]; }
  return done;
}

/** A blow with the thing in the right hand: up over the shoulder and down in front (a staff or a spear: pulled back and pushed), then back to how it is held. */
export function blowOf(style) {
  const { hold, pushes, drop = 0 } = THINGS[style], rest = { forward: 0, out: 0, bend: 0, turnIn: 0, drop: 0, ...hold }, up = pushes ? { forward: -28, out: 14, bend: 92, turnIn: 0, drop } : { forward: 138, out: 14, bend: 84, turnIn: 0, drop: -12 }, hit = { forward: 58, out: 20, bend: 14, turnIn: 0, drop: pushes ? drop - 12 : drop }, keys = [[0, rest], [0.3, up], [0.36, up], [0.52, hit], [0.64, { ...hit, forward: 46 }], [1, rest]];
  const at = (t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i += 1; const [a, from] = keys[i], [b, to] = keys[i + 1], q = (t - a) / (b - a), k = i === 2 ? q * q : q * q * (3 - 2 * q); return Object.fromEntries(Object.keys(from).map((n) => [n, from[n] + (to[n] - from[n]) * k])); };
  return Object.fromEntries(["upperarm_r", "forearm_r"].map((bone) => [bone, (t) => armTurns("r", at(t))[bone]]).concat([["hand_r", (t) => { const h = (at(t).drop * Math.PI) / 360; return [Math.sin(h), 0, 0, Math.cos(h)]; }]]));
}

/** The arm's cloth: where it ends and how thick it is. */
function sleeveRows(p, { sleeves, first, second, style, pattern }) {
  const from = p.woman ? 0.02 : -0.34, root = p.woman ? 0 : -0.012, thick = { over: 0.02, sweater: 0.018, hoodie: 0.022 }[style] || 0.01, band = (i) => (pattern && pattern !== "plain" && i > 1 && i % 2 ? second : first);
  const bare = (t) => [[t, 0.001, "skin"], ...[0.48, 0.96, 1.24, 1.6].filter((v) => v > t + 0.08).map((v) => [v, 0, "skin"]), [1.97, 0, "skin"]];
  if (sleeves === "none") return [[from, root, "skin"], [0.1, 0, "skin"], ...bare(0.2)];
  const cloth = (ts, end, trim) => [...ts.map((t, i) => [t, i ? thick : root + (p.woman ? thick : 0), band(i)]), [end - 0.06, thick * 1.15, trim], [end, thick * 1.15, trim], ...bare(end + 0.01)];
  if (sleeves === "short") return cloth([from, 0.1, 0.3], 0.56, pattern === "plain" ? first : second);
  if (sleeves === "rolled") return cloth([from, 0.1, 0.35, 0.62], 0.98, first).map((row, i, all) => (row[2] !== "skin" && all[i + 2]?.[2] === "skin" ? [row[0] - 0.08, thick + 0.016, row[2]] : row[2] !== "skin" && all[i + 1]?.[2] === "skin" ? [row[0], thick + 0.014, row[2]] : row));
  return cloth([from, 0.1, 0.35, 0.62, 0.92, 1.2, 1.5], 1.86, ["over", "hoodie", "sweater"].includes(style) ? second : first);
}
