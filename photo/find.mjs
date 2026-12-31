// Finds the thing in a picture and its colour zones. Shade is told from paint by its edge: shade changes
// slowly, paint changes at once. No trained model: only light, colour and distance.

import { offTheTable } from "./table.mjs";

const TABLE = 0.12; // share of the picture's rim that does not fit one plain wall: from here on it is a table in front of a wall
const linear = (c) => (c <= 10.31475 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4);
export const LINEAR = Float32Array.from({ length: 256 }, (_, c) => linear(c));
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Each dot as [share of red, share of green, log of light]: shade moves only the last one. */
export function features({ width: w, height: h, rgba }) {
  const f = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i += 1) {
    const [r, g, b] = [0, 1, 2].map((k) => LINEAR[rgba[i * 4 + k]]), sum = r + g + b + 0.024;
    f[i * 3] = (r + 0.008) / sum; f[i * 3 + 1] = (g + 0.008) / sum; f[i * 3 + 2] = Math.log(sum / 3);
  }
  return f;
}

// Less noise: the middle value of the dots round each one, taken only inside the mask.
export function calm(raw, w, h, mask) {
  const f = new Float32Array(raw.length), near = new Float32Array(9);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (mask && !mask[y * w + x]) continue;
    for (let k = 0; k < 3; k += 1) {
      let n = 0;
      for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b += 1) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a += 1) {
        const v = raw[(b * w + a) * 3 + k];
        if (mask && !mask[b * w + a]) continue;
        let i = n++;
        for (; i > 0 && near[i - 1] > v; i -= 1) near[i] = near[i - 1];
        near[i] = v;
      }
      f[(y * w + x) * 3 + k] = near[n >> 1];
    }
  }
  return f;
}

/** Groups of touching dots with the same `kind(i)` (below 0 = none): { id, size, first }. */
export function groups(w, h, kind) {
  const id = new Int32Array(w * h).fill(-1), size = [], first = [];
  for (let s = 0; s < w * h; s += 1) {
    const k = kind(s);
    if (id[s] >= 0 || k < 0) continue;
    const list = [s];
    id[s] = size.length;
    for (let q = 0; q < list.length; q += 1) {
      const x = list[q] % w, y = (list[q] - x) / w;
      for (const [a, b] of NEXT) {
        const n = (y + b) * w + x + a;
        if (x + a < 0 || x + a >= w || y + b < 0 || y + b >= h || id[n] >= 0 || kind(n) !== k) continue;
        id[n] = size.length;
        list.push(n);
      }
    }
    size.push(list.length); first.push(s);
  }
  return { id, size, first };
}

// The wall behind the thing: each feature as a sloping plane, fitted to the rim of the picture; far-off dots lose their say.
function wall(f, w, h) {
  const rim = [], deep = Math.max(2, Math.round(Math.min(w, h) * 0.03));
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (Math.min(x, y, w - 1 - x, h - 1 - y) < deep) rim.push([x / w - 0.5, y / h - 0.5, y * w + x]);
  let say = rim.map(() => 1), planes = [], off = [];
  for (let round = 0; round < 8; round += 1) {
    planes = [0, 1, 2].map((k) => {
      const m = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
      rim.forEach(([x, y, i], n) => { const v = [1, x, y]; for (let a = 0; a < 3; a += 1) { for (let b = 0; b < 3; b += 1) m[a][b] += say[n] * v[a] * v[b]; m[a][3] += say[n] * v[a] * f[i * 3 + k]; } });
      return solve(m);
    });
    off = rim.map(([x, y, i]) => Math.hypot(...[0, 1, 2].map((k) => (f[i * 3 + k] - planes[k][0] - planes[k][1] * x - planes[k][2] * y) * [40, 40, 6][k])));
    say = off.map((d) => 1 / (1 + d * d));
  }
  return { at: (x, y, k) => planes[k][0] + planes[k][1] * (x / w - 0.5) + planes[k][2] * (y / h - 0.5), rough: off.filter((d) => d > 2).length / off.length };
}

/** Solves a small set of equations; each row ends in its right side. */
export function solve(m) {
  const n = m.length;
  for (let c = 0; c < n; c += 1) {
    let p = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-12) continue;
    for (let r = 0; r < n; r += 1) if (r !== c) { const s = m[r][c] / m[c][c]; for (let k = c; k <= n; k += 1) m[r][k] -= s * m[c][k]; }
  }
  return m.map((row, i) => (Math.abs(row[i]) < 1e-12 ? 0 : row[n] / row[i]));
}

// Does group k reach the edge of the box (then it is what lies round the hole, not something in it)?
const inBox = (g, k, [x0, y0, x1, y1], w) => g.id.some((v, i) => v === k && (i % w < x0 || i % w > x1 || Math.floor(i / w) < y0 || Math.floor(i / w) > y1));

/** For each dot the number of steps to the nearest dot of `from`. */
export function rimDistance(from, w, h) {
  const d = new Float32Array(w * h).fill(1e6), list = [];
  for (let i = 0; i < w * h; i += 1) if (from[i]) { d[i] = 0; list.push(i); }
  for (let q = 0; q < list.length; q += 1) { const i = list[q], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && d[j] > d[i] + 1) { d[j] = d[i] + 1; list.push(j); } }
  return d;
}

/** The dots of the thing: { mask, clear } ("clear" = the picture was cut out already). Throws a plain sentence. */
export function findThing(picture, holes, again = false) {
  const { width: w, height: h, rgba } = picture, n = w * h, mask = new Uint8Array(n);
  let seen = 0, tabled = false;
  for (let i = 0; i < n; i += 1) seen += rgba[i * 4 + 3] < 128;
  const clear = seen > n * 0.02;
  if (clear) for (let i = 0; i < n; i += 1) mask[i] = rgba[i * 4 + 3] >= 128;
  else {
    const f = calm(features(picture), w, h), plain = wall(f, w, h), table = again || plain.rough > TABLE ? offTheTable(f, w, h) : null, back = table?.back || plain;
    tabled = Boolean(table);
    if (plain.rough > 0.3 && !table) throw new Error("the background is too busy; use a picture of one thing in front of a plain wall, or a PNG that is already cut out");
    const steep = (i, j) => Math.abs(f[i * 3 + 2] - f[j * 3 + 2]) + 12 * (Math.abs(f[i * 3] - f[j * 3]) + Math.abs(f[i * 3 + 1] - f[j * 3 + 1]));
    // Off the wall in colour at all, or in light: a soft darker place is only the shadow of the thing.
    const tint = (i) => Math.hypot(...[0, 1].map((k) => f[i * 3 + k] - back.at(i % w, Math.floor(i / w), k)));
    const light = (i) => f[i * 3 + 2] - back.at(i % w, Math.floor(i / w), 2);
    const like = table ? table.like : (i) => tint(i) < 0.022 && light(i) < 0.07 && light(i) > -1.5;
    const out = table ? table.out : new Uint8Array(n), list = [];
    if (!table) for (let i = 0; i < n; i += 1) { const x = i % w, y = (i - x) / w; if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && like(i)) { out[i] = 1; list.push(i); } }
    for (let q = 0; q < list.length; q += 1) {
      const i = list[q], x = i % w, y = (i - x) / w;
      for (const [a, b] of NEXT) {
        const j = (y + b) * w + x + a;
        if (x + a < 0 || x + a >= w || y + b < 0 || y + b >= h || out[j] || !like(j)) continue;
        if (Math.abs(light(j)) > 0.07 && steep(i, j) > 0.16) continue;
        out[j] = 1;
        list.push(j);
      }
    }
    for (let i = 0; i < n; i += 1) mask[i] = !out[i];
    // A hole (the inside of a handle) shows the wall, but no way leads there from the rim. White paint looks much
    // the same, so a hole must (1) have nothing swimming in it, (2) be exactly as light as the wall in a good part,
    // because paint is shaded, and (3) on white paper, where paint has no shade, have a thin rim like a handle.
    const held = groups(w, h, (i) => (mask[i] && like(i) ? 1 : -1)), paper = light(0) + back.at(0, 0, 2) > -0.03, dist = paper ? rimDistance(out, w, h) : null;
    held.size.forEach((size, g) => {
      if (size < n * 0.0012 || holes === false) return;
      const inside = [], own = (j) => held.id[j] === g;
      for (let i = 0; i < n; i += 1) if (own(i)) inside.push(i);
      const mean = (k) => inside.reduce((a, i) => a + f[i * 3 + k] - back.at(i % w, Math.floor(i / w), k), 0) / size;
      if (mean(2) < -1.1 || mean(2) > (table ? 0.15 : 0.06) || (!table && Math.hypot(mean(0), mean(1)) > 0.012)) return;
      const xs = inside.map((i) => i % w), ys = inside.map((i) => Math.floor(i / w)), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      const around = groups(w, h, (i) => { const x = i % w, y = Math.floor(i / w); return x >= box[0] - 1 && x <= box[2] + 1 && y >= box[1] - 1 && y <= box[3] + 1 && !own(i) ? 1 : -1; });
      const swims = around.size.some((s, k) => s > size * 0.02 && !inBox(around, k, box, w));
      const exact = table ? table.shows(inside) : inside.filter((i) => Math.abs(light(i)) < 0.05).length > size * 0.35;
      const thin = !paper || Math.min(...inside.map((i) => dist[i])) < 0.35 * Math.sqrt(size);
      if (holes === true || (!swims && exact && thin)) for (const i of inside) mask[i] = 0;
    });
  }
  const parts = groups(w, h, (i) => (mask[i] ? 1 : -1)), biggest = Math.max(0, ...parts.size);
  if (biggest < n * 0.01) throw new Error("no clear thing stands out from the background");
  const gaps = groups(w, h, (i) => (mask[i] ? -1 : 1));
  for (let i = 0; i < n; i += 1) {
    if (mask[i]) mask[i] = parts.size[parts.id[i]] > biggest * 0.5 ? 1 : 0;
    else if (gaps.size[gaps.id[i]] < Math.max(4, biggest * 0.002)) mask[i] = 1;
  }
  for (let i = 0; i < n; i += 1) {
    const x = i % w, y = Math.floor(i / w);
    if (!mask[i] || clear || (x > 0 && x < w - 1 && y > 0 && y < h - 1)) continue;
    // A white table before a pale wall is nearly one plain wall, but its line runs to the edge: then it is a table after all.
    if (!tabled) return findThing(picture, holes, true);
    throw new Error("the thing touches the edge of the picture; leave some space around it");
  }
  return { mask, clear, table: tabled, paper: !clear && features(picture)[2] > -0.03, area: mask.reduce((a, b) => a + b, 0) };
}

/** Gives every dot of `where` that has no zone yet (-1) the zone of the nearest one that has. */
export function spread(of, w, h, where) {
  const list = [];
  for (let i = 0; i < w * h; i += 1) if (of[i] >= 0) list.push(i);
  for (let q = 0; q < list.length; q += 1) {
    const i = list[q], x = i % w, y = (i - x) / w;
    for (const [a, b] of NEXT) { const j = i + a + b * w; if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && of[j] < 0 && (!where || where[j])) { of[j] = of[i]; list.push(j); } }
  }
  return of;
}

/**
 * A mask with its edge finer than a dot. A dot on the edge is a mixture of two paints, and how much of each says
 * where in the dot the edge runs. `own(i)` = in the mask, `may(i)` = a dot whose colour can be trusted.
 */
export function fineEdge({ width: w, height: h, rgba }, own, may) {
  const soft = new Float32Array(w * h), side = new Int8Array(w * h); // side: how sure, -3..3, below 0 = outside
  for (let i = 0; i < w * h; i += 1) { side[i] = own(i) ? 3 : -3; soft[i] = own(i) ? 1 : 0; }
  for (const level of [1, 2]) {
    const now = Int8Array.from(side), edge = (i, j) => (level === 1 ? now[i] > 0 !== now[j] > 0 : Math.abs(now[j]) === 1 && now[i] > 0 === now[j] > 0);
    for (let i = 0; i < w * h; i += 1) if (Math.abs(now[i]) === 3 && [1, -1, w, -w].some((d) => i + d >= 0 && i + d < w * h && edge(i, i + d))) side[i] = Math.sign(now[i]) * level;
  }
  for (let i = 0; i < w * h; i += 1) {
    if (Math.abs(side[i]) !== 1 || !may(i)) continue;
    // The sure dots of either paint near by, so that shade across the thing does no harm.
    const x = i % w, y = (i - x) / w, a = [0, 0, 0, 0], b = [0, 0, 0, 0];
    for (let v = Math.max(0, y - 3); v <= Math.min(h - 1, y + 3); v += 1) for (let u = Math.max(0, x - 3); u <= Math.min(w - 1, x + 3); u += 1) {
      const j = v * w + u;
      if (Math.abs(side[j]) < 2 || !may(j)) continue;
      const to = side[j] > 0 ? b : a, say = 1 / (1 + (u - x) ** 2 + (v - y) ** 2);
      for (let k = 0; k < 3; k += 1) to[k] += say * LINEAR[rgba[j * 4 + k]];
      to[3] += say;
    }
    if (!a[3] || !b[3]) continue;
    let up = 0, low = 1e-9;
    for (let k = 0; k < 3; k += 1) { const p = a[k] / a[3], q = b[k] / b[3] - p; up += (LINEAR[rgba[i * 4 + k]] - p) * q; low += q * q; }
    // Too little between the two paints: the edge stays where the dots say.
    if (low > 0.004) soft[i] = Math.max(0, Math.min(1, up / low));
  }
  return soft;
}
