// Angles (or, for a colour picture, steps of 255) between the two sides of every chart border,
// read the way a viewer reads them.
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function seams(m, rgb, size, kind = "normal") {
  const picked = (u, v) => {
    const x = u * size - 0.5, y = v * size - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    return [0, 1, 2].map((k) => {
      const t = (p, q) => rgb[(Math.max(0, Math.min(size - 1, q)) * size + Math.max(0, Math.min(size - 1, p))) * 3 + k];
      return ((t(i, j) * (1 - a) + t(i + 1, j) * a) * (1 - b) + (t(i, j + 1) * (1 - a) + t(i + 1, j + 1) * a) * b) / 127.5 - 1;
    });
  };
  const world = (a, b, t) => {
    const mix = (list, w, v) => Array.from({ length: w }, (_, k) => list[v * w + k]);
    const at = (list, w) => mix(list, w, a).map((x, k) => x * (1 - t) + list[b * w + k] * t);
    const side = (v) => unit(cross(mix(m.normals, 3, v), mix(m.tangents, 4, v).slice(0, 3))).map((x) => x * m.tangents[v * 4 + 3]);
    const N = unit(at(m.normals, 3)), T = unit(at(m.tangents, 4).slice(0, 3));
    const B = unit(side(a).map((x, k) => x * (1 - t) + side(b)[k] * t)), c = picked(...at(m.uv, 2));
    return unit([0, 1, 2].map((k) => T[k] * c[0] + B[k] * c[1] + N[k] * c[2]));
  };
  const edges = new Map(), key = (v) => m.positions.subarray(v * 3, v * 3 + 3).join(' ');
  for (let f = 0; f < m.indices.length; f += 3) for (let k = 0; k < 3; k++) {
    const a = m.indices[f + k], b = m.indices[f + ((k + 1) % 3)], x = key(a), y = key(b);
    const name = x < y ? `${x}|${y}` : `${y}|${x}`;
    edges.set(name, [...(edges.get(name) || []), x < y ? [a, b] : [b, a]]);
  }
  const angles = [];
  for (const list of edges.values()) {
    if (list.length !== 2 || (list[0][0] === list[1][0] && list[0][1] === list[1][1])) continue;
    for (const t of [0.25, 0.5, 0.75]) {
      if (kind === "colour") {
        const at = ([p, q]) => picked(m.uv[p * 2] * (1 - t) + m.uv[q * 2] * t, m.uv[p * 2 + 1] * (1 - t) + m.uv[q * 2 + 1] * t);
        const x = at(list[0]), y = at(list[1]);
        angles.push(Math.max(...x.map((c, k) => Math.abs(c - y[k]) * 127.5)));
        continue;
      }
      const a = world(...list[0], t), b = world(...list[1], t);
      angles.push((Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI);
    }
  }
  return angles.sort((a, b) => a - b);
}

