// The solved part of a face: smooth waves that move the form, a soft field of skin tone, and the
// eyes' own place. The numbers are in people/*.json; a solver found them, plain sums read them.
import { toLinear, toSrgb } from "./look-light.js";

const { exp, floor, abs, min, max, hypot } = Math;

/** The waves fade out down the neck, so the head never tears from the body. */
export const fade = (y) => { const t = min(1, max(0, (y + 0.62) / 0.14)); return t * t * (3 - 2 * t); };

/** How far the waves move a point, in head units. Left and right are one wave unless sym is 0. */
export function shiftAt(waves, x, y, z) {
  let dx = 0, dy = 0, dz = 0;
  const k = fade(y);
  if (!k) return [0, 0, 0];
  for (let i = 0; i < waves.length; i += 1) {
    const [qx, qy, qz, r, sym, cx, cy, cz] = waves[i];
    const near = (y - qy) * (y - qy) + (z - qz) * (z - qz), rr = r * r;
    if (near > 12 * rr) continue;
    const a = exp(-(near + (x - qx) * (x - qx)) / rr), b = sym ? exp(-(near + (x + qx) * (x + qx)) / rr) : 0;
    dx += cx * (a - b);
    dy += cy * (a + b);
    dz += cz * (a + b);
  }
  return [dx * k, dy * k, dz * k];
}

// The same sum kept on a grid that is filled only where it is asked for: a bake asks millions of times.
const LOW = [-0.72, -0.64, -0.62], HIGH = [0.72, 0.72, 0.78], CELL = 0.0085;
function grid(waves) {
  const n = LOW.map((v, i) => Math.ceil((HIGH[i] - v) / CELL) + 2);
  const at = new Float32Array(n[0] * n[1] * n[2] * 3), have = new Uint8Array(n[0] * n[1] * n[2]);
  // A round wave is the product of three short ones, one for each direction: those are kept in tables, and shiftAt's sum
  // becomes a few products. [x, x mirrored, y, z] for every wave and grid line.
  const many = waves.length, line = (axis, sign) => { const out = new Float64Array(many * n[axis]); waves.forEach((w, s) => { for (let i = 0; i < n[axis]; i += 1) out[i * many + s] = exp(-((LOW[axis] + i * CELL - sign * w[axis]) ** 2) / (w[3] * w[3])); }); return out; };
  const X = line(0, 1), M = line(0, -1), Y = line(1, 1), Z = line(2, 1), push = new Float64Array(many * 4), least = exp(-12);
  waves.forEach(([, , , , sym, cx, cy, cz], s) => push.set([sym ? 1 : 0, cx, cy, cz], s * 4));
  const node = (i, j, k) => {
    const c = (k * n[1] + j) * n[0] + i;
    if (!have[c]) {
      const f = fade(LOW[1] + j * CELL); let dx = 0, dy = 0, dz = 0;
      if (f) for (let s = 0, x = i * many, y = j * many, z = k * many, q = 0; s < many; s += 1, q += 4) {
        const near = Y[y + s] * Z[z + s]; if (near < least) continue;
        const a = near * X[x + s], b = push[q] ? near * M[x + s] : 0;
        dx += push[q + 1] * (a - b); dy += push[q + 2] * (a + b); dz += push[q + 3] * (a + b);
      }
      at[c * 3] = dx * f; at[c * 3 + 1] = dy * f; at[c * 3 + 2] = dz * f; have[c] = 1;
    }
    return c * 3;
  };
  return (x, y, z) => {
    if (x < LOW[0] || y < LOW[1] || z < LOW[2] || x > HIGH[0] || y > HIGH[1] || z > HIGH[2]) return [0, 0, 0];
    const u = (x - LOW[0]) / CELL, v = (y - LOW[1]) / CELL, w = (z - LOW[2]) / CELL;
    const i = floor(u), j = floor(v), k = floor(w), a = u - i, b = v - j, c = w - k;
    const out = [0, 0, 0];
    for (let q = 0; q < 8; q += 1) {
      const s = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c), o = node(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2));
      out[0] += at[o] * s; out[1] += at[o + 1] * s; out[2] += at[o + 2] * s;
    }
    return out;
  };
}

/** The solved tone at a place in head units, as three factors on the linear skin colour. */
export function toneAt(table, X, y, z) {
  const x = abs(X), { all, wide, spots } = table.tone, sum = [0, 0, 0], wideness = (table.tone.reach || 0.075) ** 2;
  let weight = 0.02;
  for (let i = 0; i < wide.length; i += 1) {
    const [qx, qy, qz, r, g, b] = wide[i], far = ((x - qx) * (x - qx) + (y - qy) * (y - qy) + (z - qz) * (z - qz)) / wideness;
    if (far > 16) continue; // less than a ten millionth
    const k = exp(-far);
    weight += k; sum[0] += r * k; sum[1] += g * k; sum[2] += b * k;
  }
  const out = sum.map((v, i) => all[i] + v / weight);
  for (let s = 0; s < spots.length; s += 1) {
    const q = spots[s], far = ((x - q[0]) * (x - q[0]) + (y - q[1]) * (y - q[1]) + (z - q[2]) * (z - q[2])) / (0.022 * 0.022);
    if (far > 16) continue;
    const k = exp(-far);
    out[0] += q[3] * k; out[1] += q[4] * k; out[2] += q[5] * k;
  }
  return out.map(exp);
}

/** A colour (sRGB 0 to 255) times factors in linear light. */
export const tinted = (colour, by) => colour.map((v, i) => toSrgb(toLinear(v) * by[i]));

/** The warp of one person's head. `field` gives the head's place; points are metres. */
export function warpOf(field, table) {
  const { centre: c, H } = field, read = grid(table.waves);
  const shift = (p) => read((p[0] - c[0]) / H, (p[1] - c[1]) / H, (p[2] - c[2]) / H);
  const move = (p) => { const d = shift(p); return [p[0] + d[0] * H, p[1] + d[1] * H, p[2] + d[2] * H]; };
  // The way back, by trying: the waves are gentle, so a few turns are enough.
  const back = (p) => {
    let q = p;
    for (let i = 0; i < 4; i += 1) { const d = shift(q); q = [p[0] - d[0] * H, p[1] - d[1] * H, p[2] - d[2] * H]; }
    return q;
  };
  /** A normal at p, carried along: the inverse transpose of the warp's slope. */
  const turn = (p, n) => {
    const e = 0.004 * H;
    const col = [0, 1, 2].map((k) => {
      const hi = [...p], lo = [...p];
      hi[k] += e; lo[k] -= e;
      const a = move(hi), b = move(lo);
      return [(a[0] - b[0]) / (2 * e), (a[1] - b[1]) / (2 * e), (a[2] - b[2]) / (2 * e)];
    });
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const co = [cross(col[1], col[2]), cross(col[2], col[0]), cross(col[0], col[1])];
    const out = [0, 1, 2].map((i) => co[0][i] * n[0] + co[1][i] * n[1] + co[2][i] * n[2]);
    const long = hypot(...out) || 1;
    return out.map((v) => v / long);
  };
  return { move, back, turn };
}

/** The field with the warp laid on it: what the skin bake walks on. */
export function warpField(field, warp) {
  const through = (f) => (x, y, z) => f(...warp.back([x, y, z]));
  return { ...field, back: warp.back, distance: through(field.distance), skin: through(field.skin), head: through(field.head) };
}

/** A mesh moved by the warp: places, normals and, for hair, the strand's direction. */
export function warpMesh(mesh, warp) {
  const count = mesh.positions.length / 3, positions = new Float32Array(count * 3), normals = new Float32Array(count * 3);
  for (let v = 0; v < count; v += 1) {
    const p = [mesh.positions[v * 3], mesh.positions[v * 3 + 1], mesh.positions[v * 3 + 2]];
    positions.set(warp.move(p), v * 3);
    normals.set(warp.turn(p, [mesh.normals[v * 3], mesh.normals[v * 3 + 1], mesh.normals[v * 3 + 2]]), v * 3);
  }
  return { ...mesh, positions, normals };
}

/** The eye's picture with the solved tints: one for the iris, one for the white. */
function tintedEye(map, { colour, white }) {
  if (!colour) return map;
  const rgb = Uint8Array.from(map.rgb), { w, h } = map;
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const out = hypot(((i + 0.5) / w) * 2 - 1, ((j + 0.5) / h) * 2 - 1), part = 1 / (1 + exp((out - map.iris) * 60)), at = (j * w + i) * 3;
    // The catch light is the lamp's own colour, not the eye's.
    const glint = out < map.iris * 0.75 ? min(1, max(0, (rgb[at + 2] - 150) / 60)) : 0;
    const by = colour.map((v, k) => exp((v * part + white[k] * (1 - part)) * (1 - glint)));
    rgb.set(tinted([rgb[at], rgb[at + 1], rgb[at + 2]], by).map((v) => min(255, Math.round(v))), at);
  }
  return { ...map, rgb };
}

/** The eyes in their solved places: a move, a size and an iris, the same on both sides. */
export function warpEyes(meshes, field, table) {
  const { centre: c, H, marks: { eye } } = field, { move, grow, iris } = table.eye, warp = warpOf(field, table);
  const size = exp(grow), inner = exp(-iris), map = tintedEye(meshes[0].map, table.eye);
  return meshes.map((mesh, n) => {
    const side = n === 0 ? 1 : -1, old = [c[0] + side * eye.x * H, c[1] + eye.y * H, c[2] + eye.z * H];
    const at = warp.move(old).map((v, k) => v + move[k] * H * (k ? 1 : side));
    const positions = Float32Array.from(mesh.positions, (v, i) => at[i % 3] + (v - old[i % 3]) * size);
    const uv = Float32Array.from(mesh.uv, (v) => 0.5 + (v - 0.5) * inner);
    return { ...mesh, positions, uv, map };
  });
}
