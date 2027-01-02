// Pre-print checks on the finished union: loose pieces, thin walls and finished size.
import { unionSolid } from "./stl.mjs";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Largest `limit` triangles by area, each with unit normal and centroid.
function sampleTriangles(mesh, limit = 600) {
  const pos = mesh.vertProperties, np = mesh.numProp, tv = mesh.triVerts;
  const out = [];
  for (let t = 0; t < tv.length; t += 3) {
    const p = [0, 1, 2].map((k) => {
      const o = tv[t + k] * np;
      return [pos[o], pos[o + 1], pos[o + 2]];
    });
    const u = p[1].map((v, i) => v - p[0][i]);
    const v = p[2].map((w, i) => w - p[0][i]);
    const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const area = 0.5 * Math.hypot(...c);
    if (area < 1e-9) continue;
    const cl = Math.hypot(...c);
    out.push({ area, n: c.map((x) => x / cl), mid: [0, 1, 2].map((i) => (p[0][i] + p[1][i] + p[2][i]) / 3) });
  }
  out.sort((a, b) => b.area - a.area);
  return out.slice(0, limit);
}

/**
 * Check the finished union before printing.
 * Returns { problems: string[], sizeText: string, sizeCm: { width, length, height } }.
 */
export function checkPrint(M, parts, { heightCm = 8, minWallMm = 1.2 } = {}) {
  const problems = [];
  const union = unionSolid(M, parts);
  const bb = union.boundingBox();
  const span = bb.max.map((v, i) => v - bb.min[i]);
  const scaleMm = (heightCm * 10) / span[2]; // mm per recipe unit
  const sizeCm = { width: +(span[0] * scaleMm / 10).toFixed(2), length: +(span[1] * scaleMm / 10).toFixed(2), height: +heightCm.toFixed(2) };

  // 1. Loose pieces: decompose the union, ignore crumbs under 0.05 cubic units.
  const pieces = union.decompose();
  const big = pieces.filter((p) => p.volume() >= 0.05);
  if (big.length > 1) {
    const rest = big.slice().sort((a, b) => b.volume() - a.volume()).slice(1);
    for (const piece of rest) {
      const names = parts.filter((pt) => {
        const hit = pt.solid.intersect(piece);
        const v = hit.volume();
        hit.delete();
        return v > 0.01;
      }).map((pt) => pt.name);
      const label = names[0] || "piece";
      const others = parts.filter((pt) => !names.includes(pt.name));
      const wallPart = others.find((pt) => /wall/i.test(pt.name));
      const target = wallPart ? "the walls" : others.slice(0, 3).map((pt) => pt.name).join(" or ") || "rest";
      const sentence = names.length
        ? `The ${label} doesn't touch the ${wallPart ? "walls" : target} (loose piece${names.length > 1 ? "s: " + names.join(", ") : ""}).`
        : `A loose piece doesn't touch ${wallPart ? target : `the ${target}`}.`;
      if (!problems.includes(sentence)) problems.push(sentence);
    }
  }
  pieces.forEach((p) => p.delete());

  // 2. Thin walls: from the middle of the 600 largest triangles shoot a ray inward.
  // Thin only when the first face hit looks back at us (dot of normals < -0.9).
  const maxProbeMm = minWallMm * 1.5;
  const maxProbe = maxProbeMm / scaleMm;
  let worstMm = Infinity;
  for (const tri of sampleTriangles(union.getMesh(), 600)) {
    const eps = Math.min(1e-3, maxProbe * 1e-2);
    const start = tri.mid.map((v, i) => v - tri.n[i] * eps);
    const end = tri.mid.map((v, i) => v - tri.n[i] * maxProbe);
    const hits = union.rayCast(start, end);
    if (!hits.length) continue;
    hits.sort((a, b) => a.distance - b.distance);
    const h = hits[0];
    const d = dot(h.normal, tri.n);
    const thickMm = (h.distance * maxProbe - eps) * scaleMm;
    if (d < -0.9 && thickMm < worstMm) worstMm = thickMm;
  }
  union.delete();
  if (worstMm < minWallMm) {
    const mm = (Math.round(worstMm * 10) / 10).toFixed(1);
    problems.push(`This wall is only ${mm} mm thick, it will break when printed (needs at least ${minWallMm} mm).`);
  }

  const sizeText = `Finished size: ${sizeCm.width} x ${sizeCm.length} x ${sizeCm.height} cm (width x length x height).`;
  return { problems, sizeText, sizeCm };
}
