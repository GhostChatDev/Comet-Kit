// Carries the strokes of a form from where it stands to where it is now. Both forms have the same number of points;
// a place inside goes along with the points of the edge that are near it. null = nothing has moved.
export function warp(from, to) {
  const step = Math.max(1, Math.floor(from.length / 56)), f = []; let most = 0;
  for (let i = 0; i < from.length; i += step) { const a = from[i], b = to[i], dx = b[0] - a[0], dy = b[1] - a[1]; most = Math.max(most, Math.abs(dx), Math.abs(dy)); f.push([a[0], a[1], dx, dy]); }
  if (from.length !== to.length) throw new Error(`a form changed from ${from.length} to ${to.length} points`);
  if (most < 1e-9) return null;
  return (x, y) => {
    let sx = 0, sy = 0, s = 0;
    for (const q of f) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + 90, w = 1 / (d * d); sx += q[2] * w; sy += q[3] * w; s += w; }
    return [x + sx / s, y + sy / s];
  };
}
