// Edges and faces by name. "plate:top" is the rim on top of the step "plate", "plate:upright" its standing corners,
// "screws:top" the rims of those holes, "plate+boss" the line where two steps meet, "all" every edge there is.
export const SIDES = { top: [2, 1], bottom: [2, -1], left: [0, -1], right: [0, 1], front: [1, -1], back: [1, 1] };
const NEAR = 1e-3, AT = [0.13, 0.5, 0.81]; // where an edge is asked: never at a corner, which belongs to others too
const list = (names) => names.join(", ");

/** Is this point on the edges (or the faces) of a step? Only the boxes near it are measured. */
function touching(cad, step, what) {
  step.near ||= {};
  step.near[what] ||= step.solids.flatMap((s) => s[what]).map((shape) => ({ shape, box: shape.boundingBox.bounds }));
  return (p) => {
    const spot = cad.makeVertex(p);
    return step.near[what].some(({ shape, box: [low, high] }) => p.every((v, i) => v > low[i] - NEAR && v < high[i] + NEAR) && cad.measureDistanceBetween(spot, shape) < NEAR);
  };
}
const stepNamed = (steps, name) => {
  const found = steps.filter((s) => s.name === name);
  if (!found.length) throw new Error(`there is no step "${name}" before it; there are ${list([...new Set(steps.map((s) => s.name))])}`);
  return { cut: found[0].cut, solids: found.flatMap((s) => s.solids) };
};
const outermost = (items, side) => {
  const [axis, way] = SIDES[side], reach = Math.max(...items.flatMap((e) => e.at.map((p) => p[axis] * way)));
  return items.filter((e) => e.at.every((p) => p[axis] * way > reach - NEAR));
};

/** The edges of `solid` that go by these names. Throws one plain sentence. */
export function edgesNamed(cad, solid, steps, names) {
  const all = solid.edges.filter((edge) => edge.length > NEAR).map((edge) => ({ edge, at: AT.map((t) => edge.pointAt(t).toTuple()) })), picked = new Set();
  for (const name of names) {
    let found = all;
    if (name.includes("+")) {
      for (const one of name.split("+")) { const on = touching(cad, stepNamed(steps, one.trim()), "faces"); found = found.filter((e) => e.at.every(on)); }
    } else if (name !== "all") {
      const [who, side] = name.split(":").map((w) => w.trim()), step = stepNamed(steps, who), on = touching(cad, step, step.cut ? "faces" : "edges");
      if (side !== undefined && side !== "upright" && !Object.hasOwn(SIDES, side)) throw new Error(`"${name}": after the : comes ${list([...Object.keys(SIDES), "upright"])}`);
      found = found.filter((e) => e.at.every(on));
      if (side === "upright") found = found.filter(({ edge, at }) => edge.geomType === "LINE" && Math.hypot(at[0][0] - at[2][0], at[0][1] - at[2][1]) < NEAR);
      else if (side && found.length) found = outermost(found, side);
    }
    if (!found.length) throw new Error(`there is no edge "${name}"`);
    found.forEach((e) => picked.add(e.edge));
  }
  return [...picked];
}

/** The flat faces that are left open: "top" of everything, or "box:top" of one step. */
export function facesNamed(cad, solid, steps, names) {
  return names.flatMap((name) => {
    const [who, side] = name.includes(":") ? name.split(":").map((w) => w.trim()) : [null, name];
    if (!Object.hasOwn(SIDES, side)) throw new Error(`"${name}": a side is ${list(Object.keys(SIDES))}`);
    const [axis, way] = SIDES[side];
    let found = solid.faces.filter((f) => f.geomType === "PLANE").map((face) => ({ face, at: face.edges.flatMap((e) => AT.map((t) => e.pointAt(t).toTuple())) })).filter(({ at }) => at.every((p) => Math.abs(p[axis] - at[0][axis]) < NEAR));
    if (who) { const on = touching(cad, stepNamed(steps, who), "faces"); found = found.filter((f) => f.at.every(on)); }
    const reach = Math.max(...found.map(({ at }) => at[0][axis] * way));
    found = found.filter(({ at }) => at[0][axis] * way > reach - NEAR);
    if (!found.length) throw new Error(`there is no flat face "${name}"`);
    return found.map((f) => f.face);
  });
}
