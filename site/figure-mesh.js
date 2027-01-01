// Shapes for the figures of Anime, 3D, Low poly, Round and Pixelated, made the way a modeller does: rings of points with
// skin between them. Pure: numbers in, { pos, idx } out. Directions: x right, y front, z up; faces look outward.
const TAU = Math.PI * 2, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };

/** Skin over rings of the same number of points, each going left round the way the rings go. */
export function skin(rings, { loop = false, open = false } = {}) {
  const n = rings[0].length, pos = rings.flat(2), idx = [], many = rings.length;
  const tri = (a, b, c) => { const p = (i) => pos.slice(i * 3, i * 3 + 3); if (Math.hypot(...cross(sub(p(b), p(a)), sub(p(c), p(a)))) > 1e-7) idx.push(a, b, c); };
  for (let i = 0; i < (loop ? many : many - 1); i += 1) for (let j = 0; j < n; j += 1) {
    const a = i * n + j, d = i * n + ((j + 1) % n), b = ((i + 1) % many) * n + j, c = ((i + 1) % many) * n + ((j + 1) % n);
    tri(a, d, c);
    tri(a, c, b);
  }
  if (!loop && !open) for (const [r, flip] of [[0, true], [many - 1, false]]) {
    const mid = pos.length / 3;
    pos.push(...rings[r].reduce((m, p) => add(m, p, 1 / n), [0, 0, 0]));
    for (let j = 0; j < n; j += 1) { const a = r * n + j, b = r * n + ((j + 1) % n); if (flip) tri(mid, b, a); else tri(mid, a, b); }
  }
  return { pos, idx };
}

const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
/** A list of rows of numbers made longer, on a smooth curve through them (or straight when `steps` is 1). */
export function smooth(rows, steps) {
  if (steps <= 1) return rows;
  return rows.flatMap((row, i) => (i === rows.length - 1 ? [row] : Array.from({ length: steps }, (_, s) => row.map((_, k) => curve((rows[i - 1] || row)[k], row[k], rows[i + 1][k], (rows[i + 2] || rows[i + 1])[k], s / steps)))));
}

/**
 * A body of rings one over another: `rows` = [z, half width, half depth, y, x = 0] from low to high; `power` over 2 is boxier.
 * { at(turn, z, lift): a place on it (turn 0 is the front, a quarter is +x), front(x, z, lift, back), mesh(sides, low, high) }.
 */
export function stack(rows, { power = 2, x: middle = 28, steps = 5 } = {}) {
  const fine = smooth(rows.map((r) => (r.length > 4 ? r : [...r, 0])), steps), low = fine[0][0], high = fine.at(-1)[0];
  const row = (z) => {
    if (z <= low) return fine[0];
    for (let i = 1; i < fine.length; i += 1) if (z <= fine[i][0]) { const a = fine[i - 1], b = fine[i], k = (z - a[0]) / (b[0] - a[0] || 1); return a.map((v, n) => v + (b[n] - v) * k); }
    return fine.at(-1);
  };
  const bend = (v) => Math.sign(v) * Math.abs(v) ** (2 / power), place = ([, w, d, y, x], turn, z, lift) => [middle + x + bend(Math.sin(turn)) * Math.max(0, w + lift), y + bend(Math.cos(turn)) * Math.max(0, d + lift), z];
  const ring = (r, sides, lift, shift = 0) => Array.from({ length: sides }, (_, j) => place(r, (-(j + shift) / sides) * TAU, r[0], lift));
  return {
    low, high, row, at: (turn, z, lift = 0) => place(row(z), turn, z, lift),
    front(x, z, lift = 0, back = false) {
      const [, w, d, y, mid] = row(z), u = Math.min(0.985, Math.abs((x - middle - mid) / (w + lift || 1)));
      return [x, y + (back ? -1 : 1) * (d + lift) * (1 - u ** power) ** (1 / power), z];
    },
    mesh: (sides, lift = 0, shift = 0) => skin(fine.map((r) => ring(r, sides, lift, shift))),
  };
}

/** A sheet of cloth or hair over a body: from `low` to `high` (numbers or a function of the turn), from turn `a` to `b`. */
export function sheet(body, { low, high, a = 0, b = TAU, lift = 0.5, thick = 0.5, cols = 24, rows = 6, flare = 0 }) {
  const val = (v, t) => (typeof v === "function" ? v(t) : v), up = typeof lift === "function" ? lift : () => lift, whole = b - a >= TAU - 1e-6, pos = [], idx = [], w = whole ? cols : cols + 1, h = rows + 1;
  for (const inner of [0, 1]) for (let r = 0; r <= rows; r += 1) for (let c = 0; c < w; c += 1) {
    const t = a + ((b - a) * c) / cols, k = r / rows, z = val(low, t) + (val(high, t) - val(low, t)) * k;
    pos.push(...body.at(t, z, up(t, k) + flare * (1 - k) - inner * thick));
  }
  const at = (inner, r, c) => inner * w * h + r * w + (c % w), quad = (p, q, r, s) => idx.push(p, q, r, p, r, s);
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) { quad(at(0, r, c), at(0, r + 1, c), at(0, r + 1, c + 1), at(0, r, c + 1)); quad(at(1, r, c), at(1, r, c + 1), at(1, r + 1, c + 1), at(1, r + 1, c)); }
  for (let c = 0; c < cols; c += 1) { quad(at(0, 0, c), at(0, 0, c + 1), at(1, 0, c + 1), at(1, 0, c)); quad(at(0, rows, c), at(1, rows, c), at(1, rows, c + 1), at(0, rows, c + 1)); }
  if (!whole) for (let r = 0; r < rows; r += 1) { quad(at(0, r, 0), at(1, r, 0), at(1, r + 1, 0), at(0, r + 1, 0)); quad(at(0, r, cols), at(0, r + 1, cols), at(1, r + 1, cols), at(1, r, cols)); }
  return { pos, idx };
}

/** A tube along points [x, y, z, r]: hair, horns, arms, sticks. `flat` under 1 makes it a ribbon, its thin way along `thin`. */
export function tube(path, { sides = 10, steps = 4, flat = 1, thin = [0, 1, 0], loop = false, round = true } = {}) {
  let list = loop ? path : smooth(path, steps);
  if (round && !loop) { // the ends close like a fingertip
    const end = (p, q) => { const way = unit(sub(p.slice(0, 3), q.slice(0, 3))); return [0.5, 0.87].map((s) => [...add(p.slice(0, 3), way, p[3] * s), p[3] * Math.sqrt(1 - s * s)]); };
    list = [...end(list[0], list[1]).reverse(), ...list, ...end(list.at(-1), list.at(-2))];
  }
  return skin(list.map((p, i) => {
    const before = list[i - 1] || (loop ? list.at(-1) : p), after = list[i + 1] || (loop ? list[0] : p), way = unit(sub(after.slice(0, 3), before.slice(0, 3)));
    let v = unit(add(thin, way, -thin.reduce((s, n, k) => s + n * way[k], 0)));
    if (Math.abs(thin.reduce((s, n, k) => s + n * way[k], 0)) > 0.98) v = unit(cross(way, [1, 0, 0]));
    const u = cross(v, way);
    return Array.from({ length: sides }, (_, j) => { const t = ((j + 0.5) / sides) * TAU; return add(add(p.slice(0, 3), u, p[3] * Math.cos(t)), v, p[3] * flat * Math.sin(t)); });
  }), { loop });
}

export const ball = ([x, y, z], [rx, ry, rz], sides = 16, rows = 9) => skin(Array.from({ length: rows }, (_, i) => { const t = ((i + 0.5) / rows - 0.5) * Math.PI; return Array.from({ length: sides }, (_, j) => { const a = ((j + 0.5) / sides) * TAU; return [x + rx * Math.cos(t) * Math.cos(a), y + ry * Math.cos(t) * Math.sin(a), z + rz * Math.sin(t)]; }); }));

/** A plate cut from an outline of [across, up] round `at`: blades, badges, shields, brims. `look` is the way it faces. */
export function plate(outline, at, thick, { look = "y", edge = 0.25 } = {}) {
  const [A, B, N] = { y: [[1, 0, 0], [0, 0, 1], [0, 1, 0]], x: [[0, 1, 0], [0, 0, 1], [1, 0, 0]], z: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }[look];
  const sign = outline.reduce((s, [x, y], i) => { const [u, v] = outline[(i + 1) % outline.length]; return s + x * v - u * y; }, 0) * cross(A, B).reduce((s, v, i) => s + v * N[i], 0);
  const line = sign < 0 ? [...outline].reverse() : outline, mid = line.reduce((m, p) => [m[0] + p[0] / line.length, m[1] + p[1] / line.length], [0, 0]);
  const wide = Math.max(...line.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]))) || 1;
  return skin([[-1, 1 - edge / wide], [-1, 1], [1, 1], [1, 1 - edge / wide]].map(([side, k], i) => line.map((p) => { const u = mid[0] + (p[0] - mid[0]) * k, v = mid[1] + (p[1] - mid[1]) * k; return add(add(add(at, A, u), B, v), N, side * (thick / 2 - (i % 3 ? edge / 2 : 0))); })));
}

/** A flat shape laid on the front (or back) of a body: eyes, badges, pockets. `outline` = [x, z] round `mid`. */
export function patch(body, outline, { lift = 0.15, back = false, rings = [0.34, 0.67, 1] } = {}) {
  const mid = outline.reduce((m, p) => [m[0] + p[0] / outline.length, m[1] + p[1] / outline.length], [0, 0]);
  const sign = outline.reduce((s, [x, z], i) => { const [u, v] = outline[(i + 1) % outline.length]; return s + x * v - u * z; }, 0), line = (sign > 0) === !back ? [...outline].reverse() : outline;
  const on = (k, up) => line.map(([x, z]) => body.front(mid[0] + (x - mid[0]) * k, mid[1] + (z - mid[1]) * k, up, back));
  return skin([on(1, lift - 0.5), ...[...rings].reverse().map((k) => on(k, lift))]);
}
export const oval = (x, z, w, h, many = 20, top = 1) => Array.from({ length: many }, (_, i) => { const a = (i / many) * TAU, s = Math.sin(a); return [x + Math.cos(a) * w, z + s * h * (s > 0 ? top : 1)]; });
/** A line drawn on a body through [x, z, r] places. */
export const stroke = (body, points, { lift = 0.1, sides = 6, steps = 4, back = false, flat = 0.5 } = {}) => tube(points.map(([x, z, r]) => [...body.front(x, z, lift, back), r]), { sides, steps, flat });

/** Keep a shape above the floor and, for a sole, under `top`. */
export const level = (mesh, low = 0, top = Infinity) => ({ ...mesh, pos: mesh.pos.map((v, i) => (i % 3 === 2 ? Math.min(top, Math.max(low, v)) : v)) });
/** A ready mesh as a solid of the engine `M`; with no engine it is the bare shape, enough to draw it. */
export function solidFrom({ pos, idx }, M = null) {
  const mesh = { vertProperties: Float32Array.from(pos), triVerts: Uint32Array.from(idx), numProp: 3 };
  if (M) return new M.Manifold(new M.Mesh(mesh));
  return { getMesh: () => mesh, numTri: () => idx.length / 3, isEmpty: () => !idx.length, status: () => "NoError", delete() {} };
}
