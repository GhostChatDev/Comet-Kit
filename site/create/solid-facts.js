// Measures a finished model file as it stands: its size, whether it stands on the floor, and what hangs in the air. Used for houses, things and places.
import { piecesOf, placed, pointsAt, readMoving } from "./moving-file.js";

const NEAR = 0.022; // metres: what is closer than this touches, as things/checks.py has it
const every = (piece) => Array.from({ length: piece.positions.length / 3 }, (_, i) => i);

/** The triangles of each drawn node in the world: [{ name, points, corners }]. */
export function worldOf(glb) {
  const file = readMoving(glb), pieces = piecesOf(file), points = pointsAt(file, pieces, placed(file), every), prims = file.json.nodes.flatMap((n) => (n.mesh === undefined ? [] : file.json.meshes[n.mesh].primitives));
  return pieces.map((p, i) => ({ name: p.name, node: p.node, points: points[i], corners: prims[i].indices === undefined ? every(p) : file.read(prims[i].indices) }));
}
export function sizeOf(list) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const { points } of list) for (let i = 0; i < points.length; i += 1) { const k = i % 3; if (points[i] < low[k]) low[k] = points[i]; if (points[i] > high[k]) high[k] = points[i]; }
  return { low, high, width: high[0] - low[0], height: high[1] - low[1], depth: high[2] - low[2], triangles: list.reduce((n, p) => n + p.corners.length / 3, 0) };
}
/** How many pieces neither stand on the floor nor touch, over others, something that does. `scale`: how much larger than usual the thing was made. */
export function floatingIn(list, scale = 1) {
  const { low, high } = sizeOf(list), cell = Math.max(NEAR * scale, Math.max(...high.map((v, k) => v - low[k])) / 400), [w, h, d] = high.map((v, k) => Math.floor((v - low[k]) / cell) + 3), grid = new Uint8Array(w * h * d);
  for (const { points, corners } of list) for (let t = 0; t < corners.length; t += 3) {
    const a = corners[t] * 3, b = corners[t + 1] * 3, c = corners[t + 2] * 3, far = (p, q) => Math.hypot(points[p] - points[q], points[p + 1] - points[q + 1], points[p + 2] - points[q + 2]), n = Math.floor(Math.max(far(a, b), far(b, c), far(a, c)) / (cell * 0.7)) + 1;
    for (let i = 0; i <= n; i += 1) for (let j = 0; i + j <= n; j += 1) {
      const u = i / n, v = j / n, o = 1 - u - v, at = (k) => Math.floor((points[a + k] * o + points[b + k] * u + points[c + k] * v - low[k]) / cell) + 1;
      grid[(at(1) * d + at(2)) * w + at(0)] = 1;
    }
  }
  const floor = Math.floor((0 - low[1]) / cell) + 1, near = []; let loose = 0;
  for (let y = -1; y < 2; y += 1) for (let z = -1; z < 2; z += 1) for (let x = -1; x < 2; x += 1) near.push((y * d + z) * w + x);
  for (let first = 0; first < grid.length; first += 1) {
    if (grid[first] !== 1) continue;
    const open = [first]; let held = false; grid[first] = 2;
    while (open.length) { const at = open.pop(); if (Math.floor(at / (w * d)) <= floor) held = true; for (const step of near) if (grid[at + step] === 1) { grid[at + step] = 2; open.push(at + step); } }
    loose += !held;
  }
  return loose;
}
/** In a place: how many things stand higher above the ground below them, or deeper in it, than `give` metres. Each thing's foot is where its node is. */
export function offGround(glb, give = 0.12) {
  const file = readMoving(glb), world = placed(file), list = worldOf(glb), land = list.filter((p) => p.name === "ground"); let off = 0;
  const under = (x, z) => { for (const { points: p, corners: c } of land) for (let t = 0; t < c.length; t += 3) {
    const [a, b, d] = [c[t] * 3, c[t + 1] * 3, c[t + 2] * 3], k = (p[b + 2] - p[d + 2]) * (p[a] - p[d]) + (p[d] - p[b]) * (p[a + 2] - p[d + 2]); if (Math.abs(k) < 1e-12) continue;
    const u = ((p[b + 2] - p[d + 2]) * (x - p[d]) + (p[d] - p[b]) * (z - p[d + 2])) / k, v = ((p[d + 2] - p[a + 2]) * (x - p[d]) + (p[a] - p[d]) * (z - p[d + 2])) / k; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[d + 1]; } return null; };
  const nodes = file.json.nodes.map((n, i) => [n, world[i]]).filter(([n]) => n.mesh !== undefined && !/^(ground|water)$/.test(n.name));
  for (const [, m] of nodes) { const y = under(m[12], m[14]); if (y === null || Math.abs(m[13] - y) > give) off += 1; }
  return { off, things: nodes.length };
}
