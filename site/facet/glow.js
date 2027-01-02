// The painted light: every plane gets one colour of its own, from its paint, the way it looks, how open it lies and a warm light
// from the ground. One dot of a small picture for each plane, so the look is the same in every engine and the file stays tiny.
import { sub, cross, dot, unit, add } from "./kit.js";

const linear = (v) => (v / 255) ** 2.2, back = (v) => Math.max(0, Math.min(255, Math.round(255 * Math.max(0, v) ** (1 / 2.2))));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Quads and wider faces cut into triangles along the shorter way, each a plane of its own. */
export function planes(pieces) {
  const out = [];
  pieces.forEach((piece, n) => {
   // A closed piece drawn inside out has a negative volume: it is turned as a whole. A single flat plate (an eye) has no inside:
   // its volume says nothing, and going by it drew one eye inside out.
   const turned = piece.open || piece.faces.length < 2 ? false : volume(piece) < 0, both = hollow(piece);
   piece.faces.forEach((g) => {
    const f = turned ? { ...g, v: [...g.v].reverse() } : g;
    const P = f.v.map((i) => piece.points[i]), far = (a, b) => dot(sub(P[a], P[b]), sub(P[a], P[b]));
    const cuts = f.v.length === 3 ? [[0, 1, 2]] : f.v.length === 4 ? (far(0, 2) <= far(1, 3) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) : f.v.slice(2).map((_, i) => [0, i + 1, i + 2]);
    for (const c of cuts) { const [a, b, d] = c.map((i) => P[i]), n3 = cross(sub(b, a), sub(d, a)), area = Math.hypot(...n3); if (area > 1e-9) out.push({ p: [a, b, d], n: unit(n3), area, colour: f.c, both, bones: c.map((i) => piece.bones[f.v[i]]), piece: n, ...(f.chart ? { chart: f.chart, uv: c.map((i) => piece.uv[f.v[i]]) } : {}) }); }
   });
  });
  return out;
}

// A hollow piece (a hem, a boot top, a sleeve, a basket) has an edge that only one plane ends on: one looks in there and sees the
// back of a plane, which a game leaves out. So its planes are painted on both sides. One flat plate (an eye) lies on something.
function hollow({ points, faces }) {
  if (faces.length < 2) return false;
  const at = points.map((p) => p.map((v) => Math.round(v * 1e4)).join()), ends = new Map();
  for (const f of faces) f.v.forEach((v, i) => { const a = at[v], b = at[f.v[(i + 1) % f.v.length]], key = a < b ? `${a} ${b}` : `${b} ${a}`; if (a !== b) ends.set(key, (ends.get(key) || 0) + 1); });
  return [...ends.values()].includes(1);
}

const volume = ({ points: P, faces }) => { const c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length); let v = 0; for (const f of faces) for (let i = 1; i + 1 < f.v.length; i += 1) v += dot(sub(P[f.v[0]], c), cross(sub(P[f.v[i]], c), sub(P[f.v[i + 1]], c))); return v; };

/** How open each plane lies, 0 to 1: rays from its middle against all the others, kept in a coarse grid. */
export function openness(list, rays = 24, reach = 0.35, spots = [[1, 1, 1], [5, 1, 1], [1, 5, 1], [1, 1, 5]]) {
  const cell = 0.06, grid = new Map(), key = (x, y, z) => `${x},${y},${z}`, at = (v) => Math.floor(v / cell);
  list.forEach((t, i) => { const lo = [0, 1, 2].map((k) => at(Math.min(...t.p.map((q) => q[k])))), hi = [0, 1, 2].map((k) => at(Math.max(...t.p.map((q) => q[k])))); for (let x = lo[0]; x <= hi[0]; x += 1) for (let y = lo[1]; y <= hi[1]; y += 1) for (let z = lo[2]; z <= hi[2]; z += 1) { const k = key(x, y, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
  const hit = (o, d, self) => {
    const seen = new Set();
    for (let s = 0; s < reach; s += cell * 0.5) for (const i of grid.get(key(at(o[0] + d[0] * s), at(o[1] + d[1] * s), at(o[2] + d[2] * s))) || []) {
      if (i === self || seen.has(i)) continue; seen.add(i);
      const [a, b, c] = list[i].p, e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h); if (Math.abs(det) < 1e-12) continue;
      const f = 1 / det, g = sub(o, a), u = f * dot(g, h); if (u < 0 || u > 1) continue; const q = cross(g, e1), v = f * dot(d, q); if (v < 0 || u + v > 1) continue; const t = f * dot(e2, q); if (t > 1e-4 && t < reach) return t;
    }
    return 0;
  };
  // A plane that lies half under a cloth is as bright as its free part: the most open of four places counts.
  return list.map((t, i) => Math.max(...spots.map((s) => place(t, i, s))));
  function place(t, i, s) {
    const all = s[0] + s[1] + s[2], m = [0, 1, 2].map((k) => (t.p[0][k] * s[0] + t.p[1][k] * s[1] + t.p[2][k] * s[2]) / all), a = unit(cross(t.n, Math.abs(t.n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(t.n, a), o = add(m, t.n, 0.002); let shut = 0;
    for (let r = 0; r < rays; r += 1) { const u = (r + 0.5) / rays, w = r * 2.39996, s = Math.sqrt(u), d = add(add(add([0, 0, 0], a, Math.cos(w) * s), b, Math.sin(w) * s), t.n, Math.sqrt(1 - u)), h = hit(o, d, i); if (h) shut += 1 - (h / reach) * 0.8; }
    return 1 - shut / rays;
  }
}

/** One colour (0 to 255) for each plane. `light` 0 leaves the plain paint. */
export function painted(list, palette, { light = 1 } = {}) {
  const open = light ? openness(list) : list.map(() => 1);
  return list.map((t, i) => {
    const base = (palette[t.colour] || [200, 0, 200]).map(linear), up = t.n[1] * 0.5 + 0.5, front = Math.max(0, dot(t.n, unit([-0.45, 0.55, 0.7]))), o = open[i] ** 1.15, own = 1 + (hash(i * 1.37) - 0.5) * 0.09;
    if (/^(light|pupil|eyeWhite|iris|lash)$/.test(t.colour)) return palette[t.colour];
    // Cool sky from above, warm ground from below, a soft key; in the folds the colour grows deeper and redder, not grey.
    const sky = [0.9, 0.97, 1.06], ground = [0.8, 0.6, 0.56], all = [0, 1, 2].map((k) => ground[k] + (sky[k] - ground[k]) * up + 0.34 * front * [1.05, 1, 0.92][k]), deep = [o ** 0.55, o ** 0.95, o ** 0.85];
    return base.map((v, k) => back(v * (1 + (all[k] * deep[k] - 1) * light) * own));
  });
}

/** The meshes for the file by the owner's rule: flat planes, one plain colour each, no picture; for each colour of the palette one mesh, and one more for its hollow pieces. */
export function plain(list, palette) {
  const by = new Map();
  for (const t of list) { const rgb = palette[t.colour] || [200, 0, 200], key = `${rgb.join()}${t.both ? "+" : ""}`; if (!by.has(key)) by.set(key, { rgb, both: t.both, names: new Set(), positions: [], normals: [], weights: [] }); const m = by.get(key); m.names.add(t.colour); t.p.forEach((p, k) => { m.positions.push(...p); m.normals.push(...t.n); m.weights.push(t.bones[k]); }); }
  return [...by.values()].map((m) => ({ positions: Float32Array.from(m.positions), normals: Float32Array.from(m.normals), indices: Uint32Array.from({ length: m.positions.length / 3 }, (_, i) => i), weights: m.weights, colour: m.rgb, rough: 0.9, label: [...m.names][0], both: m.both, kind: "facet" }));
}

/** With painted light instead (a small picture): flat planes, one dot of the picture each. */
export function meshOf(list, colours) {
  const n = list.length, size = Math.max(8, 2 ** Math.ceil(Math.log2(Math.sqrt(n * 4)))), side = size / 2, rgb = new Uint8Array(size * size * 3), positions = [], normals = [], uv = [], weights = [];
  list.forEach((t, i) => {
    // Two by two dots, so that no neighbour's colour runs in.
    const x = (i % side) * 2, y = Math.floor(i / side) * 2; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) rgb.set(colours[i], ((y + b) * size + x + a) * 3);
    t.p.forEach((p, k) => { positions.push(...p); normals.push(...t.n); uv.push((x + 1) / size, (y + 1) / size); weights.push(t.bones[k]); });
  });
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), uv: Float32Array.from(uv), indices: Uint32Array.from({ length: n * 3 }, (_, i) => i), weights, map: { w: size, h: size, rgb }, name: "facet", kind: "facet" };
}
