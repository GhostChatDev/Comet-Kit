// Pre-print checks: clear sentences for touch gaps and thin walls, plus finished size.
import { unionSolid } from "./stl.mjs";

// Ray-triangle intersection along `axis` (0=x, 1=y, 2=z) at fixed other two coords.
function rayHits(mesh, axis, u, v) {
  const [a, b] = [0, 1, 2].filter((i) => i !== axis);
  const hits = [];
  const pos = mesh.vertProperties;
  const np = mesh.numProp;
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const i0 = mesh.triVerts[t] * np, i1 = mesh.triVerts[t + 1] * np, i2 = mesh.triVerts[t + 2] * np;
    const x0 = pos[i0 + a], y0 = pos[i0 + b], z0 = pos[i0 + axis];
    const x1 = pos[i1 + a] - x0, y1 = pos[i1 + b] - y0, z1 = pos[i1 + axis] - z0;
    const x2 = pos[i2 + a] - x0, y2 = pos[i2 + b] - y0, z2 = pos[i2 + axis] - z0;
    // Solve [u, v] in triangle plane (2x2) then check barycentrics.
    const det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-12) continue;
    const du = u - x0, dv = v - y0;
    const s = (du * y2 - x2 * dv) / det;
    const r = (x1 * dv - du * y1) / det;
    if (s >= -1e-7 && r >= -1e-7 && s + r <= 1 + 1e-7) hits.push(z0 + s * z1 + r * z2);
  }
  hits.sort((x, y) => x - y);
  return hits;
}

// Minimum solid chord thickness (in recipe units) along the 3 axes at grid sample points.
export function minWallUnits(solid, samples = 9) {
  const mesh = solid.getMesh();
  const bb = solid.boundingBox();
  const span = bb.max.map((v, i) => v - bb.min[i]);
  let best = Infinity;
  for (let axis = 0; axis < 3; axis += 1) {
    const [a, b] = [0, 1, 2].filter((i) => i !== axis);
    for (let ia = 1; ia < samples; ia += 1) {
      for (let ib = 1; ib < samples; ib += 1) {
        const u = bb.min[a] + (span[a] * ia) / samples;
        const v = bb.min[b] + (span[b] * ib) / samples;
        const h = rayHits(mesh, axis, u, v);
        // Pair entry/exit crossings; chord length along this ray is wall thickness there.
        for (let k = 0; k + 1 < h.length; k += 2) {
          const thick = h[k + 1] - h[k];
          if (thick > 1e-4 && thick < best) best = thick;
        }
      }
    }
  }
  return best;
}

/**
 * Check parts before printing.
 * Returns { problems: string[], sizeText: string, sizeCm: { width, length, height } }.
 */
export function checkPrint(M, parts, { heightCm = 8, minWallMm = 1.2 } = {}) {
  const problems = [];
  const union = unionSolid(M, parts);
  const bb = union.boundingBox();
  const span = bb.max.map((v, i) => v - bb.min[i]);
  const scaleMm = (heightCm * 10) / span[2]; // mm per recipe unit
  const sizeCm = { width: +(span[0] * scaleMm / 10).toFixed(2), length: +(span[1] * scaleMm / 10).toFixed(2), height: +heightCm.toFixed(2) };

  // 1. Does every part touch at least one other part? Floating roof -> named sentence.
  const gaps = parts.map((p, i) => {
    let best = Infinity;
    parts.forEach((q, j) => {
      if (i === j) return;
      const g = p.solid.minGap(q.solid, 1000) * scaleMm;
      best = Math.min(best, g);
    });
    return best;
  });
  parts.forEach((p, i) => {
    if (parts.length > 1 && gaps[i] > 0.05) {
      const others = parts.filter((_, j) => j !== i).map((q) => q.name).join(" or ");
      problems.push(`The ${p.name} doesn't touch the ${parts.some((q, j) => j !== i && /wall/.test(q.name)) ? "walls" : others} (gap ${gaps[i].toFixed(1)} mm).`);
    }
  });
  const pieces = union.decompose();
  if (pieces.length > 1 && parts.length === 1) {
    problems.push(`The ${parts[0].name} splits into ${pieces.length} separate pieces that don't touch.`);
  }
  pieces.forEach((s) => s.delete());
  union.delete();

  // 2. Thin walls: local wall thickness under minWallMm breaks on the printer.
  parts.forEach((p) => {
    const t = minWallUnits(p.solid) * scaleMm;
    if (t < minWallMm) {
      problems.push(`This ${p.name} is only ${t.toFixed(1)} mm thick, it will break when printed (needs at least ${minWallMm} mm).`);
    }
  });

  const sizeText = `Finished size: ${sizeCm.width} x ${sizeCm.length} x ${sizeCm.height} cm (width x length x height).`;
  return { problems, sizeText, sizeCm };
}
