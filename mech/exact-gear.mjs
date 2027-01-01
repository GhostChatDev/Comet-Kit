// A spur gear as it is cut: the flanks are true involutes of 20 degrees, the tip and the root true arcs.
import { gearSizes } from "./shapes.mjs";

// How many curves make one flank, so that they stay within a thousandth of a millimetre of the involute. It bends hardest where it leaves the base circle.
const PIECES = { fromBase: 5, above: 2 };

/** Points and handles of one flank, from the root upwards, for a tooth whose middle is at angle 0. `side` -1 is the one before the middle, 1 the one after. */
function flank({ base, start, tip, width }, side) {
  const from = Math.sqrt(Math.max((start / base) ** 2 - 1, 0)), to = Math.sqrt((tip / base) ** 2 - 1);
  // The roll angle t gives the point; counted in t squared its speed is never nothing, also where the curve leaves the base circle.
  const at = (s) => { const t = Math.sqrt(s), a = t - width; return [base * (Math.cos(a) + t * Math.sin(a)), side * -base * (Math.sin(a) - t * Math.cos(a))]; };
  const speed = (s) => { const a = Math.sqrt(s) - width; return [base / 2 * Math.cos(a), side * -base / 2 * Math.sin(a)]; };
  const count = from < 0.1 ? PIECES.fromBase : PIECES.above, roll = (i) => (from + (to - from) * i / count) ** 2;
  return Array.from({ length: count }, (_, i) => {
    const a = roll(i), b = roll(i + 1), step = b - a, p = at(a), q = at(b), u = speed(a), v = speed(b);
    return [p, p.map((c, k) => c + u[k] * step / 3), q.map((c, k) => c - v[k] * step / 3), q];
  });
}

/** The outline of the gear as a drawing. */
export function gearDrawing(cad, teeth, module) {
  const { pitch, tip, root, base, half, inv } = gearSizes(teeth, module), start = Math.max(root, base), width = half + inv(pitch);
  if (width - inv(tip) < 1e-3) throw new Error(`with ${teeth} teeth they come to a point`);
  const up = flank({ base, start, tip, width }, -1), down = flank({ base, start, tip, width }, 1).reverse().map((c) => [...c].reverse());
  const turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], low = (width - inv(start));
  const foot = (a) => [root * Math.cos(a), root * Math.sin(a)], pen = cad.draw(foot(-low)), step = 2 * Math.PI / teeth;
  for (let k = 0; k < teeth; k += 1) {
    const a = k * step, curve = (list) => list.forEach(([, h1, h2, end]) => pen.cubicBezierCurveTo(turn(end, a), turn(h1, a), turn(h2, a)));
    if (start > root + 1e-6) pen.lineTo(turn(up[0][0], a));
    curve(up);
    pen.threePointsArcTo(turn(down[0][0], a), turn([tip, 0], a));
    curve(down);
    if (start > root + 1e-6) pen.lineTo(foot(a + low));
    if (k < teeth - 1) pen.threePointsArcTo(foot(a + step - low), foot(a + step / 2));
  }
  pen.threePointsArcTo(foot(-low), foot(-step / 2));
  return pen.close();
}
