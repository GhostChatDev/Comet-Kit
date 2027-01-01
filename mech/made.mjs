// Can it be made? 3D print, CNC and sheet metal, by rules of thumb that are counted on the true shape. What can not be known here is called "not checked".
import { openPart } from "./measure.mjs";
import { dot, sub, tidy } from "./features.mjs";
import { skinOf, splinter, thinnestWall } from "./wall.mjs";

const WAYS = { right: [1, 0, 0], left: [-1, 0, 0], back: [0, 1, 0], front: [0, -1, 0], top: [0, 0, 1], bottom: [0, 0, -1] }, OTHER = { right: "left", left: "right", back: "front", front: "back", top: "bottom", bottom: "top" };
const PLACES = 600, few = (names) => `${[...new Set(names)].slice(0, 4).join(", ")}${new Set(names).size > 4 ? " and more" : ""}`;
const check = (rule, ok, says) => ({ rule, ok, says }), unknown = (rule, says) => check(rule, "not checked", says);

function print({ shape, all }, wall, bed) {
  const [low, high] = shape.boundingBox.bounds, size = high.map((v, i) => tidy(v - low[i])), out = [];
  const fits = [...size].sort((a, b) => a - b).every((v, i) => v <= [...bed].sort((a, b) => a - b)[i]);
  out.push(check("size", fits, `${size.join(" x ")} mm on a printer of ${bed.join(" x ")} mm`));
  out.push(check("walls of 1.2 mm", !wall || wall.mm >= 1.2, wall ? `the thinnest is ${wall.mm} mm, between ${wall.between.join(" and ")}` : "no wall found"));
  const small = all.holes.filter((h) => h.says.d < 2).map((h) => h.name);
  out.push(check("holes of 2 mm", !small.length, small.length ? `these may close up: ${few(small)}` : "all are big enough"));
  // What hangs over more than 45 degrees, for each side it could lie on.
  const hangs = Object.fromEntries(Object.keys(WAYS).map((side) => {
    const down = WAYS[side], floor = Math.max(...[low, high].map((p) => dot(p, down)), dot([0, 1, 2].map((i) => (down[i] > 0 ? high[i] : low[i])), down));
    const faces = all.faces.map((f) => [f.name, f.triangles.filter((t) => dot(t.normal, down) > Math.SQRT1_2 + 1e-3 && floor - dot(t.middle, down) > 0.02).reduce((s, t) => s + t.area, 0)]).filter(([, area]) => area > 0.5);
    return [side, { area: faces.reduce((s, [, a]) => s + a, 0), names: faces.map(([n]) => n) }];
  }));
  const best = Object.keys(WAYS).reduce((a, b) => (hangs[b].area < hangs[a].area - 1 ? b : a), "bottom"), now = hangs.bottom;
  out.push(check("overhangs", now.area ? "with support" : true, now.area ? `${tidy(now.area, 0)} mm² need support: ${few(now.names)}${best !== "bottom" ? `; laid on its ${best} side it is ${tidy(hangs[best].area, 0)} mm²` : ""}` : "nothing hangs over more than 45 degrees"));
  out.push(unknown("strength, warping and how well it sticks", "this depends on the plastic and the printer"));
  return out;
}

/** From which of the six sides can a straight tool touch each face? */
function reach(faces) {
  const { all, cast } = skinOf(faces), step = Math.max(1, Math.ceil(all.length / PLACES)), from = new Map(faces.map((f) => [f, new Set(Object.keys(WAYS))])), seen = new Map();
  all.forEach((t, i) => { if (!splinter(t) && (i % step === 0 || !seen.has(t.face))) seen.set(t.face, [...(seen.get(t.face) ?? []), t]); });
  for (const [face, places] of seen) for (const side of [...from.get(face)]) {
    if (!places.every((t) => dot(t.normal, WAYS[side]) > -1e-3 && cast(t.middle.map((c, k) => c + t.normal[k] * 0.02), WAYS[side]).hit < 0)) from.get(face).delete(side);
  }
  return from;
}

/** Straight inner corners between two flat faces, where no side lets a tool stand on one and run along the other. */
function innerCorners(cad, faces, from) {
  const out = [], flats = faces.filter((f) => f.kind === "flat");
  flats.forEach((a, i) => flats.slice(i + 1).forEach((b) => {
    for (const e of a.face.edges) {
      if (e.geomType !== "LINE" || !b.face.edges.some((o) => o.hashCode === e.hashCode && o.isSame(e))) continue;
      const [p, q] = [0.3, 0.7].map((t) => e.pointAt(t).toTuple()), d = sub(q, p), long = Math.hypot(...d), n = b.normal, side = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]].map((c) => c / long);
      const into = [1, -1].map((s) => side.map((c) => c * s)).find((w) => cad.measureDistanceBetween(cad.makeVertex(p.map((c, k) => c + w[k] * 0.01)), b.face) < 1e-5);
      if (!into || dot(into, a.normal) < 1e-3) continue; // an outer corner
      const free = [...from.get(a)].some((s) => from.get(b).has(s) && [a, b].some((f) => dot(f.normal, WAYS[s]) > 1 - 1e-6));
      if (!free) out.push(`${a.name} + ${b.name}`);
    }
  }));
  return out;
}

function cnc({ cad, all, part }, wall) {
  const own = new Set(part.parts.filter((p) => p.shape === "thread").map((p) => p.name)), faces = all.faces.filter((f) => !own.has(f.owner?.step.name)), from = reach(all.faces), out = [], metal = !["pla", "petg", "abs", "resin"].includes(part.material), least = metal ? 0.8 : 1.5;
  const hidden = faces.filter((f) => !from.get(f).size).map((f) => f.name), setups = [];
  let left = faces.filter((f) => from.get(f).size);
  while (left.length) { const side = Object.keys(WAYS).reduce((a, b) => (left.filter((f) => from.get(f).has(b)).length > left.filter((f) => from.get(f).has(a)).length ? b : a)); setups.push(side); left = left.filter((f) => !from.get(f).has(side)); }
  out.push(check("a straight tool reaches everything", !hidden.length, hidden.length ? `not from any of the six sides: ${few(hidden)}` : `from ${setups.join(", ")}`));
  const corners = innerCorners(cad, faces, from);
  out.push(check("inner corners are round", !corners.length, corners.length ? `a turning tool leaves these round, give them a radius: ${few(corners)}` : "none is sharp"));
  const slim = all.rounds.filter((r) => r.group[0].tube.inward && (r.r < 1 || r.span[1] - r.span[0] > 8 * r.r)).map((r) => r.name);
  out.push(check("inner radius from 1 mm, and not deeper than 8 times itself", !slim.length, slim.length ? `too slim for a tool: ${few(slim)}` : "a usual tool fits"));
  const deep = all.holes.filter((h) => !own.has(h.who.replace(/ \d+$/, "")) && (h.says.d < 1 || h.says.depth > 10 * h.says.d)).map((h) => h.name);
  out.push(check("holes from 1 mm, and not deeper than 10 times their width", !deep.length, deep.length ? `hard to drill: ${few(deep)}` : "all can be drilled"));
  out.push(check(`walls of ${least} mm`, !wall || wall.mm >= least, wall ? `the thinnest is ${wall.mm} mm` : "no wall found"));
  if (own.size) out.push(unknown("threads", `${few(own)}: cut with a tap or a die`));
  out.push(unknown("holding it, tolerances and price", "ask the workshop"));
  return out;
}

function sheet({ cad, shape, all, part }) {
  const [low, high] = shape.boundingBox.bounds, size = sub(high, low), flatAlong = (axis) => all.faces.every((f) => (f.type === "PLANE"
    ? Math.abs(f.normal[axis]) < 1e-6 || (Math.abs(f.normal[axis]) > 1 - 1e-6 && Math.min(Math.abs(f.point[axis] - low[axis]), Math.abs(f.point[axis] - high[axis])) < 1e-3)
    : f.type === "CYLINDRE" ? Math.abs(f.tube.way[axis]) > 1 - 1e-6 : f.triangles.every((t) => Math.abs(t.normal[axis]) < 1e-3)));
  const axis = [0, 1, 2].filter(flatAlong).sort((a, b) => size[a] - size[b])[0];
  if (axis === undefined) return [unknown("one flat sheet", "it is not one flat sheet of even thickness; bent sheet metal is not worked out here")];
  const t = tidy(size[axis]), out = [check("one flat sheet up to 6 mm", t <= 6, `even, ${t} mm thick`)];
  const small = all.holes.filter((h) => h.says.d < t).map((h) => h.name);
  out.push(check("holes at least as wide as the sheet is thick", !small.length, small.length ? `too small to punch: ${few(small)}` : "all are wide enough"));
  const sides = all.faces.filter((f) => !(f.type === "PLANE" && Math.abs(f.normal[axis]) > 0.5)), near = [];
  for (const h of all.holes) for (const f of sides) if (!h.true.includes(f.face) && cad.measureDistanceBetween(h.true[0], f.face) < t - 1e-6) near.push(`${h.name} to ${f.name}`);
  out.push(check("holes one thickness away from every edge", !near.length, near.length ? `too near: ${few(near)}` : "all are far enough"));
  if (["pla", "petg", "abs", "resin"].includes(part.material)) out.push(unknown("material", `the recipe says ${part.material}; sheet metal is aluminium, brass or steel`));
  out.push(unknown("flatness, burrs and price", "ask the workshop"));
  return out;
}

/** how: "print", "cnc", "sheet", or nothing for all. { print: { verdict, checks }, ... }; the verdict never says more than what was checked. */
export async function canItBeMade(recipe, { how, bed = [220, 220, 250] } = {}) {
  if (how !== undefined && !["print", "cnc", "sheet"].includes(how)) return { problem: '"how" is print, cnc or sheet' };
  if (!Array.isArray(bed) || bed.length !== 3 || !bed.every((v) => v > 0)) return { problem: '"bed" is the printer\'s size, like [220, 220, 250]' };
  const made = await openPart(recipe);
  if (made.problem) return made;
  const wall = thinnestWall(made.cad, made.all.faces), run = { print: () => print(made, wall, bed), cnc: () => cnc(made, wall), sheet: () => sheet(made) }, out = {};
  for (const one of how ? [how] : Object.keys(run)) {
    const checks = run[one](), bad = checks.filter((c) => c.ok === false), sure = checks.filter((c) => c.ok !== "not checked");
    out[one] = { verdict: bad.length ? `no: ${bad.map((c) => c.rule).join("; ")}` : !sure.length ? "not checked" : checks.some((c) => c.ok === "with support") ? "yes, with support, as far as checked" : "yes, as far as checked", checks };
  }
  return out;
}
