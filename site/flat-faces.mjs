// The cube faces of one colour as few flat pieces, so a game file can say which way each face looks
// and stay small. Every piece keeps a corner at each cube step round its edge, so no gap opens.

/** `mesh` = { position, normal } with two triangles to a cube face; gives the same kind for `triangles`. */
export function flatFaces({ position, normal }, triangles) {
  const planes = new Map();
  for (let i = 0; i < triangles.length; i += 2) {
    const corners = [triangles[i], triangles[i + 1]].flatMap((t) => [0, 1, 2].map((c) => [0, 1, 2].map((k) => position[t * 9 + c * 3 + k])));
    const way = [0, 1, 2].map((k) => normal[triangles[i] * 9 + k]), axis = way.findIndex((v) => v), [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
    const u = Math.min(...corners.map((p) => p[a])), v = Math.min(...corners.map((p) => p[b])), level = corners[0][axis];
    const key = `${axis} ${way[axis]} ${level}`;
    if (!planes.has(key)) planes.set(key, { axis, a, b, level, way, cells: new Map() });
    planes.get(key).cells.set(`${u},${v}`, [u, v]);
  }
  const out = { position: [], normal: [] };
  for (const { axis, a, b, level, way, cells } of planes.values()) {
    const corner = ([u, v]) => { const p = [0, 0, 0]; p[axis] = level; p[a] = u; p[b] = v; return p; };
    // Corners are given going round as seen from the +axis side; the other side goes the other way.
    const triangle = (p, q, r) => {
      for (const at of way[axis] > 0 ? [p, q, r] : [p, r, q]) { out.position.push(...corner(at)); out.normal.push(...way); }
    };
    const free = (u, v) => cells.has(`${u},${v}`);
    for (const [u, v] of [...cells.values()].sort((p, q) => p[1] - q[1] || p[0] - q[0])) {
      if (!free(u, v)) continue;
      let wide = 1, high = 1;
      while (free(u + wide, v)) wide += 1;
      const along = Array.from({ length: wide }, (_, i) => u + i);
      while (along.every((x) => free(x, v + high))) high += 1;
      for (const x of along) for (let y = v; y < v + high; y += 1) cells.delete(`${x},${y}`);
      if (wide === 1 || high === 1) {
        for (let x = u; x < u + wide; x += 1) for (let y = v; y < v + high; y += 1) {
          triangle([x, y], [x + 1, y], [x + 1, y + 1]);
          triangle([x, y], [x + 1, y + 1], [x, y + 1]);
        }
        continue;
      }
      const round = [
        ...along.map((x) => [x, v]), ...Array.from({ length: high }, (_, i) => [u + wide, v + i]),
        ...along.map((x, i) => [u + wide - i, v + high]), ...Array.from({ length: high }, (_, i) => [u, v + high - i]),
      ];
      round.forEach((p, i) => triangle([u + wide / 2, v + high / 2], p, round[(i + 1) % round.length]));
    }
  }
  return out;
}
