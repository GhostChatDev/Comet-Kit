// The pictures of one character: a normal map (tangent space, +Y up) and a colour map, both
// RGB, shared by every mesh that has something to show in them. The point and the normal of
// each texel come from the triangle itself; only the pattern is added. The normal is written
// against the same tangent frame a viewer builds, so both sides of a chart border give the
// same light by construction.
import { unwrap } from './unwrap.js';
import { pattern } from './patterns.js';
import { warmGlow } from './colour.js';
import { raster, fillRound } from './raster.js';

const SHINE = { skin: 0.55, shiny: 0.2, soft: 0.82, glow: 0.4, fur: 0.85, metal: 0.34 };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SRGB = Uint8Array.from({ length: 4097 }, (_, i) => {
  const v = i / 4096;
  return 3 * Math.round(85 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});
// In steps of 3: not seen, and it packs far better.
const byte = (v) => SRGB[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096 + 0.5) | 0];
// A layer is a pattern's name, its options, or a ready one with its own sample().
const layer = (mesh, l) => (l.sample ? l : pattern(typeof l === 'string' ? l : l.name, mesh, typeof l === 'string' ? {} : l));

// All dressed meshes as one list of points, for one unwrapping.
function joined(list) {
  const total = list.reduce((s, m) => s + m.positions.length / 3, 0);
  const out = { positions: new Float32Array(total * 3), normals: new Float32Array(total * 3), base: new Float32Array(total * 3), shade: new Float32Array(total * 3).fill(1), group: new Uint8Array(total), source: new Uint32Array(total) };
  const indices = [];
  let first = 0;
  list.forEach((m, g) => {
    const count = m.positions.length / 3;
    out.positions.set(m.positions, first * 3);
    out.normals.set(m.normals, first * 3);
    out.base.set(m.base || m.colours, first * 3);
    if (m.shade) out.shade.set(m.shade, first * 3);
    for (let v = 0; v < count; v++) { out.group[first + v] = g; out.source[first + v] = v; }
    for (const i of m.indices) indices.push(first + i);
    first += count;
  });
  return { ...out, indices: Uint32Array.from(indices) };
}

// Big enough for about six texels across the finest pattern of each mesh, from 512 to 1024.
function sizeFor(list, layers) {
  let texels = 0;
  list.forEach(({ positions: P, indices: I }, g) => {
    const cell = Math.min(0.12, ...layers[g].filter((l) => l.depth).map((l) => Math.max(0.045, l.grain ?? l.size)));
    for (let f = 0; f < I.length; f += 3) {
      const [a, b, c] = [I[f] * 3, I[f + 1] * 3, I[f + 2] * 3];
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      texels += (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2) * (11 / cell) ** 2;
    }
  });
  const want = Math.sqrt(texels / 0.6);
  return want > 800 ? 1024 : want > 560 ? 768 : 512;
}

// For one triangle: the paints that have an edge near it, and those that cover all of it.
function paintsFor(paints, P, corners) {
  const [a, b, c] = corners.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
  const far = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
  return paints.filter((p) => Math.min(p.distance(...a), p.distance(...b), p.distance(...c)) < p.soft + far);
}

// meshes: [{ name, look, positions, normals, colours, indices, ... }] as the engine makes them.
// dress: { meshName: { layers, roughness, metallic, paints, base, shade, tint(corners, texel) } }.
// options: size (else by need), step (rounding of the normal picture), border, density, apart.
export function bake(meshes, dress, { size, step = 3, density, apart } = {}) {
  if (new Set(meshes.map((m) => m.name)).size !== meshes.length) throw new Error('two meshes have the same name');
  const named = meshes.filter((m) => dress[m.name] && m.indices.length);
  const list = named.map((m) => ({ ...m, ...dress[m.name], name: m.name }));
  const material = (m, textured) => ({
    textured, roughness: dress[m.name]?.roughness ?? SHINE[m.look] ?? 0.5,
    metallic: dress[m.name]?.metallic ?? (m.look === 'metal' ? 0.55 : 0),
  });
  const plain = meshes.map((m) => ({ ...m, material: material(m, false) }));
  if (!list.length) return { meshes: plain, size: 0, charts: 0 };
  const layers = list.map((m) => (m.layers || []).map((l) => layer(m, l)));
  const all = joined(list);
  const side = size || sizeFor(list, layers);
  const flat = unwrap(all, { size: side, density, border: Math.max(4, Math.round(side / 256)), apart });
  const { positions: P, normals: N, tangents: T, uv, indices: I, base, shade, group } = flat;
  const normal = new Uint8Array(side * side * 3), colour = new Uint8Array(side * side * 3), filled = new Uint8Array(side * side);
  // The bitangent of each point, made and normalised the way a viewer does it.
  const B = new Float32Array(P.length);
  for (let v = 0; v < P.length / 3; v++) {
    const [nx, ny, nz] = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], [tx, ty, tz, w] = [T[v * 4], T[v * 4 + 1], T[v * 4 + 2], T[v * 4 + 3]];
    const x = (ny * tz - nz * ty) * w, y = (nz * tx - nx * tz) * w, z = (nx * ty - ny * tx) * w, l = Math.hypot(x, y, z) || 1;
    B[v * 3] = x / l; B[v * 3 + 1] = y / l; B[v * 3 + 2] = z / l;
  }
  const code = (v) => Math.min(255, Math.max(0, 128 + Math.round((v * 127) / step) * step));
  const p = [0, 0, 0], n = [0, 0, 0], got = new Float64Array(5), rgb = [0, 0, 0];
  for (let f = 0; f < I.length; f += 3) {
    const a = I[f], b = I[f + 1], c = I[f + 2], g = group[a], patterns = layers[g];
    const paints = paintsFor(list[g].paints || [], P, [a, b, c]);
    const a3 = a * 3, b3 = b * 3, c3 = c * 3;
    const corners = list[g].tint && [a3, b3, c3].map((o) => [P[o], P[o + 1], P[o + 2]]);
    // Half a texel of ground, to blur paint edges by no more than that.
    const texel = 1 / (side * (Math.hypot(uv[b * 2] - uv[a * 2], uv[b * 2 + 1] - uv[a * 2 + 1]) || 1) / (Math.hypot(P[b3] - P[a3], P[b3 + 1] - P[a3 + 1], P[b3 + 2] - P[a3 + 2]) || 1));
    const tint = corners && list[g].tint(corners, texel);
    raster(uv, a, b, c, side, filled, (i, wa, wb, wc) => {
      for (let k = 0; k < 3; k++) {
        p[k] = P[a3 + k] * wa + P[b3 + k] * wb + P[c3 + k] * wc;
        n[k] = N[a3 + k] * wa + N[b3 + k] * wb + N[c3 + k] * wc;
      }
      let l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
      n[0] /= l; n[1] /= l; n[2] /= l;
      let gx = 0, gy = 0, gz = 0, tone = 1;
      for (const one of patterns) {
        one.sample(p, n, got);
        gx += got[1]; gy += got[2]; gz += got[3]; tone *= got[4];
      }
      let x = 0, y = 0, z = 1;
      if (gx || gy || gz) {
        const through = gx * n[0] + gy * n[1] + gz * n[2];
        const wx = n[0] - gx + n[0] * through, wy = n[1] - gy + n[1] * through, wz = n[2] - gz + n[2] * through;
        let tx = T[a * 4] * wa + T[b * 4] * wb + T[c * 4] * wc, ty = T[a * 4 + 1] * wa + T[b * 4 + 1] * wb + T[c * 4 + 1] * wc, tz = T[a * 4 + 2] * wa + T[b * 4 + 2] * wb + T[c * 4 + 2] * wc;
        l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
        tx /= l; ty /= l; tz /= l;
        let ux = B[a3] * wa + B[b3] * wb + B[c3] * wc, uy = B[a3 + 1] * wa + B[b3 + 1] * wb + B[c3 + 1] * wc, uz = B[a3 + 2] * wa + B[b3 + 2] * wb + B[c3 + 2] * wc;
        l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
        ux /= l; uy /= l; uz /= l;
        // Solve [t u n] (x, y, z) = w: what the viewer will multiply the picture by.
        const unx = uy * n[2] - uz * n[1], uny = uz * n[0] - ux * n[2], unz = ux * n[1] - uy * n[0];
        const det = tx * unx + ty * uny + tz * unz || 1;
        x = (wx * unx + wy * uny + wz * unz) / det;
        y = (wx * (n[1] * tz - n[2] * ty) + wy * (n[2] * tx - n[0] * tz) + wz * (n[0] * ty - n[1] * tx)) / det;
        z = (wx * (ty * uz - tz * uy) + wy * (tz * ux - tx * uz) + wz * (tx * uy - ty * ux)) / det;
        l = Math.sqrt(x * x + y * y + z * z) || 1;
        x /= l; y /= l; z /= l;
      }
      normal[i * 3] = code(x); normal[i * 3 + 1] = code(y); normal[i * 3 + 2] = z >= 0.999 ? 255 : code(z);
      if (tint) tint(p[0], p[1], p[2], rgb);
      else for (let k = 0; k < 3; k++) rgb[k] = base[a3 + k] * wa + base[b3 + k] * wb + base[c3 + k] * wc;
      for (const paint of paints) {
        const soft = Math.max(paint.soft, texel * 0.7);
        const share = smooth(soft, -soft, paint.distance(p[0], p[1], p[2])) * (paint.strength ?? 1);
        if (share <= 0) continue;
        if (paint.rosy) warmGlow(rgb, paint.colour, share).forEach((v, k) => { rgb[k] = v; });
        else for (let k = 0; k < 3; k++) rgb[k] += (paint.colour[k] - rgb[k]) * share;
      }
      for (let k = 0; k < 3; k++) colour[i * 3 + k] = byte(rgb[k] * tone * (shade[a3 + k] * wa + shade[b3 + k] * wb + shade[c3 + k] * wc));
    });
  }
  fillRound(normal, filled, side, [128, 128, 255], 6);
  fillRound(colour, filled, side, undefined, 6);
  const split = separate(flat, list.length);
  const out = plain.map((m) => {
    const g = named.findIndex((x) => x.name === m.name);
    if (g < 0) return m;
    const { colours, joints, weights, layers: _l, tint: _t, shade: _s, paints: _p, base: _b, ...kept } = named[g];
    // Skin follows each point to its doubles along the chart borders.
    const follow = (data) => {
      const width = data.length / (named[g].positions.length / 3), list = new data.constructor(split[g].source.length * width);
      split[g].source.forEach((v, i) => { for (let k = 0; k < width; k++) list[i * width + k] = data[v * width + k]; });
      return list;
    };
    const skin = joints ? { joints: follow(joints), weights: follow(weights) } : {};
    return { ...kept, ...split[g], ...skin, material: material(named[g], true) };
  });
  return { meshes: out, normal, colour, size: side, charts: new Set(flat.charts).size };
}

// The unwrapped whole, cut back into its meshes.
function separate(flat, groups) {
  const names = ['positions', 'normals', 'tangents', 'uv', 'source'];
  return Array.from({ length: groups }, (_, g) => {
    const place = new Map(), from = [], indices = [];
    for (let i = 0; i < flat.indices.length; i++) {
      const v = flat.indices[i];
      if (flat.group[v] !== g) continue;
      if (!place.has(v)) { place.set(v, from.length); from.push(v); }
      indices.push(place.get(v));
    }
    const out = { indices: Uint32Array.from(indices) };
    for (const name of names) if (flat[name]) {
      const data = flat[name], width = data.length / flat.group.length, list = new data.constructor(from.length * width);
      from.forEach((v, i) => { for (let k = 0; k < width; k++) list[i * width + k] = data[v * width + k]; });
      out[name] = list;
    }
    return out;
  });
}
