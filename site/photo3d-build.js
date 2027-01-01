// Photo to 3D, the maths: fill a block of small cubes where the views (cut out by photo3d-cut.js)
// agree, with rounded cross-sections, and wrap a smooth surface round them (photo3d-skin.js colours it).
// Pictures are { width, height, data } with RGBA bytes. No page, no library: Node tests it too.
import { pieces } from "./photo3d-cut.js";
import { depthAlone, depthBeside, middleLine } from "./photo3d-depth.js";
import { holdThin } from "./photo3d-thin.js";

const { min, max, abs, round, hypot } = Math;

/** One view resized to W x H: where the figure is. */
function view(cut, box, W, H) {
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const sx = box.x0 + min(box.x1 - box.x0 - 1, ((x + 0.5) * (box.x1 - box.x0) / W) | 0), sy = box.y0 + min(box.y1 - box.y0 - 1, ((y + 0.5) * (box.y1 - box.y0) / H) | 0);
    mask[y * W + x] = 1 - cut.back_mask[sy * cut.width + sx];
  }
  return { mask, ...holdThin(mask, cut, box, W, H) };
}

/** Views that stand on one line get one height: a sword over the head in front does not stretch the others. */
export function level(cut) {
  const names = ["front", "side", "back"].filter((n) => cut[n]), y0 = min(...names.map((n) => cut[n].y0)), y1 = max(...names.map((n) => cut[n].y1));
  if (names.some((n) => y1 - cut[n].y1 > (y1 - y0) * 0.02)) return cut;
  return { ...cut, ...Object.fromEntries(names.map((n) => [n, { ...cut[n], y0, y1 }])) };
}

/** For every filled cell of a line: the middle and half length of the run it belongs to. */
function runs(mask, start, step, n, mid, half) {
  for (let i = 0; i < n;) {
    if (!mask[start + i * step]) { i += 1; continue; }
    let j = i;
    while (j < n && mask[start + j * step]) j += 1;
    for (let k = i; k < j; k += 1) { mid[start + k * step] = (i + j - 1) / 2; half[start + k * step] = (j - i) / 2; }
    i = j;
  }
}

/** The filled cubes. Returns { W, H, D, solid, hold, thin }: y up, z towards the viewer; hold: the cubes of thin parts; thin: { thicker, left }, how many were made thicker or left out. */
export function fill(picture, size = 110) {
  const cut = level(picture);
  const box = cut.front, aspect = (box.x1 - box.x0) / (box.y1 - box.y0);
  const H = max(8, round(min(size, size * 1.5 / aspect))), W = max(4, round(H * aspect));
  const front = view(cut, box, W, H), rows = { mid: new Float32Array(W * H), half: new Float32Array(W * H) };
  for (let r = 0; r < H; r += 1) runs(front.mask, r * W, 1, W, rows.mid, rows.half);
  let D, side = null, depth = null, line = null;
  if (cut.side) {
    D = max(4, min(size * 2, round(H * (cut.side.x1 - cut.side.x0) / (cut.side.y1 - cut.side.y0))));
    // A left side view faces left; turned round here, so column 0 is the back.
    side = view(cut, cut.side, D, H);
    for (let r = 0; r < H; r += 1) for (let a = r * D, b = a + D - 1; a < b; a += 1, b -= 1) [side.mask[a], side.mask[b]] = [side.mask[b], side.mask[a]];
    side.mid = new Float32Array(D * H); side.half = new Float32Array(D * H);
    for (let r = 0; r < H; r += 1) runs(side.mask, r * D, 1, D, side.mid, side.half);
    side.main = Array.from({ length: H }, (_, r) => { let best = -1; for (let z = 0; z < D; z += 1) if (side.mask[r * D + z] && (best < 0 || side.half[r * D + z] > side.half[best])) best = r * D + z; return best < 0 ? -1 : side.mid[best]; });
    line = middleLine(side.main, H);
    Object.assign(rows, depthBeside(front.mask, W, H));
  } else {
    depth = depthAlone(front.mask, W, H);
    D = max(4, 2 * Math.ceil(depth.reduce((m, v) => max(m, v), 0)) + 2);
  }
  // The back view, turned round to match the front: it shapes and widens the rear half.
  let rear = null;
  if (cut.back) {
    const back = view(cut, cut.back, W, H);
    const flip = (list) => Uint8Array.from(list, (_, i) => list[i - (i % W) + W - 1 - (i % W)]);
    rear = { ...back, mask: flip(back.mask), thin: flip(back.thin), mid: new Float32Array(W * H), half: new Float32Array(W * H) };
    for (let r = 0; r < H; r += 1) runs(rear.mask, r * W, 1, W, rear.mid, rear.half);
    if (side) Object.assign(rear, depthBeside(rear.mask, W, H));
  }
  // How tall the side outline is in each column: a thin part that sticks out (tail, nose) is that thin across too.
  let tall = null;
  if (side) {
    const mid = new Float32Array(D * H);
    tall = new Float32Array(D * H);
    for (let z = 0; z < D; z += 1) runs(side.mask, z, D, H, mid, tall);
  }
  const solid = new Uint8Array(W * H * D), hold = new Uint8Array(W * H * D);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const r = H - 1 - y, i = r * W + x;
    if (!front.mask[i] && !rear?.mask[i]) continue;
    if (front.thin[i] || rear?.thin[i]) {
      // Thin things are two blocks deep, on the middle line, whatever the side view shows there.
      const z = max(0, min(D - 2, round(line ? line[r] : (D - 1) / 2 + 0.5) - 1));
      for (const q of [z, z + 1]) solid[(y * D + q) * W + x] = hold[(y * D + q) * W + x] = 1;
      if (!side || front.thin[i]) continue;
    }
    for (let z = 0; z < D; z += 1) {
      let inside;
      if (side) {
        const s = r * D + z;
        if (!side.mask[s]) continue;
        const from = side.mid[s] - side.half[s], to = side.mid[s] + side.half[s], calm = (to - from) * 0.3, mid = min(to - calm, max(from + calm, line[r]));
        const face = rear && (z < mid ? rear.mask[i] || !front.mask[i] : !front.mask[i]) ? rear : { mask: front.mask, ...rows };
        if (!face.mask[i]) continue;
        // The body reaches as far as the side view does; an arm beside it only as far as it is round, and only once.
        const reach = z < mid ? mid - from : to - mid, arm = side.mid[s] === side.main[r] ? min(face.round[i], reach) : -1;
        inside = abs(z - mid) <= max(arm < 0 ? -1 : 0.6, arm + (reach * face.share[i] - arm) * face.body[i]) && abs(x - face.mid[i]) <= max(1, tall[s] * 1.15);
      } else inside = front.mask[i] && abs(z - (D - 1) / 2) <= max(0.6, depth[i]);
      if (inside) solid[(y * D + z) * W + x] = 1;
    }
  }
  if (!solid.includes(1)) throw new Error("The views do not fit together. Make the front and side the same height.");
  const { part, sizes } = pieces(solid, W, D, H), biggest = sizes.indexOf(max(...sizes)), held = sizes.map(() => 0);
  for (let i = 0; i < solid.length; i += 1) held[part[i]] += hold[i];
  // A loose thin part is left out, and said; anything else that is loose is a torn figure.
  const sticks = sizes.map((n, k) => k !== biggest && n > 0 && held[k] > n * 0.6), rest = sizes.reduce((a, n, k) => a + (k === biggest || sticks[k] ? 0 : n), 0), loose = sticks.filter(Boolean).length;
  if (rest > sizes[biggest] * 0.004) throw new Error("Parts of the figure came loose: the model is not in one piece. Use a picture where every part touches the body, on a plain bright green background.");
  for (let i = 0; i < solid.length; i += 1) if (part[i] !== biggest) solid[i] = hold[i] = 0;
  const most = (k) => max(front[k], rear?.[k] || 0);
  return { W, H, D, solid, hold, thin: { thicker: max(0, most("thicker") - loose), left: most("left") + loose + (cut.sticks || 0) } };
}

/** A smooth surface round the cubes (surface nets): points in cubes, the same in metres, and normals. */
export function surface({ W, H, D, solid, hold }) {
  const nx = W + 4, ny = H + 4, nz = D + 4, id = (x, y, z) => (z * ny + y) * nx + x;
  let field = new Float32Array(nx * ny * nz);
  for (let y = 0; y < H; y += 1) for (let z = 0; z < D; z += 1) for (let x = 0; x < W; x += 1) field[id(x + 2, y + 2, z + 2)] = solid[(y * D + z) * W + x];
  for (const step of [1, nx, nx * ny, 1, nx, nx * ny]) field = field.map((v, i) => (2 * v + (field[i - step] || 0) + (field[i + step] || 0)) / 4);
  if (hold?.includes(1)) {
    // Smoothed twice a thin part would melt away: there once is enough.
    let once = new Float32Array(nx * ny * nz);
    for (let y = 0; y < H; y += 1) for (let z = 0; z < D; z += 1) for (let x = 0; x < W; x += 1) once[id(x + 2, y + 2, z + 2)] = hold[(y * D + z) * W + x];
    for (const step of [1, nx, nx * ny]) once = once.map((v, i) => (2 * v + (once[i - step] || 0) + (once[i + step] || 0)) / 4);
    field = field.map((v, i) => max(v, once[i]));
  }
  const vert = new Int32Array(nx * ny * nz).fill(-1), points = [], index = [], steps = [1, nx, nx * ny];
  const cell = (x, y, z) => {
    const c = id(x, y, z);
    if (vert[c] >= 0) return vert[c];
    const sum = [0, 0, 0];
    let n = 0;
    for (let a = 0; a < 3; a += 1) for (let k = 0; k < 4; k += 1) {
      const u = (a + 1) % 3, v = (a + 2) % 3, o = [0, 0, 0];
      o[u] = k & 1; o[v] = k >> 1;
      const from = c + o[0] + o[1] * nx + o[2] * nx * ny, p = field[from], q = field[from + steps[a]];
      if ((p >= 0.4) === (q >= 0.4)) continue;
      o[a] = (0.4 - p) / (q - p); sum[0] += o[0]; sum[1] += o[1]; sum[2] += o[2]; n += 1;
    }
    points.push([x + sum[0] / n, y + sum[1] / n, z + sum[2] / n]);
    return (vert[c] = points.length - 1);
  };
  for (let z = 1; z < nz - 1; z += 1) for (let y = 1; y < ny - 1; y += 1) for (let x = 1; x < nx - 1; x += 1) {
    const here = field[id(x, y, z)] >= 0.4;
    for (let a = 0; a < 3; a += 1) {
      if (here === (field[id(x, y, z) + steps[a]] >= 0.4)) continue;
      const q = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([du, dv]) => { const p = [x, y, z]; p[(a + 1) % 3] -= du; p[(a + 2) % 3] -= dv; return cell(...p); });
      if (!here) q.reverse();
      index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const count = points.length, positions = new Float32Array(count * 3), normals = new Float32Array(count * 3);
  const unit = 1.7 / H; // metres a cube: the model is 1.7 m tall, standing on the floor
  points.forEach((p, i) => positions.set([(p[0] - 1.5 - W / 2) * unit, (p[1] - 1.5) * unit, (p[2] - 1.5 - D / 2) * unit], i * 3));
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((v) => v * 3), P = positions;
    const e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), f = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k += 1) normals[v + k] += n[k];
  }
  for (let i = 0; i < count; i += 1) {
    const l = hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k += 1) normals[i * 3 + k] /= l;
  }
  return { points, positions, normals, index };
}

/** A GLB file (metres, Y up, the picture inside as a PNG) that Godot and Blender open. */
export function toGlb({ positions, normals, uvs, index }, png) {
  const parts = [positions, normals, uvs, index, png], low = [0, 1, 2].map(() => Infinity), high = [0, 1, 2].map(() => -Infinity);
  positions.forEach((v, i) => { low[i % 3] = min(low[i % 3], v); high[i % 3] = max(high[i % 3], v); });
  let offset = 0;
  const bufferViews = parts.map((a) => { const v = { buffer: 0, byteOffset: offset, byteLength: a.byteLength }; offset += (a.byteLength + 3) & ~3; return v; });
  const accessors = parts.slice(0, 4).map((a, i) => ({ bufferView: i, componentType: i === 3 ? 5125 : 5126, count: a.length / [3, 3, 2, 1][i], type: ["VEC3", "VEC3", "VEC2", "SCALAR"][i], ...(i ? {} : { min: low, max: high }) }));
  const doc = {
    asset: { version: "2.0", generator: "Comet Kit Photo to 3D" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "model" }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.8 } }], textures: [{ source: 0, sampler: 0 }], images: [{ name: "picture", bufferView: 4, mimeType: "image/png" }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }], accessors, bufferViews, buffers: [{ byteLength: offset }],
  };
  let text = JSON.stringify(doc);
  text += " ".repeat((4 - (text.length % 4)) % 4);
  const out = new Uint8Array(28 + text.length + offset), head = new DataView(out.buffer);
  [0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  out.set(new TextEncoder().encode(text), 20);
  head.setUint32(20 + text.length, offset, true); head.setUint32(24 + text.length, 0x004e4942, true);
  parts.forEach((a, i) => out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), 28 + text.length + bufferViews[i].byteOffset));
  return out;
}
