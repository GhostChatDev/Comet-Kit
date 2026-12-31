// The finished model as a person sees it, from any side, with its baked pictures: the preview sheet.
import { LINEAR } from "./find.mjs";
import { fill, mix, toScreen } from "./look.mjs";

const GROUND = [238, 240, 232];
const LIGHT = [-0.46, 0.62, 0.64];

/** One view of baked parts, `yaw` degrees round and `pitch` above: RGBA of size x size. */
export function viewBaked(baked, { yaw = 0, pitch = 12, size = 320, fine = 2, zoom = 1 } = {}) {
  const w = size * fine, a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const turn = ([x, y, z]) => { const p = x * ca - z * sa, q = x * sa + z * ca; return [p, y * cb - q * sb, y * sb + q * cb]; };
  const spots = baked.map((net) => { const out = new Float32Array(net.pos.length); for (let i = 0; i < out.length; i += 3) out.set(turn([net.pos[i], net.pos[i + 1], net.pos[i + 2]]), i); return out; });
  // One size for all sides: the ball round the thing always fits.
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const net of baked) net.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const middle = turn(lo.map((v, i) => (v + hi[i]) / 2)), s = (w * 0.92 * zoom) / Math.max(Math.hypot(hi[0] - lo[0], hi[2] - lo[2]), hi[1] - lo[1]);
  const seen = fill(baked, w, w, (net, i) => { const p = spots[baked.indexOf(net)]; return [w / 2 + (p[i * 3] - middle[0]) * s, w / 2 - (p[i * 3 + 1] - middle[1]) * s, p[i * 3 + 2]]; });
  const sum = new Float32Array(size * size * 3), l = Math.hypot(...LIGHT), key = LIGHT.map((v) => v / l), half = [key[0], key[1], key[2] + 1], hl = Math.hypot(...half);
  for (let i = 0; i < w * w; i += 1) {
    const to = (Math.floor(i / w / fine) * size + Math.floor((i % w) / fine)) * 3;
    if (seen.net[i] < 0) { for (let k = 0; k < 3; k += 1) sum[to + k] += LINEAR[GROUND[k]]; continue; }
    const net = baked[seen.net[i]], { pictures: pic } = net, [u, v] = mix(seen, net, net.uv, i, 2);
    const t = (Math.min(pic.size - 1, Math.floor((1 - v) * pic.size)) * pic.size + Math.min(pic.size - 1, Math.floor(u * pic.size))) * 4;
    // The baked normal, turned from the surface into the room and then to the camera.
    const n = mix(seen, net, net.nrm, i), nl = Math.hypot(...n) || 1, N = n.map((x) => x / nl);
    let T = net.tan ? mix(seen, net, net.tan, i) : net.part.form === "turn" ? [N[2], 0, -N[0]] : [1, 0, 0];
    const d = T.reduce((q, x, k) => q + x * N[k], 0);
    T = T.map((x, k) => x - N[k] * d);
    const tl = Math.hypot(...T) || 1, B = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]];
    const m = [0, 1, 2].map((k) => pic.normal[t + k] / 127.5 - 1), r = turn([0, 1, 2].map((k) => (T[k] * m[0] + B[k] * m[1]) / tl + N[k] * m[2]));
    const open = pic.orm[t] / 255, sun = Math.max(0, (r[0] * key[0] + r[1] * key[1] + r[2] * key[2] + 0.2) / 1.2), rough = pic.orm[t + 1] / 255;
    const glint = (1 - rough) * 0.5 * Math.max(0, (r[0] * half[0] + r[1] * half[1] + r[2] * half[2]) / hl) ** (4 + 90 * (1 - rough)), rim = 0.05 * Math.max(0, 1 - r[2]) ** 3;
    for (let k = 0; k < 3; k += 1) sum[to + k] += Math.min(1, LINEAR[pic.base[t + k]] * ([0.27, 0.25, 0.26][k] * open * (1 + 0.35 * r[1]) + 0.86 * sun) + glint + rim * [0.7, 0.95, 1.2][k]);
  }
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) out.set([...[0, 1, 2].map((k) => toScreen(sum[i * 3 + k] / fine / fine)), 255], i * 4);
  return out;
}

/** Pictures side by side: each { width, height, rgba }, all on one ground. */
export function sideBySide(list, across = list.length) {
  const w = Math.max(...list.map((p) => p.width)), h = Math.max(...list.map((p) => p.height)), W = w * across, H = h * Math.ceil(list.length / across), out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i += 1) out.set([...GROUND, 255], i * 4);
  list.forEach((p, k) => {
    const x0 = (k % across) * w + Math.floor((w - p.width) / 2), y0 = Math.floor(k / across) * h + Math.floor((h - p.height) / 2);
    for (let y = 0; y < p.height; y += 1) out.set(p.rgba.subarray(y * p.width * 4, (y + 1) * p.width * 4), ((y0 + y) * W + x0) * 4);
  });
  return { width: W, height: H, rgba: out };
}

/** The sheet a person judges by: the picture, then ours from its camera, from both front corners, the side and the back. */
export function sheetOf(baked, picture, pitch) {
  const size = 320, views = [[0, pitch], [35, 15], [-35, 15], [-90, 5], [180, 10]].map(([yaw, up]) => ({ width: size, height: size, rgba: viewBaked(baked, { yaw, pitch: up, size }) }));
  return sideBySide([...(picture ? [picture] : []), ...views], picture ? 3 : 5);
}
