// Front, left side and back of one thing -> a 3D model. The shape maths is shared with the
// Photo to 3D web page (site/photo3d-build.js); this adds the three-file way, STL and a preview.
import { cutViews } from "../site/photo3d-cut.js";
import { toGlb } from "../site/photo3d-build.js";
import { buildModel } from "../site/photo3d-skin.js";
import { encodePng } from "../mcp/png.mjs";
import { LINEAR } from "../site/fill.mjs";
import { sideBySide } from "./show.mjs";

const { min, max, hypot, sin, cos, PI } = Math;
const asData = ({ width, height, rgba }) => ({ width, height, data: rgba });

/** True when one wide picture holds three views: three things of the same height on one line. */
export function isThreeViews(picture) {
  let cut;
  try { cut = cutViews(asData(picture)); } catch { return false; }
  if (cut.count !== 3) return false;
  const boxes = [cut.front, cut.side, cut.back], tall = boxes.map((b) => b.y1 - b.y0), h = max(...tall);
  return min(...tall) > h * 0.9 && max(...boxes.map((b) => b.y0)) - min(...boxes.map((b) => b.y0)) < h * 0.1;
}

/** One wide picture, or { front, side, back } as three pictures (side or back may be left out). */
export function cutThree({ wide, front, side, back }) {
  if (wide) {
    const cut = cutViews(asData(wide));
    if (cut.count !== 3) throw new Error(`one wide picture needs three views with clear space between: front, left side, back. ${cut.count} found`);
    return cut;
  }
  // Three files: each is cut alone, then laid side by side so the builder reads one sheet.
  const given = [front, side, back].map((p) => p && cutViews(asData(p)));
  const width = given.reduce((s, c) => s + (c ? c.width : 0), 0), height = max(...given.map((c) => c?.height || 0));
  const data = new Uint8Array(width * height * 4), mask = new Uint8Array(width * height).fill(1), out = { width, height, data, back_mask: mask };
  let x0 = 0;
  given.forEach((c, n) => {
    if (!c) return;
    for (let y = 0; y < c.height; y += 1) {
      data.set(c.data.subarray(y * c.width * 4, (y + 1) * c.width * 4), (y * width + x0) * 4);
      mask.set(c.back_mask.subarray(y * c.width, (y + 1) * c.width), y * width + x0);
    }
    const box = c.front;
    out[["front", "side", "back"][n]] = { ...box, x0: box.x0 + x0, x1: box.x1 + x0 };
    x0 += c.width;
  });
  out.key = given.find(Boolean).key;
  out.count = given.filter(Boolean).length;
  return out;
}

/** The model with its texture seen from a turn (degrees), flat lit or without light, as { width, height, rgba }. */
export function look({ positions: P, normals: N, uvs: UV, texture: T, index }, yaw, size = 320, { light: lit = true } = {}) {
  const a = (yaw * PI) / 180, co = cos(a), si = sin(a), rgba = new Uint8Array(size * size * 4), near = new Float32Array(size * size).fill(-1e9);
  for (let i = 0; i < size * size; i += 1) rgba.set([34, 40, 44, 255], i * 4);
  let wide = 0, top = 0;
  for (let i = 0; i < P.length; i += 3) { wide = max(wide, hypot(P[i], P[i + 2])); top = max(top, P[i + 1]); }
  const k = (size * 0.92) / max(top, wide * 2), at = (i) => [size / 2 + (P[i * 3] * co + P[i * 3 + 2] * si) * k, size * 0.96 - P[i * 3 + 1] * k, P[i * 3 + 2] * co - P[i * 3] * si];
  const screen = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  for (let t = 0; t < index.length; t += 3) {
    const ids = [index[t], index[t + 1], index[t + 2]], [p, q, r] = ids.map(at), area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    if (!area) continue;
    for (let y = max(0, min(p[1], q[1], r[1]) | 0); y <= min(size - 1, max(p[1], q[1], r[1])); y += 1) for (let x = max(0, min(p[0], q[0], r[0]) | 0); x <= min(size - 1, max(p[0], q[0], r[0])); x += 1) {
      const u = ((q[0] - x - 0.5) * (r[1] - y - 0.5) - (q[1] - y - 0.5) * (r[0] - x - 0.5)) / area, v = ((r[0] - x - 0.5) * (p[1] - y - 0.5) - (r[1] - y - 0.5) * (p[0] - x - 0.5)) / area, w = 1 - u - v;
      if (u < -0.01 || v < -0.01 || w < -0.01) continue;
      const i = y * size + x, deep = u * p[2] + v * q[2] + w * r[2];
      if (deep <= near[i]) continue;
      near[i] = deep;
      const mix = (from, c) => u * from[ids[0] * 3 + c] + v * from[ids[1] * 3 + c] + w * from[ids[2] * 3 + c];
      const facing = mix(N, 2) * co - mix(N, 0) * si, light = lit ? 0.55 + 0.45 * max(0, facing) + 0.15 * max(0, mix(N, 1)) : 1;
      const spot = (c, most) => min(most - 1, max(0, ((u * UV[ids[0] * 2 + c] + v * UV[ids[1] * 2 + c] + w * UV[ids[2] * 2 + c]) * most) | 0)), at = (spot(1, T.height) * T.width + spot(0, T.width)) * 4;
      for (let c = 0; c < 3; c += 1) rgba[i * 4 + c] = lit ? screen(min(1, LINEAR[T.data[at + c]] * light)) : T.data[at + c];
    }
  }
  return { width: size, height: size, rgba };
}

/** A closed STL in millimetres. */
export function toStl({ positions: P, index }, heightCm) {
  const k = (heightCm * 10) / 1.7, out = Buffer.alloc(84 + (index.length / 3) * 50);
  out.writeUInt32LE(index.length / 3, 80);
  for (let t = 0; t < index.length; t += 3) for (let v = 0; v < 3; v += 1) {
    const i = index[t + v] * 3;
    // STL has Z up.
    [P[i], -P[i + 2], P[i + 1]].forEach((n, c) => out.writeFloatLE(n * k, 84 + (t / 3) * 50 + 12 + v * 12 + c * 4));
  }
  return out;
}

/** Pictures -> { glb, stl, preview, count, triangles, notes }. The preview shows front, left, back, right and a corner. */
export function makeFromViews(pictures, { heightCm = 10 } = {}) {
  const cut = cutThree(pictures), model = buildModel(cut), { texture: t } = model, k = heightCm / 170;
  const sized = { ...model, positions: model.positions.map((v) => v * k) };
  return {
    model, count: cut.count, notes: model.notes, triangles: model.triangles,
    glb: toGlb(sized, encodePng(t.width, t.height, t.data)), stl: toStl(model, heightCm),
    preview: sideBySide([0, 90, 180, -90, 35].map((yaw) => look(model, yaw))),
  };
}
