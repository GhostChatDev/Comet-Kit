// Drawing triangles into the picture, and carrying their edges a little way out.

// Calls see(texel, wa, wb, wc) for every texel of the triangle (a, b, c) of `uv`, and for
// those within half a texel of it that no triangle holds better. `filled` marks 2 for a
// texel truly inside, 1 for one just outside.
export function raster(uv, a, b, c, size, filled, see) {
  const ax = uv[a * 2] * size - 0.5, ay = uv[a * 2 + 1] * size - 0.5;
  const bx = uv[b * 2] * size - 0.5 - ax, by = uv[b * 2 + 1] * size - 0.5 - ay;
  const cx = uv[c * 2] * size - 0.5 - ax, cy = uv[c * 2 + 1] * size - 0.5 - ay;
  const det = bx * cy - cx * by;
  if (!det) return;
  const sa = (-1.5 * Math.hypot(bx - cx, by - cy)) / Math.abs(det), sb = (-1.5 * Math.hypot(cx, cy)) / Math.abs(det), sc = (-1.5 * Math.hypot(bx, by)) / Math.abs(det);
  const x1 = Math.min(size - 1, Math.floor(ax + Math.max(0, bx, cx) + 1)), y1 = Math.min(size - 1, Math.floor(ay + Math.max(0, by, cy) + 1));
  for (let y = Math.max(0, Math.floor(ay + Math.min(0, by, cy))); y <= y1; y++) {
    for (let x = Math.max(0, Math.floor(ax + Math.min(0, bx, cx))); x <= x1; x++) {
      const wb = ((x - ax) * cy - cx * (y - ay)) / det, wc = (bx * (y - ay) - (x - ax) * by) / det, wa = 1 - wb - wc;
      if (wa < sa || wb < sb || wc < sc) continue;
      const i = y * size + x, inside = wa >= -1e-9 && wb >= -1e-9 && wc >= -1e-9;
      if (!inside && filled[i]) continue;
      if (inside && filled[i] === 2) continue;
      filled[i] = inside ? 2 : 1;
      see(i, wa, wb, wc);
    }
  }
}

// Gives empty texels round each chart the colour of their neighbours, a few rings far, so
// that filtering does not pull in the background; the rest is one flat colour (it packs to
// almost nothing). `flat` defaults to the mean of what is filled.
export function fillRound(rgb, filled, size, flat, rings = 4) {
  const done = Uint8Array.from(filled, (v) => (v ? 1 : 0));
  if (!flat) {
    const sum = [0, 0, 0];
    let many = 0;
    for (let i = 0; i < done.length; i++) if (done[i]) { many++; for (let k = 0; k < 3; k++) sum[k] += rgb[i * 3 + k]; }
    flat = sum.map((v) => Math.round(v / (many || 1)));
  }
  const steps = [-1, 1, -size, size];
  let edge = [];
  for (let i = 0; i < done.length; i++) if (done[i]) edge.push(i);
  for (let ring = 0; ring < rings; ring++) {
    const next = [];
    for (const i of edge) for (const s of steps) {
      const j = i + s;
      if (j < 0 || j >= done.length || done[j] || (s === 1 && j % size === 0) || (s === -1 && i % size === 0)) continue;
      done[j] = 1;
      for (let k = 0; k < 3; k++) rgb[j * 3 + k] = rgb[i * 3 + k];
      next.push(j);
    }
    edge = next;
  }
  for (let i = 0; i < done.length; i++) if (!done[i]) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = flat[k];
}
