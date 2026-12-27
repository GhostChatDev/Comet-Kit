// A picture of a part from four sides: corner view, top, front, right. For an AI to check
// its work and for a person to glance at. Plain triangles, no browser.
import { Canvas } from "../mcp/png.mjs";

const VIEWS = [ // name, then the screen's right, up and towards-the-viewer directions
  ["corner", [0.707, 0.707, 0], [-0.408, 0.408, 0.816], [0.577, -0.577, 0.577]],
  ["top", [1, 0, 0], [0, 1, 0], [0, 0, 1]],
  ["front (from -y)", [1, 0, 0], [0, 0, 1], [0, -1, 0]],
  ["right (from +x)", [0, 1, 0], [0, 0, 1], [1, 0, 0]],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const LIGHT = [0.3, -0.5, 0.81];

/** RGBA of a 2 x 2 picture, `cell` pixels each, all at one scale. */
export function partPicture(solid, colour = "#8fa0b3", cell = 320) {
  const mesh = solid.getMesh();
  const base = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const { min, max } = solid.boundingBox();
  const middle = min.map((v, i) => (v + max[i]) / 2);
  const scale = (cell * 0.86) / Math.hypot(...max.map((v, i) => v - min[i]));
  const canvas = new Canvas(cell * 2, cell * 2, [236, 238, 232]);
  const point = (v) => [0, 1, 2].map((k) => mesh.vertProperties[v * mesh.numProp + k] - middle[k]);
  VIEWS.forEach(([, right, up, near], n) => {
    const ox = (n % 2) * cell + cell / 2, oy = Math.floor(n / 2) * cell + cell / 2;
    for (let t = 0; t < mesh.triVerts.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => point(mesh.triVerts[t + k]));
      const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
      const normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const length = Math.hypot(...normal);
      if (!length || dot(normal, near) <= 0) continue;
      const bright = 0.45 + 0.55 * Math.max(0, dot(normal, LIGHT) / length);
      const screen = (p) => [ox + dot(p, right) * scale, oy - dot(p, up) * scale, dot(p, near)];
      canvas.tri(screen(a), screen(b), screen(c), base.map((v) => Math.round(v * bright)));
    }
  });
  for (let i = 0; i < cell * 2; i += 1) {
    canvas.px(cell, i, 170, 174, 165);
    canvas.px(i, cell, 170, 174, 165);
  }
  return { data: canvas.rgba, width: cell * 2, height: cell * 2 };
}
