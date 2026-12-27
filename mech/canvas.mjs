// A plain RGBA picture with a depth buffer, to draw triangles into. No DOM, no files.

export class Canvas {
  constructor(w, h, bg = [14, 34, 36]) {
    this.w = w; this.h = h;
    this.rgba = new Uint8Array(w * h * 4);
    this.zbuf = new Float32Array(w * h).fill(-Infinity);
    for (let i = 0; i < w * h; i += 1) {
      this.rgba[i * 4] = bg[0]; this.rgba[i * 4 + 1] = bg[1]; this.rgba[i * 4 + 2] = bg[2]; this.rgba[i * 4 + 3] = 255;
    }
  }
  px(x, y, r, g, b) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 4;
    this.rgba[o] = r; this.rgba[o + 1] = g; this.rgba[o + 2] = b; this.rgba[o + 3] = 255;
  }
  /** Rasterise a triangle with per-pixel depth buffer: a point with depth z (larger = nearer camera) wins only if z >= zbuf. */
  tri(a, b, c, col) {
    const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxX = Math.min(this.w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxY = Math.min(this.h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(den) < 1e-9) return;
    const za = a[2] ?? 0, zb = b[2] ?? 0, zc = c[2] ?? 0;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const w0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den;
        const w1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den;
        const w2 = 1 - w0 - w1;
        if (w0 >= -0.001 && w1 >= -0.001 && w2 >= -0.001) {
          const idx = y * this.w + x;
          const z = w0 * za + w1 * zb + w2 * zc;
          if (z >= this.zbuf[idx]) {
            this.zbuf[idx] = z;
            const o = idx * 4;
            this.rgba[o] = col[0]; this.rgba[o + 1] = col[1]; this.rgba[o + 2] = col[2]; this.rgba[o + 3] = 255;
          }
        }
      }
    }
  }
}
