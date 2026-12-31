// Outlines as smooth curves: few points, drawn through softly. A point [x, y, 1] is a sharp corner.

/** The way from b to c, softly (centripetal Catmull-Rom); at a sharp point it leaves straight on. */
function bend(a, b, c, d, t) {
  const gap = (p, q) => Math.sqrt(Math.hypot(p[0] - q[0], p[1] - q[1])) || 1e-6;
  const t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d), s = t1 + (t2 - t1) * t;
  const mix = (p, q, lo, hi, i) => (p[i] * (hi - s) + q[i] * (s - lo)) / (hi - lo);
  return [0, 1].map((i) => {
    const p = mix(a, b, 0, t1, i), q = mix(b, c, t1, t2, i), r = mix(c, d, t2, t3, i);
    const u = (p * (t2 - s) + q * s) / t2, v = (q * (t3 - s) + r * (s - t1)) / (t3 - t1);
    return (u * (t2 - s) + v * (s - t1)) / (t2 - t1);
  });
}

/** Many points along the curve through `line`, no further apart than `step`. */
export function draw(line, closed, step) {
  const n = line.length, out = [];
  const beyond = (p, q) => [2 * p[0] - q[0], 2 * p[1] - q[1]];
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const b = line[i], c = line[(i + 1) % n];
    const a = b[2] || (!closed && i === 0) ? beyond(b, c) : line[(i - 1 + n) % n];
    const d = c[2] || (!closed && i === n - 2) ? beyond(c, b) : line[(i + 2) % n];
    const many = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < many; k += 1) out.push(k ? bend(a, b, c, d, k / many) : [b[0], b[1]]);
  }
  if (!closed) out.push([line[n - 1][0], line[n - 1][1]]);
  return out;
}

/** Loops round the places where `soft` (w x h, 0..1) is above a half; dots have their middle at x + 0.5. */
export function loops(soft, w, h) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : soft[y * w + x]), next = new Map(), point = new Map();
  // An edge of the net between two dot middles, with its place where the value is a half.
  const cut = (x, y, down) => {
    const key = ((y + 1) * (w + 2) + x + 1) * 2 + down;
    if (!point.has(key)) { const a = at(x, y), b = down ? at(x, y + 1) : at(x + 1, y), t = (0.5 - a) / (b - a); point.set(key, [x + 0.5 + (down ? 0 : t), y + 0.5 + (down ? t : 0)]); }
    return key;
  };
  for (let y = -1; y < h; y += 1) for (let x = -1; x < w; x += 1) {
    const [a, b, c, d] = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], on = [a, b, c, d].map((v) => v > 0.5);
    if (on.every(Boolean) || !on.some(Boolean)) continue;
    const top = () => cut(x, y, 0), right = () => cut(x + 1, y, 1), low = () => cut(x, y + 1, 0), left = () => cut(x, y, 1);
    const sides = [top, right, low, left], enter = [], leave = [];
    for (let i = 0; i < 4; i += 1) if (on[i] !== on[(i + 1) % 4]) (on[i] ? leave : enter).push(i);
    // Two corners across from each other: joined when the middle is inside.
    const joined = a + b + c + d > 2;
    for (const e of leave) { const to = enter.length === 1 ? enter[0] : enter.find((i) => (joined ? (e + 1) % 4 === i : (i + 1) % 4 === e)); next.set(sides[e](), sides[to]()); }
  }
  const out = [];
  while (next.size) {
    const [start] = next.keys(), loop = [];
    for (let k = start; next.has(k);) { loop.push(point.get(k)); const to = next.get(k); next.delete(k); k = to; }
    if (loop.length > 5) out.push(loop);
  }
  return out;
}

export const areaOf = (line) => line.reduce((sum, [x, y], i) => { const [p, q] = line[(i + 1) % line.length]; return sum + x * q - p * y; }, 0) / 2;

/** A mask made soft by its neighbours, so that a loop round it has no stairs. */
export function soften(mask, w, h, rounds = 2) {
  let a = Float32Array.from(mask);
  for (let r = 0; r < rounds; r += 1) for (const step of [1, w]) {
    const b = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 1) {
      const x = i % w, low = step === 1 ? x > 0 : i >= w, high = step === 1 ? x < w - 1 : i < a.length - w;
      b[i] = a[i] / 2 + (low ? a[i - step] : 0) / 4 + (high ? a[i + step] : 0) / 4;
    }
    a = b;
  }
  return a;
}

/** Few points whose smooth curve stays within `off` of a dense loop (or open line). Sharp corners are found first. */
export function fewer(loop, off, { closed = true, reach = 4, most = 160 } = {}) {
  const n = loop.length, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  let long = 0;
  for (let i = closed ? 0 : 1; i < n; i += 1) long += dist(loop[i], loop[(i + n - 1) % n]);
  // A small loop (an eye) has no corners that can be told from dots.
  const flat = closed && long < reach * 22, step = Math.max(2, Math.ceil((reach * 1.6 * n) / long));
  const walk = (i, way) => {
    let k = i, gone = 0;
    while (gone < reach) { const j = closed ? (k + way + n) % n : k + way; if (j < 0 || j >= n || j === i) break; gone += dist(loop[k], loop[j]); k = j; }
    return loop[k];
  };
  const turn = loop.map((p, i) => {
    if (flat) return 0;
    const a = walk(i, -1), b = walk(i, 1), u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]];
    return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
  });
  const keep = new Map();
  turn.forEach((t, i) => {
    if (t < 0.95) return;
    for (let k = -step; k <= step; k += 1) { const j = closed ? (i + k + n) % n : i + k; if (j !== i && j >= 0 && j < n && (turn[j] > t || (turn[j] === t && j < i))) return; }
    keep.set(i, 1);
  });
  if (!closed) { keep.set(0, 1); keep.set(n - 1, 1); }
  for (let i = 0; keep.size < 4 && i < 4; i += 1) { const j = Math.floor((i * n) / 4); if (!keep.has(j)) keep.set(j, 0); }
  const lineOf = () => [...keep].sort((a, b) => a[0] - b[0]).map(([i, sharp]) => (sharp ? [...loop[i], 1] : loop[i]));
  while (keep.size < Math.min(most, n / 2)) {
    // Put a point where the curve is furthest off, in every stretch that is off at all.
    const order = [...keep.keys()].sort((a, b) => a - b), line = lineOf(), fresh = [];
    const m = order.length;
    for (let s = 0; s < (closed ? m : m - 1); s += 1) {
      const from = order[s], to = s + 1 < m ? order[s + 1] : order[0] + n;
      if (to - from < 4) continue;
      const local = closed ? [-1, 0, 1, 2].map((k) => line[(s + k + m) % m]) : null;
      const curve = closed ? draw([...local], false, 0.7) : draw(line.slice(Math.max(0, s - 1), s + 3), false, 0.7);
      let worst = off, best = -1;
      for (let i = from + 2; i < to - 1; i += 1) {
        const p = loop[i % n];
        let d = 1e9;
        for (let c = 1; c < curve.length; c += 1) d = Math.min(d, toLine(p, curve[c - 1], curve[c]));
        if (d > worst) { worst = d; best = i % n; }
      }
      if (best >= 0) fresh.push(best);
    }
    if (!fresh.length) break;
    fresh.forEach((i) => keep.set(i, 0));
  }
  return lineOf();
}

export function toLine(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
  return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y);
}

/** Distance from p to the nearest of these loops, above 0 inside them (a loop inside a loop is a hole). */
export function inside(p, rings) {
  let near = Infinity, odd = false;
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i], b = ring[j], x = b[0] - a[0], y = b[1] - a[1], u = p[0] - a[0], v = p[1] - a[1];
    const t = Math.max(0, Math.min(1, (u * x + v * y) / (x * x + y * y || 1))), dx = u - t * x, dy = v - t * y, d = dx * dx + dy * dy;
    if (d < near) near = d;
    if (a[1] > p[1] !== b[1] > p[1] && u < (x * v) / y) odd = !odd;
  }
  return (odd ? 1 : -1) * Math.sqrt(near);
}
