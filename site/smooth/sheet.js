// A flat thing with a round edge: wings, fins, capes, leaves. `dents` curve the edges inward
// (one number for all edges, or one for each), `bow` bends the whole sheet.
const { hypot, max, min, abs } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The outline in the sheet's own two directions, with its dented edges as short lines. */
export function outline(flat, dents) {
  const line = [];
  const middle = [0, 1].map((k) => flat.reduce((s, p) => s + p[k], 0) / flat.length);
  flat.forEach((a, i) => {
    const b = flat[(i + 1) % flat.length];
    const dent = (Array.isArray(dents) ? dents[i] : dents) || 0;
    let n = unit([a[1] - b[1], b[0] - a[0], 0]);
    if (n[0] * (middle[0] - (a[0] + b[0]) / 2) + n[1] * (middle[1] - (a[1] + b[1]) / 2) < 0) n = n.map((v) => -v);
    const pull = dent * hypot(b[0] - a[0], b[1] - a[1]) * 2;
    const bend = [0, 1].map((k) => (a[k] + b[k]) / 2 + n[k] * pull);
    const steps = dent ? 8 : 1;
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      line.push([0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * bend[k] + t * t * b[k]));
    }
  });
  return line;
}

/** Distance in the plane to the outline: under 0 inside it. */
function inPlane(line, x, y) {
  let d = 1e18, side = 1;
  for (let i = 0, j = line.length - 1; i < line.length; j = i, i += 1) {
    const a = line[i], b = line[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1];
    const t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    d = min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) side = -side;
  }
  return side * Math.sqrt(d);
}

/** The sheet's own directions: its middle, two along it and one out of its front. */
export function frame(points) {
  const middle = [0, 1, 2].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length);
  const normal = [0, 0, 0];
  points.forEach((a, i) => {
    const c = cross(sub(a, middle), sub(points[(i + 1) % points.length], middle));
    c.forEach((v, k) => { normal[k] += v; });
  });
  const n = unit(normal);
  const first = sub(points[0], middle);
  const u = unit(sub(first, n.map((v) => v * dot(first, n))));
  const v = cross(n, u);
  const flat = points.map((p) => [dot(sub(p, middle), u), dot(sub(p, middle), v)]);
  return { middle, n, u, v, flat };
}

export function sheet({ points, thick, dents = 0, bow = 0 }) {
  const { middle, n, u, v, flat } = frame(points);
  const line = outline(flat, dents);
  const reach = max(...flat.map((p) => hypot(...p))) || 1;
  const half = thick / 2;
  const around = half + abs(bow);
  const box = [0, 1, 2].map((k) => min(...points.map((p) => p[k])) - around)
    .concat([0, 1, 2].map((k) => max(...points.map((p) => p[k])) + around));
  const raw = (x, y, z) => {
    const q = sub([x, y, z], middle);
    const a = dot(q, u), b = dot(q, v);
    const off = dot(q, n) - bow * min(1, (a * a + b * b) / (reach * reach));
    return Math.sqrt(max(inPlane(line, a, b), 0) ** 2 + off * off) - half;
  };
  return { raw, box, thin: thick };
}
