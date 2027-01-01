// The thinnest wall: from many places on the skin straight into the material, to the skin on the other side.
import { dot, tidy } from "./features.mjs";

const MOST = 2500; // places that are asked; the answer says how many
const LEAST = 0.01, SIMPLE = ["PLANE", "CYLINDRE", "CONE", "SPHERE", "TORUS"]; // the small triangles lie up to 0.01 mm beside the true skin

/** Every small triangle of these faces, and `cast(from, way)` -> { t, hit } the first one a ray meets, or hit -1. */
export function skinOf(faces) {
  const all = faces.flatMap((face) => face.triangles.map((t) => ({ ...t, face }))), n = all.length, flat = new Float64Array(n * 9);
  all.forEach(({ a, b, c }, i) => { for (let k = 0; k < 3; k += 1) { flat[9 * i + k] = a[k]; flat[9 * i + 3 + k] = b[k] - a[k]; flat[9 * i + 6 + k] = c[k] - a[k]; } });
  const cast = (o, [dx, dy, dz]) => {
    let near = Infinity, hit = -1;
    for (let i = 0; i < n; i += 1) {
      const q = 9 * i, ux = flat[q + 3], uy = flat[q + 4], uz = flat[q + 5], vx = flat[q + 6], vy = flat[q + 7], vz = flat[q + 8];
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
      if (Math.abs(det) < 1e-12) continue;
      const tx = o[0] - flat[q], ty = o[1] - flat[q + 1], tz = o[2] - flat[q + 2], u = (tx * px + ty * py + tz * pz) / det;
      if (u < -1e-9 || u > 1 + 1e-9) continue;
      const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux, v = (dx * wx + dy * wy + dz * wz) / det;
      if (v < -1e-9 || u + v > 1 + 1e-9) continue;
      const t = (vx * wx + vy * wy + vz * wz) / det;
      if (t > LEAST && t < near) { near = t; hit = i; }
    }
    return { t: near, hit };
  };
  return { all, cast };
}
/** A splinter does not know which way it looks. */
export const splinter = ({ a, b, c, area }) => area < LEAST * Math.max(...[[a, b], [b, c], [c, a]].map(([u, v]) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])));

/** Do two faces meet in an edge? Then what lies between them runs out to nothing there: a sharp edge, not a wall. */
const meet = (a, b) => a.face.edges.some((e) => b.face.edges.some((o) => o.hashCode === e.hashCode && o.isSame(e)));

/** { mm, between: [face, face], places, sharp? }, or null. `sharp` names two faces that run together in an edge thinner than the wall. Where two whole faces stand opposite each other, the number is theirs, exact. */
export function thinnestWall(cad, faces) {
  const { all, cast } = skinOf(faces), n = all.length;
  const step = Math.max(1, Math.ceil(n / MOST)), best = new Map();
  for (let s = 0; s < n; s += step) {
    const { middle, normal, face } = all[s];
    if (splinter(all[s])) continue;
    const { t: near, hit } = cast(middle, normal.map((c) => -c));
    // Only a skin that looks the other way is the other side of a wall; the two sides of a corner are not.
    if (hit < 0 || dot(all[hit].normal, normal) > -0.5) continue;
    const key = [face.name, all[hit].face.name].sort().join("|"), old = best.get(key);
    if (!old || near < old.mm) best.set(key, { mm: near, pair: [face, all[hit].face] });
  }
  let thin = null, sharp = null, asked = 0;
  for (const { mm, pair: [a, b] } of [...best.values()].sort((x, y) => x.mm - y.mm)) {
    if (thin && (asked += 1) > 4) break;
    if (a !== b && meet(a, b)) { if (!thin) sharp ??= [a.name, b.name]; continue; }
    const whole = a === b || ![a, b].every((q) => SIMPLE.includes(q.type)) ? 0 : cad.measureDistanceBetween(a.face, b.face), own = whole > mm * 0.7 && whole < mm + 2 * LEAST ? whole : mm;
    if (!thin || own < thin.mm) thin = { mm: own, between: [a.name, b.name] };
  }
  return thin && { mm: tidy(thin.mm), between: thin.between, places: Math.ceil(n / step), ...(sharp ? { sharp } : {}) };
}
