// A small picture of a model, drawn by hand (no browser), so it is the same every time.
import { pngBytes } from "../site/png.js";

const LIGHT = [-0.35, 0.75, 0.56];
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

// Seen by a camera turned `yaw` round the model and `pitch` above it: [right, up, toward].
const viewOf = (yaw, pitch) => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return ([x, y, z]) => [x * cy - z * sy, y * cp - (x * sy + z * cy) * sp, y * sp + (x * sy + z * cy) * cp];
};

/** The box these meshes take in that view: [[left, bottom], [right, top]]. */
export function reachOf(meshes, { yaw = -0.55, pitch = 0.36 } = {}) {
  const view = viewOf(yaw, pitch), box = [[Infinity, Infinity], [-Infinity, -Infinity]];
  for (const { position } of meshes) for (let v = 0; v < position.length; v += 3) {
    const p = view([position[v], position[v + 1], position[v + 2]]);
    for (const i of [0, 1]) [box[0][i], box[1][i]] = [Math.min(box[0][i], p[i]), Math.max(box[1][i], p[i])];
  }
  return box;
}

/**
 * The pixels of `meshes` = [{ position, color }] in the game's directions; colours linear.
 * `frame` = { scale, middle: [right, up] } keeps many pictures to one size; `fine` 3 makes smooth edges, 1 hard ones.
 */
export function drawModel(meshes, { width = 256, height = width, yaw = -0.55, pitch = 0.36, fine = 3, frame } = {}) {
  const wide = width * fine, tall = height * fine, view = viewOf(yaw, pitch);
  const corners = meshes.map(({ position }) => {
    const list = [];
    for (let v = 0; v < position.length; v += 3) list.push(view([position[v], position[v + 1], position[v + 2]]));
    return list;
  });
  const [low, high] = reachOf(meshes, { yaw, pitch });
  const scale = frame ? frame.scale * fine : Math.min((wide * 0.92) / (high[0] - low[0]), (tall * 0.92) / (high[1] - low[1]));
  const middle = frame ? frame.middle : [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2];
  const screen = (p) => [(p[0] - middle[0]) * scale + wide / 2, tall / 2 - (p[1] - middle[1]) * scale, p[2]];
  const depth = new Float32Array(wide * tall).fill(-Infinity), paint = new Float32Array(wide * tall * 4);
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
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(tall - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y += 1) {
        for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(wide - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x += 1) {
          const share = [[b, c], [c, a], [a, b]].map(([i, j]) => ((j[0] - i[0]) * (y + 0.5 - i[1]) - (j[1] - i[1]) * (x + 0.5 - i[0])) / area);
          if (share.some((s) => s < -1e-6)) continue;
          const near = share[0] * a[2] + share[1] * b[2] + share[2] * c[2], at = y * wide + x;
          if (near <= depth[at]) continue;
          depth[at] = near;
          paint.set([...rgb, 1], at * 4);
        }
      }
    }
  });
  // Small dots, `fine` by `fine`, make one.
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sum = [0, 0, 0, 0];
      for (let j = 0; j < fine * fine; j += 1) {
        const at = ((y * fine + Math.floor(j / fine)) * wide + x * fine + (j % fine)) * 4;
        for (let i = 0; i < 4; i += 1) sum[i] += paint[at + i];
      }
      rgba.set([...[0, 1, 2].map((i) => (sum[3] ? Math.round((sum[i] / sum[3]) * 255) : 0)), Math.round((sum[3] / (fine * fine)) * 255)], (y * width + x) * 4);
    }
  }
  return rgba;
}

/** A small picture of a model as a PNG. */
export async function pictureOf(meshes, size = 256) {
  return pngBytes({ rgba: drawModel(meshes, { width: size }), width: size, height: size });
}
