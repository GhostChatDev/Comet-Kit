// From a painting to pixel art, as to_pixels.py does it: light first, then size, a fixed palette, hard edges, no lone dots.
// The painting is 4 times as wide and high as the pixel picture. Every picture of a person uses the same `look`
// (one palette, one contrast), so the colours stay the same in every move.
const INK = [13, 10, 28], lum = (r, g, b) => r * .299 + g * .587 + b * .114;

/** A bit more colour and contrast, thin paint laid on ink. `mean` = the middle brightness of the person, standing. */
function light(rgba, mean) {
  const out = new Float32Array(rgba.length / 4 * 3);
  for (let i = 0, o = 0; i < rgba.length; i += 4, o += 3) {
    const a = rgba[i + 3] / 255, c = [0, 1, 2].map((j) => rgba[i + j] * a + INK[j] * (1 - a)), l = lum(...c);
    for (let j = 0; j < 3; j++) out[o + j] = Math.min(255, Math.max(0, mean + (Math.min(255, Math.max(0, l + (c[j] - l) * 1.18)) - mean) * 1.1));
  }
  return out;
}

/** Each dot: the colour most of its 4 x 4 square has; dark lines win when they fill a third, bright ones when they fill half. */
function small(rgba, W, H, mean) {
  const big = light(rgba, mean), dots = new Float32Array(W * H * 3), solid = new Uint8Array(W * H), order = new Uint8Array(16), l = new Float32Array(16), at = new Uint32Array(16);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let cover = 0, dark = 0, bright = 0;
    for (let k = 0; k < 16; k++) { const p = (y * 4 + (k >> 2)) * W * 4 + x * 4 + (k & 3); cover += rgba[p * 4 + 3]; at[k] = p * 3; l[k] = big[p * 3] * .3 + big[p * 3 + 1] * .59 + big[p * 3 + 2] * .11; dark += l[k] < 48; bright += l[k] > 205; order[k] = k; }
    const o = y * W + x; solid[o] = cover / 16 > 127 ? 1 : 0; if (!solid[o]) continue;
    order.sort((a, b) => l[a] - l[b] || a - b);
    const [from, to] = bright / 16 > .45 ? [12, 15] : dark / 16 > .34 ? [1, 4] : [5, 11];
    for (let j = 0; j < 3; j++) { let s = 0; for (let k = from; k < to; k++) s += big[at[order[k]] + j]; dots[o * 3 + j] = s / (to - from); }
  }
  return { dots, solid };
}

/** The palette of a person out of a few paintings [{ rgba, W, H }]: { mean, colours }. Small bright things count more. */
export function lookOf(pictures, n = 40) {
  let sum = 0, many = 0;
  for (const { rgba } of pictures.slice(0, 1)) for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] > 127) { sum += lum(rgba[i], rgba[i + 1], rgba[i + 2]); many++; }
  const mean = many ? sum / many : 128, seen = new Map();
  for (const { rgba, W, H } of pictures) {
    const { dots, solid } = small(rgba, W, H, mean);
    for (let i = 0; i < solid.length; i++) if (solid[i]) {
      const c = [0, 1, 2].map((j) => Math.round(dots[i * 3 + j])), hi = Math.max(...c), sat = (hi - Math.min(...c)) / Math.max(hi, 1), key = c[0] << 16 | c[1] << 8 | c[2];
      const w = 1 + (c[0] > c[2] + 18 && hi > 110 && sat > .22 ? 5 : 0) + (hi > 225 ? 2 : 0), it = seen.get(key); if (it) it.w += w; else seen.set(key, { c, w });
    }
  }
  // cut the box that is widest (and fullest) in two until there are n, then let every colour settle in the middle of its own
  const weight = (b) => b.reduce((s, p) => s + p.w, 0), wide = (b) => [0, 1, 2].map((j) => Math.max(...b.map((p) => p.c[j])) - Math.min(...b.map((p) => p.c[j])));
  const box = (b) => { const s = wide(b), axis = s.indexOf(Math.max(...s)); return { b, axis, score: b.length < 2 ? 0 : s[axis] * Math.sqrt(weight(b)) }; };
  const middle = (b) => { const w = weight(b); return [0, 1, 2].map((j) => b.reduce((s, p) => s + p.c[j] * p.w, 0) / w); };
  let boxes = [box([...seen.values()].sort((a, b) => a.c[0] - b.c[0] || a.c[1] - b.c[1] || a.c[2] - b.c[2]))];
  while (boxes.length < n) {
    const i = boxes.reduce((best, b, k) => (b.score > boxes[best].score ? k : best), 0), { b, axis, score } = boxes[i]; if (!score) break;
    b.sort((p, q) => p.c[axis] - q.c[axis]); const half = weight(b) / 2; let s = 0, cut = 0; while (cut < b.length - 1 && s < half) s += b[cut++].w;
    boxes.splice(i, 1, box(b.slice(0, Math.max(1, cut))), box(b.slice(Math.max(1, cut))));
  }
  let colours = boxes.map(({ b }) => middle(b));
  for (let round = 0; round < 10; round++) { const own = colours.map(() => []); for (const p of seen.values()) own[nearest(colours, ...p.c)].push(p); colours = colours.map((c, i) => (own[i].length ? middle(own[i]) : c)); }
  return { mean, colours: [...new Map(colours.map((c) => c.map(Math.round)).map((c) => [c.join(), c])).values()] };
}
function nearest(colours, r, g, b) { let best = 0, far = Infinity; for (let i = 0; i < colours.length; i++) { const c = colours[i], d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < far) { far = d; best = i; } } return best; }

// Groups of touching dots (also corner to corner when `corners`): [[dot, dot ...], ...]
function groups(inside, W, H, corners) {
  const seen = new Uint8Array(W * H), all = [];
  for (let i = 0; i < inside.length; i++) if (inside[i] && !seen[i]) {
    const one = [i]; seen[i] = 1;
    for (let q = 0; q < one.length; q++) { const x = one[q] % W, y = (one[q] - x) / W; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { if (!corners && dx && dy) continue; const u = x + dx, v = y + dy, k = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && inside[k] && !seen[k]) { seen[k] = 1; one.push(k); } } }
    all.push(one);
  }
  return all;
}

/** One painting (RGBA, 4W x 4H) as real pixel art: RGBA, W x H, only colours of the look, every dot full or empty. */
export function toPixels(rgba, W, H, look) {
  const { dots, solid } = small(rgba, W, H, look.mean), known = new Map();
  let pick = new Int16Array(W * H).fill(-1);
  for (let i = 0; i < solid.length; i++) if (solid[i]) { const c = [0, 1, 2].map((j) => Math.round(dots[i * 3 + j])), key = c[0] << 16 | c[1] << 8 | c[2]; if (!known.has(key)) known.set(key, nearest(look.colours, ...c)); pick[i] = known.get(key); }
  // no crumbs beside the person, no pinholes in them
  const ink = nearest(look.colours, ...INK), lots = groups(solid, W, H, true), most = Math.max(0, ...lots.map((g) => g.length));
  for (const g of lots) if (g.length < 6 && g.length < most) for (const i of g) pick[i] = -1;
  for (const g of groups(solid.map((v) => 1 - v), W, H, false)) if (g.length < 3) for (const i of g) pick[i] = ink;
  for (let round = 0; round < 2; round++) {                                // a dot alone among others takes their colour
    const next = pick.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, c = pick[i], near = [pick[i - W], pick[i + W], pick[i - 1], pick[i + 1]]; if (c < 0 || near.includes(c)) continue;
      const kinds = [...new Set(near)].filter((k) => k >= 0), count = (k) => near.filter((q) => q === k).length;
      if (kinds.length && kinds.length <= 2) next[i] = kinds.reduce((a, b) => (count(b) > count(a) ? b : a));
    }
    pick = next;
  }
  const out = new Uint8ClampedArray(W * H * 4);
  pick.forEach((k, i) => { if (k >= 0) { out.set(look.colours[k], i * 4); out[i * 4 + 3] = 255; } });
  return out;
}
