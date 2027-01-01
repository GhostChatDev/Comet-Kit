// Lays the paintbrush's dots and planes on the triangles of one part: a triangle is cut along the edges of the painted
// cells, so the paint is real geometry and goes into pictures, sheets and game files. Pure numbers.
// Triangles come as in the page: x right, y up, z front, nine numbers each.
import { cellNumber, shelfOf } from "./brush-paint.mjs";

const LINEAR = new Map();
/** The colour of light for a hex colour, as the 3D window counts it. */
export function lightOf(hex) {
  if (!LINEAR.has(hex)) LINEAR.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)));
  return LINEAR.get(hex);
}
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };

/** A place on the drawn hero, told in dots: [right, front, up] in, the same out. */
export function dotsAt(drawn, p) {
  const { scale } = shelfOf(drawn);
  return scale === 1 ? p : p.map((v) => v * scale);
}
const corner = (list, i) => [list[i], list[i + 2], list[i + 1]]; // page to recipe: up and front change places

/** The flat faces of a low poly part: { of: which face each triangle is in, faces: [{ key, centre }] }. */
export function facesOfPart(name, position, hex) {
  const many = position.length / 9, up = Array.from({ length: many }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const normals = [], middles = [], edges = new Map();
  for (let t = 0; t < many; t += 1) {
    const [a, b, c] = [0, 3, 6].map((k) => Array.from(position.subarray(t * 9 + k, t * 9 + k + 3)));
    normals.push(unit(cross(minus(b, a), minus(c, a))));
    middles.push([a, b, c, Math.hypot(...cross(minus(b, a), minus(c, a)))]);
    const ids = [a, b, c].map((p) => p.map((v) => Math.round(v * 1000)).join());
    for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) {
      const id = ids[p] < ids[q] ? `${ids[p]}/${ids[q]}` : `${ids[q]}/${ids[p]}`;
      for (const o of edges.get(id) || []) if (hex[o] === hex[t] && dot(normals[o], normals[t]) > 0.995) up[root(t)] = root(o);
      edges.set(id, [...(edges.get(id) || []), t]);
    }
  }
  const faces = new Map(), of = new Array(many);
  for (let t = 0; t < many; t += 1) {
    const id = root(t), f = faces.get(id) || faces.set(id, { sum: [0, 0, 0], area: 0, normal: normals[t] }).get(id), [a, b, c, area] = middles[t];
    f.area += area;
    f.sum = f.sum.map((v, i) => v + ((a[i] + b[i] + c[i]) / 3) * area);
    of[t] = id;
  }
  for (const f of faces.values()) {
    f.centre = f.sum.map((v) => v / (f.area || 1));
    f.key = `${name}|${f.centre.map((v) => Math.round(v * 4)).join()}|${f.normal.map((v) => Math.round(v * 5)).join()}`;
  }
  return { of: of.map((id) => faces.get(id)), faces: [...faces.values()] };
}

/** `{ position, normal, color, hex, from }` of the painted part, or null when no paint is on it. `hex` and `from` (the
 *  triangle it was) count triangles. `base` is the colour before a cube's own shade. */
export function paintedPart(drawn, name, { position, normal, color, base, hex }) {
  const b = drawn.brush, { shelf, room } = shelfOf(drawn), cells = b?.[shelf], many = position.length / 9;
  if (!b || (drawn.planes ? !b.planes.size : !cells.size)) return null;
  const out = { position: [], normal: [], color: [], hex: [], from: [] };
  let any = false;
  const emit = (t, corners, paint) => { // corners: shares of the triangle's three
    const tint = paint && lightOf(paint);
    for (let i = 1; i + 1 < corners.length; i += 1) {
      for (const s of [corners[0], corners[i], corners[i + 1]]) for (let k = 0; k < 3; k += 1) {
        const mix = (list) => s[0] * list[t * 9 + k] + s[1] * list[t * 9 + 3 + k] + s[2] * list[t * 9 + 6 + k];
        out.position.push(mix(position));
        out.normal.push(mix(normal));
        const own = mix(color);
        out.color.push(!tint ? own : base ? Math.min(1, tint[k] * (own / Math.max(0.001, base[t * 9 + k]))) : tint[k]);
      }
      out.hex.push(paint || hex[t]);
      out.from.push(t);
    }
    if (paint) any = true;
  };
  const WHOLE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  if (drawn.planes) {
    const { of } = facesOfPart(name, position, hex);
    for (let t = 0; t < many; t += 1) emit(t, WHOLE, b.planes.get(of[t].key));
    return any ? finish(out) : null;
  }
  for (let t = 0; t < many; t += 1) {
    const at = [0, 3, 6].map((k) => dotsAt(drawn, corner(position, t * 9 + k)));
    let n = unit(cross(minus(at[1], at[0]), minus(at[2], at[0])));
    if (dot(n, corner(normal, t * 9)) < 0) n = n.map((v) => -v);
    const inside = at.map((p) => p.map((v, i) => v - n[i] * 0.5)); // half a dot under the skin is the cell it belongs to
    const cut = (poly) => {
      const lo = [0, 1, 2].map((i) => Math.floor(Math.min(...poly.map((c) => c.p[i])) + 1e-4)), hi = [0, 1, 2].map((i) => Math.max(lo[i], Math.ceil(Math.max(...poly.map((c) => c.p[i])) - 1e-4) - 1));
      let first, same = true, seen = 0;
      for (let z = lo[2]; same && z <= hi[2]; z += 1) for (let y = lo[1]; same && y <= hi[1]; y += 1) for (let x = lo[0]; x <= hi[0]; x += 1) {
        const c = cells.get(cellNumber(x, y, z, room));
        if (!seen) first = c; else if (c !== first) { same = false; break; }
        seen += 1;
      }
      if (same) return emit(t, poly.map((c) => c.s), first);
      const axis = [0, 1, 2].reduce((best, i) => (hi[i] - lo[i] > hi[best] - lo[best] ? i : best), 0), plane = Math.floor((lo[axis] + hi[axis] + 1) / 2);
      for (const side of [-1, 1]) {
        const kept = [];
        poly.forEach((c, i) => {
          const d = poly[(i + 1) % poly.length], u = (c.p[axis] - plane) * side, v = (d.p[axis] - plane) * side;
          if (u >= -1e-7) kept.push(c);
          if ((u > 1e-7 && v < -1e-7) || (u < -1e-7 && v > 1e-7)) { const k = u / (u - v), mid = (a, z) => a.map((w, j) => w + (z[j] - w) * k); kept.push({ p: mid(c.p, d.p), s: mid(c.s, d.s) }); }
        });
        if (kept.length > 2) cut(kept);
      }
      return undefined;
    };
    cut(inside.map((p, i) => ({ p, s: WHOLE[i] })));
  }
  return any ? finish(out) : null;
}
const finish = ({ position, normal, color, hex, from }) => ({ position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), hex, from });
