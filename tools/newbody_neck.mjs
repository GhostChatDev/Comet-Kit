// Our own scarf: a thick soft cowl from under the chin down over the chest. The free collars
// stood off the neck and showed as torn, so what lies under the scarf is cut away.
// Measured on the starting person (metres).
const { sin, cos, hypot, atan2, max, min, abs, PI, sqrt } = Math;
const AXIS = 0.026, AROUND = 40; // the neck's middle, front to back
const mix = (front, side, back, t) => (cos(t) >= 0 ? side + (front - side) * cos(t) ** 2 : side + (back - side) * cos(t) ** 2);

/** How high the scarf reaches at angle t: neck skin above this is seen. */
export const roll = (t) => mix(1.355, 1.378, 1.394, t);
export const angle = (x, z) => atan2(x, z - AXIS);

/** From the neck outwards and down: [x half, z half, height]. Two thick folds, then the edge. */
const rows = (t) => {
  const top = roll(t), low = mix(1.262, 1.335, 1.322, t), ox = 0.116, oz = mix(0.122, 0.102, 0.102, t);
  const at = (f, h) => [0.056 + (ox - 0.056) * f, 0.054 + (oz - 0.054) * f, top + (low - top) * h];
  return [
    [0.039, 0.035, top - 0.006], [0.049, 0.046, top + 0.008],
    at(0.2, -0.09), at(0.42, -0.02), at(0.47, 0.17), at(0.49, 0.3), at(0.72, 0.31), at(0.88, 0.46), at(0.9, 0.66), at(1, 0.88), at(0.93, 1.04),
  ];
};
const apart = (a, b) => abs(atan2(sin(a - b), cos(a - b)));
const nearest = (part, x, y, z) => {
  let at = 0, best = 9;
  for (let i = 0; i < part.pos.length / 3; i += 1) { const d = hypot(part.pos[i * 3] - x, part.pos[i * 3 + 1] - y, part.pos[i * 3 + 2] - z); if (d < best) { best = d; at = i; } }
  return at;
};

/** Points all over a garment: its corners and the middles of its faces. */
const over = (g) => {
  const p = (i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], out = Array.from({ length: g.pos.length / 3 }, (_, i) => p(i));
  for (let i = 0; i < g.tris.length; i += 3) { const [a, b, c] = [g.tris[i], g.tris[i + 1], g.tris[i + 2]].map(p); for (const [u, v, w] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) out.push(a.map((x, k) => u * x + v * b[k] + w * c[k])); }
  return out;
};

/** The scarf as its own part. `skin` is the neck it lies on, `garments` what it lies over. */
export function scarf(garments, skin, skip) {
  const under = garments.flatMap(over).map(([x, y, z]) => ({ y, far: hypot(x, z - AXIS), t: angle(x, z) }));
  const count = rows(0).length, pos = [], uv = [], weight = [], from = [], tris = [], outer = garments[0];
  const chest = nearest(outer, 0.06, 1.2, 0.12), u = outer.uv[chest * 2], v = outer.uv[chest * 2 + 1];
  // First where every corner wants to be, lying on the clothes: never under them or up into the chin.
  const grid = Array.from({ length: AROUND }, (_, j) => {
    const t = (j / AROUND) * 2 * PI;
    return rows(t).map(([ax, az, y], k) => {
      let r = 1 / sqrt((sin(t) / ax) ** 2 + (cos(t) / az) ** 2), high = y;
      if (k > 1) {
        for (const q of under) if (apart(q.t, t) < 0.2 && abs(q.far - r) < 0.018 && q.y < roll(t) + 0.04) high = max(high, min(q.y + 0.018, roll(t) + 0.008));
        if (k > 4) for (const q of under) if (apart(q.t, t) < 0.2 && abs(q.y - high) < 0.018 && q.far < 0.16) r = max(r, min(q.far + 0.018, r + 0.036));
      }
      return [r, high];
    });
  });
  // Then evened out round the neck (never inwards or lower), so no corner sticks out as a spike.
  for (let pass = 0; pass < 4; pass += 1) for (let k = 2; k < count; k += 1) for (const c of [0, 1]) {
    const was = grid.map((row) => row[k][c]);
    was.forEach((v, j) => { grid[j][k][c] = max(v, (was[(j + AROUND - 1) % AROUND] + 2 * v + was[(j + 1) % AROUND]) / 4); });
  }
  // Down the scarf the radius only grows (but for the turned-in edge) and the height only falls.
  for (const row of grid) for (let k = 2; k < count - 1; k += 1) { row[k][0] = max(row[k][0], row[k - 1][0] + 0.002); row[count - 1 - k][1] = max(row[count - 1 - k][1], row[count - k][1] + 0.001); }
  for (let j = 0; j < AROUND; j += 1) {
    const t = (j / AROUND) * 2 * PI;
    grid[j].forEach(([r, y], k) => {
      const high = k > 1 ? y + 0.0025 * sin(3 * t + 0.7) * sin((k - 1) * 0.9) : y; // soft uneven folds
      const p = [r * sin(t), high, AXIS + r * cos(t)];
      pos.push(...p);
      uv.push(u + 0.05 * abs(j / AROUND - 0.5), v + 0.006 * k);
      const source = k < 11 ? skin : outer, at = nearest(source, ...p);
      weight.push(source.weight[at]);
      from.push([source, at]);
    });
  }
  for (let j = 0; j < AROUND; j += 1) for (let k = 0; k < count - 1; k += 1) {
    const a = j * count + k, b = ((j + 1) % AROUND) * count + k;
    tris.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i] * 3, tris[i + 1] * 3, tris[i + 2] * 3], e = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), f = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const q of [a, b, c]) for (let k = 0; k < 3; k += 1) nor[q + k] += n[k];
  }
  for (let i = 0; i < nor.length; i += 3) { const l = hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; for (let k = 0; k < 3; k += 1) nor[i + k] /= l; }
  const keys = new Set([...Object.keys(outer.shapes), ...Object.keys(skin.shapes).filter((k) => !skip(k))]);
  const shapes = Object.fromEntries([...keys].map((key) => [key, Float32Array.from(from.flatMap(([source, at]) => [0, 1, 2].map((c) => source.shapes[key]?.[at * 3 + c] || 0)))]));
  return { grid, pos: Float32Array.from(pos), nor, uv: Float32Array.from(uv), weight, tris: Uint32Array.from(tris), shapes };
}

/** A garment made to lie under the scarf: what pokes out of it is laid 1 cm below its surface,
 * and faces buried deep in it are cut away. */
export function tuck(g, { grid }) {
  const put = (i) => {
    const x = g.pos[i * 3], z = g.pos[i * 3 + 2], far = hypot(x, z - AXIS), j = (angle(x, z) / (2 * PI)) * AROUND, a = (Math.floor(j) + AROUND) % AROUND, f = j - Math.floor(j);
    const line = grid[a].map(([r, y], k) => [r + (grid[(a + 1) % AROUND][k][0] - r) * f, y + (grid[(a + 1) % AROUND][k][1] - y) * f]).slice(2, -1);
    if (far > line[line.length - 1][0] + 0.012) return null;
    let k = 1;
    while (k < line.length - 1 && line[k][0] < far) k += 1;
    const [r0, y0] = line[k - 1], [r1, y1] = line[k], share = max(0, min(1, (far - r0) / (r1 - r0 || 1)));
    return y0 + (y1 - y0) * share;
  };
  const deep = new Uint8Array(g.pos.length / 3);
  for (let i = 0; i < deep.length; i += 1) {
    const top = put(i);
    if (top === null) continue;
    if (g.pos[i * 3 + 1] > top - 0.022) { g.pos[i * 3 + 1] = top - 0.024; deep[i] = 1; }
  }
  const tris = [];
  for (let i = 0; i < g.tris.length; i += 3) {
    const f = [g.tris[i], g.tris[i + 1], g.tris[i + 2]];
    if (!f.every((v) => deep[v] && hypot(g.pos[v * 3], g.pos[v * 3 + 2] - AXIS) < 0.085)) tris.push(...f);
  }
  g.tris = Uint32Array.from(tris);
}
