// A picture recipe -> solid forms. Two formulas: "turn" spins an outline round an upright axis (a cup, a lamp),
// "puff" blows an outline up like a cushion, as thick as it is wide (a handle, a leaf, an animal).
// Units: the thing is 100 high in the picture. Picture point (x, v) <- place (x, y, z): v = base + y*cos - z*sin.
import { bumpAt } from "./bumps.mjs";
import { draw, inside } from "./curve.mjs";

const TURNS = 56;

/**
 * The camera of a recipe. It looks at the middle of the thing (50 up in the picture), `pitch` degrees down, from `far`
 * units away; without `far` from so far that nothing gets smaller with distance.
 */
export const viewOf = ({ pitch = 0, base = 0, far = 0 }) => {
  const c = Math.cos((pitch * Math.PI) / 180), s = Math.sin((pitch * Math.PI) / 180), middle = (50 - base) / c;
  const near = (y, z) => (y - middle) * s + z * c, grow = (y, z) => (far ? far / (far - near(y, z)) : 1);
  return {
    c, s, near, grow, far,
    v: (y, z) => 50 + ((y - middle) * c - z * s) * grow(y, z),
    x: (x, y, z) => x * grow(y, z),
    /** The height on the axis plane (z = 0) that shows at v. */
    y: (v) => middle + (v - 50) / (c + (far ? ((v - 50) * s) / far : 0)),
    /** Right, up, toward, as the camera has them, without the shrinking. */
    place: (x, y, z) => [x, (y - middle) * c - z * s, near(y, z)],
    face: (ny, nz) => ny * s + nz * c,
  };
};

/** The closed half outline [radius, height] of a turned part: up the outside, and down the inside of an open one. */
export function halfOf(part) {
  const line = draw(part.line, false, 1.6).map(([r, y]) => [Math.max(0, r), y]), top = line.at(-1), out = [];
  if (line[0][0] > 0.01) for (let k = 0, n = Math.ceil(line[0][0] / 6); k < n; k += 1) out.push([(line[0][0] * k) / n, line[0][1]]);
  if (part.open && top[0] > part.open.wall * 1.5) {
    // The lip is round, and its highest place is the top of the outline.
    const { wall, floor } = part.open, lip = wall * (part.open.lip ?? 0.45), y = top[1] - lip;
    while (line.length > 2 && line.at(-1)[1] > y) line.pop();
    const r = Math.max(line.at(-1)[0], top[0]);
    out.push(...line);
    for (const a of [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1]) out.push([r - wall / 2 + (wall / 2) * Math.cos(a * Math.PI), y + lip * Math.sin(a * Math.PI)]);
    const down = line.filter((p) => p[1] > floor + 1).reverse().map(([a, b]) => [Math.max(0.5, a - wall), b]);
    out.push(...down);
    const last = down.at(-1)?.[0] ?? r - wall;
    for (let k = 0, n = Math.max(2, Math.ceil(last / 5)); k <= n; k += 1) out.push([(last * (n - k)) / n, floor]);
  } else {
    out.push(...line);
    if (top[0] > 0.01) for (let k = 1, n = Math.ceil(top[0] / 6); k <= n; k += 1) out.push([top[0] * (1 - k / n), top[1]]);
  }
  // Straight stretches need few points: drop one when the way there and the way on are nearly the same.
  const thin = [];
  out.forEach((p, i) => {
    const a = thin.at(-1), b = out[i + 1];
    if (a && Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.05) return;
    if (a && b) {
      const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(...v);
      if (long < 9 && Math.abs(u[0] * v[1] - u[1] * v[0]) / (long || 1) < 0.035) return;
    }
    thin.push(p);
  });
  return thin;
}

function turned(part) {
  const half = halfOf(part), n = half.length, rings = [], x0 = part.x || 0;
  // The way each stretch looks; a ring where the outline turns sharply is written twice, once for each side.
  const look = half.slice(1).map((p, i) => { const a = p[0] - half[i][0], b = p[1] - half[i][1], l = Math.hypot(a, b) || 1; return [b / l, -a / l]; });
  let long = 0;
  half.forEach((p, i) => {
    if (i) long += Math.hypot(p[0] - half[i - 1][0], p[1] - half[i - 1][1]);
    const a = look[Math.max(0, i - 1)], b = look[Math.min(n - 2, i)];
    if (a[0] * b[0] + a[1] * b[1] > 0.7) rings.push({ p, long, look: [a[0] + b[0], a[1] + b[1]] });
    else rings.push({ p, long, look: a }, { p, long, look: b, fresh: true });
  });
  const pos = [], nrm = [], uv = [], idx = [];
  for (const { p, long: s, look: [a, b] } of rings) for (let k = 0; k <= TURNS; k += 1) {
    const t = (k / TURNS) * 2 * Math.PI, l = Math.hypot(a, b) || 1;
    pos.push(x0 + p[0] * Math.sin(t), p[1], p[0] * Math.cos(t));
    nrm.push((a / l) * Math.sin(t), b / l, (a / l) * Math.cos(t));
    uv.push(k / TURNS, s / long);
  }
  for (let i = 1; i < rings.length; i += 1) {
    if (rings[i].fresh) continue;
    for (let k = 0; k < TURNS; k += 1) {
      const a = (i - 1) * (TURNS + 1) + k, b = a + TURNS + 1;
      if (rings[i - 1].p[0] > 1e-6) idx.push(a, a + 1, b + 1);
      if (rings[i].p[0] > 1e-6) idx.push(a, b + 1, b);
    }
  }
  return { pos, nrm, plain: nrm, uv, idx, far: ([x, y, z]) => -inside([Math.hypot(x - x0, z), y], [half]) };
}

/** How thick a puff is at each knot of a net over the picture: { nx, ny, at(i, j) -> [x, v], s (depth inside), h }. */
export function cushion(rings, { deep = 1, flat = 0, step = 1.25 } = {}) {
  const xs = rings.flat().map((p) => p[0]), vs = rings.flat().map((p) => p[1]);
  const x0 = Math.min(...xs) - step * 1.37, v0 = Math.min(...vs) - step * 1.41;
  const nx = Math.ceil((Math.max(...xs) - x0) / step) + 2, ny = Math.ceil((Math.max(...vs) - v0) / step) + 2;
  const s = new Float32Array(nx * ny), u = new Float32Array(nx * ny), h = new Float32Array(nx * ny), gx = new Float32Array(nx * ny), gv = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    const d = inside([x0 + i * step, v0 + j * step], rings);
    s[j * nx + i] = Math.abs(d) < 1e-4 ? 1e-4 : d;
  }
  if (!flat) {
    // Like a skin held at the outline and pushed from inside: the sum of the bends is the same everywhere.
    // For a round outline the root of it is exactly a ball. The outline may cut a net line anywhere.
    const live = [], near = [];
    for (let i = 0; i < s.length; i += 1) if (s[i] > 0) { live.push(i); near.push([1, -1, nx, -nx].map((d) => (s[i + d] > 0 ? 0 : Math.max(0.02, s[i] / (s[i] - s[i + d]))))); }
    for (let round = 0; round < 420; round += 1) {
      let moved = 0;
      for (let q = 0; q < live.length; q += 1) {
        const i = live[q], [a, b, c, d] = near[q], px = a || 1, mx = b || 1, py = c || 1, my = d || 1;
        const right = a ? 0 : u[i + 1], left = b ? 0 : u[i - 1], up = c ? 0 : u[i + nx], low = d ? 0 : u[i - nx];
        const pull = 2 / (px * mx) + 2 / (py * my);
        const want = ((2 * (right * mx + left * px)) / (px * mx * (px + mx)) + (2 * (up * my + low * py)) / (py * my * (py + my)) + 4 * step * step) / pull;
        const more = (want - u[i]) * 1.88;
        u[i] += more;
        moved = Math.max(moved, Math.abs(more));
      }
      if (moved < 0.004) break;
    }
    // A long strip comes out 1.4 times too thick this way and a ball just right; 0.85 lies between.
    const k = (0.85 * deep) ** 2;
    live.forEach((i, q) => {
      h[i] = Math.sqrt(Math.max(1e-4, u[i] * k));
      // The slope of u gives the exact way the surface looks: on z*z = k*u the normal is (-k*u', 2z).
      const [a, b, c, d] = near[q], slope = (p, m, r, l) => (r * m * m - l * p * p + u[i] * (p * p - m * m)) / (p * m * (p + m) * step);
      gx[i] = k * slope(a || 1, b || 1, a ? 0 : u[i + 1], b ? 0 : u[i - 1]);
      gv[i] = k * slope(c || 1, d || 1, c ? 0 : u[i + nx], d ? 0 : u[i - nx]);
    });
  } else {
    const edge = Math.max(1.5, flat * 0.35);
    for (let i = 0; i < s.length; i += 1) if (s[i] > 0) { const t = 1 - Math.min(1, s[i] / edge); h[i] = flat - edge * (1 - Math.sqrt(Math.max(0, 1 - t * t))); }
  }
  return { nx, ny, x0, v0, step, s, h, gx, gv };
}

function puffed(part, view, rise) {
  const rings = part.lines.map((l) => draw(l, true, 1)), net = cushion(rings, part), { nx, ny, x0, v0, step, s, h, gx, gv } = net;
  const place = (i) => [x0 + (i % nx) * step, v0 + Math.floor(i / nx) * step], read = (i, side) => (side > 0 ? front.h : h)[i] + (side > 0 && rise ? rise(...place(i)) : 0);
  // Bumps lie on the front only, and fade to nothing at the outline, so that they never change it.
  const front = { h, gx, gv, z: h };
  if (part.bumps?.length) {
    const lift = Float32Array.from(s, (d, i) => { if (d <= 0) return 0; const t = Math.min(1, d / 3.2); return bumpAt(part.bumps, ...place(i))[0] * t * t * (3 - 2 * t); });
    Object.assign(front, { h: h.map((v, i) => (s[i] > 0 ? Math.max(v * 0.35, v + lift[i]) : v)), gx: gx.slice(), gv: gv.slice() });
    const real = front.h.map((v, i) => v - h[i]);
    for (let i = nx; i < s.length - nx; i += 1) if (s[i] > 0) { front.gx[i] += (h[i] * (real[i + 1] - real[i - 1])) / step; front.gv[i] += (h[i] * (real[i + nx] - real[i - nx])) / step; }
  }
  const wide = (nx - 1) * step, tall = (ny - 1) * step, z0 = part.z || 0;
  const rim = part.flat ? part.flat - Math.max(1.5, part.flat * 0.35) : 0; // a flat thing has an edge of its own
  const pos = [], uv = [], idx = [], nrm = [], plain = [], wall = [], seen = new Map(), room = part.flat ? 0.89 : 1;
  const point = (x, v, z, side, key, from) => {
    if (seen.has(key)) return seen.get(key);
    const y = view.y(v);
    pos.push(x / view.grow(y, 0), y, z + z0);
    uv.push(((x - x0) / wide) * 0.495 + (side > 0 ? 0 : 0.505), ((v - v0) / tall) * room);
    // `plain` is how the form looks before the marks stand out of it: the baked pictures start from there.
    const k = key >> 3, n = from === undefined ? side > 0 ? [-front.gx[k], -front.gv[k] * view.c, 2 * h[k]] : [-gx[k], -gv[k] * view.c, -2 * h[k]] : [-gx[from], -gv[from] * view.c, 0], l = Math.hypot(...n) || 1;
    plain.push(...n.map((c) => c / l));
    seen.set(key, pos.length / 3 - 1);
    return pos.length / 3 - 1;
  };
  const knot = (i, side) => point(...place(i), side * read(i, side), side, i * 8 + (side > 0 ? 0 : 1));
  const cross = (i, j, side) => {
    const [a, b] = i < j ? [i, j] : [j, i], t = s[a] / (s[a] - s[b]), p = place(a), q = place(b);
    // The rim is one place, written once for the front picture and once for the back one.
    return point(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, side * rim, side, a * 8 + (b - a === 1 ? 2 : 4) + (side > 0 ? 0 : 1), s[a] > 0 ? a : b);
  };
  for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    const o = j * nx + i, corners = [o, o + 1, o + nx + 1, o + nx];
    if (corners.every((k) => s[k] <= 0)) continue;
    const shape = [];
    corners.forEach((k, n) => { const m = corners[(n + 1) % 4]; if (s[k] > 0) shape.push([k]); if (s[k] > 0 !== s[m] > 0) shape.push([k, m]); });
    while (shape[0].length > 1) shape.push(shape.shift()); // a fan from a knot inside, so no triangle lies in the rim
    for (const side of [1, -1]) {
      // A whole square is cut along the diagonal on which the slope changes less: cut always the same way, a ridge that runs across it gets teeth.
      const f = side > 0 ? front : { h, gx, gv }, lean = (k) => [f.gx[k] / (2 * h[k]), f.gv[k] / (2 * h[k])], bend = (a, b) => Math.hypot(...lean(a).map((v, n) => v - lean(b)[n]));
      const turn = !rim && shape.length === 4 && shape.every((e) => e.length < 2) && bend(o, o + nx + 1) > bend(o + 1, o + nx);
      const at = (turn ? [...shape.slice(1), shape[0]] : shape).map((e) => (e.length > 1 ? cross(e[0], e[1], side) : knot(e[0], side)));
      for (let k = 1; k + 1 < at.length; k += 1) idx.push(at[0], ...(side > 0 ? [at[k], at[k + 1]] : [at[k + 1], at[k]]));
    }
    if (rim) shape.forEach((e, k) => {
      const f = shape[(k + 1) % shape.length];
      if (e.length < 2 || f.length < 2) return;
      const [a, b, c, d] = [cross(...e, 1), cross(...f, 1), cross(...e, -1), cross(...f, -1)];
      // The wall of a flat thing has a strip of the picture for itself: four corners of its own for each stretch.
      const o4 = pos.length / 3;
      for (const q of [a, b, d, c]) { pos.push(...pos.slice(q * 3, q * 3 + 3)); plain.push(0, 0, 0); uv.push(0, 0); }
      wall.push(o4);
      idx.push(o4, o4 + 3, o4 + 2, o4, o4 + 2, o4 + 1);
    });
  }
  // Four rows of little fields with a gap between them, so that no paint runs from one stretch into the next.
  const many = Math.ceil(wall.length / 4);
  wall.forEach((o, k) => [[0.15, 0], [0.85, 0], [0.85, 1], [0.15, 1]].forEach(([a, b], n) => { uv[(o + n) * 2] = ((k % many) + a) / many; uv[(o + n) * 2 + 1] = 0.905 + Math.floor(k / many) * 0.024 + b * 0.016; }));
  if (part.flat) smoothNormals(pos, plain, idx);
  // The marks and strokes tilt it by their slope.
  for (let i = 0; i < plain.length; i += 3) {
    const p = plain.slice(i, i + 3), x = view.x(pos[i], pos[i + 1], 0), v = view.v(pos[i + 1], 0), e = step / 2;
    if (!rise || p[2] < 0.05) { nrm.push(...p); continue; }
    const g = [(rise(x + e, v) - rise(x - e, v)) / (2 * e), ((rise(x, v + e) - rise(x, v - e)) / (2 * e)) * view.c, 0], d = g[0] * p[0] + g[1] * p[1];
    const n = p.map((c, k) => c - (g[k] - c * d)), l = Math.hypot(...n) || 1;
    nrm.push(...n.map((c) => c / l));
  }
  const far = ([x3, y, z]) => {
    const x = view.x(x3, y, 0);
    const a = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), b = Math.max(0, Math.min(ny - 1.001, (view.v(y, 0) - v0) / step)), i = Math.floor(b) * nx + Math.floor(a), t = a % 1, r = b % 1;
    const mix = (f) => (f[i] * (1 - t) + f[i + 1] * t) * (1 - r) + (f[i + nx] * (1 - t) + f[i + nx + 1] * t) * r;
    // Past the net the way back to it counts too.
    const past = Math.hypot(x - x0 - a * step, view.v(y, 0) - v0 - b * step), out = past - mix(s), up = Math.abs(z - z0) - mix(h);
    return out > 0 ? Math.hypot(out, Math.max(0, up)) : up;
  };
  return { pos, nrm, plain, uv, idx, far };
}

function smoothNormals(pos, nrm, idx) {
  const at = new Map(), of = [];
  for (let i = 0; i < pos.length; i += 3) { const k = `${pos[i].toFixed(4)},${pos[i + 1].toFixed(4)},${pos[i + 2].toFixed(4)}`; if (!at.has(k)) at.set(k, [0, 0, 0]); of.push(at.get(k)); }
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => idx[t + k] * 3), u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const i of [a, b, c]) for (let k = 0; k < 3; k += 1) of[i / 3][k] += n[k];
  }
  of.forEach((n, i) => { const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k += 1) nrm[i * 3 + k] = n[k] / l; });
}

/** Every part as a closed net: [{ part, pos, nrm, uv, idx, open }], `open` = how much light reaches each point (0..1). */
export function netsOf(recipe, { rise, shade = true, like } = {}) {
  const view = viewOf(recipe);
  const nets = recipe.parts.map((part) => ({ part, ...(part.form === "turn" ? turned(part) : puffed(part, view, rise)) }));
  for (const net of nets) {
    net.open = new Float32Array(net.pos.length / 3).fill(1);
    if (!shade) continue;
    // After a small nudge the light reaches as far as before: take it from the nets that were `like` these.
    const old = like?.[nets.indexOf(net)]?.open;
    if (old?.length === net.open.length) { net.open = old; continue; }
    for (let i = 0; i < net.open.length; i += 1) {
      const p = [0, 1, 2].map((k) => net.pos[i * 3 + k]), n = [0, 1, 2].map((k) => net.nrm[i * 3 + k]);
      let shut = 0;
      for (const [t, say] of [[2, 0.3], [6, 0.35], [15, 0.35]]) {
        const q = p.map((v, k) => v + n[k] * t), d = Math.min(q[1] + 0.3 * t, ...nets.map((m) => m.far(q)));
        shut += say * Math.max(0, Math.min(1, 1 - d / t));
      }
      net.open[i] = 1 - shut;
    }
  }
  return nets;
}
