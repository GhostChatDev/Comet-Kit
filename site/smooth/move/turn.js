// Small turns: quaternions [x, y, z, w] and rigid moves of points. y is up, the character looks to +z.
const { sin, cos, hypot, sqrt, PI } = Math;

export const IDENTITY = [0, 0, 0, 1];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scaled = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => scaled(a, 1 / (hypot(...a) || 1));

export const times = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz,
];
export const back = ([x, y, z, w]) => [-x, -y, -z, w];

/** A turn of `deg` degrees about an axis. About +x, up tips forward; a hanging thing swings back. */
export function about(axis, deg) {
  const a = (deg * PI) / 360, [x, y, z] = unit(axis);
  return [x * sin(a), y * sin(a), z * sin(a), cos(a)];
}

/** Pitch (x), then yaw (y), then roll (z), in degrees. */
export const euler = (pitch = 0, yaw = 0, roll = 0) => times(about([0, 1, 0], yaw), times(about([0, 0, 1], roll), about([1, 0, 0], pitch)));

export function turned(q, p) {
  const u = [q[0], q[1], q[2]], t = scaled(cross(u, p), 2);
  return add(add(p, scaled(t, q[3])), cross(u, t));
}

/** The turn that carries the frame (a, b) onto the frame (c, d): a goes to c, b as near d as can be. */
export function between(a, b, c, d) {
  const frame = (x, y) => {
    const u = unit(x), w = unit(cross(u, y)), v = cross(w, u);
    return [u, v, w];
  };
  const from = frame(a, b), to = frame(c, d);
  // m = sum of to[k] * from[k]^T, then read as a quaternion.
  const m = [0, 1, 2].map((r) => [0, 1, 2].map((col) => to[0][r] * from[0][col] + to[1][r] * from[1][col] + to[2][r] * from[2][col]));
  const trace = m[0][0] + m[1][1] + m[2][2];
  if (trace > 0) {
    const s = sqrt(trace + 1) * 2;
    return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4];
  }
  const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3;
  const s = sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2, q = [0, 0, 0, (m[k][j] - m[j][k]) / s];
  q[i] = s / 4;
  q[j] = (m[j][i] + m[i][j]) / s;
  q[k] = (m[k][i] + m[i][k]) / s;
  return q;
}
