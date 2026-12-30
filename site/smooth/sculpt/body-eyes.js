// The eyeballs: two balls in the lids' openings, each with a painted iris and a light in it.
const { sin, cos, PI, hypot, min, max } = Math;

export function eyeballs(field, around = 20, down = 14) {
  const { eye } = field.marks, { centre: c, H } = field;
  const positions = [], normals = [], indices = [], quads = [];
  for (const side of [1, -1]) {
    const first = positions.length / 3;
    for (let j = 0; j <= down; j += 1) {
      const a = (j / down) * PI;
      for (let i = 0; i < around; i += 1) {
        const b = (i / around) * PI * 2, n = [sin(a) * cos(b), sin(a) * sin(b), cos(a)];
        positions.push(c[0] + (side * eye.x + n[0] * eye.r) * H, c[1] + (eye.y + n[1] * eye.r) * H, c[2] + (eye.z + n[2] * eye.r) * H);
        normals.push(...n);
      }
    }
    for (let j = 0; j < down; j += 1) {
      for (let i = 0; i < around; i += 1) {
        const at = (u, v) => first + v * around + (u % around);
        const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
        quads.push(q);
        indices.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
    }
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices, quads };
}

/** Colour of a point on a ball, 0 to 255: white, iris with a dark ring, pupil. */
export function eyeColour(field, iris = [96, 70, 48]) {
  const { eye } = field.marks, { centre: c, H } = field;
  return (x, y, z) => {
    const u = (Math.abs(x - c[0]) / H - eye.x) / eye.r, v = ((y - c[1]) / H - eye.y) / eye.r;
    // Both look straight ahead: the iris is a little nearer the nose than the ball's middle.
    const r = hypot(u + 0.01, v + 0.01), size = 0.45;
    if (r < size * 0.42) return [18, 14, 14];
    if (r < size) { const k = r > size * 0.82 ? 0.45 : 0.8 + 0.5 * min(1, max(0, -(v) * 4)); return iris.map((t) => t * k); }
    const shade = 1 - 0.28 * min(1, max(0, (v + 0.05) * 3.2)) - 0.12 * min(1, max(0, (Math.abs(u) - 0.5) * 2));
    return [232 * shade, 228 * shade, 224 * shade];
  };
}
