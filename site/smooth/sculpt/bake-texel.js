// The bake. Each texel of the light model walks along its normal to the true surface of its
// own piece and reads there the exact normal, the bend, how open the place is, and the fine
// relief with its material. No fine net is ever made.
import { raster, fillRound } from "../raster.js";
import { locate } from "./bake-fine.js";
import { paint } from "./bake-paint.js";
import { smooth } from "./bake-noise.js";

const { sqrt, min, max, abs, round } = Math;
const REACH = 0.018, EPS = 0.0012, BEND = 0.009;
const byte = (v) => (v <= 0 ? 0 : v >= 255 ? 255 : v + 0.5) | 0;
const half = (v) => (v > 1.3 ? 1.3 : v < -1.3 ? -1.3 : v);

// The other pieces that could shade something round this place.
const nearby = (list, x, y, z) => list.filter(({ box: b }) => {
  const u = max(b[0] - x, x - b[3], 0), v = max(b[1] - y, y - b[4], 0), w = max(b[2] - z, z - b[5], 0);
  return u * u + v * v + w * w < 0.11 * 0.11;
});

// Step out along the normal and see how much is in the way.
function openness(around, x, y, z, gx, gy, gz) {
  let shade = 0;
  for (let k = 0; k < 3; k++) {
    const far = k === 0 ? 0.012 : k === 1 ? 0.032 : 0.08;
    let near = far;
    for (let m = 0; m < around.length; m++) near = min(near, around[m].F(x + gx * far, y + gy * far, z + gz * far));
    shade += (max(0, far - near) / far) * (k === 0 ? 0.4 : 0.35);
  }
  return max(0.08, 1 - shade);
}

function bitangents(N, T) {
  const B = new Float32Array(N.length);
  for (let v = 0; v < N.length / 3; v++) {
    const [nx, ny, nz] = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], [tx, ty, tz, w] = [T[v * 4], T[v * 4 + 1], T[v * 4 + 2], T[v * 4 + 3]];
    const x = (ny * tz - nz * ty) * w, y = (nz * tx - nx * tz) * w, z = (nx * ty - ny * tx) * w, l = Math.hypot(x, y, z) || 1;
    B[v * 3] = x / l; B[v * 3 + 1] = y / l; B[v * 3 + 2] = z / l;
  }
  return B;
}

/** flat: the unwrapped low model, with `group` = the piece of each corner. */
export function bakeTexels(flat, list, size) {
  const { positions: P, normals: N, tangents: T, uv, indices: I, group } = flat;
  const colour = new Uint8Array(size * size * 3), normal = new Uint8Array(size * size * 3), orm = new Uint8Array(size * size * 3);
  const filled = new Uint8Array(size * size), B = bitangents(N, T);
  const at = { scale: {} }, spare = { scale: {} }, c = new Float64Array(5);
  const opened = new Map();
  let texels = 0, missed = 0;
  for (let f = 0; f < I.length; f += 3) {
    const ia = I[f], ib = I[f + 1], ic = I[f + 2], a = ia * 3, b = ib * 3, d = ic * 3;
    const piece = list[group[ia]], F = piece.F;
    const around = nearby(list, (P[a] + P[b] + P[d]) / 3, (P[a + 1] + P[b + 1] + P[d + 1]) / 3, (P[a + 2] + P[b + 2] + P[d + 2]) / 3);
    // How wide a texel is on the ground here: finer than this cannot be drawn.
    const long = Math.hypot(uv[ib * 2] - uv[ia * 2], uv[ib * 2 + 1] - uv[ia * 2 + 1]) * size || 1;
    const step = min(0.003, max(0.0007, (0.6 * Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2])) / long));
    raster(uv, ia, ib, ic, size, filled, (i, wa, wb, wc) => {
      texels++;
      let x = P[a] * wa + P[b] * wb + P[d] * wc, y = P[a + 1] * wa + P[b + 1] * wb + P[d + 1] * wc, z = P[a + 2] * wa + P[b + 2] * wb + P[d + 2] * wc;
      let nx = N[a] * wa + N[b] * wb + N[d] * wc, ny = N[a + 1] * wa + N[b + 1] * wb + N[d + 1] * wc, nz = N[a + 2] * wa + N[b + 2] * wb + N[d + 2] * wc;
      let l = sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= l; ny /= l; nz /= l;
      // Walk to the true surface: one step by the distance, one by how it changed.
      const d0 = F(x, y, z);
      let t = max(-REACH, min(REACH, -d0));
      let here = F(x + nx * t, y + ny * t, z + nz * t);
      if (abs(here) > 2e-4 && abs(here - d0) > 1e-6) {
        t = max(-REACH, min(REACH, t - (here * t) / (here - d0)));
        here = F(x + nx * t, y + ny * t, z + nz * t);
      }
      if (abs(here) > 0.003) { missed++; if (abs(d0) < abs(here)) { t = 0; here = d0; } }
      x += nx * t; y += ny * t; z += nz * t;
      // The exact normal there.
      let p = F(x + EPS, y - EPS, z - EPS), q = F(x - EPS, y - EPS, z + EPS), r = F(x - EPS, y + EPS, z - EPS), s = F(x + EPS, y + EPS, z + EPS);
      let gx = p - q - r + s, gy = -p - q + r + s, gz = -p + q - r + s;
      l = sqrt(gx * gx + gy * gy + gz * gz);
      if (l > 1e-9) { gx /= l; gy /= l; gz /= l; } else { gx = nx; gy = ny; gz = nz; }
      // The bend: how much farther from the surface the places round about are, on the whole.
      p = F(x + BEND, y - BEND, z - BEND); q = F(x - BEND, y - BEND, z + BEND); r = F(x - BEND, y + BEND, z - BEND); s = F(x + BEND, y + BEND, z + BEND);
      const bend = (p + q + r + s - 4 * here) / (2 * BEND * BEND);
      // Openness is soft, so texels in one small cube (facing the same way) share it.
      const key = (((round(x * 160) + 512) * 1024 + round(y * 160) + 512) * 1024 + round(z * 160) + 512) * 8 + (gx > 0) + 2 * (gy > 0) + 4 * (gz > 0);
      let ao = opened.get(key);
      if (ao === undefined) opened.set(key, (ao = openness(around, x, y, z, gx, gy, gz)));
      // Two directions along the surface, and the fine height there and beside it.
      let ux = gy, uy = -gx, uz = 0;
      if (abs(gz) > 0.8) { ux = 0; uy = gz; uz = -gy; }
      l = sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l;
      const vx = gy * uz - gz * uy, vy = gz * ux - gx * uz, vz = gx * uy - gy * ux;
      const loc = piece.kind === "skin" ? locate(x, y, z) : null;
      const h = piece.fine(at, x, y, z, loc, piece), e = step;
      const h1 = piece.fine(spare, x + ux * e, y + uy * e, z + uz * e, loc, piece), h2 = piece.fine(spare, x - ux * e, y - uy * e, z - uz * e, loc, piece);
      const h3 = piece.fine(spare, x + vx * e, y + vy * e, z + vz * e, loc, piece), h4 = piece.fine(spare, x - vx * e, y - vy * e, z - vz * e, loc, piece);
      const du = half((h1 - h2) / (2 * e)), dv = half((h3 - h4) / (2 * e)), sharp = (h1 + h2 + h3 + h4 - 4 * h) / (e * e);
      let wx = gx - ux * du - vx * dv, wy = gy - uy * du - vy * dv, wz = gz - uz * du - vz * dv;
      l = sqrt(wx * wx + wy * wy + wz * wz) || 1; wx /= l; wy /= l; wz /= l;
      at.ao = ao;
      at.edge = max(smooth(50, 170, bend), smooth(300, 1500, -sharp) * 0.6);
      at.hollow = max(smooth(40, 150, -bend), smooth(300, 1500, sharp) * 0.6);
      paint(at, x, y, z, wx, wy, wz, c);
      const dim = 0.62 + 0.38 * ao, o = i * 3;
      colour[o] = byte(c[0] * dim); colour[o + 1] = byte(c[1] * dim); colour[o + 2] = byte(c[2] * dim);
      orm[o] = byte(ao * 255); orm[o + 1] = byte(min(1, max(0.04, c[3])) * 255); orm[o + 2] = byte(c[4] * 255);
      // Written against the frame a viewer builds from the low model: solve [t b n] v = w.
      let tx = T[ia * 4] * wa + T[ib * 4] * wb + T[ic * 4] * wc, ty = T[ia * 4 + 1] * wa + T[ib * 4 + 1] * wb + T[ic * 4 + 1] * wc, tz = T[ia * 4 + 2] * wa + T[ib * 4 + 2] * wb + T[ic * 4 + 2] * wc;
      l = sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l;
      let bx = B[a] * wa + B[b] * wb + B[d] * wc, by = B[a + 1] * wa + B[b + 1] * wb + B[d + 1] * wc, bz = B[a + 2] * wa + B[b + 2] * wb + B[d + 2] * wc;
      l = sqrt(bx * bx + by * by + bz * bz) || 1; bx /= l; by /= l; bz /= l;
      const cx = by * nz - bz * ny, cy = bz * nx - bx * nz, cz = bx * ny - by * nx;
      const det = tx * cx + ty * cy + tz * cz || 1;
      const X = (wx * cx + wy * cy + wz * cz) / det;
      const Y = (wx * (ny * tz - nz * ty) + wy * (nz * tx - nx * tz) + wz * (nx * ty - ny * tx)) / det;
      let Z = (wx * (ty * bz - tz * by) + wy * (tz * bx - tx * bz) + wz * (tx * by - ty * bx)) / det;
      Z = max(Z, 0.08);
      l = sqrt(X * X + Y * Y + Z * Z);
      normal[o] = byte(127.5 + (127.5 * X) / l); normal[o + 1] = byte(127.5 + (127.5 * Y) / l); normal[o + 2] = byte(127.5 + (127.5 * Z) / l);
    });
  }
  fillRound(colour, filled, size, undefined, 6);
  fillRound(normal, filled, size, [128, 128, 255], 6);
  fillRound(orm, filled, size, [255, 160, 0], 6);
  return { colour, normal, orm, texels, missed: round(missed) };
}
