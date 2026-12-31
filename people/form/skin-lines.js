// Creases of a face as short curves over the front, in head units: age folds and the smile's fold.
const { abs, max, min, hypot, exp } = Math;

/** Distance in x, y to a bent line, and how far along it the nearest place is (0 to 1). */
function along(x, y, pts) {
  let best = 9, at = 0;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [ax, ay] = pts[i], bx = pts[i + 1][0] - ax, by = pts[i + 1][1] - ay;
    const t = max(0, min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)));
    const d = hypot(x - ax - bx * t, y - ay - by * t);
    if (d < best) { best = d; at = (i + t) / (pts.length - 1); }
  }
  return [best, at];
}

/** The creases of one face: [points, width, depth 0..1]. x is mirrored by the reader. */
export function creases(marks) {
  const { eye: e, mouth: mo, nose: no, old } = marks, out = [];
  const corner = mo.y + mo.smile * 0.045 + mo.corner;
  out.push([[[no.w * 1.55, no.y - 0.004], [mo.w + 0.022, corner + 0.028], [mo.w + 0.03, corner - 0.022]], 0.008, 0.16 + 0.8 * old]);
  if (old > 0.3) {
    for (const [y, w] of [[0.168, 0.19], [0.205, 0.2], [0.243, 0.15]]) out.push([[[0, y - 0.004], [w * 0.45, y + 0.008], [w, y - 0.006]], 0.0055, 0.55]);
    out.push([[[0.022, e.y + 0.06], [0.03, e.y + 0.13]], 0.006, 0.6]);
    const out_ = e.x + e.w * 1.12;
    for (const [dy, up] of [[0.008, 0.03], [-0.006, 0.0], [-0.02, -0.028]]) out.push([[[out_, e.y + dy], [out_ + 0.045, e.y + up]], 0.0045, 0.6]);
    out.push([[[e.x - e.w * 0.75, e.y - 0.045], [e.x, e.y - 0.064], [e.x + e.w, e.y - 0.035]], 0.008, 0.6]);
    out.push([[[mo.w + 0.008, corner - 0.008], [mo.w + 0.016, corner - 0.075]], 0.007, 0.5]);
  }
  return out;
}

/** 0 to 1: how deep in a crease the place (x, y) is. */
export function creaseAt(list, x, y) {
  let deep = 0;
  for (const [pts, width, depth] of list) {
    if (abs(y - pts[0][1]) > 0.2 && abs(y - pts[pts.length - 1][1]) > 0.2) continue;
    const [d, t] = along(x, y, pts);
    if (d < width * 2.5) deep = max(deep, depth * exp(-((d / width) ** 2)) * min(1, 0.25 + 4 * t * (1 - t)));
  }
  return deep;
}
