// Presses paint, marks of the hands and shade onto the one picture set of a clay hero.
import { fill, mix, rgbOf, toScreen } from "../photo/look.mjs";
import { boxAt, clay, wayOut } from "./form.mjs";
import { lumps, pressed } from "./hands.mjs";

// Clay is softer in colour than paint: a little greyer and warmer, and never quite black.
const softened = (hex) => { const c = rgbOf(hex), grey = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map((v, i) => (v * 0.88 + grey * 0.12) * [1.03, 1, 0.94][i] + 0.012); };
const LOOKS = [[-0.06, -0.02], [0.02, -0.06], [0.06, 0.02], [-0.02, 0.06]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** { size, base, normal, orm } in RGBA for these nets, each with its `piece`; uv from layOut(). */
export function bakeClay(nets, size) {
  const many = size * size, base = new Uint8Array(many * 4), normal = new Uint8Array(many * 4), orm = new Uint8Array(many * 4), done = new Uint8Array(many);
  const seen = fill(nets, size, size, (n, i) => [n.uv[i * 2] * size, n.uv[i * 2 + 1] * size, 0]), paints = new Map();
  const paint = (hex) => { if (!paints.has(hex)) paints.set(hex, softened(hex)); return paints.get(hex); };
  for (let i = 0; i < many; i += 1) {
    if (seen.net[i] < 0) continue;
    done[i] = 1;
    const net = nets[seen.net[i]], { boxes, clouds } = net.piece, [x, y, z] = mix(seen, net, net.pos, i), n = mix(seen, net, net.nrm, i), t = mix(seen, net, net.tan, i);
    const l = Math.hypot(...n) || 1, N = n.map((v) => v / l), along = t.reduce((s, v, k) => s + v * N[k], 0), T0 = t.map((v, k) => v - N[k] * along), tl = Math.hypot(...T0) || 1, T = T0.map((v) => v / tl), B = cross(N, T);
    // Paint, read a little inside the skin; its edges wander as if cut by hand.
    const wx = 0.16 * lumps(x * 0.7, y * 0.7, z * 0.7, 21), wy = 0.16 * lumps(x * 0.7, y * 0.7, z * 0.7, 22), rgb = [0, 0, 0];
    let first = "", edge = false, bead = 0;
    for (const [a, b] of LOOKS) {
      const p = [x, y, z].map((v, k) => v - N[k] * 0.3 + T[k] * (a + wx) + B[k] * (b + wy)), box = boxes[boxAt(boxes, ...p)], c = paint(box.colour);
      for (let k = 0; k < 3; k += 1) rgb[k] += c[k] / 4;
      if (box.part.startsWith("eye_") && c[0] < 0.08) bead += 0.25;
      if (first && first !== box.colour) edge = true;
      first ||= box.colour;
    }
    // The true slope of the clay and of the marks in it.
    const e = 0.09, h = pressed(x, y, z), w = wayOut(clouds, x, y, z), g = [pressed(x + e, y, z) - h, pressed(x, y + e, z) - h, pressed(x, y, z + e) - h].map((v) => v / e), out = g.reduce((s, v, k) => s + v * N[k], 0), mark = 1 - bead;
    const real = N.map((v, k) => w[k] * 0.7 + v * 0.3 - (g[k] - v * out) * mark), rl = Math.hypot(...real) || 1;
    // Shade: how much clay stands over this place.
    let over = 0;
    for (const [far, weight] of [[0.9, 0.3], [2, 0.3], [3.6, 0.25], [6, 0.15]]) over += weight * Math.min(1, 1.6 * clay(clouds, x + N[0] * far, y + N[1] * far, z + N[2] * far));
    const open = Math.max(0.25, 1 - over), tint = (1 + 0.05 * lumps(x / 3, y / 3, z / 3, 31) + 0.45 * (h - 0.1)) * (edge ? 0.84 : 1), at = i * 4;
    rgb.forEach((v, k) => { base[at + k] = Math.round(toScreen(Math.min(1, v * tint * open ** [0.35, 0.5, 0.6][k]))); });
    [T, B, N].forEach((axis, k) => { normal[at + k] = Math.round((axis.reduce((s, v, q) => s + v * real[q], 0) / rl / 2 + 0.5) * 255); });
    orm[at] = Math.round(open * 255);
    orm[at + 1] = Math.round((bead * 0.16 + (1 - bead) * (0.7 + 0.08 * lumps(x / 2, y / 2, z / 2, 41) + 0.5 * (h - 0.1))) * 255);
    base[at + 3] = normal[at + 3] = orm[at + 3] = 255;
  }
  // Colour past the edge of each patch, so none bleeds in from its neighbour.
  let edge = [];
  for (let i = 0; i < many; i += 1) if (done[i]) edge.push(i);
  for (let round = 0; round < 12 && edge.length; round += 1) {
    const next = [];
    for (const i of edge) for (const j of [i - 1, i + 1, i - size, i + size]) if (j >= 0 && j < many && !done[j]) { done[j] = 1; for (const list of [base, normal, orm]) list.copyWithin(j * 4, i * 4, i * 4 + 4); next.push(j); }
    edge = next;
  }
  for (let i = 0; i < many; i += 1) if (!done[i]) { base.set([150, 140, 130, 255], i * 4); normal.set([128, 128, 255, 255], i * 4); orm.set([255, 180, 0, 255], i * 4); }
  return { size, base, normal, orm };
}
