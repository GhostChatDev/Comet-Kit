// From the outline of a thing to its forms: is it turned round an axis, how far does the camera look down,
// and what sticks out of it (a handle, a spout, arms).
import { fewer, loops } from "./curve.mjs";
import { groups } from "./find.mjs";
import { viewOf } from "./solid.mjs";

/** The frame of the thing: dots -> units (100 high), v up from its lowest dot, x from the axis at dot `ax`. */
export function frameOf(mask, w, h) {
  let top = h, low = 0, left = w, right = 0;
  for (let i = 0; i < w * h; i += 1) if (mask[i]) { const x = i % w, y = (i - x) / w; top = Math.min(top, y); low = Math.max(low, y + 1); left = Math.min(left, x); right = Math.max(right, x + 1); }
  // A long lying thing is 100 wide instead, so that its fine parts keep their size.
  const unit = 100 / Math.max(low - top, (right - left) / 1.6);
  return { top, low, left, right, unit, w, h };
}

// A loop with less of the jitter of the dots; where it truly turns it stays as it is.
export function calm(loop, rounds = 12) {
  const n = loop.length;
  if (n < 40) return loop;
  const sharp = loop.map((p, i) => {
    const a = loop[(i + n - 5) % n], b = loop[(i + 5) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]];
    return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) > 0.7;
  });
  let out = loop;
  for (let round = 0; round < rounds; round += 1) out = out.map((p, i) => (sharp[i] ? p : p.map((v, k) => (out[(i + n - 1) % n][k] + 2 * v + out[(i + 1) % n][k]) / 4)));
  return out;
}

/** The soft dots (0..1) as loops in units: [[x, v], ...]. Outer loops first, with the holes in them. */
export function outlines(soft, frame, ax, off, rounds) {
  const { w, h, unit, low } = frame;
  return loops(soft, w, h).map((loop) => calm(loop, rounds).map(([x, y]) => [(x - ax) * unit, (low - y) * unit]))
    .filter((loop) => loop.length > 7).map((loop) => fewer(loop, off, { reach: 3.5 * unit }).map((p) => [+p[0].toFixed(2), +p[1].toFixed(2), ...(p[2] ? [1] : [])]));
}

/** The axis (a dot column) round which most of the thing is the same left and right, and the half width in each row. */
export function axisOf(soft, { w, h, top, low, left, right }) {
  const runs = [];
  // Every row as stretches of the thing, their ends finer than a dot.
  for (let y = top; y < low; y += 1) {
    const row = [], at = (x) => (x < 0 || x >= w ? 0 : soft[y * w + x]);
    for (let x = left - 1; x <= right; x += 1) {
      const a = at(x), b = at(x + 1);
      if (a <= 0.5 && b > 0.5) row.push([x + 0.5 + (0.5 - a) / (b - a), 0]);
      if (a > 0.5 && b <= 0.5) row.at(-1)[1] = x + 0.5 + (0.5 - a) / (b - a);
    }
    runs.push(row);
  }
  let best = { sum: -1 };
  for (let ax = left + 1; ax < right; ax += 0.25) {
    const sides = runs.map((row) => { const r = row.find(([a, b]) => a < ax && b > ax); return r ? [ax - r[0], r[1] - ax] : [0, 0]; });
    const half = sides.map((s) => Math.min(...s));
    const sum = half.reduce((p, q) => p + q, 0);
    if (sum > best.sum) best = { ax, half, sides, sum, empty: half.filter((v) => !v).length / half.length };
  }
  return best;
}

/** Fewer ripples in a profile [[r, y], ...]: it is evened out, but not where it truly turns. */
function even(line) {
  let out = line.map((p) => p[0]);
  const bend = (r, i, d) => Math.abs(r[i - d] - 2 * r[i] + r[i + d]);
  for (let round = 0; round < 24; round += 1) out = out.map((r, i) => (i < 5 || i > out.length - 6 || bend(line.map((p) => p[0]), i, 5) > 1.6 ? r : (out[i - 1] + 2 * r + out[i + 1]) / 4));
  return out.map((r, i) => [r, line[i][1]]);
}

/**
 * The widest turned body inside an outline with half widths `half` (from the top, in dots), seen `pitch` degrees
 * from above. A ring of radius r at height y shows as an ellipse, and it fits when r*r <= half(v)^2 + (v - y)^2 / sin^2
 * for every row v. So the radius is the lowest of those: no search, no guessing. A camera `far` dots away (0 = endless)
 * looks down more steeply on the foot than on the top; `middle` is the row it looks at.
 */
export function turnedInside(half, pitch, far = 0, middle = half.length / 2) {
  const n = half.length, turn = (pitch * Math.PI) / 180, s0 = Math.sin(turn), c0 = Math.cos(turn);
  const sin = (y) => Math.max(0.02, Math.abs(Math.sin(turn + (far ? Math.atan((middle - y) / far) : 0))));
  const up = half.slice().reverse(), at = [];
  for (let y = 0.5; y < n; y += 1) { // in the middle of each row, or the rows show as rings
    const s = sin(y);
    let r2 = Math.min(y * y, (n - y) ** 2) / (s * s), end = true;
    for (let v = 0; v < n; v += 1) { const d = up[v] ** 2 + ((v + 0.5 - y) / s) ** 2; if (d < r2) { r2 = d; end = false; } }
    at.push({ y, r: Math.sqrt(r2), end });
  }
  // Near both ends smaller and smaller rings fit inside the last true one. They make a false cone whose slope is
  // exactly 1 / sin(pitch) (a ball comes to that slope only at its very end), so the ends are cut where it stops.
  let a = 0, b = at.length - 1;
  const loose = (p, q) => (p.end && p.r < q.r * 0.97) || q.r - p.r > 1 / sin(p.y);
  while (a < b - 3 && loose(at[a], at[a + 2])) a += 1;
  while (b > a + 3 && loose(at[b], at[b - 2])) b -= 1;
  const body = at.slice(a, b + 1);
  if (body.length < 4) return null;
  const shown = new Float32Array(n);
  for (const { y, r } of body) for (let s = sin(y), v = Math.max(0, Math.floor(y - r * s - 0.5)); v < Math.min(n, y + r * s); v += 1) { const d = (v + 0.5 - y) / (r * s); if (Math.abs(d) <= 1) shown[v] = Math.max(shown[v], r * Math.sqrt(1 - d * d)); }
  const full = up.reduce((p, q) => p + q, 0);
  const lost = up.reduce((p, q, v) => p + Math.max(0, q - shown[v]), 0) / (full || 1);
  // From the picture back into space: how high on the axis, and how much smaller for being further away.
  const high = (y) => (y - middle) / (c0 + (far ? ((y - middle) * s0) / far : 0)), foot = high(body[0].y);
  return { body: even(body.map(({ y, r }) => [far ? r * (1 - (high(y) * s0) / far) : r, high(y) - foot])), base: middle + foot * c0, shown: Array.from(shown).reverse(), lost };
}

/** How far down the camera looks: the steepest view that still explains the outline of a turned thing. */
export function pitchOf(half, far = 0, middle = half.length / 2) {
  const at = (p) => turnedInside(half, p, far, middle)?.lost ?? 1, low = at(1);
  let best = 0;
  for (let p = 2; p <= 44; p += 1) { if (at(p) > low + 0.0045) break; best = p; }
  // A ball explains every view, so its outline says nothing: then the camera is taken to look straight on.
  return best >= 44 ? 0 : best;
}

/** What is left of the mask beside the turned body: pieces that stick out, and `crumbs` (the share that is only misfit). */
export function leftOver(mask, frame, ax, shown, area) {
  const { w, h, top, low } = frame, core = new Uint8Array(w * h), rest = new Uint8Array(w * h);
  for (let y = top; y < low; y += 1) for (let x = 0; x < w; x += 1) if (Math.abs(x + 0.5 - ax) < shown[y - top]) core[y * w + x] = 1;
  for (let i = 0; i < w * h; i += 1) rest[i] = mask[i] && !core[i] ? 1 : 0;
  const found = groups(w, h, (i) => (rest[i] ? 1 : -1)), out = found.size.map(() => 0);
  const reach = 0.075 * Math.sqrt(area), pieces = [], n = shown.length, d = Math.ceil(reach);
  // How far it sticks out to the side of the body near by: a brim that lies a little too low is no piece.
  const near = Array.from(shown, (_, y) => Math.max(...Array.from(shown).slice(Math.max(0, y - d), Math.min(n, y + d + 1))));
  for (let i = 0; i < w * h; i += 1) if (rest[i]) out[found.id[i]] = Math.max(out[found.id[i]], Math.abs((i % w) + 0.5 - ax) - near[Math.floor(i / w) - top]);
  let crumbs = 0;
  found.size.forEach((size, g) => {
    if (out[g] < reach || size < area * 0.004) { crumbs += size / area; return; }
    const piece = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i += 1) if (found.id[i] === g) piece[i] = 1;
    // A handle or a spout holds on by a small place; a wide one means that the thing is not turned at all.
    let hold = 0;
    for (let i = 0; i < w * h; i += 1) if (piece[i] && (core[i - 1] || core[i + 1] || core[i - w] || core[i + w])) hold += 1;
    pieces.push({ piece, size, hold: hold / Math.sqrt(size) });
  });
  return { core, pieces: pieces.sort((a, b) => b.size - a.size), crumbs };
}

/** The mask grown by `rounds` dots, only where `where` allows; with `to` 0 it shrinks instead. */
export function grow(mask, w, h, rounds, where, to = 1) {
  let a = Uint8Array.from(mask);
  for (let r = 0; r < rounds; r += 1) {
    const b = Uint8Array.from(a);
    for (let i = 0; i < w * h; i += 1) {
      if (a[i] === to || (where && !where(i))) continue;
      const x = i % w;
      if ((x > 0 && a[i - 1] === to) || (x < w - 1 && a[i + 1] === to) || a[i - w] === to || a[i + w] === to) b[i] = to;
    }
    a = b;
  }
  return a;
}

/** A piece of paint that goes all the way round a turned body: the heights [from, to] where it lies, or null. */
export function bandOf(piece, mask, frame, ax, line, camera) {
  const { w, top, low, unit } = frame, view = viewOf(camera), x = Math.floor(ax);
  let rows = 0, whole = 0, up = Infinity, down = -1;
  for (let y = top; y < low; y += 1) {
    let own = 0, all = 0;
    for (let i = y * w; i < (y + 1) * w; i += 1) { own += piece[i] & mask[i]; all += mask[i]; }
    if (own) { rows += 1; whole += own > all * 0.95; }
    if (piece[y * w + x]) { up = Math.min(up, y); down = Math.max(down, y + 1); }
  }
  // It reaches both sides of the outline; lower down, only the front of the ring shows.
  if (whole < Math.max(2, rows * 0.2) || down < 0) return null;
  // On the axis, the near side of each ring shows.
  const near = line.map(([r, y]) => [view.v(y, r), y]);
  const at = (v) => { for (let i = near.length - 1; i > 0; i -= 1) { const [a, b] = [near[i - 1], near[i]]; if (v <= b[0] && v >= a[0]) return +(a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0] || 1)).toFixed(2); } return null; };
  const from = down >= low - 2 ? -1 : at((low - down) * unit) ?? -1, to = up <= top + 2 ? 200 : at((low - up) * unit) ?? 200;
  // Where the paint ends on the near side of a thin part (a stem), there it stands: `foot` = [radius, height].
  const mid = line.filter(([, y]) => y >= from && y <= to), thin = mid[mid.length >> 1]?.[0];
  if (thin && from > 0) {
    const v = (low - down) * unit;
    let y = from - 14;
    while (y < to && view.v(y, thin) < v) y += 0.1;
    camera.stands = [...(camera.stands || []), [thin, +y.toFixed(2)]];
  }
  // Paint mostly ends where the form does: an edge near a step of the body (stem to foot) goes to that step.
  const rAt = (y) => line.reduce((p, q) => (Math.abs(q[1] - y) < Math.abs(p[1] - y) ? q : p))[0];
  const step = (y0) => {
    let best = 0.25, y = y0;
    for (let d = -7; d <= 7; d += 0.5) { const a = rAt(y0 + d - 1.5), b = rAt(y0 + d + 1.5), jump = (Math.abs(a - b) / Math.max(a, b, 1)) * (1 - Math.abs(d) / 14); if (jump > best) { best = jump; y = y0 + d; } }
    if (y === y0 && best === 0.25) return y0;
    const thin = Math.sign(rAt(y - 1.5) - rAt(y + 1.5)), r = rAt(y + thin * 2.5); // on to where the thinner side begins
    while (rAt(y) > r * 1.2 && Math.abs(y - y0) < 9) y += thin * 0.25;
    return +y.toFixed(2);
  };
  return [from < 0 ? from : step(from), to > 199 ? to : step(to)];
}

/** Fills a small mark up to its rubber band, if what is missing differs from the paint round it: that was a glint. */
export function fillGlint(piece, mask, { width: w, height: h, rgba }) {
  const dots = [], cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (let x = 0; x < w; x += 1) for (let y = 0; y < h; y += 1) if (piece[y * w + x]) dots.push([x, y]); // from left to right
  const half = (list) => { const out = []; for (const p of list) { while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } return out.slice(0, -1); };
  const band = [...half(dots), ...half(dots.slice().reverse())], out = Uint8Array.from(piece), extra = [];
  for (let i = 0; i < w * h; i += 1) if (!piece[i] && mask[i]) { const p = [i % w, Math.floor(i / w)]; if (band.every((a, k) => cross(a, band[(k + 1) % band.length], p) >= 0)) { out[i] = 1; extra.push(i); } }
  const round = grow(grow(out, w, h, 3), w, h, 2, (i) => !out[i] && mask[i]), ring = [], near = grow(out, w, h, 1);
  for (let i = 0; i < w * h; i += 1) if (round[i] && !near[i] && mask[i]) ring.push(i);
  const mean = (list) => [0, 1, 2].map((k) => list.reduce((s, i) => s + rgba[i * 4 + k], 0) / (list.length || 1)), base = mean(ring);
  const other = extra.reduce((s, i) => s + Math.hypot(...base.map((v, k) => rgba[i * 4 + k] - v)), 0) / (extra.length || 1);
  return extra.length < dots.length * 0.6 && other > 40 ? out : piece;
}

/** The half widths again, now that the pieces are known: in the rows of a handle only the other side counts, and between two of them a smooth line. */
export function withoutPieces(axis, pieces, { w, h, top }) {
  const held = axis.half.map(() => [false, false]);
  for (const { piece } of pieces) for (let i = 0; i < w * h; i += 1) if (piece[i]) for (let d = -3; d <= 3; d += 1) { const row = held[Math.floor(i / w) - top + d]; if (row) row[(i % w) + 0.5 < axis.ax ? 0 : 1] = true; }
  const half = axis.sides.map(([l, r], y) => { const [a, b] = held[y]; return a && b ? NaN : a ? r : b ? l : Math.abs(l - r) < 1.2 ? (l + r) / 2 : Math.min(l, r); });
  for (let y = 0; y < half.length; y += 1) {
    if (!Number.isNaN(half[y])) continue;
    let to = y;
    while (to < half.length && Number.isNaN(half[to])) to += 1;
    if (y < 3 || to > half.length - 4) { for (; y < to; y += 1) half[y] = axis.half[y]; continue; }
    // A curve that leaves and arrives the way the free rows do (Hermite), never wider than what is seen.
    const n = to - y + 1, a = half[y - 1], b = half[to], u = ((half[y - 1] - half[y - 3]) / 2) * n, v = ((half[to + 2] - half[to]) / 2) * n;
    for (let k = y; k < to; k += 1) { const t = (k - y + 1) / n; half[k] = Math.min(axis.half[k], (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * u + (3 * t * t - 2 * t ** 3) * b + (t ** 3 - t * t) * v); }
    y = to;
  }
  return half;
}
