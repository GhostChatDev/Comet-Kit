// Photo to 3D: thin things, such as a sword or a stick. The blocks are coarse: what is thinner than two of them would break into
// crumbs. So it is made two blocks thick, in one piece; and what is too thin even for that is left out whole. Both are counted.
const { min, max, hypot } = Math;

/** How much of each block of a view the figure fills, 0 to 1. */
function filled(cut, box, W, H) {
  const out = new Float32Array(W * H), kx = (box.x1 - box.x0) / W, ky = (box.y1 - box.y0) / H;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const x0 = Math.floor(box.x0 + x * kx), x1 = max(x0 + 1, min(box.x1, Math.ceil(box.x0 + (x + 1) * kx))), y0 = Math.floor(box.y0 + y * ky), y1 = max(y0 + 1, min(box.y1, Math.ceil(box.y0 + (y + 1) * ky)));
    let n = 0; for (let v = y0; v < y1; v += 1) for (let u = x0; u < x1; u += 1) n += cut.back_mask[v * cut.width + u] ? 0 : 1;
    out[y * W + x] = n / ((x1 - x0) * (y1 - y0));
  }
  return out;
}

/** Makes the thin parts of a view two blocks wide, or takes them away. Changes mask; returns { thin: 1 where that was done, thicker, left }. */
export function holdThin(mask, cut, box, W, H) {
  const part = filled(cut, box, W, H), thick = new Uint8Array(W * H), on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && part[y * W + x] > 0.5;
  // Thick is what a square of two by two blocks fits into, with the blocks at its edge.
  for (let y = 0; y < H - 1; y += 1) for (let x = 0; x < W - 1; x += 1) if (on(x, y) && on(x + 1, y) && on(x, y + 1) && on(x + 1, y + 1)) for (let v = -1; v <= 2; v += 1) for (let u = -1; u <= 2; u += 1) if (x + u >= 0 && x + u < W && y + v >= 0 && y + v < H) thick[(y + v) * W + x + u] = 1;
  const seen = new Uint8Array(W * H), thin = new Uint8Array(W * H), next = (i) => { const x = i % W, y = (i / W) | 0, out = []; for (let v = -1; v <= 1; v += 1) for (let u = -1; u <= 1; u += 1) if ((u || v) && x + u >= 0 && x + u < W && y + v >= 0 && y + v < H) out.push(i + v * W + u); return out; };
  let thicker = 0, left = 0;
  for (let i = 0; i < W * H; i += 1) {
    if (seen[i] || thick[i] || part[i] < 0.02) continue;
    const own = [i]; seen[i] = 1;
    for (let k = 0; k < own.length; k += 1) for (const j of next(own[k])) if (!seen[j] && !thick[j] && part[j] >= 0.02) { seen[j] = 1; own.push(j); }
    const xs = own.map((j) => j % W), ys = own.map((j) => (j / W) | 0), long = hypot(max(...xs) - min(...xs) + 1, max(...ys) - min(...ys) + 1);
    if (long < max(4, H * 0.045)) continue; // the edge of something thick, a finger
    const wide = own.reduce((s, j) => s + part[j], 0) / long; // in blocks
    if (wide < 0.3) { left += 1; for (const j of own) mask[j] = 0; continue; }
    if (wide > 2.2) continue;
    thicker += 1;
    for (const j of own) if (part[j] >= 0.12 || mask[j]) {
      const x = min(W - 2, j % W), y = min(H - 2, (j / W) | 0);
      for (const q of [0, 1, W, W + 1]) { mask[y * W + x + q] = 1; thin[y * W + x + q] = 1; }
    }
  }
  return { thin, thicker, left };
}

/** What the page says about it. */
export function notesOf({ thicker, left }) {
  return [...(thicker ? ["A thin part, such as a sword or a stick, was made thicker so that it holds."] : []), ...(left ? ["A thin part was left out: it was too thin, or not joined to the figure."] : [])];
}

