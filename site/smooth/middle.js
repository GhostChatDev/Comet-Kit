// A part with "mirror" that already is its own mirror image: built twice it would lie on itself.
const NEAR = 0.002;
const flip = ([x, y, z]) => [-x, y, z];
const same = (a, b) => Math.abs(a[0] - b[0]) < NEAR && Math.abs(a[1] - b[1]) < NEAR && Math.abs(a[2] - b[2]) < NEAR;
const middle = (p) => Math.abs(p[0]) < NEAR;
const unturned = (turn = []) => [turn[1], turn[2]].every((a) => !a || Math.abs(a) % 180 === 0);

/** The points run round or along in a way that the mirror only reorders. */
function mirrored(points, extra, loop) {
  const n = points.length;
  const match = (at) => points.every((p, i) => {
    const j = at(i);
    return same(flip(p), points[j]) && Math.abs((extra[i] ?? 0) - (extra[j] ?? 0)) < NEAR;
  });
  if (match((i) => i) || match((i) => n - 1 - i)) return true;
  return loop && points.some((_, k) => match((i) => (k - i + n) % n));
}

export function isOwnMirror(part) {
  const { shape } = part;
  if (shape === "ball" || shape === "box" || shape === "lid") return middle(part.at) && unturned(part.turn);
  if (shape === "ring") return middle(part.at) && !part.turn?.[2] && !part.turn?.[1];
  if (shape === "limb" || shape === "cone") return middle(part.from) && middle(part.to);
  if (shape === "curve") return mirrored(part.points, part.r, !!part.loop);
  // A sheet with lines or an edge of its own is only the same twice when it lies in the middle.
  if (shape === "sheet") {
    if (part.points.every(middle)) return !part.bow && !part.folds && !part.sag && !part.inner && !part.through;
    return !part.dents && !part.ribs && !part.hub && !part.folds && mirrored(part.points, [], true);
  }
  return false;
}
