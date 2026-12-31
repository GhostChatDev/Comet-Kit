// Photo to 3D, the maths: cut a picture into views, fill a block of small cubes where the
// views agree (with rounded cross-sections), and wrap a smooth coloured surface round them.
// Pictures are { width, height, data } with RGBA bytes. No page, no library: Node tests it too.
const { min, max, abs, sqrt, round, hypot } = Math;

/** Foreground mask and boxes of the views, left to right. Throws a sentence a person can act on. */
export function cutViews({ width: w, height: h, data }) {
  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => data.subarray(i * 4, i * 4 + 4));
  const clear = corners.filter((c) => c[3] < 128).length >= 2;
  const key = [0, 1, 2].map((k) => corners.map((c) => c[k]).sort((a, b) => a - b)[1]);
  const far = (i) => data[i * 4 + 3] >= 128 && (clear || abs(data[i * 4] - key[0]) + abs(data[i * 4 + 1] - key[1]) + abs(data[i * 4 + 2] - key[2]) > 60);
  const back = new Uint8Array(w * h), list = [];
  // Background is what the edge can reach, so light patches inside the subject stay.
  const reach = (i) => { if (!back[i] && !far(i)) { back[i] = 1; list.push(i); } };
  for (let x = 0; x < w; x += 1) { reach(x); reach((h - 1) * w + x); }
  for (let y = 0; y < h; y += 1) { reach(y * w); reach(y * w + w - 1); }
  while (list.length) {
    const i = list.pop(), x = i % w;
    if (x > 0) reach(i - 1); if (x < w - 1) reach(i + 1);
    if (i >= w) reach(i - w); if (i < w * (h - 1)) reach(i + w);
  }
  let rim = 0;
  for (let x = 0; x < w; x += 1) rim += back[x] + back[(h - 1) * w + x];
  for (let y = 0; y < h; y += 1) rim += back[y * w] + back[y * w + w - 1];
  if (rim < (w + h) * 1.4) throw new Error("The background is not plain. Use a picture with one flat colour behind the subject.");
  const used = Array.from({ length: w }, (_, x) => { let n = 0; for (let y = 0; y < h; y += 1) n += 1 - back[y * w + x]; return n > 1; });
  let spans = [], from = -1;
  for (let x = 0; x <= w; x += 1) {
    if (x < w && used[x]) { if (from < 0) from = x; } else if (from >= 0) { spans.push([from, x]); from = -1; }
  }
  const boxes = spans.map(([x0, x1]) => {
    let y0 = h, y1 = 0, area = 0;
    for (let y = 0; y < h; y += 1) for (let x = x0; x < x1; x += 1) if (!back[y * w + x]) { y0 = min(y0, y); y1 = max(y1, y + 1); area += 1; }
    return { x0, x1, y0, y1, area };
  });
  const biggest = max(0, ...boxes.map((b) => b.area));
  const views = boxes.filter((b) => b.area > biggest * 0.15 && b.y1 - b.y0 > 7);
  if (!views.length) throw new Error("Nothing was found on the background. Try another picture.");
  if (views.length === 2) throw new Error("Two figures were found. Use one, or three: front, left side and back.");
  // 1 view, or front/side/back; a four-view Comet Kit sheet is top, side, front, back.
  const named = views.length === 4 ? { side: views[1], front: views[2], back: views[3] } : views.length >= 3 ? { front: views[0], side: views[1], back: views[2] } : { front: views[0] };
  return { ...named, count: Object.keys(named).length, back_mask: back, width: w, height: h, data };
}

/** One view resized to W x H: mask, and colours spread outwards so an edge never samples background. */
function view(cut, box, W, H) {
  const mask = new Uint8Array(W * H), rgb = new Uint8Array(W * H * 3), done = new Uint8Array(W * H);
  let wave = [];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const sx = box.x0 + min(box.x1 - box.x0 - 1, ((x + 0.5) * (box.x1 - box.x0) / W) | 0), sy = box.y0 + min(box.y1 - box.y0 - 1, ((y + 0.5) * (box.y1 - box.y0) / H) | 0), s = sy * cut.width + sx, i = y * W + x;
    if (cut.back_mask[s]) continue;
    mask[i] = done[i] = 1; rgb.set(cut.data.subarray(s * 4, s * 4 + 3), i * 3); wave.push(i);
  }
  while (wave.length) {
    const next = [];
    for (const i of wave) for (const j of [i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j < 0 || j >= W * H || done[j]) continue;
      done[j] = 1; rgb.copyWithin(j * 3, i * 3, i * 3 + 3); next.push(j);
    }
    wave = next;
  }
  return { mask, rgb, W, H };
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

/** The filled cubes. Returns { W, H, D, solid, at(x, y, z), views }: y up, z towards the viewer. */
export function fill(cut, size = 110) {
  const box = cut.front, aspect = (box.x1 - box.x0) / (box.y1 - box.y0);
  const H = max(8, round(min(size, size * 1.5 / aspect))), W = max(4, round(H * aspect));
  const front = view(cut, box, W, H), rows = { mid: new Float32Array(W * H), half: new Float32Array(W * H) };
  for (let r = 0; r < H; r += 1) runs(front.mask, r * W, 1, W, rows.mid, rows.half);
  let D, side = null, back = null, depth = null;
  if (cut.side) {
    D = max(4, min(size * 2, round(H * (cut.side.x1 - cut.side.x0) / (cut.side.y1 - cut.side.y0))));
    // A left side view faces left; turned round here, so column 0 is the back.
    side = view(cut, cut.side, D, H);
    for (let r = 0; r < H; r += 1) for (let a = r * D, b = a + D - 1; a < b; a += 1, b -= 1) {
      [side.mask[a], side.mask[b]] = [side.mask[b], side.mask[a]];
      for (let k = 0; k < 3; k += 1) [side.rgb[a * 3 + k], side.rgb[b * 3 + k]] = [side.rgb[b * 3 + k], side.rgb[a * 3 + k]];
    }
    side.mid = new Float32Array(D * H); side.half = new Float32Array(D * H);
    for (let r = 0; r < H; r += 1) runs(side.mask, r * D, 1, D, side.mid, side.half);
  } else {
    // One picture: as deep as the part is wide or tall, whichever is less, rounded at the edge.
    const cols = { mid: new Float32Array(W * H), half: new Float32Array(W * H) };
    for (let x = 0; x < W; x += 1) runs(front.mask, x, W, H, cols.mid, cols.half);
    depth = Float32Array.from(front.mask, (m, i) => {
      if (!m) return 0;
      const a = rows.half[i], b = cols.half[i], x = (i % W - rows.mid[i]) / a, y = ((i / W | 0) - cols.mid[i]) / b;
      return min(a * sqrt(max(0, 1 - x * x * 0.9)), b * sqrt(max(0, 1 - y * y * 0.9)), H * 0.14) * 0.85;
    });
    D = max(4, 2 * Math.ceil(depth.reduce((m, v) => max(m, v), 0)) + 2);
  }
  // The back view, turned round to match the front: it shapes and widens the rear half.
  let rear = null;
  if (cut.back) {
    back = view(cut, cut.back, W, H);
    rear = { mask: Uint8Array.from(back.mask, (_, i) => back.mask[i - (i % W) + W - 1 - (i % W)]), mid: new Float32Array(W * H), half: new Float32Array(W * H) };
    for (let r = 0; r < H; r += 1) runs(rear.mask, r * W, 1, W, rear.mid, rear.half);
  }
  // How tall the side outline is in each column: a thin part that sticks out (tail, nose) is that thin across too.
  let tall = null;
  if (side) {
    const mid = new Float32Array(D * H);
    tall = new Float32Array(D * H);
    for (let z = 0; z < D; z += 1) runs(side.mask, z, D, H, mid, tall);
  }
  const solid = new Uint8Array(W * H * D);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const r = H - 1 - y, i = r * W + x;
    if (!front.mask[i] && !rear?.mask[i]) continue;
    for (let z = 0; z < D; z += 1) {
      let inside;
      if (side) {
        const s = r * D + z;
        if (!side.mask[s]) continue;
        const face = rear && (z < side.mid[s] ? rear.mask[i] || !front.mask[i] : !front.mask[i]) ? rear : { mask: front.mask, ...rows };
        if (!face.mask[i]) continue;
        const a = (x - face.mid[i]) / face.half[i], b = (z - side.mid[s]) / side.half[s];
        inside = abs(a) ** 2.4 + abs(b) ** 2.4 <= 1.08 && abs(x - face.mid[i]) <= max(1, tall[s] * 1.15);
      } else inside = front.mask[i] && abs(z - (D - 1) / 2) <= max(0.6, depth[i]);
      if (inside) solid[(y * D + z) * W + x] = 1;
    }
  }
  if (!solid.includes(1)) throw new Error("The views do not fit together. Make the front and side the same height.");
  return { W, H, D, solid, views: { front, side, back } };
}

/** A smooth surface round the cubes (surface nets), with a colour per point from the pictures. */
export function surface({ W, H, D, solid, views }) {
  const nx = W + 4, ny = H + 4, nz = D + 4, id = (x, y, z) => (z * ny + y) * nx + x;
  let field = new Float32Array(nx * ny * nz);
  for (let y = 0; y < H; y += 1) for (let z = 0; z < D; z += 1) for (let x = 0; x < W; x += 1) field[id(x + 2, y + 2, z + 2)] = solid[(y * D + z) * W + x];
  for (const step of [1, nx, nx * ny, 1, nx, nx * ny]) field = field.map((v, i) => (2 * v + (field[i - step] || 0) + (field[i + step] || 0)) / 4);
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
  const count = points.length, positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), colors = new Float32Array(count * 3);
  const unit = 1.7 / H; // metres a cube: the model is 1.7 m tall, standing on the floor
  points.forEach((p, i) => positions.set([(p[0] - 1.5 - W / 2) * unit, (p[1] - 1.5) * unit, (p[2] - 1.5 - D / 2) * unit], i * 3));
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((v) => v * 3), P = positions;
    const e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), f = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k += 1) normals[v + k] += n[k];
  }
  const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const { front, side, back } = views;
  points.forEach((p, i) => {
    const l = hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k += 1) normals[i * 3 + k] /= l;
    const [nX, , nZ] = normals.subarray(i * 3, i * 3 + 3);
    const x = max(0, min(W - 1, round(p[0] - 2))), r = H - 1 - max(0, min(H - 1, round(p[1] - 2))), z = max(0, min(D - 1, round(p[2] - 2)));
    // Each way of looking paints what faces it.
    let wf = max(0, nZ) ** 4, wb = max(0, -nZ) ** 4, ws = side ? abs(nX) ** 4 : 0;
    if (wf + wb + ws < 0.05) { if (nZ >= 0) wf = 1; else wb = 1; }
    for (let k = 0; k < 3; k += 1) {
      const f = front.rgb[(r * W + x) * 3 + k];
      const b = back ? back.rgb[(r * W + W - 1 - x) * 3 + k] : f * 0.8;
      const s = side ? side.rgb[(r * D + z) * 3 + k] : 0;
      colors[i * 3 + k] = linear((wf * f + wb * b + ws * s) / (wf + wb + ws) / 255);
    }
  });
  return { positions, normals, colors, index: Uint32Array.from(index), triangles: index.length / 3 };
}

/** A GLB file (metres, Y up, colour on the points) that Godot and Blender open. */
export function toGlb({ positions, normals, colors, index }) {
  const parts = [positions, normals, colors, index], low = [0, 1, 2].map(() => Infinity), high = [0, 1, 2].map(() => -Infinity);
  positions.forEach((v, i) => { low[i % 3] = min(low[i % 3], v); high[i % 3] = max(high[i % 3], v); });
  let offset = 0;
  const bufferViews = parts.map((a) => { const v = { buffer: 0, byteOffset: offset, byteLength: a.byteLength }; offset += a.byteLength; return v; });
  const accessors = parts.map((a, i) => ({ bufferView: i, componentType: i === 3 ? 5125 : 5126, count: i === 3 ? a.length : a.length / 3, type: i === 3 ? "SCALAR" : "VEC3", ...(i ? {} : { min: low, max: high }) }));
  const doc = { asset: { version: "2.0", generator: "Comet Kit Photo to 3D" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "model" }], materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 } }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }], accessors, bufferViews, buffers: [{ byteLength: offset }] };
  let text = JSON.stringify(doc);
  text += " ".repeat((4 - (text.length % 4)) % 4);
  const out = new Uint8Array(28 + text.length + offset), head = new DataView(out.buffer);
  [0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  out.set(new TextEncoder().encode(text), 20);
  head.setUint32(20 + text.length, offset, true); head.setUint32(24 + text.length, 0x004e4942, true);
  parts.forEach((a, i) => out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), 28 + text.length + bufferViews[i].byteOffset));
  return out;
}
