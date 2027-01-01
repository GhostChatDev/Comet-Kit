// Presses paint, marks of the hands and shade onto the one picture set of a clay hero.
import { fill, rgbOf, toScreen } from "./fill.mjs";
import { boxAt, clay, cloudReach, nearBy, wayOut } from "./clay-form.mjs";
import { cellNumber } from "./brush-paint.mjs";
import { lumps, pressed } from "./clay-hands.mjs";

// Clay is softer in colour than paint: a little greyer and warmer, and never quite black.
const softened = (hex) => { const c = rgbOf(hex), grey = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map((v, i) => (v * 0.88 + grey * 0.12) * [1.03, 1, 0.94][i] + 0.012); };
const LOOKS = [[-0.06, -0.02], [0.02, -0.06], [0.06, 0.02], [-0.02, 0.06]];


// The colour a paintbrush put here: the skin is softer than the blocks, so a little further in counts too.
const dotAt = (dots, x, y, z, nx, ny, nz) => dots.get(cellNumber(Math.floor(x - nx * 0.2), Math.floor(z - nz * 0.2), Math.floor(y - ny * 0.2))) || dots.get(cellNumber(Math.floor(x + nx * 0.6), Math.floor(z + nz * 0.6), Math.floor(y + ny * 0.6)));

/** { size, base, normal, orm } in RGBA for these nets, each with its `piece`; uv from layOut(). */
export function bakeClay(nets, size, dots = null) {
  const many = size * size, base = new Uint8Array(many * 4), normal = new Uint8Array(many * 4), orm = new Uint8Array(many * 4), done = new Uint8Array(many);
  const round = nets.map(({ piece }) => ({ paint: nearBy(piece.boxes), clay: nearBy(piece.clouds, cloudReach) })), seen = fill(nets, size, size, (n, i) => [n.uv[i * 2] * size, n.uv[i * 2 + 1] * size, 0]), paints = new Map();
  const paint = (hex) => { if (!paints.has(hex)) paints.set(hex, softened(hex)); return paints.get(hex); };
  // Written out in single numbers, without small lists: this runs once for every dot.
  const e = 0.09, OPEN = [0.35, 0.5, 0.6], AWAY = [0.9, 2, 3.6, 6], SHARE = [0.3, 0.3, 0.25, 0.15];
  for (let i = 0; i < many; i += 1) {
    if (seen.net[i] < 0) continue;
    done[i] = 1;
    const net = nets[seen.net[i]], near = round[seen.net[i]], t = seen.tri[i], A = net.idx[t] * 3, B = net.idx[t + 1] * 3, C = net.idx[t + 2] * 3, sa = seen.share[i * 3], sb = seen.share[i * 3 + 1], sc = seen.share[i * 3 + 2];
    const { pos, nrm, tan } = net, x = pos[A] * sa + pos[B] * sb + pos[C] * sc, y = pos[A + 1] * sa + pos[B + 1] * sb + pos[C + 1] * sc, z = pos[A + 2] * sa + pos[B + 2] * sb + pos[C + 2] * sc;
    let nx = nrm[A] * sa + nrm[B] * sb + nrm[C] * sc, ny = nrm[A + 1] * sa + nrm[B + 1] * sb + nrm[C + 1] * sc, nz = nrm[A + 2] * sa + nrm[B + 2] * sb + nrm[C + 2] * sc;
    let tx = tan[A] * sa + tan[B] * sb + tan[C] * sc, ty = tan[A + 1] * sa + tan[B + 1] * sb + tan[C + 1] * sc, tz = tan[A + 2] * sa + tan[B + 2] * sb + tan[C + 2] * sc;
    let l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    l = tx * nx + ty * ny + tz * nz; tx -= nx * l; ty -= ny * l; tz -= nz * l;
    l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    // Paint, read a little inside the skin; its edges wander as if cut by hand.
    const wx = 0.16 * lumps(x * 0.7, y * 0.7, z * 0.7, 21), wy = 0.16 * lumps(x * 0.7, y * 0.7, z * 0.7, 22);
    let red = 0, green = 0, blue = 0, first = "", edge = false, bead = 0;
    for (let k = 0; k < 4; k += 1) {
      const u = LOOKS[k][0] + wx, v = LOOKS[k][1] + wy, px = x - nx * 0.3 + tx * u + bx * v, py = y - ny * 0.3 + ty * u + by * v, pz = z - nz * 0.3 + tz * u + bz * v;
      const some = near.paint(px, py, pz), box = some[boxAt(some, px, py, pz)], own = (dots?.size && dotAt(dots, px, py, pz, nx, ny, nz)) || box.colour, c = paint(own);
      red += c[0] / 4; green += c[1] / 4; blue += c[2] / 4;
      if (c[0] < 0.08 && box.part.startsWith("eye_")) bead += 0.25;
      if (first && first !== own) edge = true;
      first ||= own;
    }
    // The true slope of the clay and of the marks in it.
    const h = pressed(x, y, z), w = wayOut(near.clay(x, y, z), x, y, z), gx = (pressed(x + e, y, z) - h) / e, gy = (pressed(x, y + e, z) - h) / e, gz = (pressed(x, y, z + e) - h) / e, out = gx * nx + gy * ny + gz * nz, mark = 1 - bead;
    const rx = w[0] * 0.7 + nx * 0.3 - (gx - nx * out) * mark, ry = w[1] * 0.7 + ny * 0.3 - (gy - ny * out) * mark, rz = w[2] * 0.7 + nz * 0.3 - (gz - nz * out) * mark, rl = Math.hypot(rx, ry, rz) || 1;
    // Shade: how much clay stands over this place.
    let over = 0;
    for (let k = 0; k < 4; k += 1) { const a = x + nx * AWAY[k], b = y + ny * AWAY[k], c = z + nz * AWAY[k], some = near.clay(a, b, c); if (some.length) over += SHARE[k] * Math.min(1, 1.6 * clay(some, a, b, c)); }
    const open = Math.max(0.25, 1 - over), tint = (1 + 0.05 * lumps(x / 3, y / 3, z / 3, 31) + 0.45 * (h - 0.1)) * (edge ? 0.84 : 1), at = i * 4;
    base[at] = Math.round(toScreen(Math.min(1, red * tint * open ** OPEN[0])));
    base[at + 1] = Math.round(toScreen(Math.min(1, green * tint * open ** OPEN[1])));
    base[at + 2] = Math.round(toScreen(Math.min(1, blue * tint * open ** OPEN[2])));
    normal[at] = Math.round(((tx * rx + ty * ry + tz * rz) / rl / 2 + 0.5) * 255);
    normal[at + 1] = Math.round(((bx * rx + by * ry + bz * rz) / rl / 2 + 0.5) * 255);
    normal[at + 2] = Math.round(((nx * rx + ny * ry + nz * rz) / rl / 2 + 0.5) * 255);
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
