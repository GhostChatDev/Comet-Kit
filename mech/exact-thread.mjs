// A metric screw thread: 60 degree flanks, crest P/8, true helical faces.
// The engine is slow and loses its way in a long helix. So a slice of a few turns is made once, its skin is copied up the screw,
// and the copies are sewn together along their shared edges. The last piece is cut off such a slice: made on its own, about one odd
// length in four came out wrong.
const FLANK = Math.tan(Math.PI / 6), SLICE = 5; // whole turns, so that each copy begins where the one below ends

/** A screw of SLICE turns between two flat ends. */
function slice(cad, { small, big, pitch: P, low, top }, turns = SLICE) {
  const into = 0.05 * P, raw = { simplify: false }; // the ridge reaches a little into the core, so that they meet cleanly
  const at = [[small - into, 0, -P - low - into * FLANK], [big, 0, -P - top], [big, 0, -P + top], [small - into, 0, -P + low + into * FLANK]];
  const wire = cad.assembleWire(at.map((q, i) => cad.makeLine(q, at[(i + 1) % 4])));
  const ridge = cad.genericSweep(wire, cad.makeHelix(P, (turns + 2) * P, small, [0, 0, -P], [0, 0, 1]), { frenet: true });
  return cad.makeCylinder(small, turns * P).fuse(ridge.intersect(cad.makeCylinder(big + P, turns * P), raw), raw);
}
// The last slice is kept: the same screw in another length, or six of them, asks for it again. Nobody may change it, only copy it.
let kept = { cad: null, key: "", slice: null };
function sliceOf(cad, form) {
  const key = Object.values(form).join();
  if (kept.cad !== cad || kept.key !== key) kept = { cad, key, slice: slice(cad, form) };
  return kept.slice;
}
const flatAt = (face, z) => face.geomType === "PLANE" && Math.abs(face.center.z - z) < 1e-6;

/** p: d, pitch, h, play, and cut for the tool that makes a nut's thread. How deep: a bolt's 0.61343 P, a nut's 0.54127 P. */
export function threadOf(cad, p) {
  const P = p.pitch, deep = (p.cut ? 0.54127 : 0.61343) * P, top = P / 16, low = top + deep * FLANK, big = (p.d + (p.cut ? p.play : -p.play)) / 2;
  const form = { small: big - deep, big, pitch: P, low, top }, turns = p.h / P, whole = Math.floor(turns / SLICE + 1e-9), rest = turns - whole * SLICE;
  const full = sliceOf(cad, form), heights = [...Array(whole).fill(SLICE), ...(rest > 1e-6 ? [rest] : [])], made = new Map([[SLICE, full]]), faces = [];
  let z = 0, solid;
  for (const [i, n] of heights.entries()) {
    if (!made.has(n)) made.set(n, full.clone().cut(cad.makeBaseBox(4 * big, 4 * big, (SLICE + 1) * P).translate(0, 0, n * P), { simplify: false }));
    for (const face of made.get(n).faces) if (!(i && flatAt(face, 0)) && !(i < heights.length - 1 && flatAt(face, n * P))) faces.push(face.clone().translate(0, 0, z));
    z += n * P;
  }
  if (heights.length === 1) solid = made.get(heights[0]).clone();
  else {
    const oc = cad.getOC(), sew = new oc.BRepBuilderAPI_Sewing(1e-4, true, true, true, false);
    for (const face of faces) sew.Add(face.wrapped);
    sew.Perform();
    solid = sew.NbFreeEdges() ? null : cad.makeSolid([cad.cast(sew.SewedShape())]);
    if (solid && !new oc.BRepCheck_Analyzer(solid.wrapped, true, false).IsValid()) solid = null;
  }
  // The volume of such a screw is known: a profile spun round its own middle. What does not fit is thrown away, never shown.
  const ring = deep * (low + top), middle = form.small + deep * (2 * low + 4 * top) / (3 * (2 * low + 2 * top)), want = Math.PI * form.small ** 2 * p.h + ring * 2 * Math.PI * middle * turns;
  if (!solid || !(Math.abs(cad.measureVolume(solid) / want - 1) < 0.001)) throw new Error("this thread did not come out right: make it shorter, or take a bigger pitch");
  return solid;
}
