// Which triangles face into the solid: just behind such a face the winding number is not 1.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const corners = ({ positions: p, indices: n }) => Array.from({ length: n.length / 3 }, (_, f) => [0, 1, 2].map((k) => [...p.subarray(n[f * 3 + k] * 3, n[f * 3 + k] * 3 + 3)]));

function winding(faces, q) {
  let sum = 0;
  for (const face of faces) {
    const [a, b, c] = face.map((v) => sub(v, q));
    const [la, lb, lc] = [a, b, c].map((v) => Math.hypot(...v));
    sum += 2 * Math.atan2(dot(a, cross(b, c)), la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb);
  }
  return sum / (4 * Math.PI);
}

export function inward(mesh) {
  const faces = corners(mesh);
  return faces.filter(([a, b, c]) => {
    const n = cross(sub(b, a), sub(c, a)), long = Math.hypot(...n);
    if (long < 1e-10) return false;
    const behind = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3 - (n[k] / long) * 2e-5);
    return winding(faces, behind) < 0.5;
  }).length;
}

export const turnedVolume = (mesh) => corners(mesh).reduce((s, [a, b, c]) => s + dot(a, cross(b, c)) / 6, 0);
