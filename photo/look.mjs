// Draws the solids of a picture recipe: which place shows at each dot, its paint, and its light.
import { draw } from "./curve.mjs";
import { LINEAR } from "./find.mjs";
import { viewOf } from "./solid.mjs";

export const rgbOf = (hex) => [1, 3, 5].map((i) => LINEAR[parseInt(hex.slice(i, i + 2), 16)]);
export const toScreen = (c) => 255 * (c <= 0.0031308 ? 12.92 * Math.max(0, c) : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055);
export const hexOf = (rgb) => `#${rgb.map((c) => Math.round(toScreen(c)).toString(16).padStart(2, "0")).join("")}`;
const DOTS = 6; // dots of the paint map to one unit

/** Fills triangles: `at(net, corner)` -> [x, y, nearness] on a w x h picture. Gives { net, tri, share } for each dot.
 * With `front`, triangles that look away are left out: of a closed thing nobody sees them. */
export function fill(nets, w, h, at, front = false) {
  const net = new Int16Array(w * h).fill(-1), tri = new Int32Array(w * h), share = new Float32Array(w * h * 3), deep = new Float32Array(w * h).fill(-Infinity);
  nets.forEach((n, m) => {
    const many = (n.pos.length / 3) | 0, X = new Float64Array(many), Y = new Float64Array(many), Z = new Float64Array(many);
    for (let i = 0; i < many; i += 1) { const p = at(n, i); X[i] = p[0]; Y[i] = p[1]; Z[i] = p[2]; }
    for (let t = 0; t < n.idx.length; t += 3) {
      const ia = n.idx[t], ib = n.idx[t + 1], ic = n.idx[t + 2], ax = X[ia], ay = Y[ia], bx = X[ib], by = Y[ib], cx = X[ic], cy = Y[ic], full = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (front ? full > -1e-9 : Math.abs(full) < 1e-9) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      // Each share changes by the same amount from dot to dot.
      const pa = (by - cy) / full, pb = (cx - bx) / full, qa = (cy - ay) / full, qb = (ax - cx) / full, za = Z[ia], zb = Z[ib], zc = Z[ic];
      for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
        const px = x + 0.5 - cx, py = y + 0.5 - cy, p = pa * px + pb * py, q = qa * px + qb * py, r = 1 - p - q;
        if (p < -1e-6 || q < -1e-6 || r < -1e-6) continue;
        const i = y * w + x, z = p * za + q * zb + r * zc;
        if (z <= deep[i]) continue;
        deep[i] = z; net[i] = m; tri[i] = t; share[i * 3] = p; share[i * 3 + 1] = q; share[i * 3 + 2] = r;
      }
    }
  });
  return { net, tri, share, deep };
}

/** The value of a list (`many` numbers a point) at dot i of what fill() gave. */
export const mix = (seen, n, list, i, many = 3) => {
  const t = seen.tri[i], out = [];
  for (let k = 0; k < many; k += 1) out.push(list[n.idx[t] * many + k] * seen.share[i * 3] + list[n.idx[t + 1] * many + k] * seen.share[i * 3 + 1] + list[n.idx[t + 2] * many + k] * seen.share[i * 3 + 2]);
  return out;
};

/** The marks of a recipe on a map over the picture: paint(x, v, back) and rise(x, v). */
export function paintOf(recipe) {
  const marks = recipe.marks || [], bands = marks.map((m, i) => ({ ...m, i })).filter((m) => m.band), strokes = recipe.strokes || [], all = [...marks.flatMap((m) => (m.lines || []).flat()), ...strokes.flatMap((s) => s.line)];
  const x0 = Math.min(0, ...all.map((p) => p[0])) - 6, v0 = Math.min(0, ...all.map((p) => p[1])) - 6;
  const w = Math.ceil((Math.max(1, ...all.map((p) => p[0])) - x0 + 6) * DOTS), h = Math.ceil((Math.max(1, ...all.map((p) => p[1])) - v0 + 6) * DOTS);
  const front = new Uint8Array(w * h), back = new Uint8Array(w * h), lift = new Float32Array(w * h);
  marks.forEach((mark, m) => {
    if (!mark.lines) return;
    const rings = mark.lines.map((l) => draw(l, true, 0.5).map(([x, v]) => [(x - x0) * DOTS, (v - v0) * DOTS])), own = new Uint8Array(w * h);
    for (let y = 0; y < h; y += 1) {
      const cuts = [];
      for (const ring of rings) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (a[1] > y + 0.5 !== b[1] > y + 0.5) cuts.push(a[0] + ((y + 0.5 - a[1]) * (b[0] - a[0])) / (b[1] - a[1])); });
      cuts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.max(0, Math.ceil(cuts[k] - 0.5)); x < Math.min(w, cuts[k + 1] - 0.5); x += 1) { own[y * w + x] = 1; front[y * w + x] = m + 1; if (mark.back) back[y * w + x] = m + 1; }
    }
    if (!mark.rise) return;
    // How deep inside the mark, by two sweeps; the mark stands out by `rise` with a round edge.
    const d = Float32Array.from(own, (v) => (v ? 1e6 : 0));
    const sweep = (order, dirs) => { for (const i of order) if (d[i]) for (const [o, c] of dirs) d[i] = Math.min(d[i], (d[i + o] ?? 0) + c); };
    const list = [];
    for (let i = 0; i < d.length; i += 1) if (own[i]) list.push(i);
    sweep(list, [[-1, 1], [-w, 1], [-w - 1, 1.414], [1 - w, 1.414]]);
    sweep(list.reverse(), [[1, 1], [w, 1], [w + 1, 1.414], [w - 1, 1.414]]);
    const edge = Math.min(Math.max(...list.map((i) => d[i])), Math.max(1.2, Math.abs(mark.rise) * 4) * DOTS);
    for (const i of list) { const t = 1 - Math.min(1, d[i] / edge); lift[i] = mark.rise * Math.sqrt(Math.max(0, 1 - t * t)); }
  });
  // Strokes drawn by hand: a soft groove (depth below 0) or a ridge along a line.
  for (const { line, width, depth } of strokes) {
    const own = new Map(), r = (width / 2) * DOTS;
    for (const [x, v] of draw(line, false, 0.4)) {
      const a = (x - x0) * DOTS, b = (v - v0) * DOTS;
      for (let j = Math.max(0, Math.floor(b - r)); j <= Math.min(h - 1, b + r); j += 1) for (let i = Math.max(0, Math.floor(a - r)); i <= Math.min(w - 1, a + r); i += 1) {
        const t = Math.hypot(i + 0.5 - a, j + 0.5 - b) / r;
        if (t < 1) own.set(j * w + i, Math.max(own.get(j * w + i) || 0, (1 - t * t) ** 2));
      }
    }
    own.forEach((share, i) => { lift[i] += depth * share; });
  }
  const colour = marks.map((m) => rgbOf(recipe.palette[m.colour] || m.colour));
  const at = (x, v) => { const a = Math.floor((x - x0) * DOTS), b = Math.floor((v - v0) * DOTS); return a < 0 || b < 0 || a >= w || b >= h ? -1 : b * w + a; };
  return {
    /** The mark at that dot (0 = none, then 1 and up). `ring` = the height on a turned part, where a band may go round. */
    which: (x, v, behind, ring) => {
      const i = at(x, v), m = i < 0 ? 0 : (behind ? back : front)[i];
      return m || ring === undefined ? m : (bands.findLast((b) => ring >= b.band[0] && ring <= b.band[1])?.i ?? -1) + 1;
    },
    colour,
    rise: (x, v) => { // smooth between the dots of the map
      const a = (x - x0) * DOTS - 0.5, b = (v - v0) * DOTS - 0.5, i = Math.floor(a), j = Math.floor(b), t = a - i, u = b - j, k = j * w + i;
      return i < 0 || j < 0 || i > w - 2 || j > h - 2 ? 0 : (lift[k] * (1 - t) + lift[k + 1] * t) * (1 - u) + (lift[k + w] * (1 - t) + lift[k + w + 1] * t) * u;
    },
  };
}

/** Where the paint of a place is read: what the camera cannot see takes the paint of the front, mirrored. */
export function paintPlace(view, [x, y, z], [, ny, nz]) {
  const facing = view.face(ny, nz) > 0.02, front = facing ? z : Math.abs(z);
  return [view.x(x, y, front), view.v(y, front), !facing && z < 0];
}

/** The things in front of the camera: for each dot its net, place, normal, light reach and mark. `size` = dots to 100 units. */
export function seenFrom(recipe, nets, paint, { w, h, scale, x0, v1 }) {
  const view = viewOf(recipe);
  const seen = fill(nets, w, h, (n, i) => [(view.x(n.pos[i * 3], n.pos[i * 3 + 1], n.pos[i * 3 + 2]) - x0) * scale, (v1 - view.v(n.pos[i * 3 + 1], n.pos[i * 3 + 2])) * scale, view.near(n.pos[i * 3 + 1], n.pos[i * 3 + 2])], true);
  const nrm = new Float32Array(w * h * 3), open = new Float32Array(w * h), mark = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    if (seen.net[i] < 0) continue;
    const net = nets[seen.net[i]], n = mix(seen, net, net.nrm, i), p = mix(seen, net, net.pos, i), l = Math.hypot(...n) || 1;
    // Seen by the camera: right, up, toward.
    nrm[i * 3] = n[0] / l; nrm[i * 3 + 1] = (n[1] * view.c - n[2] * view.s) / l; nrm[i * 3 + 2] = (n[1] * view.s + n[2] * view.c) / l;
    open[i] = mix(seen, net, net.open, i, 1)[0];
    mark[i] = paint.which(...paintPlace(view, p, n), net.part.form === "turn" ? p[1] : undefined);
  }
  return { ...seen, nrm, open, mark, w, h, scale, x0, v1 };
}

export const LOOKS = 3; // looks per dot, each way, for the edges

/** Which paint shows at each dot of a picture LOOKS times as fine, -1 = none. `zoneOf(net, mark)` names the paint. */
export function finePaint(recipe, nets, paint, { w, h, scale, x0, v1 }, zoneOf, coarse) {
  const { zone, net: near } = coarse, view = viewOf(recipe), W = w * LOOKS, marks = (recipe.marks || []).length;
  // Where all dots round it have one paint, there is no edge, and nothing new to find: `fine` holds -2 there.
  const plain = new Uint8Array(w * h);
  for (let i = w + 1; i < w * h - w - 1; i += 1) {
    const z = zone[i];
    if (near[i] < 0 || near[i - 1] < 0 || near[i + 1] < 0 || near[i - w] < 0 || near[i + w] < 0 || near[i - w - 1] < 0 || near[i - w + 1] < 0 || near[i + w - 1] < 0 || near[i + w + 1] < 0) continue;
    if (zone[i - 1] === z && zone[i + 1] === z && zone[i - w] === z && zone[i + w] === z && zone[i - w - 1] === z && zone[i - w + 1] === z && zone[i + w - 1] === z && zone[i + w + 1] === z) plain[i] = 1;
  }
  const seen = fill(nets, W, h * LOOKS, (n, i) => [(view.x(n.pos[i * 3], n.pos[i * 3 + 1], n.pos[i * 3 + 2]) - x0) * scale * LOOKS, (v1 - view.v(n.pos[i * 3 + 1], n.pos[i * 3 + 2])) * scale * LOOKS, view.near(n.pos[i * 3 + 1], n.pos[i * 3 + 2])], true);
  const out = new Int16Array(W * h * LOOKS).fill(-1);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const from = (y * W + x) * LOOKS, clear = plain[y * w + x];
    for (let b = 0; b < LOOKS; b += 1) for (let a = 0; a < LOOKS; a += 1) {
      const i = from + b * W + a, k = seen.net[i];
      if (clear) { out[i] = -2; continue; }
      if (k < 0) continue;
      const net = nets[k];
      out[i] = zoneOf(k, marks ? paint.which(...paintPlace(view, mix(seen, net, net.pos, i), mix(seen, net, net.nrm, i)), net.part.form === "turn" ? mix(seen, net, net.pos, i)[1] : undefined) : 0);
    }
  }
  return out;
}
