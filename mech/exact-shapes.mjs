// One resolved step -> exact solids standing on z = 0 along +z, as shapes.mjs does with small flats: round is truly round here.
import { MAX_THROUGH } from "./shapes.mjs";
import { gearDrawing } from "./exact-gear.mjs";
import { loftOf, sweepOf, textOf } from "./exact-more.mjs";
import { threadOf } from "./exact-thread.mjs";

const OVER = 0.01; // a hole begins a hair above its face, so that no skin is left
const less = (a, b) => [a[0] - b[0], a[1] - b[1]];

/** A closed outline of straight lines; with `round` its outer corners become true arcs. */
export function outline(cad, points, round = 0) {
  const p = points.filter((q, i) => Math.hypot(...less(q, points[(i + 1) % points.length])) > 1e-9), n = p.length;
  const turn = Math.sign(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % n][1] - y * p[(i + 1) % n][0], 0));
  const corners = p.map((at, i) => {
    const a = less(p[(i + n - 1) % n], at), b = less(p[(i + 1) % n], at), la = Math.hypot(...a), lb = Math.hypot(...b);
    if (!round || turn * (a[0] * b[1] - a[1] * b[0]) >= -1e-9 * la * lb) return [at];
    const half = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / la / lb))) / 2, back = round / Math.tan(half);
    if (back > Math.min(la, lb) / 2 + 1e-9) throw new Error(`round ${round} does not fit on a corner`);
    const on = (v, l) => at.map((c, k) => c + v[k] / l * back), from = on(a, la), to = on(b, lb), mid = from.map((v, k) => (v + to[k]) / 2 - at[k]);
    const far = Math.hypot(...mid), reach = round / Math.sin(half) - round;
    return [from, at.map((c, k) => c + mid[k] / far * reach), to];
  });
  const first = corners[0].at(-1), pen = cad.draw(first);
  let at = first;
  const line = (to) => { if (Math.hypot(...less(to, at)) > 1e-7) pen.lineTo(to); at = to; };
  for (const c of [...corners.slice(1), corners[0]]) {
    line(c[0]);
    if (c.length === 3) { pen.threePointsArcTo(c[2], c[1]); at = c[2]; }
  }
  return pen.close();
}
const push = (drawing, h) => drawing.sketchOnPlane("XY").extrude(h);
/** A profile of [distance from the axis, z] points spun about the z axis. */
const spin = (cad, profile) => outline(cad, profile).sketchOnPlane("XZ").revolve([0, 0, 1]);

/** The solids of one step: one, or for a text one for each letter piece. */
export function exactSolids(cad, p, M) {
  switch (p.shape) {
    case "box": {
      const [x, y, z] = p.size, round = Math.min(p.round ?? 0, Math.min(x, y) / 2 - 0.01), c = Math.min(p.chamfer ?? 0, Math.min(x, y, z) / 2 - 0.01);
      const solid = push(round > 0 ? cad.drawRoundedRectangle(x, y, round) : cad.drawRectangle(x, y), z);
      return [c > 0 ? solid.chamfer(c, (e) => e.either([(f) => f.inPlane("XY", 0), (f) => f.inPlane("XY", z)])) : solid];
    }
    case "cylinder": {
      const r = p.d / 2, c = Math.min(p.chamfer ?? 0, Math.min(p.d, p.h) / 2 - 0.01);
      return [c > 0 ? spin(cad, [[0, 0], [r - c, 0], [r, c], [r, p.h - c], [r - c, p.h], [0, p.h]]) : cad.makeCylinder(r, p.h)];
    }
    case "cone": return [spin(cad, [[0, 0], [p.d / 2, 0], ...(p.d2 > 0 ? [[p.d2 / 2, p.h]] : []), [0, p.h]])];
    case "sphere": return [cad.makeSphere(p.d / 2).translate(0, 0, p.d / 2)];
    case "tube": return [push(cad.drawCircle(p.d / 2).cut(cad.drawCircle(p.inner / 2)), p.h)];
    case "prism": return [push(outline(cad, Array.from({ length: p.sides }, (_, i) => [Math.cos(2 * Math.PI * i / p.sides) * p.d / 2, Math.sin(2 * Math.PI * i / p.sides) * p.d / 2])), p.h)];
    case "slot": {
      const r = p.width / 2, half = p.length / 2 - r;
      if (half <= 1e-6) return [cad.makeCylinder(r, p.h)];
      return [push(cad.draw([-half, -r]).lineTo([half, -r]).threePointsArcTo([half, r], [half + r, 0]).lineTo([-half, r]).threePointsArcTo([-half, -r], [-half - r, 0]).close(), p.h)];
    }
    case "extrude": return [push(outline(cad, p.points, p.round), p.h)];
    case "revolve": return [spin(cad, p.profile)];
    case "gear": {
      const wheel = push(gearDrawing(cad, p.teeth, p.module), p.h);
      return [p.bore ? wheel.cut(cad.makeCylinder(p.bore / 2, p.h)) : wheel];
    }
    case "hole": {
      const depth = p.depth ?? MAX_THROUGH;
      let tool = cad.makeCylinder(p.d / 2, depth + OVER, [0, 0, -depth]);
      if (p.counterbore) tool = tool.fuse(cad.makeCylinder(p.counterbore.d / 2, p.counterbore.depth + OVER, [0, 0, -p.counterbore.depth]));
      if (p.countersink > p.d) tool = tool.fuse(spin(cad, [[0, -p.countersink / 2], [p.countersink / 2 + OVER, OVER], [0, OVER]])); // 90 degrees
      return [tool];
    }
    case "loft": return [loftOf(cad, p, outline)];
    case "sweep": return [sweepOf(cad, p)];
    case "thread": return [threadOf(cad, p)];
    case "text": return textOf(cad, M, p, outline);
    case "import": return p.solids.map((s) => s.clone());
    default: throw new Error(`there is no shape "${p.shape}"`);
  }
}
