// A machine part recipe -> one solid in millimetres. Steps add or cut in the order written.
// The exact maker (exact-build.mjs) makes it with true round faces. The old maker here makes round things of many small flats:
// it steps in when the exact one can not, and the answer says so.
import { loadEngine, why } from "./engine.mjs";
import { exactPart } from "./exact-build.mjs";
import { netOf } from "./exact-files.mjs";
import { ONLY_EXACT } from "./rules-more.mjs";
import { loadManifold } from "../cad/shapes.mjs";
import { resolvePart } from "./rules.mjs";
import { solidOf } from "./shapes.mjs";
import { solidsOfStep } from "./import.mjs";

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

const EMPTY = "nothing is left: add a solid before you cut, and do not cut all of it away";

/** The old maker: { solid, problems, idle }. */
function flatPart(M, part) {
  let solid = null;
  const idle = [];
  for (const p of part.parts) {
    let made;
    try { made = copies(M, p); } catch (err) { solid?.delete(); return { solid: null, problems: [`part "${p.name}" can not be built: ${err.message}`] }; }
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
    return { solid: null, problems: [EMPTY] };
  }
  return { solid, problems: [], idle };
}

/** The exact maker: { solid: its net, exact: { cad, shape }, idle }. Throws a sentence when it can not. `flat` is the old maker's body, to compare with. */
async function roundPart(M, part, engine, flat) {
  const cad = await engine();
  for (const p of part.parts) if (p.shape === "import") p.solids = await solidsOfStep(cad, p.step);
  const { shape, idle, steps, changes } = exactPart(cad, part, M);
  if (!shape) throw new Error(EMPTY);
  const solid = netOf(M, shape), volume = cad.measureVolume(shape);
  const wrong = solid.status() !== "NoError" ? "its surface is not closed" : Math.abs(solid.volume() / volume - 1) > 0.01 ? "its surface and its volume do not agree" : flat && Math.abs(flat.volume() / volume - 1) > 0.02 ? "it differs from the old maker's" : "";
  if (wrong) { solid.delete(); throw new Error(wrong); }
  return { solid, exact: { cad, shape, steps, changes }, idle };
}

/**
 * { solid, exact, part, problems, idle, maker, note }. With problems, solid is null. The caller must delete the solid, a net of
 * small triangles. `exact` = { cad, shape, steps, changes } holds the true shape; the old maker has none. maker: "exact" or "flat";
 * `note` says why it was not the exact one. Ask for the old one with { maker: "flat" }.
 */
export async function buildPart(recipe, { maker = "exact", engine = loadEngine } = {}) {
  const { part, problems } = resolvePart(recipe);
  if (!part) return { solid: null, part: null, problems };
  const M = await loadManifold(), special = part.parts.find((p) => ONLY_EXACT.includes(p.shape));
  const old = special ? null : flatPart(M, part);
  if (old && !old.solid) return { solid: null, part, problems: old.problems };
  if (maker === "flat") return old ? { ...old, part, maker } : { solid: null, part, problems: [`part "${special.name}": a ${special.shape} needs the exact maker`] };
  try {
    const made = await roundPart(M, part, engine, old?.solid);
    old?.solid.delete();
    return { ...made, part, problems: [], maker: "exact" };
  } catch (err) {
    if (old) return { ...old, part, maker: "flat", note: `made by the old maker, where round faces are many small flats: ${why(err)}` };
    return { solid: null, part, problems: [err.message.startsWith("part ") || err.message === EMPTY ? err.message : `part "${special.name}": ${special.shape === "import" ? "" : `a ${special.shape} needs the exact maker, which did not work: `}${why(err)}`] };
  }
}
