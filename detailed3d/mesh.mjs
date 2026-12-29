// Mesh building helpers for the Detailed 3D Bust maker.
// Cross-section rings interpolated with Catmull-Rom curves, swept profiles, and clean normals/tangents.
import { sampleCurve, clamp } from "./recipes.mjs";

export function makeBuilder() {
  return { pos: [], nrm: [], uv: [], idx: [], cur: 0 };
}

/** Add one vertex and return its index. */
export function addVert(b, p, u, v, n = [0, 1, 0]) {
  const i = b.pos.length / 3;
  b.pos.push(p[0], p[1], p[2]);
  b.nrm.push(n[0], n[1], n[2]);
  b.uv.push(u, v);
  return i;
}

/** Push a triangle with outward winding. */
export function addTri(b, a, c, d) {
  b.idx.push(a, c, d);
}

/**
 * Loft a list of closed rings (each ring is an array of [x, y, z] points, equal length).
 * Generates smooth cylindrical UVs (u wraps 0..1 around, v runs 0..1 along the loft).
 */
export function loftRings(b, rings, { uScale = 1, vScale = 1, v0 = 0, capStart = false, capEnd = false } = {}) {
  const nRows = rings.length;
  const nCols = rings[0].length;
  const base = [];
  for (let r = 0; r < nRows; r += 1) {
    const v = v0 + (r / (nRows - 1 || 1)) * vScale;
    const row = [];
    for (let c = 0; c <= nCols; c += 1) {
      const p = rings[r][c % nCols];
      const u = (c / nCols) * uScale;
      row.push(addVert(b, p, u, v));
    }
    base.push(row);
  }
  for (let r = 0; r < nRows - 1; r += 1) {
    for (let c = 0; c < nCols; c += 1) {
      const a = base[r][c], c1 = base[r][c + 1], d = base[r + 1][c], e = base[r + 1][c + 1];
      addTri(b, a, c1, e);
      addTri(b, a, e, d);
    }
  }
  if (capStart) {
    const mid = rings[0].reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0])
      .map((x) => x / nCols);
    const ci = addVert(b, mid, 0.5, v0);
    for (let c = 0; c < nCols; c += 1) addTri(b, ci, base[0][c + 1], base[0][c]);
  }
  if (capEnd) {
    const last = rings[nRows - 1];
    const mid = last.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0])
      .map((x) => x / nCols);
    const ci = addVert(b, mid, 0.5, v0 + vScale);
    for (let c = 0; c < nCols; c += 1) addTri(b, ci, base[nRows - 1][c], base[nRows - 1][c + 1]);
  }
}

/** Sample a smooth loft from control rows [[t, rx, rz, cy, cz, shape], ...] with optional surface offset. */
export function buildLoftedShell({
  control,
  rows = 24,
  segs = 36,
  yMin = 0,
  yMax = 1,
  arcStart = 0,
  arcEnd = Math.PI * 2,
  closed = true,
  deform = null,
  uScale = 1,
  vScale = 1,
  v0 = 0,
  capStart = false,
  capEnd = false,
}) {
  const b = makeBuilder();
  const rings = [];
  const full = closed && Math.abs(arcEnd - arcStart - Math.PI * 2) < 1e-4;
  const cols = full ? segs : segs + 1;

  for (let r = 0; r < rows; r += 1) {
    const t = r / (rows - 1 || 1);
    const [rx, rz, cy, cz] = sampleCurve(control, t);
    const y = yMin + (yMax - yMin) * t + (cy || 0);
    const ring = [];
    for (let c = 0; c < cols; c += 1) {
      const s = c / segs;
      const a = arcStart + (arcEnd - arcStart) * s;
      // Local angle a = 0 points along +Z (front of face).
      let px = Math.sin(a) * rx;
      let pz = Math.cos(a) * rz + (cz || 0);
      let py = y;
      if (deform) {
        const out = deform(px, py, pz, a, t, s, rx, rz);
        px = out[0]; py = out[1]; pz = out[2];
      }
      ring.push([px, py, pz]);
    }
    rings.push(ring);
  }
  if (full) {
    loftRings(b, rings, { uScale, vScale, v0, capStart, capEnd });
  } else {
    const grid = [];
    for (let r = 0; r < rows; r += 1) {
      const row = [];
      for (let c = 0; c < cols; c += 1) {
        row.push(addVert(b, rings[r][c], (c / segs) * uScale, v0 + (r / (rows - 1 || 1)) * vScale));
      }
      grid.push(row);
    }
    for (let r = 0; r < rows - 1; r += 1) {
      for (let c = 0; c < cols - 1; c += 1) {
        const a = grid[r][c], c1 = grid[r][c + 1], d = grid[r + 1][c], e = grid[r + 1][c + 1];
        addTri(b, a, c1, e);
        addTri(b, a, e, d);
      }
    }
  }
  return finalizeMesh(b);
}

/** Add an extruded, thick open shell from an arc loft (gives collars & cloth rims real thickness). */
export function buildThickShell(opts, thickness, { seamUv = 0.08 } = {}) {
  const outer = buildLoftedShell({ ...opts, closed: false, capStart: false, capEnd: false });
  const inner = buildLoftedShell({
    ...opts,
    closed: false,
    capStart: false,
    capEnd: false,
    deform: (x, y, z, a, t, s, rx, rz) => {
      const base = opts.deform ? opts.deform(x, y, z, a, t, s, rx, rz) : [x, y, z];
      const len = Math.hypot(base[0], base[2]) || 1;
      return [base[0] - (base[0] / len) * thickness, base[1], base[2] - (base[2] / len) * thickness];
    },
  });
  const b = makeBuilder();
  const n = outer.pos.length / 3;
  const rows = opts.rows ?? 24;
  const cols = (opts.segs ?? 36) + 1;

  for (let i = 0; i < n; i += 1) addVert(b, [outer.pos[i * 3], outer.pos[i * 3 + 1], outer.pos[i * 3 + 2]], outer.uv[i * 2], outer.uv[i * 2 + 1]);
  for (let i = 0; i < n; i += 1) addVert(b, [inner.pos[i * 3], inner.pos[i * 3 + 1], inner.pos[i * 3 + 2]], inner.uv[i * 2], inner.uv[i * 2 + 1]);
  for (let i = 0; i < outer.idx.length; i += 3) addTri(b, outer.idx[i], outer.idx[i + 1], outer.idx[i + 2]);
  for (let i = 0; i < inner.idx.length; i += 3) addTri(b, n + inner.idx[i], n + inner.idx[i + 2], n + inner.idx[i + 1]);

  // Stitch top, bottom, left and right rims so the collar has solid thickness.
  const rim = (rA, cA, rB, cB, flip) => {
    const oA = rA * cols + cA, oB = rB * cols + cB;
    const iA = n + oA, iB = n + oB;
    if (flip) { addTri(b, oA, iB, oB); addTri(b, oA, iA, iB); }
    else { addTri(b, oA, oB, iB); addTri(b, oA, iB, iA); }
    void seamUv;
  };
  for (let c = 0; c < cols - 1; c += 1) {
    rim(0, c, 0, c + 1, true);
    rim(rows - 1, c, rows - 1, c + 1, false);
  }
  for (let r = 0; r < rows - 1; r += 1) {
    rim(r, 0, r + 1, 0, false);
    rim(r, cols - 1, r + 1, cols - 1, true);
  }
  return finalizeMesh(b);
}

/** Add a UV sphere primitive centered at (cx, cy, cz) with radii (rx, ry, rz). */
export function buildEllipsoid(cx, cy, cz, rx, ry, rz, segs = 20, rings = 14) {
  const b = makeBuilder();
  const rows = [];
  for (let r = 0; r <= rings; r += 1) {
    const v = r / rings;
    const phi = v * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const row = [];
    for (let c = 0; c <= segs; c += 1) {
      const u = c / segs;
      const th = u * Math.PI * 2;
      const x = cx + Math.sin(th) * sp * rx;
      const y = cy + cp * ry;
      const z = cz + Math.cos(th) * sp * rz;
      row.push(addVert(b, [x, y, z], u, v));
    }
    rows.push(row);
  }
  for (let r = 0; r < rings; r += 1) {
    for (let c = 0; c < segs; c += 1) {
      const a = rows[r][c], c1 = rows[r][c + 1], d = rows[r + 1][c], e = rows[r + 1][c + 1];
      if (r > 0) addTri(b, a, d, c1);
      if (r < rings - 1) addTri(b, c1, d, e);
    }
  }
  return finalizeMesh(b);
}

/** Add a swept torus/ring (used for clasps, collar piping, rivets, lantern rim). */
export function buildTube(points, radiusFn, segs = 12, { closed = false } = {}) {
  const b = makeBuilder();
  const rings = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const p = points[i];
    const prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const up = Math.abs(ty) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let nx = ty * up[2] - tz * up[1], ny = tz * up[0] - tx * up[2], nz = tx * up[1] - ty * up[0];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const rad = typeof radiusFn === "function" ? radiusFn(i / (n - 1 || 1)) : radiusFn;
    const ring = [];
    for (let s = 0; s < segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      ring.push([
        p[0] + (nx * ca + bx * sa) * rad,
        p[1] + (ny * ca + by * sa) * rad,
        p[2] + (nz * ca + bz * sa) * rad,
      ]);
    }
    rings.push(ring);
  }
  if (closed) rings.push(rings[0].map((q) => q.slice()));
  loftRings(b, rings, { capStart: !closed, capEnd: !closed });
  return finalizeMesh(b);
}

/** Merge multiple finalized meshes into one mesh (same material). */
export function mergeMeshes(list) {
  const pos = [], uv = [], idx = [];
  let offset = 0;
  for (const m of list) {
    for (let i = 0; i < m.pos.length; i += 1) pos.push(m.pos[i]);
    for (let i = 0; i < m.uv.length; i += 1) uv.push(m.uv[i]);
    for (let i = 0; i < m.idx.length; i += 1) idx.push(m.idx[i] + offset);
    offset += m.pos.length / 3;
  }
  return finalizeMesh({ pos, uv, idx, nrm: [] });
}

/** Recompute smooth vertex normals and tangents (for glTF normal maps). */
export function finalizeMesh(b) {
  const nVerts = b.pos.length / 3;
  const nrm = new Float32Array(nVerts * 3);
  const tan = new Float32Array(nVerts * 4);
  const bit = new Float32Array(nVerts * 3);
  const p = b.pos, uv = b.uv, idx = b.idx;
  const uvSign = (a, c, d) => {
    const du1 = uv[c * 2] - uv[a * 2], dv1 = uv[c * 2 + 1] - uv[a * 2 + 1];
    const du2 = uv[d * 2] - uv[a * 2], dv2 = uv[d * 2 + 1] - uv[a * 2 + 1];
    return du1 * dv2 - du2 * dv1 < 0 ? -1 : 1;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], c = idx[i + 1], d = idx[i + 2];
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const ux = p[c * 3] - ax, uy = p[c * 3 + 1] - ay, uz = p[c * 3 + 2] - az;
    const vx = p[d * 3] - ax, vy = p[d * 3 + 1] - ay, vz = p[d * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, c, d]) { nrm[v * 3] += nx; nrm[v * 3 + 1] += ny; nrm[v * 3 + 2] += nz; }

    const du1 = uv[c * 2] - uv[a * 2], dv1 = uv[c * 2 + 1] - uv[a * 2 + 1];
    const du2 = uv[d * 2] - uv[a * 2], dv2 = uv[d * 2 + 1] - uv[a * 2 + 1];
    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) > 1e-8) {
      const inv = 1 / det;
      const tx = (ux * dv2 - vx * dv1) * inv, ty = (uy * dv2 - vy * dv1) * inv, tz = (uz * dv2 - vz * dv1) * inv;
      const bx = (vx * du1 - ux * du2) * inv, by = (vy * du1 - uy * du2) * inv, bz = (vz * du1 - uz * du2) * inv;
      for (const v of [a, c, d]) {
        tan[v * 4] += tx; tan[v * 4 + 1] += ty; tan[v * 4 + 2] += tz;
        bit[v * 3] += bx; bit[v * 3 + 1] += by; bit[v * 3 + 2] += bz;
      }
    }
  }
  for (let v = 0; v < nVerts; v += 1) {
    const nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nrm[v * 3] = nx / nl; nrm[v * 3 + 1] = ny / nl; nrm[v * 3 + 2] = nz / nl;
    let tx = tan[v * 4], ty = tan[v * 4 + 1], tz = tan[v * 4 + 2];
    const dot = tx * nrm[v * 3] + ty * nrm[v * 3 + 1] + tz * nrm[v * 3 + 2];
    tx -= nrm[v * 3] * dot; ty -= nrm[v * 3 + 1] * dot; tz -= nrm[v * 3 + 2] * dot;
    const tl = Math.hypot(tx, ty, tz);
    if (tl > 1e-6) { tan[v * 4] = tx / tl; tan[v * 4 + 1] = ty / tl; tan[v * 4 + 2] = tz / tl; }
    else { tan[v * 4] = 1; tan[v * 4 + 1] = 0; tan[v * 4 + 2] = 0; }
  }
  // glTF tangent.w is the UV handedness, not a constant. Compute it per face,
  // then use the majority sign at shared vertices so mirrored UVs stay mirrored.
  const handed = new Float32Array(nVerts);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], c = idx[i + 1], d = idx[i + 2];
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const ux = p[c * 3] - ax, uy = p[c * 3 + 1] - ay, uz = p[c * 3 + 2] - az;
    const vx = p[d * 3] - ax, vy = p[d * 3 + 1] - ay, vz = p[d * 3 + 2] - az;
    const du1 = uv[c * 2] - uv[a * 2], dv1 = uv[c * 2 + 1] - uv[a * 2 + 1];
    const du2 = uv[d * 2] - uv[a * 2], dv2 = uv[d * 2 + 1] - uv[a * 2 + 1];
    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-8) continue;
    const inv = 1 / det;
    const tx = (ux * dv2 - vx * dv1) * inv, ty = (uy * dv2 - vy * dv1) * inv, tz = (uz * dv2 - vz * dv1) * inv;
    const bx = (vx * du1 - ux * du2) * inv, by = (vy * du1 - uy * du2) * inv, bz = (vz * du1 - uz * du2) * inv;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = ny * tz - nz * ty, cy = nz * tx - nx * tz, cz = nx * ty - ny * tx;
    const sign = (cx * bx + cy * by + cz * bz) < 0 ? -1 : 1;
    handed[a] += sign; handed[c] += sign; handed[d] += sign;
  }
  for (let v = 0; v < nVerts; v += 1) tan[v * 4 + 3] = handed[v] < 0 ? -1 : 1;
  return {
    pos: new Float32Array(p),
    nrm,
    uv: new Float32Array(uv.map((x) => clamp(x, -100, 100))),
    tan,
    idx: new Uint32Array(idx),
  };
}
