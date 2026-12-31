// Fills triangles on a picture and mixes the values of their corners; colours between screen and light.
// Used by the photo tool and by the clay look, on the page and in Node.
export const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i <= 10.31475 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));

export const rgbOf = (hex) => [1, 3, 5].map((i) => LINEAR[parseInt(hex.slice(i, i + 2), 16)]);
export const toScreen = (c) => 255 * (c <= 0.0031308 ? 12.92 * Math.max(0, c) : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055);

/** Fills triangles: `at(net, corner)` -> [x, y, nearness] on a w x h picture. Gives { net, tri, share } for each dot.
 * With `front`, triangles that look away are left out: of a closed thing nobody sees them. */
export function fill(nets, w, h, at, front = false) {
  const net = new Int16Array(w * h).fill(-1), tri = new Int32Array(w * h), share = new Float32Array(w * h * 3), deep = new Float32Array(w * h).fill(-Infinity);
  nets.forEach((n, m) => {
    const many = (n.pos.length / 3) | 0, X = new Float64Array(many), Y = new Float64Array(many), Z = new Float64Array(many);
    for (let i = 0; i < many; i += 1) { const p = at(n, i); X[i] = p[0]; Y[i] = p[1]; Z[i] = p[2]; }
    for (let t = 0; t < n.idx.length; t += 3) {
      const ia = n.idx[t], ib = n.idx[t + 1], ic = n.idx[t + 2], ax = X[ia], ay = Y[ia], bx = X[ib], by = Y[ib], cx = X[ic], cy = Y[ic], full = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (front ? full > -1e-9 : Math.abs(full) < 1e-9) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      // Each share changes by the same amount from dot to dot.
      const pa = (by - cy) / full, pb = (cx - bx) / full, qa = (cy - ay) / full, qb = (ax - cx) / full, za = Z[ia], zb = Z[ib], zc = Z[ic];
      for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
        const px = x + 0.5 - cx, py = y + 0.5 - cy, p = pa * px + pb * py, q = qa * px + qb * py, r = 1 - p - q;
        if (p < -1e-6 || q < -1e-6 || r < -1e-6) continue;
        const i = y * w + x, z = p * za + q * zb + r * zc;
        if (z <= deep[i]) continue;
        deep[i] = z; net[i] = m; tri[i] = t; share[i * 3] = p; share[i * 3 + 1] = q; share[i * 3 + 2] = r;
      }
    }
  });
  return { net, tri, share, deep };
}

/** The value of a list (`many` numbers a point) at dot i of what fill() gave. */
export const mix = (seen, n, list, i, many = 3) => {
  const t = seen.tri[i], out = [];
  for (let k = 0; k < many; k += 1) out.push(list[n.idx[t] * many + k] * seen.share[i * 3] + list[n.idx[t + 1] * many + k] * seen.share[i * 3 + 1] + list[n.idx[t + 2] * many + k] * seen.share[i * 3 + 2]);
  return out;
};
