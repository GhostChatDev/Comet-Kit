// Hair and the collar: pieces of their own, all four sided. A cap laid over the skull, locks
// swept across the brow, a tail at the back or a short crop.
import { add, sub, unit, cross, lerp } from "./body-loft.js";

const { sin, cos, PI, min, max, abs, atan2, hypot } = Math;

function sheet() {
  const positions = [], quads = [];
  const grid = (rows, closed = true) => {
    const first = positions.length / 3, n = rows[0].length;
    for (const row of rows) for (const p of row) positions.push(...p);
    for (let j = 0; j + 1 < rows.length; j += 1) {
      for (let i = 0; i < (closed ? n : n - 1); i += 1) {
        const at = (a, b) => first + b * n + (a % n);
        quads.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
      }
    }
  };
  const done = () => {
    const normals = new Float32Array(positions.length), indices = [];
    for (const [a, b, c, d] of quads) indices.push(a, b, c, a, c, d);
    for (let t = 0; t < indices.length; t += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => positions.slice(indices[t + k] * 3, indices[t + k] * 3 + 3));
      const n = cross(sub(q, p), sub(r, p));
      for (let k = 0; k < 3; k += 1) for (let a = 0; a < 3; a += 1) normals[indices[t + k] * 3 + a] += n[a];
    }
    for (let v = 0; v < normals.length; v += 3) normals.set(unit([normals[v], normals[v + 1], normals[v + 2]]), v);
    return { positions: Float32Array.from(positions), normals, indices, quads, both: true };
  };
  return { grid, done };
}

// A rounded lock along a curve: flat against the head, thin at the tip.
function lock(out, path, wide, thick, centre) {
  const rows = [], steps = 14, round = 8;
  const bez = (t) => { let p = path; while (p.length > 1) p = p.slice(1).map((q, i) => lerp(p[i], q, t)); return p[0]; };
  for (let j = 0; j <= steps; j += 1) {
    const t = j / steps, p = bez(t), ahead = unit(sub(bez(min(1, t + 0.02)), bez(max(0, t - 0.02))));
    const away = unit(sub(p, centre)), side = unit(cross(ahead, away)), up = cross(side, ahead);
    const k = max(0.04, sin(PI * min(1, 0.18 + t * 0.82)) ** 0.7);
    rows.push(Array.from({ length: round }, (_, i) => {
      const a = (i / round) * PI * 2;
      return add(add(p, side, cos(a) * wide * k), up, sin(a) * thick * k);
    }));
  }
  out.grid(rows);
}

export function hair(field, { style = "swept", volume = 1, part = 1 } = {}) {
  const { centre: c, H, head } = field, out = sheet(), cap = sheet();
  const world = (q) => [c[0] + q[0] * H, c[1] + q[1] * H, c[2] + q[2] * H];
  const o = [0, 0.06, -0.06];
  // The first way out of the head from a point inside it, plus `lift`.
  const on = (az, el, lift) => {
    const d = [sin(az) * cos(el), sin(el), cos(az) * cos(el)];
    let t = 0.1;
    while (t < 0.9 && head(...world([o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t])) < 0) t += 0.006;
    return world([o[0] + d[0] * (t + lift), o[1] + d[1] * (t + lift), o[2] + d[2] * (t + lift)]);
  };
  const short = style === "crop", bob = style === "bob", bun = style === "bun";
  // The lowest angle of the cap, round the head: high over the brow, low at the nape.
  const line = (az) => {
    const a = abs(atan2(sin(az), cos(az))) / PI;
    const list = short ? [[0, 0.66], [0.2, 0.55], [0.33, 0.36], [0.47, 0.34], [0.6, 0.06], [1, -0.3]]
      : bun ? [[0, 0.6], [0.2, 0.46], [0.34, 0.16], [0.46, 0.28], [0.6, -0.2], [1, -0.6]] : bob ? [[0, 0.62], [0.2, 0.45], [0.33, -0.1], [0.45, -0.55], [0.6, -0.8], [1, -0.85]] : [[0, 0.62], [0.2, 0.47], [0.34, 0.1], [0.46, 0.3], [0.6, -0.28], [1, -0.7]];
    let i = 1;
    while (i < list.length - 1 && list[i][0] < a) i += 1;
    const [p, q] = [list[i - 1], list[i]];
    return p[1] + (q[1] - p[1]) * min(1, max(0, (a - p[0]) / (q[0] - p[0])));
  };
  const around = 96, up = 16, lift = (short ? 0.022 : 0.062) * volume;
  const rows = [];
  for (let j = -1; j <= up; j += 1) {
    rows.push(Array.from({ length: around }, (_, i) => {
      const az = (i / around) * PI * 2, t = max(0, j) / up, low = line(az);
      const el = low + (PI / 2 - 0.001 - low) * t;
      const ridge = 0.006 * sin(az * 17 + t * 9 * part) * (1 - t);
      // A crop stands up over the brow and leans to one side.
      const quiff = short ? 0.05 * volume * max(0, cos(az - 0.35 * part)) ** 6 * max(0, sin(PI * min(1, t * 1.9))) : 0;
      return on(az, el, j < 0 ? 0.001 : lift * min(1, 0.3 + t * 2.6) + ridge + quiff);
    }));
  }
  cap.grid(rows);
  const at = (x, y, l) => on(atan2(x, 0.4), atan2(y - o[1], hypot(x, 0.45)), l);
  const mid = world(o), p = part;
  if (bun) {
    // Parted and drawn back: two bands from the parting to the knot.
    for (const side of [1, -1]) lock(out, [at(0.02 * side, 0.45, 0.02), at(0.22 * side, 0.43, 0.075), at(0.37 * side, 0.2, 0.06), at(0.4 * side, 0.02, 0.01)], 0.085 * H, 0.025 * H, mid);
    const b = (x, y, z) => world([x, y, z]);
    for (const side of [1, -1]) lock(out, [b(0, 0.3, -0.45), b(0.28 * side, 0.46, -0.64), b(0.22 * side, -0.02, -0.7), b(-0.02 * side, 0.12, -0.5)], 0.12 * H, 0.1 * H, b(0, 0.18, -0.45));
  } else if (!short) {
    // The swept fringe: locks from the parting across the brow and down past the other temple.
    const root = (x, y, l) => at(x * p, y, l);
    lock(out, [root(0.17, 0.5, 0.03), root(0.06, 0.45, 0.12), root(-0.14, 0.27, 0.09), root(-0.34, 0.1, 0.05)], 0.085 * H, 0.032 * H, mid);
    lock(out, [root(0.15, 0.5, 0.03), root(0.0, 0.42, 0.1), root(-0.1, 0.24, 0.085), root(-0.2, 0.15, 0.065)], 0.06 * H, 0.025 * H, mid);
    lock(out, [root(0.2, 0.49, 0.02), root(-0.1, 0.52, 0.12), root(-0.34, 0.33, 0.08), root(-0.37, -0.12, 0.05)], 0.09 * H, 0.035 * H, mid);
    lock(out, [root(0.16, 0.5, 0.03), root(0.27, 0.43, 0.09), root(0.33, 0.24, 0.07), root(0.37, -0.06, 0.04)], 0.065 * H, 0.028 * H, mid);
    lock(out, [root(0.21, 0.47, 0.02), root(0.34, 0.37, 0.07), root(0.39, 0.1, 0.05), root(0.34, -0.3, 0.03)], 0.04 * H, 0.02 * H, mid);
    const b = (x, y, z) => world([x, y, z]);
    if (bob) for (const side of [1, -1]) lock(out, [b(0.28 * side, 0.3, 0.12), b(0.5 * side, 0.1, 0.02), b(0.47 * side, -0.3, 0.02), b(0.33 * side, -0.5, 0.12)], 0.1 * H, 0.05 * H, b(0, -0.1, -0.1));
    if (style === "swept") {
      // A tail tied high at the back.
      lock(out, [b(0, 0.36, -0.42), b(0, 0.52, -0.72), b(0.02 * p, 0.05, -0.74), b(0.05 * p, -0.55, -0.56)], 0.14 * H, 0.1 * H, b(0, 0, 0));
      lock(out, [b(0.03, 0.34, -0.44), b(0.1, 0.4, -0.66), b(0.1, -0.05, -0.64), b(0.12, -0.36, -0.55)], 0.07 * H, 0.05 * H, b(0, 0, 0));
    }
  }
  const a = cap.done(), b = out.done(), first = a.positions.length / 3;
  return {
    positions: Float32Array.from([...a.positions, ...b.positions]), normals: Float32Array.from([...a.normals, ...b.normals]),
    indices: [...a.indices, ...b.indices.map((i) => i + first)], quads: [...a.quads, ...b.quads.map((q) => q.map((i) => i + first))], both: true,
  };
}

/** A short full beard along the jaw, open over the lips. */
export function beard(field) {
  const { centre: c, H, head, marks } = field, out = sheet(), { mouth } = marks;
  const world = (q) => [c[0] + q[0] * H, c[1] + q[1] * H, c[2] + q[2] * H];
  const on = (az, y, lift) => {
    const o = [0, max(-0.3, y), -0.02], d = unit(sub([sin(az) * 0.4, y, cos(az) * 0.4 - 0.02], o));
    let t = 0.05;
    while (t < 0.9 && head(...world(add(o, d, t))) < 0) t += 0.006;
    return world(add(o, d, t + lift));
  };
  const rows = [];
  for (let j = 0; j <= 8; j += 1) {
    rows.push(Array.from({ length: 41 }, (_, i) => {
      const u = i / 20 - 1, az = u * 1.55, k = j / 8;
      // Under the lip in the middle, up to the ear at the sides.
      const top = mouth.y - 0.058 + 0.22 * abs(u) ** 1.6, low = -0.56 + 0.22 * abs(u) ** 1.5;
      return on(az, top + (low - top) * k, j === 0 || j === 8 || i % 40 === 0 ? -0.004 : 0.022 + 0.008 * sin(i * 1.7 + j));
    }));
  }
  out.grid(rows, false);
  const front = (x, y, lift) => on(atan2(x, 0.4), y, lift);
  for (const side of [1, -1]) {
    lock(out, [front(0.005 * side, mouth.y + 0.052, 0.004), front(0.06 * side, mouth.y + 0.055, 0.045), front(0.12 * side, mouth.y + 0.01, 0.028), front(0.14 * side, mouth.y - 0.06, 0.008)], 0.028 * H, 0.014 * H, world([0, mouth.y, 0]));
  }
  return out.done();
}

/** A short standing collar, open at the throat. */
export function collar(m, field) {
  const out = sheet(), neck = field.parts.neck, big = m.w.neck;
  const rows = [[0.14, 1.75, 0], [0.24, 1.46, 0], [0.42, 1.36, 1], [0.43, 1.2, 1]].map(([t, wide, tall]) => Array.from({ length: 21 }, (_, i) => {
    const th = (24 + (i / 20) * 312) * (PI / 180);
    const front = max(0, cos(th));
    const q = neck.surface(t + tall * 0.06 * (1 - cos(th)) - front * 0.1 * tall, th);
    return add(q.p, unit(sub(q.p, q.o)), big * (wide - 1) + 0.006);
  }));
  out.grid(rows, false);
  return out.done();
}
