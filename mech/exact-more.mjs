// The shapes only the exact maker has: loft and sweep. And text, drawn with our own letters. Threads: exact-thread.mjs.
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

/** Each outline of the lettering as a solid, with its holes cut out. */
export function textOf(cad, M, p, outline) {
  return lettering(M, p).map(([outer, ...holes]) => {
    let flat = outline(cad, outer);
    for (const h of holes) flat = flat.cut(outline(cad, h));
    return flat.sketchOnPlane("XY").extrude(p.h);
  });
}
