// The shapes only the exact maker has: loft, sweep and thread. And text, drawn with our own letters.
import { lettering } from "./letters.mjs";

/** A body from section to section, each at its own height. */
export function loftOf(cad, p, outline) {
  const [first, ...rest] = p.sections.map((s) => {
    const flat = s.d ? cad.drawCircle(s.d / 2) : s.points ? outline(cad, s.points, s.round) : s.round ? cad.drawRoundedRectangle(s.size[0], s.size[1], s.round) : cad.drawRectangle(...s.size);
    return flat.translate(s.at).sketchOnPlane("XY", s.z);
  });
  return first.loftWith(rest, { ruled: !p.smooth });
}

const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), size = (a) => Math.hypot(...a), unit = (a) => a.map((v) => v / size(a));
/** The way of a sweep: straight lines, with true arcs of radius `bend` in the corners. */
function wayOf(cad, path, bend) {
  const edges = [];
  let at = path[0];
  for (let i = 1; i < path.length; i += 1) {
    const corner = path[i], next = path[i + 1];
    if (next && bend) {
      const a = unit(sub(path[i - 1], corner)), b = unit(sub(next, corner)), half = Math.acos(Math.max(-1, Math.min(1, a.reduce((s, v, k) => s + v * b[k], 0)))) / 2;
      if (Math.PI / 2 - half > 1e-6) {
        const back = bend / Math.tan(half), from = add(corner, a, back), to = add(corner, b, back), mid = unit(add(a, b));
        if (size(sub(from, at)) > 1e-7) edges.push(cad.makeLine(at, from));
        edges.push(cad.makeThreePointArc(from, add(corner, mid, bend / Math.sin(half) - bend), to));
        at = to;
        continue;
      }
    }
    if (size(sub(corner, at)) > 1e-7) edges.push(cad.makeLine(at, corner));
    at = corner;
  }
  return cad.assembleWire(edges);
}
/** A pipe, a rod or a bar along a path. */
export function sweepOf(cad, p) {
  const along = unit(sub(p.along[1], p.along[0])), one = (flat) => {
    // A bar's width lies level; on a way that begins straight up it lies along x.
    const side = Math.hypot(along[0], along[1]) > 1e-6 ? unit([-along[1], along[0], 0]) : [1, 0, 0];
    const wire = flat.sketchOnPlane(new cad.Plane(p.along[0], side, along)).wire;
    return cad.genericSweep(wire, wayOf(cad, p.along, p.bend), { transitionMode: "right" });
  };
  const body = one(p.d ? cad.drawCircle(p.d / 2) : cad.drawRectangle(p.width, p.h));
  return p.inner ? body.cut(one(cad.drawCircle(p.inner / 2))) : body;
}

// The metric screw: 60 degree flanks, crest P/8. `deep` is how far the thread is cut, in pitches: a bolt's 0.61343, a nut's 0.54127.
const FLANK = Math.tan(Math.PI / 6);
export function threadOf(cad, p) {
  const P = p.pitch, deep = (p.cut ? 0.54127 : 0.61343) * P, top = P / 16, low = top + deep * FLANK, big = (p.d + (p.cut ? p.play : -p.play)) / 2, small = big - deep, into = 0.05 * P;
  const raw = { simplify: false };
  // The ridge runs one turn over at both ends and is cut flat; it reaches a little into the core, so that they meet cleanly.
  const at = [[small - into, 0, -P - low - into * FLANK], [big, 0, -P - top], [big, 0, -P + top], [small - into, 0, -P + low + into * FLANK]];
  const wire = cad.assembleWire(at.map((q, i) => cad.makeLine(q, at[(i + 1) % 4])));
  const ridge = cad.genericSweep(wire, cad.makeHelix(P, p.h + 2 * P, small, [0, 0, -P], [0, 0, 1]), { frenet: true }).intersect(cad.makeCylinder(big + P, p.h), raw);
  const solid = cad.makeCylinder(small, p.h).fuse(ridge, raw);
  // The volume of such a screw is known: a profile spun round its own middle. What does not fit is thrown away, never shown.
  const ring = deep * (low + top), middle = small + deep * (2 * low + 4 * top) / (3 * (2 * low + 2 * top)), want = Math.PI * small * small * p.h + ring * 2 * Math.PI * middle * p.h / P;
  if (!(Math.abs(cad.measureVolume(solid) / want - 1) < 0.001)) throw new Error("this thread did not come out right: make it shorter, or take a bigger pitch");
  return solid;
}

/** Each outline of the lettering as a solid, with its holes cut out. */
export function textOf(cad, M, p, outline) {
  return lettering(M, p).map(([outer, ...holes]) => {
    let flat = outline(cad, outer);
    for (const h of holes) flat = flat.cut(outline(cad, h));
    return flat.sketchOnPlane("XY").extrude(p.h);
  });
}
