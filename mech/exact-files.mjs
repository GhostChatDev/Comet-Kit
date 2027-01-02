// What an exact solid gives: a closed net for pictures, STL and GLB, a STEP file, and its true measures.

/** The same body as a Manifold solid of small triangles: at most 0.01 mm beside the true face, and never coarser than 8 degrees. */
export function netOf(M, shape) {
  const { vertices, triangles } = shape.mesh({ tolerance: 0.01, angularTolerance: 0.14 }), index = new Map(), points = [], own = [];
  for (let v = 0; v < vertices.length; v += 3) {
    const p = [0, 1, 2].map((k) => Math.round(vertices[v + k] * 1e5) / 1e5 + 0), key = p.join();
    if (!index.has(key)) { index.set(key, points.length / 3); points.push(...p); }
    own.push(index.get(key));
  }
  const tris = [];
  for (let t = 0; t < triangles.length; t += 3) { const q = [0, 1, 2].map((k) => own[triangles[t + k]]); if (new Set(q).size === 3) tris.push(...q); }
  return new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: Float32Array.from(points), triVerts: Uint32Array.from(tris) }));
}

/** The STEP text, in millimetres, with true round faces. The day it was made is left out: one recipe, one file. */
export async function stepOf(cad, shape, name, colour) {
  const text = await cad.exportSTEP([{ shape, name, color: colour }], { unit: "MM" }).text();
  return text.replace(/FILE_NAME\([\s\S]*?\);/, `FILE_NAME('${name}.step','',('Comet Kit'),(''),'Open CASCADE','Comet Kit','');`);
}

/** Opens the written text again: does it hold the same body? Some shapes come back with a face lost, and nobody would see it in the report. */
export async function stepIsWhole(cad, shape, text) {
  try {
    const back = await cad.importSTEP(new Blob([text])), is = cad.measureVolume(back), should = cad.measureVolume(shape), box = (s) => s.boundingBox.bounds.flat(), far = Math.cbrt(should) * 0.002 + 0.01;
    return Math.abs(is - should) <= should * 1e-3 && box(back).every((v, i) => Math.abs(v - box(shape)[i]) <= far);
  } catch { return false; }
}

const tidy = (v, places = 3) => Number(v.toFixed(places));
/** A round face: radius, seen from inside or outside, how far round it goes, its axis, and a key that all pieces of one tube share. */
export function tubeOf(cad, face) {
  const { uMin, uMax, vMin, vMax } = face.UVBounds;
  const tube = new (cad.getOC().BRepAdaptor_Surface)(face.wrapped, false).Cylinder(), r = tube.Radius(), line = tube.Axis(), o = line.Location(), d = line.Direction();
  const raw = [d.X(), d.Y(), d.Z()], sign = Math.sign(raw.find((v) => Math.abs(v) > 1e-6)), way = raw.map((v) => v * sign), from = [o.X(), o.Y(), o.Z()];
  const start = from.reduce((s, v, k) => s + v * way[k], 0), foot = from.map((v, i) => v - way[i] * start);
  const p = face.pointOnSurface(0.5, 0.5).toTuple(), n = face.normalAt(p).toTuple(), along = p.reduce((s, c, i) => s + (c - foot[i]) * way[i], 0);
  const inward = p.reduce((s, c, i) => s + (c - foot[i] - way[i] * along) * n[i], 0) < 0;
  const key = [tidy(r, 4), inward, ...way.map((c) => tidy(c, 4) + 0), ...foot.map((c) => tidy(c, 3) + 0)].join();
  return { r, inward, turn: uMax - uMin, way, foot, span: [vMin, vMax].map((v) => start + v * sign).sort((a, b) => a - b), key };
}

/** Size, volume and every round face of the shape itself: whole ones are holes or posts, a part of one is a rounded edge. */
export function measured(cad, shape) {
  const [low, high] = shape.boundingBox.bounds, whole = new Map();
  for (const face of shape.faces) {
    if (face.geomType !== "CYLINDRE") continue;
    const { r, inward, turn, key } = tubeOf(cad, face);
    const one = whole.get(key) ?? { r, inward, turns: [] };
    one.turns.push(turn);
    whole.set(key, one);
  }
  const count = (keep, label) => {
    const by = new Map();
    for (const c of [...whole.values()].filter(keep)) { const size = tidy(label === "r" ? c.r : 2 * c.r); by.set(size, (by.get(size) ?? 0) + 1); }
    return [...by].sort((a, b) => a[0] - b[0]).map(([size, n]) => ({ [label]: size, count: n }));
  };
  const full = (v) => Math.abs(v - 2 * Math.PI) < 1e-3, round = (c) => c.turns.some(full) || full(c.turns.reduce((s, v) => s + v, 0));
  return {
    sizeMm: high.map((v, i) => tidy(v - low[i])), volumeMm3: tidy(cad.measureVolume(shape)), faces: shape.faces.length, edges: shape.edges.length,
    holes: count((c) => round(c) && c.inward, "d"), posts: count((c) => round(c) && !c.inward, "d"), rounds: count((c) => !round(c), "r"),
  };
}
