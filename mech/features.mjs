// Every hole, post, round edge, flat face and edge of an exact part, each with a name that comes from its step and a size.
// "holes 2" is the second copy of the step "holes", "plate:top" the top of the step "plate", "plate:top + boss:round" the edge where they meet.
import { tubeOf } from "./exact-files.mjs";

export const NEAR = 1e-3;
const FULL = 2 * Math.PI, AXES = ["x", "y", "z"], SIDE = [["right", "left"], ["back", "front"], ["top", "bottom"]];
export const tidy = (v, places = 3) => Number(v.toFixed(places)) + 0;
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), sizeOf = (v) => Math.hypot(...v);
const unit = (v) => v.map((c) => c / (sizeOf(v) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const spot = (list, v) => list.map((c) => tidy(c + 0 * v)), axisName = (way) => AXES[way.findIndex((c) => Math.abs(Math.abs(c) - 1) < 1e-6)] ?? way.map((c) => tidy(c, 4));

/** The small triangles of one face, each with its middle, its outward normal and its area. */
export function trianglesOf(face) {
  const { vertices: v, trianglesIndexes: t } = face.triangulation() ?? { vertices: [], trianglesIndexes: [] }, at = (i) => [v[3 * i], v[3 * i + 1], v[3 * i + 2]], first = t.length ? Math.min(...t) : 0, out = [];
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(t[i + k] - first)), n = cross(sub(b, a), sub(c, a)), area = sizeOf(n) / 2;
    if (area > 1e-12) out.push({ a, b, c, middle: [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3), normal: unit(n), area });
  }
  if (out.length) { const big = out.reduce((m, q) => (q.area > m.area ? q : m)), n = face.normalAt(big.middle).toTuple(); if (dot(n, big.normal) < 0) out.forEach((q) => { q.normal = q.normal.map((c) => -c); }); }
  return out;
}

/** Which copy of which step has a face through this point, turned the same way? */
function ownerOf(cad, steps, type, p) {
  const here = cad.makeVertex(p);
  for (const step of steps) {
    step.boxes ||= step.solids.map((s) => ({ box: s.boundingBox.bounds, faces: null, solid: s }));
    for (const [i, one] of step.boxes.entries()) {
      const inside = ([low, high]) => p.every((v, k) => v > low[k] - NEAR && v < high[k] + NEAR);
      if (!inside(one.box)) continue;
      one.faces ||= one.solid.faces.map((face) => ({ face, type: face.geomType, box: face.boundingBox.bounds }));
      if (one.faces.some((f) => f.type === type && inside(f.box) && cad.measureDistanceBetween(here, f.face) < NEAR)) {
        const block = step.solids.length / step.sides;
        return { step, copy: (i % step.copies) + step.copies * Math.floor(i / block) };
      }
    }
  }
  return null;
}

/** What a face is called that no step drew: a fillet, a chamfer or the inside of a shell. */
function changeOf(changes, type, r) {
  const kind = type === "PLANE" ? ["chamfer", "shell"] : ["fillet", "shell", "chamfer"], fits = changes.filter((c) => kind.includes(c.shape));
  return fits.find((c) => r !== undefined && Math.abs(c.size - r) < NEAR) ?? fits[0] ?? { name: "part" };
}

/** { holes, posts, rounds, faces, edges }; each thing keeps its true faces or edge in `.true` and its own sums for measuring. */
export function featuresOf(cad, { shape, steps, changes }) {
  shape.mesh({ tolerance: 0.01, angularTolerance: 0.14 });
  // Steps of one name count on: after "holes" is split in two steps they are still holes 1 and holes 2.
  const counts = new Map();
  for (const s of steps) { s.from = counts.get(s.name) ?? 0; counts.set(s.name, s.from + s.copies * s.sides); }
  const named = ({ step, copy }) => (counts.get(step.name) > 1 ? `${step.name} ${step.from + copy + 1}` : step.name);

  const tubes = new Map(), faces = shape.faces.map((face) => {
    const type = face.geomType, triangles = trianglesOf(face), big = triangles.reduce((m, q) => (!m || q.area > m.area ? q : m), null);
    let point = big?.middle ?? face.center.toTuple();
    if (type !== "PLANE") { const [u, v] = face.uvCoordinates(point), q = new (cad.getOC().BRepAdaptor_Surface)(face.wrapped, false).Value(u, v); point = [q.X(), q.Y(), q.Z()]; }
    const tube = type === "CYLINDRE" ? tubeOf(cad, face) : null, owner = ownerOf(cad, steps, type, point), normal = big?.normal ?? face.normalAt(point).toTuple();
    const who = owner ? named(owner) : changeOf(changes, type, tube?.r).name, one = { face, type, triangles, tube, owner, who, normal, point, area: cad.measureArea(face) };
    if (tube) { const key = `${who}|${tube.key}`; tubes.set(key, [...(tubes.get(key) ?? []), one]); }
    return one;
  });

  const holes = [], posts = [], rounds = [], flip = (q) => (q.owner?.step.cut ? -1 : 1);
  for (const group of tubes.values()) {
    const { r, inward, way } = group[0].tube, turn = group.reduce((s, q) => s + q.tube.turn, 0), round = group.some((q) => Math.abs(q.tube.turn - FULL) < NEAR) || turn > FULL - NEAR;
    const span = [Math.min(...group.map((q) => q.tube.span[0])), Math.max(...group.map((q) => q.tube.span[1]))], foot = group[0].tube.foot, on = (t) => foot.map((c, i) => c + way[i] * t);
    const one = { kind: !round ? "round" : inward ? "hole" : "post", who: group[0].who, r, way, foot, span, on, true: group.map((q) => q.face), group };
    (!round ? rounds : inward ? holes : posts).push(one);
  }
  // A hole is closed at an end where its middle stands on a floor.
  const open = (h, end) => cad.measureDistanceBetween(cad.makeVertex(h.on(h.span[end])), shape) > 1e-6;
  const mains = [], rest = [];
  for (const h of holes.sort((a, b) => a.r - b.r)) {
    const main = h.group[0].owner?.step.cut && mains.find((m) => m.who === h.who && sizeOf(sub(m.foot, h.foot)) < NEAR && Math.abs(dot(m.way, h.way)) > 1 - 1e-9);
    if (main) rest.push([main, h]); else mains.push(h);
  }
  for (const h of mains) {
    const ends = [open(h, 0), open(h, 1)], owner = h.group[0].owner, top = ends[1] ? 1 : ends[0] ? 0 : 1, wider = rest.filter(([m]) => m === h).map(([, w]) => w);
    const reach = [Math.min(h.span[0], ...wider.map((w) => w.span[0])), Math.max(h.span[1], ...wider.map((w) => w.span[1]))];
    h.name = owner?.step.cut ? h.who : `${h.who} bore`;
    h.says = { name: h.name, d: tidy(2 * h.r), depth: tidy(reach[1] - reach[0]), through: ends[0] && ends[1], at: spot(h.on(reach[top]), 0), axis: axisName(h.way) };
    if (wider.length) h.says.counterbore = { d: tidy(2 * wider[0].r), depth: tidy(wider[0].span[1] - wider[0].span[0]) };
    h.true.push(...wider.flatMap((w) => w.true));
  }
  for (const p of posts) { p.name = p.who; p.says = { name: p.name, d: tidy(2 * p.r), high: tidy(p.span[1] - p.span[0]), at: spot(p.on(p.span[1]), 0), axis: axisName(p.way) }; }
  const fromChange = (q) => !q.owner;
  for (const r of rounds) { r.name = fromChange(r.group[0]) ? `${r.who} 1` : `${r.who}:round`; r.says = { name: r.name, r: tidy(r.r), long: tidy(r.span[1] - r.span[0]), axis: axisName(r.way) }; }

  for (const q of faces) {
    const n = q.normal.map((c) => c * flip(q)), axis = n.findIndex((c) => Math.abs(c) > 1 - 1e-6);
    const side = q.type === "PLANE" ? (axis < 0 ? "slope" : SIDE[axis][n[axis] > 0 ? 0 : 1]) : { CYLINDRE: "round", CONE: "cone", SPHERE: "ball", TORUS: "bend" }[q.type] ?? "curve";
    const [low, high] = q.face.boundingBox.bounds;
    q.name = fromChange(q) ? `${q.who}:face` : `${q.who}:${side}`;
    Object.assign(q, { kind: q.type === "PLANE" ? "flat" : "curved", true: [q.face], says: { name: q.name, kind: q.type === "PLANE" ? "flat" : side, area: tidy(q.area), size: high.map((v, i) => tidy(v - low[i])), ...(q.tube ? { [q.tube.turn > FULL - NEAR ? "d" : "r"]: tidy(q.tube.r * (q.tube.turn > FULL - NEAR ? 2 : 1)) } : {}) } });
  }
  // Two sizes on one step are told apart by their size: "rim (40 mm)". A number would read as its second copy.
  for (const list of [mains, posts]) for (const q of list.filter((p) => list.some((o) => o !== p && o.who === p.who && o.r !== p.r))) { q.name = `${q.name} (${q.says.d} mm)`; q.says.name = q.name; }
  single(faces); single(rounds); single(mains); single(posts);

  const sides = new Map();
  for (const q of faces) for (const e of q.face.edges) { const list = sides.get(e.hashCode) ?? []; if (!list.length) sides.set(e.hashCode, list); list.push([e, q]); }
  const edges = shape.edges.map((edge) => {
    const both = [...new Set((sides.get(edge.hashCode) ?? []).filter(([e]) => e.isSame(edge)).map(([, q]) => q.name))], round = edge.geomType === "CIRCLE";
    const name = both.join(" + ") || "edge", long = edge.length, [a, b, c] = [0, 0.25, 0.5].map((t) => edge.pointAt(t).toTuple());
    const u = sizeOf(sub(a, b)), v = sizeOf(sub(b, c)), w = sizeOf(sub(a, c)), d = round ? (u * v * w) / (2 * sizeOf(cross(sub(b, a), sub(c, a))) / 2) : 0;
    return { name, kind: "edge", true: [edge], way: edge.geomType === "LINE" ? unit(sub(c, a)) : null, says: { name, kind: edge.geomType === "LINE" ? "line" : round ? "circle" : "curve", length: tidy(long), ...(round ? { d: tidy(d) } : {}) } };
  });
  single(edges);
  const place = (q) => { const i = steps.findIndex((s) => s.name === (q.who ?? "").replace(/ \d+$/, "") || s.name === q.who); return i < 0 ? steps.length : i; };
  const order = (a, b) => place(a) - place(b) || a.name.localeCompare(b.name, "en", { numeric: true });
  return { holes: mains.sort(order), posts: posts.sort(order), rounds: rounds.sort(order), faces: faces.sort(order), edges };
}

/** Where a name comes twice, its things are counted: "plate:round 1", "plate:round 2". */
function single(list) {
  const by = new Map();
  for (const q of list) by.set(q.name, [...(by.get(q.name) ?? []), q]);
  for (const [name, all] of by) if (all.length > 1) all.forEach((q, i) => { q.name = `${name.replace(/ 1$/, "")} ${i + 1}`; q.says.name = q.name; });
}

/** The thing that goes by this name, or a thrown sentence. "hole 2" is the second hole, whatever its step is called. */
export function featureNamed(all, asked) {
  const want = String(asked ?? "").trim().toLowerCase().replace(/\s+/g, " "), lists = [all.holes, all.posts, all.rounds, all.faces, all.edges];
  for (const list of lists) { const hit = list.find((q) => q.name.toLowerCase() === want); if (hit) return hit; }
  const [, kind, nth] = /^(hole|post|round|face|edge)s? ?(\d+)?$/.exec(want) ?? [], list = kind && all[`${kind}s`];
  if (list && (nth || list.length === 1) && list[(nth ?? 1) - 1]) return list[(nth ?? 1) - 1];
  const names = lists.slice(0, 4).flat().map((q) => q.name);
  throw new Error(`there is no "${asked}" here; there are ${names.slice(0, 20).join(", ")}${names.length > 20 ? ` and ${names.length - 20} more, see inspect` : ""}`);
}
