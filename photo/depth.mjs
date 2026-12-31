// An optional hint: a grey depth picture of the same scene, near is bright. Comet Kit makes none and downloads nothing;
// a person may bring one from any tool. It only says what is nearer than what, so its scale is brought to ours here.
import { rimDistance, solve } from "./find.mjs";

/** The depth picture on the dots we measure on: { near (0..1 for each dot), sure (dots well inside the thing) }. */
export function depthOn(full, { picture: { width: w, height: h }, cut, size, thing: { mask } }) {
  const { width: W, height: H, rgba, fine } = full;
  // Tools round the size a little, so a small difference in shape is fine; a big one means it is of another picture.
  if (Math.abs((W / H) / (size[0] / size[1]) - 1) > 0.06) throw new Error("the depth picture has another shape than the picture; it must show the same whole picture");
  const at = fine ? (i) => fine[i] : (i) => rgba[i * 4] / 255, near = new Float32Array(w * h), kx = W / size[0], ky = H / size[1];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    // The mean of what the dot covers, at least one whole step wide, so that a small depth picture has no stairs.
    const cx = (cut[0] + ((x + 0.5) / w) * (cut[2] - cut[0])) * kx, cy = (cut[1] + ((y + 0.5) / h) * (cut[3] - cut[1])) * ky;
    const rx = Math.max(0.5, ((cut[2] - cut[0]) / w / 2) * kx), ry = Math.max(0.5, ((cut[3] - cut[1]) / h / 2) * ky);
    let sum = 0, all = 0;
    for (let b = Math.floor(cy - ry); b < cy + ry; b += 1) for (let a = Math.floor(cx - rx); a < cx + rx; a += 1) {
      const share = (Math.min(a + 1, cx + rx) - Math.max(a, cx - rx)) * (Math.min(b + 1, cy + ry) - Math.max(b, cy - ry));
      if (share > 0) { sum += share * at(Math.max(0, Math.min(H - 1, b)) * W + Math.max(0, Math.min(W - 1, a))); all += share; }
    }
    near[y * w + x] = sum / all;
  }
  // Near the outline a depth picture mixes the thing with the wall behind it, so the shade alone speaks there.
  const deep = rimDistance(mask.map((v) => 1 - v), w, h), sure = deep.map((d) => (d > 8 ? 1 : 0));
  const list = [];
  for (let i = 0; i < sure.length; i += 1) if (sure[i]) list.push(near[i]);
  list.sort((a, b) => a - b);
  if (list.length < 60 || list[Math.floor(list.length * 0.98)] - list[Math.floor(list.length * 0.02)] < 0.004) throw new Error("the depth picture shows no depth on the thing");
  return { near, sure };
}

/** Our nearness = scale * depth picture + shift, by least squares; far-off dots lose their say. `like` = -1..1. */
export function fitDepth({ near, sure }, seen, known) {
  const dots = [];
  for (let i = 0; i < sure.length; i += 1) if (sure[i] && seen.net[i] >= 0) dots.push(i);
  const mean = (f, say) => { let a = 0, b = 0; for (const i of dots) { const s = say(i); a += s * f(i); b += s; } return a / (b || 1); };
  let scale = known ?? 0, shift = 0, say = () => 1, xx = 0, yy = 0, xy = 0;
  for (let round = 0; round < 6; round += 1) {
    const x0 = mean((i) => near[i], say), y0 = mean((i) => seen.deep[i], say);
    xx = mean((i) => (near[i] - x0) ** 2, say); yy = mean((i) => (seen.deep[i] - y0) ** 2, say); xy = mean((i) => (near[i] - x0) * (seen.deep[i] - y0), say);
    scale = known ?? xy / (xx || 1);
    shift = y0 - scale * x0;
    const off = Math.sqrt(mean((i) => (scale * near[i] + shift - seen.deep[i]) ** 2, () => 1)) || 1;
    say = (i) => 1 / (1 + ((scale * near[i] + shift - seen.deep[i]) / (1.5 * off)) ** 2);
  }
  // How alike the two are, all dots counting the same.
  const x0 = mean((i) => near[i], () => 1), y0 = mean((i) => seen.deep[i], () => 1);
  const a = mean((i) => (near[i] - x0) ** 2, () => 1), b = mean((i) => (seen.deep[i] - y0) ** 2, () => 1), c = mean((i) => (near[i] - x0) * (seen.deep[i] - y0), () => 1);
  return { scale, shift, like: c / (Math.sqrt(a * b) || 1) };
}

/** Does the thing swell like a cushion (1), not at all like a board (0), or inward (-1)? How it leans is taken away first. `soft` = our cushion. */
export function swell({ near, sure }, soft, w) {
  const dots = [];
  for (let i = 0; i < sure.length; i += 1) if (sure[i] && soft.net[i] >= 0) dots.push(i);
  const upright = (f) => { // what is left of f without its slope
    const m = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
    for (const i of dots) { const v = [1, (i % w) / w, Math.floor(i / w) / w]; for (let a = 0; a < 3; a += 1) { for (let b = 0; b < 3; b += 1) m[a][b] += v[a] * v[b]; m[a][3] += v[a] * f(i); } }
    const [p, q, r] = solve(m);
    return dots.map((i) => f(i) - p - (q * (i % w)) / w - (r * Math.floor(i / w)) / w);
  };
  const a = upright((i) => near[i]), b = upright((i) => soft.deep[i]), dot = (p, q) => p.reduce((s, v, k) => s + v * q[k], 0);
  return dot(a, b) / (Math.sqrt(dot(a, a) * dot(b, b)) || 1);
}
