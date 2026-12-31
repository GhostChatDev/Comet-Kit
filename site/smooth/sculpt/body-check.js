// Numbers about a net: face angles, odd corners, open edges, distance from the true form,
// and how elbows and knees hold up when bent.
const { acos, min, max, abs, PI, sin, cos, hypot } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const at = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
const rank = (list, q) => list[min(list.length - 1, Math.floor(q * list.length))] ?? 0;

export function edgesOf(faces) {
  const edges = new Map();
  for (const f of faces) {
    f.forEach((a, k) => {
      const b = f[(k + 1) % f.length], key = a < b ? `${a},${b}` : `${b},${a}`;
      if (!edges.has(key)) edges.set(key, { a, b, faces: 0, same: 0 });
      const e = edges.get(key);
      e.faces += 1;
      e.same += a < b ? 1 : -1;
    });
  }
  return [...edges.values()];
}

/** `faces` are lists of corners; `distance` the true form. */
export function measureNet({ positions: P, quads: faces, free = [] }, distance) {
  const low = [], high = [], off = [];
  let quads = 0;
  const valence = new Array(P.length / 3).fill(0);
  const edges = edgesOf(faces), rim = new Set();
  for (const e of edges) { valence[e.a] += 1; valence[e.b] += 1; if (e.faces === 1) { rim.add(e.a); rim.add(e.b); } }
  for (const f of faces) {
    if (f.length === 4) quads += 1;
    const angles = f.map((v, k) => {
      const a = sub(at(P, f[(k + f.length - 1) % f.length]), at(P, v)), b = sub(at(P, f[(k + 1) % f.length]), at(P, v));
      return (acos(max(-1, min(1, dot(a, b) / (hypot(...a) * hypot(...b) || 1)))) * 180) / PI;
    });
    low.push(min(...angles));
    high.push(max(...angles));
    if (f.some((v) => free[v])) continue;
    // The middle of the face and the middle of each edge: where a net strays most.
    const c = f.reduce((s, v) => s.map((x, i) => x + P[v * 3 + i] / f.length), [0, 0, 0]);
    off.push(abs(distance(...c)));
    f.forEach((v, k) => { const w = f[(k + 1) % f.length]; off.push(abs(distance(...at(P, v).map((x, i) => (x + P[w * 3 + i]) / 2)))); });
  }
  low.sort((a, b) => a - b); high.sort((a, b) => b - a); off.sort((a, b) => a - b);
  const inner = valence.filter((v, i) => v && !rim.has(i));
  return {
    faces: faces.length, quadShare: quads / faces.length, triangles: faces.reduce((s, f) => s + f.length - 2, 0),
    corners: valence.filter(Boolean).length, irregular: inner.filter((v) => v !== 4).length,
    openEdges: edges.filter((e) => e.faces === 1).length, badEdges: edges.filter((e) => e.faces > 2 || (e.faces === 2 && e.same !== 0)).length,
    minAngle: low[0], minAngle1: rank(low, 0.01), maxAngle: high[0], maxAngle99: rank(high, 0.01),
    offMean: off.reduce((s, v) => s + v, 0) / off.length, off99: rank(off, 0.99), offMax: off[off.length - 1],
  };
}

/** Turns `bone` and all below it by `degrees` about a line through `pivot`, blending by weights. */
export function bend({ positions: P, weights }, below, pivot, axis, degrees) {
  const out = Float32Array.from(P), a = (degrees * PI) / 180, l = hypot(...axis), k = axis.map((v) => v / l);
  for (let v = 0; v < weights.length; v += 1) {
    const share = weights[v].reduce((s, [bone, w]) => s + (below.includes(bone) ? w : 0), 0);
    if (!share) continue;
    const q = sub(at(P, v), pivot), d = dot(k, q);
    const x = [k[1] * q[2] - k[2] * q[1], k[2] * q[0] - k[0] * q[2], k[0] * q[1] - k[1] * q[0]];
    for (let i = 0; i < 3; i += 1) {
      const turned = q[i] * cos(a) + x[i] * sin(a) + k[i] * d * (1 - cos(a));
      out[v * 3 + i] = pivot[i] + q[i] * (1 - share) + turned * share;
    }
  }
  return out;
}

/** After a bend at `pivot`: how thick the joint still is, and how far edges stretch and shrink.
 *  `down` and `bent` are the limb's direction past the joint before and after. */
export function jointHealth(mesh, after, pivot, up, down, bent, radius) {
  const P = mesh.positions;
  const toLine = (p, a, b) => {
    const q = sub(p, pivot);
    return min(...[a, b].map((d) => { const t = max(0, dot(q, d)); return hypot(...q.map((x, i) => x - d[i] * t)); }));
  };
  const keep = [];
  let stretch = 1, squash = 1;
  const near = (i) => hypot(...sub(at(P, i), pivot)) < radius * 2.2;
  for (let v = 0; v < P.length / 3; v += 1) {
    const q = sub(at(P, v), pivot);
    // The ring round the joint itself: how far it stays from the bent bone.
    if (abs(dot(q, down)) < radius * 0.2 && hypot(...q) < radius * 1.6) keep.push(toLine(at(after, v), up, bent) / (toLine(at(P, v), up, down) || 1));
  }
  for (const e of edgesOf(mesh.quads)) {
    if (!near(e.a) || !near(e.b)) continue;
    const k = hypot(...sub(at(after, e.a), at(after, e.b))) / (hypot(...sub(at(P, e.a), at(P, e.b))) || 1);
    stretch = max(stretch, k);
    squash = min(squash, k);
  }
  keep.sort((a, b) => a - b);
  return { thickness: rank(keep, 0.5), thinnest: keep[0], stretch, squash };
}
