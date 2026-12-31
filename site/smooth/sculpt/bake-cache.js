// A dear field kept on a grid as it is asked, and read back with a curve through 27 nodes
// (quadratic B-spline), so that the normal turns smoothly from cell to cell. The body is asked
// by every plate and strap that lies on it: read this way it costs a tenth.
const BLOCK = 8;

export function cached(field, h = 0.0065) {
  const blocks = new Map();
  let last = -1, block = null;
  const node = (i, j, k) => {
    const bi = i >> 3, bj = j >> 3, bk = k >> 3;
    const key = ((bi + 512) * 1024 + bj + 512) * 1024 + bk + 512;
    if (key !== last) {
      last = key;
      block = blocks.get(key);
      if (!block) blocks.set(key, (block = new Float32Array(BLOCK * BLOCK * BLOCK).fill(NaN)));
    }
    const at = (i & 7) + 8 * ((j & 7) + 8 * (k & 7));
    let v = block[at];
    if (v !== v) { v = field(i * h, j * h, k * h); block[at] = v; }
    return v;
  };
  const wx = new Float64Array(3), wy = new Float64Array(3), wz = new Float64Array(3);
  const weights = (w, t) => { w[0] = 0.5 * (0.5 - t) ** 2; w[1] = 0.75 - t * t; w[2] = 0.5 * (0.5 + t) ** 2; };
  return (x, y, z) => {
    const u = x / h, v = y / h, s = z / h, i = Math.round(u), j = Math.round(v), k = Math.round(s);
    weights(wx, u - i); weights(wy, v - j); weights(wz, s - k);
    let sum = 0;
    for (let c = 0; c < 3; c++) for (let b = 0; b < 3; b++) {
      const w = wz[c] * wy[b], y1 = j + b - 1, z1 = k + c - 1;
      sum += w * (wx[0] * node(i - 1, y1, z1) + wx[1] * node(i, y1, z1) + wx[2] * node(i + 1, y1, z1));
    }
    return sum;
  };
}
