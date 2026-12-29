// A small picture of a model, drawn by hand (no browser), so it is the same every time.
import { pngBytes } from "../site/png.js";

const YAW = -0.55, PITCH = 0.36, LIGHT = [-0.35, 0.75, 0.56];
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** `meshes` = [{ position, color }] in the game's directions; colours linear. */
export async function pictureOf(meshes, size = 256) {
  const big = size * 3, cy = Math.cos(YAW), sy = Math.sin(YAW), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  // Seen by a camera turned YAW round the model and PITCH above it: [right, up, toward].
  const view = ([x, y, z]) => [x * cy - z * sy, y * cp - (x * sy + z * cy) * sp, y * sp + (x * sy + z * cy) * cp];
  const corners = meshes.map(({ position }) => {
    const list = [];
    for (let v = 0; v < position.length; v += 3) list.push(view([position[v], position[v + 1], position[v + 2]]));
    return list;
  });
  const all = corners.flat();
  const low = [0, 1].map((i) => all.reduce((m, p) => Math.min(m, p[i]), Infinity));
  const high = [0, 1].map((i) => all.reduce((m, p) => Math.max(m, p[i]), -Infinity));
  const scale = (big * 0.92) / Math.max(high[0] - low[0], high[1] - low[1]);
  const screen = (p) => [(p[0] - (low[0] + high[0]) / 2) * scale + big / 2, big / 2 - (p[1] - (low[1] + high[1]) / 2) * scale, p[2]];
  const depth = new Float32Array(big * big).fill(-Infinity), paint = new Float32Array(big * big * 4);
  const light = view(LIGHT);
  meshes.forEach(({ color }, m) => {
    for (let t = 0; t < corners[m].length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => screen(corners[m][t + k]));
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (area >= 0) continue; // turned away
      const [p, q, r] = [0, 1, 2].map((k) => corners[m][t + k]);
      const u = q.map((v, i) => v - p[i]), w = r.map((v, i) => v - p[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const lit = 0.42 + 0.68 * Math.max(0, (n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / (Math.hypot(...n) || 1));
      const rgb = [0, 1, 2].map((i) => toSrgb(Math.min(1, color[t * 3 + i] * lit)));
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(big - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y += 1) {
        for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(big - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x += 1) {
          const share = [[b, c], [c, a], [a, b]].map(([i, j]) => ((j[0] - i[0]) * (y + 0.5 - i[1]) - (j[1] - i[1]) * (x + 0.5 - i[0])) / area);
          if (share.some((s) => s < -1e-6)) continue;
          const near = share[0] * a[2] + share[1] * b[2] + share[2] * c[2], at = y * big + x;
          if (near <= depth[at]) continue;
          depth[at] = near;
          paint.set([...rgb, 1], at * 4);
        }
      }
    }
  });
  // Three by three small dots make one smooth one.
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sum = [0, 0, 0, 0];
      for (let j = 0; j < 9; j += 1) {
        const at = ((y * 3 + Math.floor(j / 3)) * big + x * 3 + (j % 3)) * 4;
        for (let i = 0; i < 4; i += 1) sum[i] += paint[at + i];
      }
      rgba.set([...[0, 1, 2].map((i) => (sum[3] ? Math.round((sum[i] / sum[3]) * 255) : 0)), Math.round((sum[3] / 9) * 255)], (y * size + x) * 4);
    }
  }
  return pngBytes({ rgba, width: size, height: size });
}
