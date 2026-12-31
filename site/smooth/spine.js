// A smooth line through some points (Catmull-Rom), as a list of balls [x, y, z, radius].
const { max, min } = Math;

export function spine(points, radii, steps = 8, loop = false) {
  const n = points.length;
  const pick = (k) => points[loop ? (k + n) % n : max(0, min(n - 1, k))];
  const balls = [];
  const spans = loop ? n : n - 1;
  for (let i = 0; i < spans; i += 1) {
    const [p0, p1, p2, p3] = [i - 1, i, i + 1, i + 2].map(pick);
    // A loop comes back to its first ball by itself, so each span leaves its end out.
    for (let s = i ? 1 : 0; s <= (loop && i === spans - 1 ? steps - 1 : steps); s += 1) {
      const t = s / steps;
      const at = [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t));
      balls.push([...at, radii[i] + (radii[(i + 1) % n] - radii[i]) * t]);
    }
  }
  return balls;
}
