// A resolved part -> one exact solid. Steps add, cut or change what is there, in the order written.
import { exactSolids } from "./exact-shapes.mjs";
import { edgesNamed, facesNamed } from "./exact-edges.mjs";
import { why } from "./engine.mjs";

const O = [0, 0, 0], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
export const CHANGES = ["fillet", "chamfer", "shell"]; // these change the whole, they are no bodies of their own

/** Where the middle of a turned ball comes to lie: it stood on z = 0. */
function ballMiddle({ d, axis, turn }) {
  const spin = ([x, y, z], k, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return k === 0 ? [x, y * c - z * s, y * s + z * c] : k === 1 ? [x * c + z * s, y, z * c - x * s] : [x * c - y * s, x * s + y * c, z]; };
  let at = [0, 0, d / 2];
  if (axis === "x") at = spin(at, 1, 90); else if (axis === "y") at = spin(at, 0, -90);
  (turn ?? []).forEach((deg, k) => { if (deg) at = spin(at, k, deg); });
  return at;
}

/** Every copy of one step, placed: the same order of turns and moves as build.mjs. */
function placed(cad, p, M) {
  const turned = (one) => {
    let s = p.axis === "x" ? one.rotate(90, O, Y) : p.axis === "y" ? one.rotate(-90, O, X) : one;
    if (p.turn) [X, Y, Z].forEach((axis, i) => { if (p.turn[i]) s = s.rotate(p.turn[i], O, axis); });
    return s;
  };
  // A ball looks the same however it is turned, and a leaning one is lost in the STEP file: only its middle moves.
  const middle = (s) => s.boundingBox.center, ball = p.shape === "sphere" && (p.axis !== "z" || p.turn);
  let out = exactSolids(cad, p, M).map((s) => {
    if (!ball) return turned(s).translate(p.at);
    const to = ballMiddle(p), from = middle(s);
    return s.translate(to.map((v, i) => v - from[i] + p.at[i]));
  });
  const spread = (count, move) => { out = out.flatMap((s) => Array.from({ length: count }, (_, n) => move(s.clone(), n))); };
  if (p.repeat) spread(p.repeat.count, (s, n) => s.translate(p.repeat.step.map((v) => v * n)));
  if (p.grid) spread(p.grid.count[0] * p.grid.count[1], (s, n) => s.translate([p.grid.step[0] * (n % p.grid.count[0]), p.grid.step[1] * Math.floor(n / p.grid.count[0]), 0]));
  if (p.ring) spread(p.ring.count, (s, n) => s.rotate((360 * n) / p.ring.count, [...p.ring.center, 0], Z));
  for (const axis of p.mirror) out = out.concat(out.map((s) => s.clone().mirror(axis === "x" ? "YZ" : "XZ")));
  return out;
}

function change(cad, solid, p, steps) {
  const before = cad.measureVolume(solid), among = (chosen) => (find) => find.when(({ element }) => chosen.some((c) => c.isSame(element)));
  const size = p.shape === "fillet" ? p.r : p.shape === "chamfer" ? p.c : p.wall;
  const chosen = p.shape === "shell" ? facesNamed(cad, solid, steps, p.open) : edgesNamed(cad, solid, steps, p.edges);
  let next = null;
  try { next = p.shape === "shell" ? solid.shell(size, among(chosen)) : solid[p.shape](size, among(chosen)); } catch { /* said below */ }
  const after = next && !next.isNull ? cad.measureVolume(next) : NaN;
  // A hollow body is smaller, a softened one not much different: anything else is a body turned inside out.
  if (!(after > 0) || (p.shape === "shell" ? after >= before : Math.abs(after - before) < 1e-9 || after > before * 2)) throw new Error(`${p.shape} of ${size} mm does not fit there: take a smaller one`);
  return next;
}

/** { shape, idle, steps, changes } or a thrown sentence; `shape` is null when nothing is left. steps and changes say what each face comes from. */
export function exactPart(cad, part, M) {
  let solid = null;
  const idle = [], steps = [], changes = [], volume = (s) => (s && !s.isNull ? cad.measureVolume(s) : 0);
  for (const p of part.parts) {
    try {
      if (CHANGES.includes(p.shape)) {
        if (!solid) throw new Error("there is nothing yet: add a solid first");
        solid = change(cad, solid, p, steps);
        changes.push({ name: p.name, shape: p.shape, size: p.r ?? p.c ?? p.wall });
        continue;
      }
      const solids = placed(cad, p, M), before = volume(solid);
      if (!solids.every((s) => volume(s) > 0)) throw new Error("the shape is empty or crosses itself");
      for (const one of solids) {
        if (solid) solid = p.cut ? solid.cut(one) : solid.fuse(one);
        else if (!p.cut) solid = one.clone();
      }
      steps.push({ name: p.name, cut: p.cut, solids, copies: (p.repeat?.count ?? 1) * (p.grid ? p.grid.count[0] * p.grid.count[1] : 1) * (p.ring?.count ?? 1), sides: 2 ** p.mirror.length });
      if (Math.abs(volume(solid) - before) < 1e-6) idle.push(`part "${p.name}" changes nothing: ${p.cut ? "it cuts where there is no material" : "it is wholly inside what was there already, or empty"}`);
    } catch (err) { throw new Error(`part "${p.name}" can not be built: ${why(err)}`); }
  }
  return { shape: volume(solid) > 1e-9 ? solid : null, idle, steps, changes };
}
