// A loft: cross sections (superellipses) along a chain of joints. The field and the template
// net read the same numbers, so the net starts where the true surface is.
const { min, max, abs, sqrt, pow, sin, cos, PI } = Math;

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const smin = (a, b, k) => { const h = k > 0 ? max(k - abs(a - b), 0) / k : 0; return min(a, b) - h * h * k * 0.25; };
export const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** stations: [t, rx, front, back] with t counted in bones: 0 the first joint, 1 the second. */
export function loft(joints, stations, { n = 2, forward = [0, 0, 1], side, swell = 0.008 } = {}) {
  const segs = joints.slice(1).map((b, i) => {
    const a = joints[i], v = sub(b, a), len = Math.hypot(...v), d = unit(v);
    const s = side || unit(cross(d, forward));
    return { a, d, len, s, f: unit(cross(s, d)) };
  });
  // Radii run through the stations as smooth curves that never overshoot, so a step stays a step.
  const grade = [1, 2, 3].map((c) => stations.map((q, i) => {
    const a = stations[i - 1], b = stations[i + 1];
    if (!a || !b) return 0;
    const l = (q[c] - a[c]) / (q[0] - a[0] || 1e-9), r = (b[c] - q[c]) / (b[0] - q[0] || 1e-9);
    return l * r > 0 ? (2 * l * r) / (l + r) : 0;
  }));
  const radii = (t) => {
    let i = 1;
    while (i < stations.length - 1 && stations[i][0] < t) i += 1;
    const p = stations[i - 1], q = stations[i], span = q[0] - p[0] || 1e-9, k = min(1, max(0, (t - p[0]) / span)), k2 = k * k, k3 = k2 * k;
    const h0 = 2 * k3 - 3 * k2 + 1, h1 = k3 - 2 * k2 + k, h2 = 3 * k2 - 2 * k3, h3 = k3 - k2;
    return [1, 2, 3].map((c) => h0 * p[c] + h1 * span * grade[c - 1][i - 1] + h2 * q[c] + h3 * span * grade[c - 1][i]);
  };
  // The same three radii without making a list each time: the distance is asked for millions of times.
  const T = stations.map((q) => q[0]), R = Float64Array.from(stations.flatMap((q) => [q[1], q[2], q[3]])), G = Float64Array.from(stations.flatMap((_, i) => [0, 1, 2].map((c) => grade[c][i])));
  let rx = 0, rf = 0, rb = 0;
  const reads = (t) => {
    let i = 1;
    while (i < T.length - 1 && T[i] < t) i += 1;
    const span = T[i] - T[i - 1] || 1e-9, k = min(1, max(0, (t - T[i - 1]) / span)), k2 = k * k, k3 = k2 * k, h0 = 2 * k3 - 3 * k2 + 1, h1 = (k3 - 2 * k2 + k) * span, h2 = 3 * k2 - 2 * k3, h3 = (k3 - k2) * span, p = (i - 1) * 3, q = i * 3;
    rx = h0 * R[p] + h1 * G[p] + h2 * R[q] + h3 * G[q]; rf = h0 * R[p + 1] + h1 * G[p + 1] + h2 * R[q + 1] + h3 * G[q + 1]; rb = h0 * R[p + 2] + h1 * G[p + 2] + h2 * R[q + 2] + h3 * G[q + 2];
  };
  const first = stations[0][0], last = stations[stations.length - 1][0];
  const at = (t) => {
    const i = min(segs.length - 1, max(0, Math.floor(t)));
    return { g: segs[i], centre: add(segs[i].a, segs[i].d, (t - i) * segs[i].len) };
  };
  // A point of the surface at station t and angle th (0 to the front, 90 degrees to `side`).
  const surface = (t, th, grow = 0) => {
    const { g, centre } = at(t), [rx, rf, rb] = radii(t), c = cos(th), s = sin(th), rz = c >= 0 ? rf : rb;
    const r = pow(pow(abs(s / rx), n) + pow(abs(c / rz), n), -1 / n) + grow;
    return { p: add(add(centre, g.s, s * r), g.f, c * r), o: centre };
  };
  let box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  const reach = max(...stations.map((q) => max(q[1], q[2], q[3])));
  for (const j of joints) box = box.map((v, i) => (i < 3 ? min(v, j[i] - reach) : max(v, j[i - 3] + reach)));
  const distance = (x, y, z) => {
    let best = 1e9;
    for (let i = 0; i < segs.length; i += 1) {
      const g = segs[i], px = x - g.a[0], py = y - g.a[1], pz = z - g.a[2];
      const along = px * g.d[0] + py * g.d[1] + pz * g.d[2];
      const lo = i ? 0 : first * g.len, hi = i === segs.length - 1 ? (last - i) * g.len : g.len;
      const h = min(hi, max(lo, along)), past = along - h;
      const a = px * g.s[0] + py * g.s[1] + pz * g.s[2], b = px * g.f[0] + py * g.f[1] + pz * g.f[2];
      reads(i + h / g.len);
      const rz = b >= 0 ? rf : rb;
      const q = n === 2 ? sqrt((a / rx) ** 2 + (b / rz) ** 2) : pow(pow(abs(a / rx), n) + pow(abs(b / rz), n), 1 / n);
      // Past an end the loft is rounded off over half its smaller radius.
      const cap = past / (0.6 * min(rx, rz));
      const k = sqrt(q * q + cap * cap);
      const d = k < 1e-6 ? -min(rx, rz) : (k - 1) * min(rx, rz) * (q > 1 ? 1 + 0.35 * (max(rx, rz) / min(rx, rz) - 1) : 1);
      best = i ? smin(best, d, swell) : d; // knuckles swell where two bones meet; cloth over a knee must not
    }
    return best;
  };
  return { distance, surface, radii, at, box, joints, segs };
}

export const ring = (loftOf, t, degrees, grow) => degrees.map((d) => loftOf.surface(t, (d * PI) / 180, grow));
