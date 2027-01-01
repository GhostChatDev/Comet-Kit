// Numbers of an exact part, read from the shape itself and never from a picture: all of it, or between two named things.
import { buildPart } from "./build.mjs";
import { MATERIALS } from "./rules.mjs";
import { dot, featureNamed, featuresOf, sizeOf, sub, tidy } from "./features.mjs";
import { thinnestWall } from "./wall.mjs";

/** An exact part with its named things, or { problem }. Call done() when you are finished with it. */
export async function openPart(recipe, options) {
  const { solid, exact, part, problems, note } = await buildPart(recipe, options);
  if (!solid) return { problem: problems[0] };
  solid.delete();
  if (!exact) return { problem: `this can only be measured on an exact part, and it was ${note ?? "made by the old maker"}` };
  return { ...exact, part, all: featuresOf(exact.cad, exact) };
}
const MOST = 120;
const totals = ({ cad, shape, part }) => {
  const [low, high] = shape.boundingBox.bounds, volume = cad.measureVolume(shape);
  return { sizeMm: high.map((v, i) => tidy(v - low[i])), volumeMm3: tidy(volume), grams: tidy((volume / 1000) * MATERIALS[part.material], 2), material: part.material };
};

/** Every hole, post, round edge, face and edge, by name. Long lists are cut off at 120, and `left` says how many were left out. */
export async function inspectPart(recipe, { only } = {}) {
  const made = await openPart(recipe);
  if (made.problem) return made;
  const kinds = ["holes", "posts", "rounds", "faces", "edges"], out = totals(made), left = {};
  if (only !== undefined && !kinds.includes(only)) return { problem: `"only" is one of ${kinds.join(", ")}` };
  for (const kind of only ? [only] : kinds) { const list = made.all[kind].map((q) => q.says); out[kind] = list.slice(0, MOST); if (list.length > MOST) left[kind] = list.length - MOST; }
  return Object.keys(left).length ? { ...out, left } : out;
}

/** The shortest way between two things, and for holes, posts and flat faces the distances a person would draw. */
function between(cad, a, b) {
  const gap = Math.min(...a.true.flatMap((x) => b.true.map((y) => cad.measureDistanceBetween(x, y)))), out = { gap: tidy(gap) };
  const line = (q) => (q.kind === "hole" || q.kind === "post" || q.kind === "round" ? { at: q.foot, way: q.way } : null), flat = (q) => (q.kind === "flat" ? { at: q.point, way: q.normal } : null);
  const [la, lb, fa, fb] = [line(a), line(b), flat(a), flat(b)], way = (q) => q.way ?? flat(q)?.way, [wa, wb] = [way(a), way(b)];
  if (wa && wb) {
    const turn = Math.min(1, Math.abs(dot(wa, wb))), mixed = Boolean(fa) !== Boolean(fb), angle = Math.acos(turn) * (180 / Math.PI);
    out.angle = tidy(mixed ? 90 - angle : angle);
    if (la && lb && out.angle < 1e-3) { const d = sub(lb.at, la.at), t = dot(d, wa); out.centres = tidy(sizeOf(d.map((c, i) => c - wa[i] * t))); }
    if (fa && fb && out.angle < 1e-3) out.distance = tidy(Math.abs(dot(sub(fb.at, fa.at), wa)));
    if ((la && fb) || (fa && lb)) if (out.angle < 1e-3) { const [l, f] = la ? [la, fb] : [lb, fa]; out.centre = tidy(Math.abs(dot(sub(l.at, f.at), f.way))); }
  }
  return out;
}

/**
 * Without from and to: size, volume, weight, surface, middle of weight and the thinnest wall.
 * With them: gap (the shortest way), angle in degrees from 0 to 90, and where it has a meaning `centres` (axis to axis),
 * `centre` (axis to flat face) or `distance` (flat face to flat face).
 */
export async function measurePart(recipe, { from, to } = {}) {
  const made = await openPart(recipe);
  if (made.problem) return made;
  const { cad, shape, all } = made;
  try {
    if (from === undefined && to === undefined) return { ...totals(made), surfaceMm2: tidy(cad.measureArea(shape)), middle: cad.measureShapeVolumeProperties(shape).centerOfMass.map((v) => tidy(v)), wall: thinnestWall(cad, all.faces) };
    if (from === undefined || to === undefined) return { problem: 'give both "from" and "to", or neither' };
    const a = featureNamed(all, from), b = featureNamed(all, to);
    return { from: a.says, to: b.says, ...between(cad, a, b) };
  } catch (err) { return { problem: err.message }; }
}
