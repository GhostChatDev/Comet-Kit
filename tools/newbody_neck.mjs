// Our own neckline: a soft round roll from inside the neck's skin out over the garment's edge,
// so no gap or torn edge of the free collar shows. Measured on the starting person (metres).
const { sin, cos, hypot, atan2, max, min, abs, PI, sqrt } = Math;
const AXIS = 0.026, AROUND = 32; // the neck's middle, front to back
const mix = (front, side, back, t) => (cos(t) >= 0 ? side + (front - side) * cos(t) ** 2 : side + (back - side) * cos(t) ** 2);

/** How high the roll reaches at angle t: neck skin above this is seen. */
export const roll = (t) => mix(1.352, 1.38, 1.394, t);
export const angle = (x, z) => atan2(x, z - AXIS);

/** Rows from the neck outwards: [x half, z half, height] at angle t (0 = front). */
const rows = (t) => {
  const top = roll(t), nx = 0.045, nz = 0.041, ix = nx + 0.017, iz = nz + 0.016, high = top + 0.001;
  const low = mix(1.284, 1.352, 1.345, t), ox = 0.112, oz = mix(0.096, 0.102, 0.102, t);
  return [
    [nx - 0.006, nz - 0.006, top - 0.004], [nx + 0.004, nz + 0.004, top + 0.006], [ix, iz, high],
    ...[0.34, 0.67, 1].map((f) => [ix + (ox - ix) * f, iz + (oz - iz) * f, high + (low - high) * f ** 1.4]),
  ];
};
const apart = (a, b) => abs(atan2(sin(a - b), cos(a - b)));
const nearest = (part, x, y, z) => {
  let at = 0, best = 9;
  for (let i = 0; i < part.pos.length / 3; i += 1) { const d = hypot(part.pos[i * 3] - x, part.pos[i * 3 + 1] - y, part.pos[i * 3 + 2] - z); if (d < best) { best = d; at = i; } }
  return at;
};

/** The garment with the neckline added. `skin` is the neck it lies on, `over` every garment under it. */
export function neckline(garment, skin, over, skip) {
  const count = rows(0).length, pos = [], uv = [], weight = [], from = [], tris = [];
  // Points all over the garments: corners and the middles of faces.
  const under = over.flatMap((g) => {
    const p = (i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], out = Array.from({ length: g.pos.length / 3 }, (_, i) => p(i));
    for (let i = 0; i < g.tris.length; i += 3) { const [a, b, c] = [g.tris[i], g.tris[i + 1], g.tris[i + 2]].map(p); for (const [u, v, w] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) out.push(a.map((x, k) => u * x + v * b[k] + w * c[k])); }
    return out;
  }).map(([x, y, z]) => ({ y, far: hypot(x, z - AXIS), t: angle(x, z) }));
  const chest = nearest(garment, 0.06, 1.2, 0.12), u = garment.uv[chest * 2], v = garment.uv[chest * 2 + 1];
  for (let j = 0; j < AROUND; j += 1) {
    const t = (j / AROUND) * 2 * PI;
    rows(t).forEach(([ax, az, y], k) => {
      let r = 1 / sqrt((sin(t) / ax) ** 2 + (cos(t) / az) ** 2), high = y;
      // Past the neck the scarf lies on the garment: never under it, never up into the chin.
      if (k > 1) {
        for (const q of under) if (apart(q.t, t) < 0.15) {
          if (abs(q.far - r) < 0.014 && q.y < roll(t) + 0.04) high = max(high, min(q.y + 0.008, roll(t) + 0.008));
        }
        for (const q of under) if (k > 3 && apart(q.t, t) < 0.15 && abs(q.y - high) < 0.014 && q.far < 0.15) r = max(r, min(q.far + 0.007, r + 0.028));
        // Soft folds.
        high += 0.0022 * sin(9 * t + 2 * k);
      }
      const p = [r * sin(t), high, AXIS + r * cos(t)];
      pos.push(...p);
      uv.push(u + 0.05 * abs(j / AROUND - 0.5), v + 0.012 * k);
      const source = k < 3 ? skin : garment, at = nearest(source, ...p);
      weight.push(source.weight[at]);
      from.push([source, at]);
    });
  }
  for (let j = 0; j < AROUND; j += 1) for (let k = 0; k < count - 1; k += 1) {
    const a = j * count + k, b = ((j + 1) % AROUND) * count + k;
    tris.push(a, a + 1, b + 1, a, b + 1, b);
  }
  // Normals from the faces; shapes carried over from what each corner lies on.
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i] * 3, tris[i + 1] * 3, tris[i + 2] * 3], e = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), f = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const q of [a, b, c]) for (let k = 0; k < 3; k += 1) nor[q + k] += n[k];
  }
  for (let i = 0; i < nor.length; i += 3) { const l = hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; for (let k = 0; k < 3; k += 1) nor[i + k] /= l; }
  const first = garment.pos.length / 3, keys = new Set([...Object.keys(garment.shapes), ...Object.keys(skin.shapes).filter((k) => !skip(k))]);
  const join = (a, b) => Float32Array.from([...a, ...b]);
  const shapes = Object.fromEntries([...keys].map((key) => [key, join(
    garment.shapes[key] || new Float32Array(first * 3),
    from.flatMap(([source, at]) => [0, 1, 2].map((c) => source.shapes[key]?.[at * 3 + c] || 0)),
  )]));
  return {
    ...garment, pos: join(garment.pos, pos), nor: join(garment.nor, nor), uv: join(garment.uv, uv), weight: [...garment.weight, ...weight],
    tris: Uint32Array.from([...garment.tris, ...tris.map((i) => i + first)]), shapes,
  };
}
