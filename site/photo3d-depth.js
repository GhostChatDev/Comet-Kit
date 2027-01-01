// Photo to 3D: how deep the figure is at each place of its front. An outline blown up like a balloon: as round as each
// part is thin, and nowhere a step. With a side view the body is stretched to it; an arm beside the body stays as round as it is.
const { min, max, sqrt, round, tanh } = Math;

/** Half the depth of an outline blown up: a long part half a wide becomes round, half a deep. In cubes. */
export function balloon(mask, W, H) {
  // One empty place all round, so that no neighbour is ever off the edge.
  const w = W + 2, u = new Float32Array(w * (H + 2)), own = [[], []];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (mask[y * W + x]) own[(x + y) & 1].push((y + 1) * w + x + 1);
  // A skin under even pressure, tight at the outline: solved by going over it again and again, a little too far each time.
  for (let n = 0; n < 260; n += 1) for (const half of own) for (const i of half) u[i] += 1.88 * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + 2) / 4 - u[i]);
  return Float32Array.from(mask, (_, i) => sqrt(max(0, u[((i / W | 0) + 1) * w + (i % W) + 1])));
}

/** One picture: the balloon, and large parts grow flatter, never deeper than about a quarter of the height. */
export function depthAlone(mask, W, H) { const most = H * 0.125; return balloon(mask, W, H).map((t) => most * tanh(t / most)); }

const ease = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The mean over a square of 2r + 1, of the places inside the outline only. */
function soften(field, mask, W, H, r) {
  let now = field;
  for (const [step, n, lines, over] of [[1, W, H, W], [W, H, W, 1]]) {
    const out = new Float32Array(W * H);
    for (let l = 0; l < lines; l += 1) for (let i = 0; i < n; i += 1) { const own = l * over + i * step; if (!mask[own]) continue; let sum = 0, all = 0; for (let k = max(0, i - r); k <= min(n - 1, i + r); k += 1) { const p = l * over + k * step; if (mask[p]) { sum += now[p]; all += 1; } } out[own] = sum / all; }
    now = out;
  }
  return now;
}

/** With a side view: for each place of an outline { round: its own half depth, share: 0 to 1 of the side view's reach, body: 1 where it is the body, 0 an arm beside it }. */
export function depthBeside(mask, W, H) {
  const t = balloon(mask, W, H), share = new Float32Array(W * H), body = new Float32Array(W * H);
  for (let r = 0; r < H; r += 1) {
    let most = 0; for (let x = 0; x < W; x += 1) most = max(most, t[r * W + x]);
    for (let x = 0; x < W;) {
      if (!mask[r * W + x]) { x += 1; continue; }
      let end = x, own = 0; while (end < W && mask[r * W + end]) { own = max(own, t[r * W + end]); end += 1; }
      // Two legs are both the body; something half as thick beside it is an arm.
      const is = ease(0.5, 0.85, own / most);
      for (; x < end; x += 1) { const p = t[r * W + x] / most; body[r * W + x] = is; share[r * W + x] = max(0, 1 - (1 - p * p) ** 1.2) ** (1 / 2.4); }
    }
  }
  return { round: t, share, body: soften(soften(body, mask, W, H, max(1, round(H * 0.025))), mask, W, H, max(1, round(H * 0.025))) };
}

/** The line down the middle of the side view, calm: a pack or a nose does not pull the arms along. mids: the middle of each row's longest run, -1 for none. */
export function middleLine(mids, H) {
  const near = (list, r, n) => { const out = []; for (let k = max(0, r - n); k <= min(H - 1, r + n); k += 1) if (list[k] >= 0) out.push(list[k]); return out; }, wide = round(H * 0.12);
  const calm = mids.map((_, r) => { const all = near(mids, r, wide).sort((a, b) => a - b); return all.length ? all[all.length >> 1] : -1; });
  return calm.map((_, r) => { const all = near(calm, r, wide >> 1); return all.length ? all.reduce((s, v) => s + v, 0) / all.length : -1; }).map((v, r, all) => { if (v >= 0) return v; for (let k = 1; k < H; k += 1) for (const q of [r - k, r + k]) if (all[q] >= 0) return all[q]; return 0; });
}
