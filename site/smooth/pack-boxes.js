// Puts flat shapes into a square without overlap: each shape is known column by column
// (lowest and highest texel), and drops onto the skyline of those placed before it.

// The column profile of triangles (flat x,y lists in texels), widened by a border all round.
export function profile(triangles, width, border) {
  const w = width + 2 * border + 1;
  const low = new Int32Array(w).fill(1 << 29), high = new Int32Array(w).fill(-(1 << 29));
  for (const t of triangles) {
    const left = Math.floor(Math.min(t[0], t[2], t[4])), right = Math.floor(Math.max(t[0], t[2], t[4]));
    for (let col = left; col <= right; col++) {
      let a = Infinity, b = -Infinity;
      for (let i = 0; i < 6; i += 2) {
        const x0 = t[i], y0 = t[i + 1], x1 = t[(i + 2) % 6], y1 = t[(i + 3) % 6];
        if (x0 >= col && x0 <= col + 1) { a = Math.min(a, y0); b = Math.max(b, y0); }
        for (const x of [col, col + 1]) if ((x0 - x) * (x1 - x) < 0) {
          const y = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
          a = Math.min(a, y); b = Math.max(b, y);
        }
      }
      if (a > b) continue;
      for (let k = col; k <= col + 2 * border && k < w; k++) {
        if (k < 0) continue;
        low[k] = Math.min(low[k], Math.floor(a));
        high[k] = Math.max(high[k], Math.floor(b) + 1 + 2 * border);
      }
    }
  }
  for (let k = 0; k < w; k++) if (low[k] > high[k]) low[k] = high[k] = 0;
  return { w, low, high };
}

export const box = (w, h) => ({ w, low: new Int32Array(w), high: new Int32Array(w).fill(h) });

// Returns [x, y] for each shape, or null if they do not all fit.
export function packShapes(shapes, size) {
  const sky = new Int32Array(size);
  const places = new Array(shapes.length);
  const tall = shapes.map((s) => Math.max(...s.high));
  const order = shapes.map((_, i) => i).sort((a, b) => tall[b] - tall[a] || shapes[b].w - shapes[a].w || a - b);
  for (const i of order) {
    const { w, low, high } = shapes[i];
    let bestTop = Infinity, bestY = 0, bestX = -1;
    for (let x = 0; x + w <= size; x++) {
      let y = 0, k = 0;
      for (; k < w; k++) {
        const need = sky[x + k] - low[k];
        if (need > y) { y = need; if (y + tall[i] >= bestTop) break; }
      }
      if (k === w && y + tall[i] < bestTop) { bestTop = y + tall[i]; bestY = y; bestX = x; }
    }
    if (bestX < 0 || bestTop > size) return null;
    for (let k = 0; k < w; k++) sky[bestX + k] = Math.max(sky[bestX + k], bestY + high[k]);
    places[i] = [bestX, bestY];
  }
  return places;
}
