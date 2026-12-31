// Fewer triangles, same look: collapse the edge that changes the shape, the colours and
// the normals the least, again and again. Edge collapse never joins pieces; the checks
// below never open a hole and never turn a triangle over.
import { makeQuadrics } from './quadric.js';
import { makeLinks } from './mesh-links.js';
import { makeHeap } from './queue.js';
import { packMesh, mixSkin } from './mesh-pack.js';

// mesh: { positions, indices, normals?, colours?, weights?, joints?, ...per vertex lists }.
// keep: a list with a number for each vertex, or (x, y, z) -> number; 1 is usual, 4 keeps more.
export function simplify(mesh, { triangles = 20000, keep, colourCost = 0.6, normalCost = 0.25 } = {}) {
  const { indices: source, ...data } = mesh;
  for (const k of Object.keys(data)) data[k] = data[k].slice();
  const P = Float64Array.from(mesh.positions), N = data.normals, C = data.colours;
  const count = P.length / 3, I = joinDoubles(P, source);
  const importance = new Float32Array(count).fill(1);
  if (keep) for (let v = 0; v < count; v++) {
    importance[v] = typeof keep === 'function' ? keep(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) : keep[v];
  }
  const links = makeLinks(I, count), Q = makeQuadrics(count);
  const border = new Uint8Array(count), version = new Uint32Array(count), mark = new Int32Array(count);
  let live = I.length / 3, stamp = 0;
  const fa = [], fb = [];

  const normal = (a, b, c, out) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx;
    return Math.hypot(out[0], out[1], out[2]);
  };
  const colourStep = (a, b) => (C ? (C[a * 3] - C[b * 3]) ** 2 + (C[a * 3 + 1] - C[b * 3 + 1]) ** 2 + (C[a * 3 + 2] - C[b * 3 + 2]) ** 2 : 0);

  // Planes of the triangles, and an upright plane on every open edge so outlines stay.
  const n = [0, 0, 0];
  for (let f = 0; f < live; f++) {
    const t = [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]];
    const l = normal(t[0], t[1], t[2], n);
    if (!(l > 0)) continue;
    const x = n[0] / l, y = n[1] / l, z = n[2] / l, a = t[0] * 3;
    for (const v of t) Q.addPlane(v, x, y, z, -(x * P[a] + y * P[a + 1] + z * P[a + 2]), l / 2);
  }
  const uses = new Int32Array(count);
  for (let v = 0; v < count; v++) {
    const m = links.faces(v, fa);
    stamp++;
    for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) {
      const w = I[fa[i] * 3 + k];
      if (mark[w] !== stamp) { mark[w] = stamp; uses[w] = 0; }
      uses[w]++;
    }
    for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) {
      const w = I[fa[i] * 3 + k];
      if (w === v || uses[w] !== 1) continue;
      border[v] = 1;
      const face = normal(I[fa[i] * 3], I[fa[i] * 3 + 1], I[fa[i] * 3 + 2], n);
      const ex = P[w * 3] - P[v * 3], ey = P[w * 3 + 1] - P[v * 3 + 1], ez = P[w * 3 + 2] - P[v * 3 + 2];
      let px = ey * n[2] - ez * n[1], py = ez * n[0] - ex * n[2], pz = ex * n[1] - ey * n[0];
      const pl = Math.hypot(px, py, pz);
      if (!(pl > 0 && face > 0)) continue;
      px /= pl; py /= pl; pz /= pl;
      const d = -(px * P[v * 3] + py * P[v * 3 + 1] + pz * P[v * 3 + 2]), weight = 100 * (ex * ex + ey * ey + ez * ez);
      Q.addPlane(v, px, py, pz, d, weight);
      Q.addPlane(w, px, py, pz, d, weight);
    }
  }

  const heap = makeHeap(), edgeA = [], edgeB = [], edgeStamp = [], point = [0, 0, 0];
  const spot = [0, 0, 0];
  // Cost of making a and b into one vertex; the place for it is left in `spot`.
  const costOf = (a, b) => {
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2;
    let error = Infinity;
    if (Q.best(a, b, point) && (point[0] - (ax + bx) / 2) ** 2 + (point[1] - (ay + by) / 2) ** 2 + (point[2] - (az + bz) / 2) ** 2 <= len2) {
      error = Q.error(a, b, point[0], point[1], point[2]);
      spot[0] = point[0]; spot[1] = point[1]; spot[2] = point[2];
    } else for (let k = 0; k <= 2; k++) {
      const t = k / 2, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
      const e = Q.error(a, b, x, y, z);
      if (e < error) { error = e; spot[0] = x; spot[1] = y; spot[2] = z; }
    }
    const turn = N ? 1 - (N[a * 3] * N[b * 3] + N[a * 3 + 1] * N[b * 3 + 1] + N[a * 3 + 2] * N[b * 3 + 2]) : 0;
    const cost = error + len2 * len2 * (0.002 + colourCost * colourStep(a, b) + normalCost * Math.max(0, turn));
    return cost * Math.max(importance[a], importance[b]) ** 3;
  };
  const offer = (a, b) => {
    const id = edgeA.length;
    edgeA.push(a); edgeB.push(b); edgeStamp.push(version[a] + version[b]);
    heap.push(costOf(a, b), id);
  };

  // May a and b become one vertex at `spot` without a hole, a fin or a turned triangle?
  const old = [0, 0, 0], now = [0, 0, 0];
  const allowed = (a, b, ma, mb) => {
    let shared = 0, common = 0;
    stamp += 2;
    for (let i = 0; i < ma; i++) for (let k = 0; k < 3; k++) mark[I[fa[i] * 3 + k]] = stamp;
    mark[a] = mark[b] = 0;
    for (let i = 0; i < mb; i++) for (let k = 0; k < 3; k++) {
      const w = I[fb[i] * 3 + k];
      if (w === a) shared++;
      if (mark[w] === stamp) { mark[w] = stamp + 1; common++; }
    }
    if (shared < 1 || shared > 2 || common !== shared) return false;
    if (shared === 2 && border[a] && border[b]) return false;
    if (shared === 2 && ma <= 3 && mb <= 3) return false;
    if (shared === 1 && ma + mb - 2 < 1) return false;
    for (let side = 0; side < 2; side++) {
      const list = side ? fb : fa, m = side ? mb : ma, v = side ? b : a, other = side ? a : b;
      for (let i = 0; i < m; i++) {
        const f = list[i] * 3, x = I[f], y = I[f + 1], z = I[f + 2];
        if (x === other || y === other || z === other) continue;
        const was = normal(x, y, z, old);
        const vx = P[v * 3], vy = P[v * 3 + 1], vz = P[v * 3 + 2];
        P[v * 3] = spot[0]; P[v * 3 + 1] = spot[1]; P[v * 3 + 2] = spot[2];
        const is = normal(x, y, z, now);
        const e = (p, q) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2;
        const thin = is < 0.08 * (e(x, y) + e(y, z) + e(z, x));
        P[v * 3] = vx; P[v * 3 + 1] = vy; P[v * 3 + 2] = vz;
        if (thin || old[0] * now[0] + old[1] * now[1] + old[2] * now[2] <= 0.3 * was * is) return false;
      }
    }
    return true;
  };

  for (let f = 0; f < live; f++) for (let k = 0; k < 3; k++) {
    const a = I[f * 3 + k], b = I[f * 3 + ((k + 1) % 3)];
    if (a < b || (border[a] && border[b])) offer(a, b);
  }
  while (live > triangles && heap.size) {
    const id = heap.pop(), a = edgeA[id], b = edgeB[id];
    if (edgeStamp[id] !== version[a] + version[b]) continue;
    const ma = links.faces(a, fa), mb = links.faces(b, fb);
    if (!ma || !mb) continue;
    costOf(a, b);
    if (!allowed(a, b, ma, mb)) continue;
    const ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2];
    const along = ((spot[0] - P[a * 3]) * ex + (spot[1] - P[a * 3 + 1]) * ey + (spot[2] - P[a * 3 + 2]) * ez) / (ex * ex + ey * ey + ez * ez || 1);
    const t = Math.min(1, Math.max(0, along));
    for (let i = 0; i < mb; i++) {
      const f = fb[i] * 3;
      if (I[f] === a || I[f + 1] === a || I[f + 2] === a) { links.dead[fb[i]] = 1; live--; }
    }
    for (const list of [N, C]) if (list) for (let k = 0; k < 3; k++) list[a * 3 + k] += (list[b * 3 + k] - list[a * 3 + k]) * t;
    if (data.weights) mixSkin(data.weights, data.joints, a, b, t);
    P[a * 3] = spot[0]; P[a * 3 + 1] = spot[1]; P[a * 3 + 2] = spot[2];
    Q.merge(a, b);
    links.join(a, b);
    border[a] |= border[b];
    importance[a] = Math.max(importance[a], importance[b]);
    version[a]++; version[b] += 1000000;
    const m = links.faces(a, fa);
    stamp += 2;
    for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) {
      const w = I[fa[i] * 3 + k];
      if (w !== a && mark[w] !== stamp) { mark[w] = stamp; offer(a, w); }
    }
  }
  data.positions.set(P);
  // `reached` is false when no further edge could go without a hole or a turned triangle.
  return { ...packMesh(mesh, data, I, links.dead), reached: live <= triangles };
}

// Points at the very same place (a doubled seam) become one, or thinning would tear there.
// The first of them keeps its normal and colour.
function joinDoubles(P, source) {
  const first = new Map();
  return Uint32Array.from(source, (v) => {
    const key = `${P[v * 3]},${P[v * 3 + 1]},${P[v * 3 + 2]}`;
    if (!first.has(key)) first.set(key, v);
    return first.get(key);
  });
}
