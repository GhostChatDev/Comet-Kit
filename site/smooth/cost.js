// The guess before the start: how long a recipe takes and how much it must hold, from the sizes
// of its parts, their fineness and their number. The constants were set against real runs.
import { shapeOf } from "./shapes.js";
import { isOwnMirror } from "./middle.js";
import { weightOf } from "./limits.js";

const { min, max, sqrt, hypot, PI } = Math;
export const MOST_SECONDS = 6; // by this guess; the pictures and a busy machine come on top
export const MOST_ONE_NET = 450000; // triangles of one fine net: about 600 MB
const MOST_STAMPS = 40000;

const apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** About how large the surface of one part is. */
function areaOf(part) {
  const { shape, size, r, points } = part;
  if (shape === "ball" || shape === "lid") {
    const [a, b, c] = size.map((v) => v ** 1.6);
    return 4 * PI * ((a * b + a * c + b * c) / 3) ** (1 / 1.6) * (shape === "lid" ? 2 : 1);
  }
  if (shape === "box") return 8 * (size[0] * size[1] + size[1] * size[2] + size[2] * size[0]);
  if (shape === "ring") return 4 * PI * PI * r[0] * r[1] + 4 * PI * r[1] * r[1];
  if (shape === "limb" || shape === "cone") {
    const [r1, r2] = shape === "cone" ? [r, r * 0.08] : r;
    return PI * (r1 + r2) * apart(part.from, part.to) + 2 * PI * (r1 * r1 + r2 * r2);
  }
  if (shape === "curve") {
    const ends = part.loop ? [...points, points[0]] : points;
    const along = ends.slice(1).reduce((s, b, i) => s + PI * (r[i] + r[(i + 1) % r.length]) * apart(ends[i], b), 0);
    return 1.15 * along + 4 * PI * max(...r) ** 2;
  }
  // A sheet: its two faces and its round edge.
  const sum = [0, 0, 0];
  let round = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    round += apart(a, b);
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].forEach((v, k) => { sum[k] += v; });
  });
  return hypot(...sum) + (PI / 2) * part.thick * round;
}

const touch = (a, b, room) => [0, 1, 2].every((i) => a[i] - room <= b[i + 3] && b[i] - room <= a[i + 3]);

/** How many parts, by their weight, are looked at near a point of this list: the crowd. */
function crowd(bits) {
  const all = bits.reduce((s, b) => s + b.area, 0) || 1;
  return bits.reduce((s, a) => s + (a.area / all) * bits.reduce((n, b) => n + (touch(a.box, b.box, a.blend) ? b.weight : 0), 0), 0);
}

function bitsOf(list) {
  return list.flatMap((part) => {
    const { box, thin } = shapeOf(part);
    const bit = { box, thin, area: areaOf(part), weight: weightOf(part), blend: part.blend || part.soft || 0, cut: !!part.cut, shape: part.shape };
    return part.mirror && !isOwnMirror(part) ? [bit, { ...bit, box: [-box[3], box[1], box[2], -box[0], box[4], box[5]] }] : [bit];
  });
}

/** One entry for each melted mesh: its area, the cells it may not exceed, and its crowd. */
function meshesOf(recipe) {
  const names = [...new Set(recipe.parts.map((p) => p.mesh))];
  const own = new Map(names.map((name) => [name, bitsOf(recipe.parts.filter((p) => p.mesh === name))]));
  const set = (name) => (Object.hasOwn(recipe.meshes || {}, name) ? recipe.meshes[name] : {});
  const fullArea = (name) => own.get(name).filter((b) => !b.cut).reduce((s, b) => s + b.area, 0);
  return names.filter((name) => !set(name).swept).map((name) => {
    const bits = own.get(name), { over, thick = 0.03, sink = 0.05, fine = 1, look, pattern } = set(name);
    // Parts that lie over each other do not add up: no more than a few skins of the box round them all.
    const boxes = bits.filter((b) => !b.cut).map((b) => b.box);
    const [w, h, d] = [0, 1, 2].map((i) => max(...boxes.map((b) => b[i + 3])) - min(...boxes.map((b) => b[i])));
    let area = min(fullArea(name), 6 * (w * h + h * d + d * w));
    area += min(area, bits.filter((b) => b.cut).reduce((s, b) => s + b.area, 0));
    if (over) area = min(2 * area, 2.2 * fullArea(over));
    const narrow = look === "glow" ? 0.3 * min(...bits.map((b) => min(...[0, 1, 2].map((i) => b.box[i + 3] - b.box[i])))) : 1;
    const thin = min(over ? thick + sink : 1e9, ...bits.filter((b) => !b.cut && b.thin).map((b) => b.thin));
    const many = crowd(bits) + (over ? crowd(own.get(over)) : 0);
    return { name, area, fine, pattern, many, cap: min(thin * 0.65, narrow), thin: thin * 0.65 < 0.07 / fine, over };
  });
}

/** { seconds, worst: its mesh, net: triangles of the largest net, mesh: that mesh, stamps, pictured }. */
export function guess(recipe, triangles = 20000) {
  const meshes = meshesOf(recipe), raw = min(triangles, 37000) * 5.4;
  const at = (m, base) => min(base / m.fine, m.cap);
  const tris = (m, h) => (2.4 * m.area) / (h * h);
  let low = 0.004, high = 0.09;
  for (let i = 0; i < 30; i += 1) {
    const mid = sqrt(low * high);
    if (meshes.reduce((s, m) => s + tris(m, at(m, mid)), 0) > raw) low = mid; else high = mid;
  }
  let seconds = 0, net = 0, big, dear = 0, worst, stamps = 0, fineAll = 0;
  for (const m of meshes) {
    const rough = tris(m, min(0.07 / m.fine, m.cap)), fine = tris(m, at(m, high));
    // Each triangle costs its net and thinning, and asks the field some five times.
    const cost = (rough + fine) * (6e-6 + 0.3e-6 * (1 + m.many));
    seconds += cost;
    fineAll += fine;
    if (max(rough, fine) > net) [net, big] = [max(rough, fine), m];
    if (cost > dear) [dear, worst] = [cost, m];
    if (m.pattern?.name === "scales") stamps += m.area / (m.pattern.size ?? 0.1) ** 2;
  }
  // Each point of a fine net asks every other mesh whether it hides it.
  seconds += fineAll * meshes.length * 0.12e-6;
  // A rim walks into its shell from the front, step by step, at forty places.
  for (const part of recipe.parts.filter((p) => p.rim)) {
    const host = meshes.find((m) => m.name === part.mesh);
    const box = shapeOf(part).box;
    seconds += 40 * 45 * ((box[5] - box[2] + 0.3) / 0.012 + 20) * (2 + (host?.many ?? 0)) * 0.08e-6 * (part.mirror ? 2 : 1);
  }
  // The pictures: some 700,000 texels, each looking at the parts near it and the paints over it.
  const paints = (recipe.paint || []).length ? bitsOf(recipe.paint.map((p) => ({ ...p, blend: 0 }))) : [];
  const all = meshes.reduce((s, m) => s + m.area, 0) || 1;
  const painted = 7e5 * paints.reduce((s, p) => s + p.weight * min(1, p.area / all), 0) * 0.14e-6;
  seconds += painted + 7e5 * meshes.reduce((s, m) => s + (m.area / all) * m.many, 0) * 0.1e-6;
  return { seconds, net, big, worst, stamps, painted };
}

const remedy = (m) => (m.thin ? "make its thinnest part thicker or the mesh smaller"
  : m.fine > 1 ? "lower its 'fine' or make it smaller" : m.many > 30 ? "use fewer parts that lie over each other" : "make it smaller");

/** One sentence that says what to make smaller, or nothing. */
export function costFaults(recipe, triangles) {
  const { seconds, net, big, worst, stamps, painted } = guess(recipe, triangles);
  if (net > MOST_ONE_NET) return [`mesh '${big.name}' is too much to hold: ${remedy(big)}.`];
  if (stamps > MOST_STAMPS) return ["the scales are too many: make the pattern 'size' bigger or the mesh smaller."];
  if (seconds > MOST_SECONDS) {
    if (painted > seconds / 2) return ["the pictures are too much work: use fewer paints that lie over each other."];
    return [worst ? `mesh '${worst.name}' is too much work: ${remedy(worst)}.` : "this is too much work: use fewer paints and rims."];
  }
  return [];
}
