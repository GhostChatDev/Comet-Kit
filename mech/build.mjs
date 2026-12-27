// A machine part recipe -> one solid in millimetres. Steps add or cut in the order written.
import { loadManifold } from "../cad/shapes.mjs";
import { resolvePart } from "./rules.mjs";
import { solidOf } from "./shapes.mjs";

const AXIS_TURN = { x: [0, 90, 0], y: [-90, 0, 0], z: [0, 0, 0] };

function then(solid, fn) {
  const next = fn(solid);
  solid.delete();
  return next;
}

/** Every copy of one step, placed. */
function copies(M, p) {
  let base = solidOf(M, p);
  if (p.axis !== "z") base = then(base, (s) => s.rotate(AXIS_TURN[p.axis]));
  if (p.turn) base = then(base, (s) => s.rotate(p.turn));
  base = then(base, (s) => s.translate(p.at));
  let out = [base];
  const spread = (count, move) => {
    const next = [];
    for (const s of out) for (let n = 0; n < count; n += 1) next.push(move(s, n));
    out.forEach((s) => s.delete());
    out = next;
  };
  if (p.repeat) spread(p.repeat.count, (s, n) => s.translate(p.repeat.step.map((v) => v * n)));
  if (p.grid) {
    const [nx, ny] = p.grid.count;
    spread(nx * ny, (s, n) => s.translate([p.grid.step[0] * (n % nx), p.grid.step[1] * Math.floor(n / nx), 0]));
  }
  if (p.ring) {
    const [cx, cy] = p.ring.center;
    spread(p.ring.count, (s, n) => then(then(s.translate([-cx, -cy, 0]), (t) => t.rotate([0, 0, (360 * n) / p.ring.count])), (t) => t.translate([cx, cy, 0])));
  }
  for (const axis of p.mirror) {
    const normal = axis === "x" ? [1, 0, 0] : [0, 1, 0];
    out = out.concat(out.map((s) => s.mirror(normal)));
  }
  return out;
}

/**
 * { solid, part, problems }. With problems, solid is null. The caller must delete the solid.
 */
export async function buildPart(recipe) {
  const { part, problems } = resolvePart(recipe);
  if (!part) return { solid: null, part: null, problems };
  const M = await loadManifold();
  let solid = null;
  const idle = [];
  for (const p of part.parts) {
    let made;
    try { made = copies(M, p); } catch (err) { solid?.delete(); return { solid: null, part, problems: [`part "${p.name}" can not be built: ${err.message}`] }; }
    let changed = false;
    for (const piece of made) {
      if (piece.isEmpty()) { piece.delete(); continue; }
      if (!solid) {
        if (p.cut) piece.delete();
        else { solid = piece; changed = true; }
        continue;
      }
      const before = solid.volume();
      solid = then(solid, (s) => (p.cut ? s.subtract(piece) : s.add(piece)));
      piece.delete();
      if (Math.abs(solid.volume() - before) > 1e-6) changed = true;
    }
    if (!changed) idle.push(`part "${p.name}" changes nothing: ${p.cut ? "it cuts where there is no material" : "it is wholly inside what was there already, or empty"}`);
  }
  if (!solid || solid.isEmpty()) {
    solid?.delete();
    return { solid: null, part, problems: ["nothing is left: add a solid before you cut, and do not cut all of it away"] };
  }
  return { solid, part, problems: [], idle };
}
