// Presses the paint, the fine relief and the shade of a picture recipe onto its light nets, and writes GLB and STL.
import { exportPbrGlb } from "../detailed3d/glb.mjs";
import { loadManifold } from "../cad/shapes.mjs";
import { encodePng } from "../mcp/png.mjs";
import { fill, mix, paintOf, paintPlace, rgbOf, toScreen } from "./look.mjs";
import { netsOf, viewOf } from "./solid.mjs";

const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const put = (list, at, a, b, c) => { list[at] = a; list[at + 1] = b; list[at + 2] = c; list[at + 3] = 255; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The way the picture runs to the right on the surface: round the axis of a turned part, along x on a puff. */
const along = (part, n) => { const t = part.form === "turn" ? [n[2], 0, -n[0]] : [1, 0, 0], d = dot(t, n), v = t.map((x, i) => x - n[i] * d); return Math.hypot(...v) < 1e-4 ? unit(cross([0, 1, 0.01], n)) : unit(v); };

// Soft lumps in space, the same from every side, so no seam shows. -1..1.
function lumps([x, y, z]) {
  const f = [x, y, z].map(Math.floor), t = [x, y, z].map((v, i) => { const u = v - f[i]; return u * u * (3 - 2 * u); });
  const at = (a, b, c) => { let n = Math.imul(f[0] + a, 374761393) ^ Math.imul(f[1] + b, 668265263) ^ Math.imul(f[2] + c, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const line = (b, c) => at(0, b, c) * (1 - t[0]) + at(1, b, c) * t[0];
  return (line(0, 0) * (1 - t[1]) + line(1, 0) * t[1]) * (1 - t[2]) + (line(0, 1) * (1 - t[1]) + line(1, 1) * t[1]) * t[2];
}

/** The three pictures of one part: { size, base, normal, orm } as RGBA, read by fill() through the layout of the net. */
function picturesOf(recipe, net, paint, size) {
  const view = viewOf(recipe), n2 = size * size, base = new Uint8Array(n2 * 4), normal = new Uint8Array(n2 * 4), orm = new Uint8Array(n2 * 4), done = new Uint8Array(n2);
  const own = rgbOf(recipe.palette[net.part.colour] || net.part.colour), marks = recipe.marks || [], grain = recipe.grain;
  const seen = fill([net], size, size, (n, i) => [n.uv[i * 2] * size, (1 - n.uv[i * 2 + 1]) * size, 0]);
  const e = 0.3;
  for (let i = 0; i < n2; i += 1) {
    if (seen.net[i] < 0) continue;
    done[i] = 1;
    const p = mix(seen, net, net.pos, i), n = unit(mix(seen, net, net.nrm, i)), flat = unit(mix(seen, net, net.plain, i)), open = 0.5 + 0.5 * mix(seen, net, net.open, i, 1)[0];
    // Paint: four looks round the dot, so that the edge of a mark is soft but thin.
    const rgb = [0, 0, 0];
    let shine = 0;
    for (const [a, b] of [[-0.07, -0.02], [0.02, -0.07], [0.07, 0.02], [-0.02, 0.07]]) {
      const [x, v, behind] = paintPlace(view, p, flat), m = paint.which(x + a, v + b, behind, net.part.form === "turn" ? p[1] + b : undefined), c = m ? paint.colour[m - 1] : own;
      for (let k = 0; k < 3; k += 1) rgb[k] += c[k] / 4;
      shine += ((m ? marks[m - 1].shine : net.part.shine) ?? 0.4) / 4;
    }
    // Relief: the marks and strokes, and the grain, tilt the normal by their slope.
    let slope = [0, 0, 0];
    const facing = view.face(flat[1], flat[2]) > 0.02;
    if (facing && (marks.length || recipe.strokes)) {
      const v = view.v(p[1], p[2]), x = view.x(p[0], p[1], p[2]), dx = (paint.rise(x + e, v) - paint.rise(x - e, v)) / (2 * e), dv = (paint.rise(x, v + e) - paint.rise(x, v - e)) / (2 * e);
      slope = [dx, dv * view.c, -dv * view.s];
    }
    let worn = 1;
    if (grain) {
      const q = p.map((v) => v / grain.size), high = (r) => (lumps(r) * 0.7 + lumps(r.map((v) => v * 2.1 + 9)) * 0.3) * grain.depth, h0 = high(q);
      for (let k = 0; k < 3; k += 1) { const r = q.slice(); r[k] += 0.12; slope[k] += (high(r) - h0) / (0.12 * grain.size); }
      worn = 1 + (0.12 * h0) / (grain.depth || 1);
    }
    const d = dot(slope, flat), steep = Math.min(1, 1.6 / (Math.hypot(...slope) || 1)), real = unit(flat.map((v, k) => v - (slope[k] - v * d) * steep));
    const t = along(net.part, n), b = cross(n, t), at = i * 4;
    // Hollows are a little darker and warmer, also where a game draws no shade of its own.
    const ink = (k, o) => Math.round(toScreen(Math.min(1, rgb[k] * o * worn))), tilt = (v) => Math.round((v * 0.5 + 0.5) * 255);
    put(base, at, ink(0, open ** 0.6), ink(1, open), ink(2, open ** 1.15));
    put(normal, at, tilt(dot(real, t)), tilt(dot(real, b)), tilt(dot(real, n)));
    put(orm, at, Math.round(open * 255), Math.round((1 - shine * 0.85) * 255), 0);
  }
  // Paint past the edge of the layout, so that no foreign colour bleeds in from far away.
  for (let round = 0; round < 6; round += 1) {
    const fresh = [];
    for (let i = 0; i < n2; i += 1) if (!done[i]) { const j = [i - 1, i + 1, i - size, i + size].find((k) => done[k]); if (j !== undefined) fresh.push([i, j]); }
    for (const [i, j] of fresh) { for (const list of [base, normal, orm]) list.copyWithin(i * 4, j * 4, j * 4 + 4); done[i] = 1; }
  }
  const [r0, g0, b0] = own.map(toScreen);
  for (let i = 0; i < n2; i += 1) if (!done[i]) { put(base, i * 4, r0, g0, b0); put(normal, i * 4, 128, 128, 255); put(orm, i * 4, 255, 168, 0); }
  return { size, base, normal, orm };
}

/** Everything a game needs: the nets of the recipe with their pictures. */
export function bake(given, { size = 1024 } = {}) {
  const recipe = { palette: {}, ...given };
  const paint = paintOf(recipe), nets = netsOf(recipe, { rise: paint.rise });
  return nets.map((net, k) => ({ ...net, pictures: picturesOf(recipe, net, paint, k ? size / 2 : size) }));
}

/** GLB bytes: one named part and one named material each, y up, looking to +z, `heightCm` high. */
export function glbOf(recipe, baked, heightCm) {
  const m = heightCm / 100 / heightOf(baked), textures = {};
  const parts = baked.map((net) => {
    const tan = [];
    for (let i = 0; i < net.nrm.length; i += 3) tan.push(...along(net.part, net.nrm.slice(i, i + 3)), 1);
    const { size, base, normal, orm } = net.pictures, material = `${net.part.name}_${net.part.colour.replace("#", "")}`;
    textures[material] = { baseColorPng: encodePng(size, size, base), normalPng: encodePng(size, size, normal), ormPng: encodePng(size, size, orm) };
    return { name: net.part.name, material, mesh: { pos: new Float32Array(net.pos.map((v) => v * m)), nrm: new Float32Array(net.nrm), uv: new Float32Array(net.uv.map((v, i) => (i % 2 ? 1 - v : v))), tan: new Float32Array(tan), idx: new Uint32Array(net.idx) } };
  });
  return exportPbrGlb({ name: recipe.name, parts, textures });
}

const spanOf = (baked, k) => { let a = Infinity, b = -Infinity; for (const net of baked) for (let i = k; i < net.pos.length; i += 3) { a = Math.min(a, net.pos[i]); b = Math.max(b, net.pos[i]); } return [a, b]; };
export const heightOf = (baked) => { const [a, b] = spanOf(baked, 1); return b - a; };
export const sizeOf = (baked) => [0, 1, 2].map((k) => { const [a, b] = spanOf(baked, k); return b - a; });

/** A net without the seams of its layout: equal places are written once, and triangles without a face are gone. */
export function weld({ pos, idx }) {
  const at = new Map(), points = [], of = [];
  for (let i = 0; i < pos.length; i += 3) {
    const p = [pos[i], pos[i + 1], pos[i + 2]], key = p.map((v) => Math.round(v * 1e4)).join();
    if (!at.has(key)) { at.set(key, points.length / 3); points.push(...p); }
    of.push(at.get(key));
  }
  const triangles = [];
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [of[idx[t]], of[idx[t + 1]], of[idx[t + 2]]]; if (a !== b && b !== c && c !== a) triangles.push(a, b, c); }
  return { points: new Float32Array(points), triangles: new Uint32Array(triangles) };
}

/** All parts as one closed solid for a printer: binary STL in millimetres, z up. Returns { bytes, pieces, triangles }. */
export async function stlOf(baked, heightCm) {
  const M = await loadManifold(), mm = (heightCm * 10) / heightOf(baked), solids = [];
  let whole = null;
  try {
    for (const net of baked) {
      const { points, triangles } = weld(net);
      solids.push(new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: points, triVerts: triangles })));
    }
    whole = M.Manifold.union(solids);
    if (whole.status() !== "NoError" || whole.isEmpty()) throw new Error("the parts do not make one closed solid");
    const split = whole.decompose(), pieces = split.length, out = whole.getMesh();
    split.forEach((s) => s.delete());
    const many = out.triVerts.length / 3, bytes = new Uint8Array(84 + many * 50), view = new DataView(bytes.buffer);
    bytes.set(new TextEncoder().encode("Comet Kit, one picture to 3D"));
    view.setUint32(80, many, true);
    const at = (v) => { const [x, y, z] = [0, 1, 2].map((k) => out.vertProperties[v * out.numProp + k] * mm); return [x, -z, y]; };
    for (let t = 0, o = 84; t < many; t += 1, o += 50) {
      const [a, b, c] = [0, 1, 2].map((k) => at(out.triVerts[t * 3 + k])), n = unit(cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i])));
      [...n, ...a, ...b, ...c].forEach((v, i) => view.setFloat32(o + i * 4, v, true));
    }
    return { bytes, pieces, triangles: many };
  } finally {
    whole?.delete();
    solids.forEach((s) => s.delete());
  }
}
