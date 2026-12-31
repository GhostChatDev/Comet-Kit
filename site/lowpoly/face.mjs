// Faces, hair and beards: flat shapes on the facets of the head, and locks cut like stones.
import { ring, add, lerp } from "./shapes.mjs";

const on = (mesh, points, colour, lift) => mesh.stamp(points, "head", colour, "head", { lift, more: { flat: true } });

export function face(mesh, m, f, skin) {
  if (f.shadow) { // only the dark under a hood, with eyes that may glow
    if (f.glow) for (const k of [-1, 1]) on(mesh, [[k * 0.55, 58.1], [k * 2.5, 59.0], [k * 2.1, 58.0], [k * 0.9, 57.6]], f.glow, 0.25);
    return;
  }
  const eye = f.eyes || "#2a1a14", brow = f.brows || "#3a2418", F = m.female;
  // Calm brows: nearly level, the man's heavier, the woman's thin with a small arch. Women's eyes are a bit taller.
  const tall = F ? 0.18 : 0;
  for (const k of [-1, 1]) {
    on(mesh, [[k * 0.75, 58.35 + tall], [k * 2.3, 58.6 + tall], [k * 2.2, 57.55], [k * 0.9, 57.4]], eye, 0.2);
    on(mesh, [[k * 1.35, 58.15], [k * 1.75, 58.2], [k * 1.7, 57.85], [k * 1.35, 57.85]], "#f4efe6", 0.3);
    const arch = F ? [[0.7, 59.45], [1.8, 59.75], [2.7, 59.45]] : [[0.65, 59.25], [1.7, 59.5], [2.8, 59.45]];
    mesh.ribbon(arch.map(([x, y]) => [k * x, y]), F ? 0.3 : 0.55, "head", brow, "head", { lift: 0.32, more: { flat: true } });
    if (F) mesh.ribbon([[k * 2.15, 58.7], [k * 2.8, 59.05]], 0.3, "head", eye, "head", { lift: 0.3, more: { flat: true } });
  }
  // the nose: a small wedge standing out, its shadow side a shade darker
  const z = mesh.depthAt(0, 57, "head") ?? 3.8, tip = [0, 56.1, z + 0.95], top = [0, 58.0, z - 0.05], l = [-0.62, 56.0, z - 0.1], r = [0.62, 56.0, z - 0.1], from = [0, 56.8, z - 2];
  for (const [a, b] of [[l, top], [top, r], [r, l]]) mesh.out(a, b, tip, from, skin, "head", { part: "nose" });
  // the mouth goes through the middle point, so the ridge of the face does not cut it in two
  mesh.ribbon([[-1.0, 54.65], [0, 54.45], [1.0, 54.65]], F ? 0.55 : 0.32, "head", F ? "#b4514c" : "#8a4f3c", "head", { lift: 0.32, more: { flat: true } });
}

export function ears(mesh, m, skin, pointed) {
  for (const k of [-1, 1]) {
    const x = k * (m.female ? 3.7 : 3.95), base = [x, 56.6, -0.3], high = [x, 58.9, -0.2], back = [x, 57.6, -1.3];
    const tip = pointed ? [x + k * 2.4, 61.0, -1.6] : [x + k * 0.75, 58.4, -0.7];
    for (const [a, b] of [[base, high], [high, back], [back, base]]) mesh.out(a, b, tip, [x - k, 57.6, -0.6], skin, "head");
  }
}

const lock = (mesh, a, b, wide, colour, more = {}) => mesh.bar(a, b, wide, wide * 0.55, colour, "head", { w2: 0.1, t2: 0.1, ...more });

/** Hair behind the head swings: the lower it falls, the more. */
const loose = (p) => {
  const t = Math.min(1, Math.max(0, (60 - p[1]) / 9)) * Math.min(1, Math.max(0, (-1.5 - p[2]) / 2));
  return t <= 0 ? [["head", 1]] : t >= 1 ? [["locks", 1]] : [["head", 1 - t], ["locks", t]];
};
const tail = (p) => (p[2] < -5.6 ? [["locks", 1]] : [["head", 1]]);

/** A skull cap of hair over the head, open over the face. `low`: how far down it goes at the back. */
function cap(mesh, m, colour, low = 55) {
  const f = m.female ? 0.95 : 1, n = 12;
  const R = [[low, 3.5, 3.5, -0.7], [58, 4.3, 4.25, -0.35], [60.6, 4.35, 4.4, -0.25], [63.4, 3.45, 3.6, -0.4], [65.0, 1.5, 1.7, -0.5]].map(([y, rx, rz, z]) => ring(0, y, z, rx * f, rz, n));
  const front = (i) => (i + 0.5) / n;
  mesh.loft(R, colour, "head", { top: true, skip: (j, i) => { const d = Math.min(front(i), 1 - front(i)); return (j < 2 && d < 0.2) || (j === 0 && d < 0.3); } });
}

export function hair(mesh, m, h) {
  if (!h || h.style === "none") return;
  const c = h.colour, F = m.female ? 0.95 : 1;
  cap(mesh, m, c, h.style === "short" ? 56.4 : 54.5);
  // the fringe: pointed locks over the brow
  for (const [x, y, to, w] of [[-2.9, 62.8, -3.6, 1.9], [-1.4, 63.6, -2.0, 2.1], [0.3, 63.8, 0.1, 1.9], [1.7, 63.5, 2.5, 2.1], [3.0, 62.6, 3.7, 1.7]]) {
    if (h.fringe === false) break;
    const z = 2.9 - Math.abs(x) * 0.22;
    const root = h.under ? Math.min(y, 61.4) : y; // under a hat the fringe begins below its band
    lock(mesh, [x * F, root, z - 0.5], [to * F, y - (Math.abs(x) > 2 ? 4.6 : 3.1), z + 1.0 - Math.abs(to) * 0.18], w, c);
  }
  if (!h.under && ["short", "spiky", "topknot", "ponytail"].includes(h.style)) {
    const tall = h.style === "spiky" || h.style === "short" ? 1 : 0.35;
    for (const [x, y, z, dx, dy, dz] of [[-2.2, 63.6, 0.8, -2.4, 1.7, 0.6], [0, 64.6, 1.0, -0.6, 2.4, 1.2], [2.0, 63.8, 0.2, 2.3, 1.9, 0.3], [-1.0, 64.4, -1.6, -1.8, 2.0, -1.6], [1.4, 64.2, -1.8, 1.9, 1.5, -2.0], [-3.6, 61.6, -1.0, -2.0, -0.4, -1.2], [3.6, 61.4, -1.0, 2.0, -0.6, -1.2], [0, 61.8, -3.8, 0.2, -0.4, -2.6]]) lock(mesh, [x * F, y, z], [(x + dx * tall) * F, y + dy * tall, z + dz * tall], 2.3, c);
  }
  if (h.style === "topknot") { mesh.gem([0, 65.4, -2.2], 1.7, 1.5, c, "head"); mesh.loft([ring(0, 64.1, -2.0, 1.15, 1.15, 6), ring(0, 64.8, -2.1, 1.1, 1.1, 6)], h.tie || "#7a4a2a", "head"); }
  if (h.style === "ponytail") {
    mesh.loft([ring(0, 62.2, -4.2, 1.3, 1.3, 6), ring(0, 63.4, -4.9, 1.3, 1.3, 6)], h.tie || "#e8b832", "head", { top: true });
    for (const [to, w] of [[[-4.4, 58.0, -8.6], 2.8], [[-1.2, 52.5, -9.4], 3.4], [[2.4, 55.0, -9.6], 3.0], [[4.6, 61.0, -8.4], 2.4], [[0.6, 67.0, -8.0], 2.8], [[-3.4, 65.0, -8.2], 2.4]]) mesh.bar([0, 63.0, -4.8], to, w, w * 0.55, c, tail, { w2: 0.1, t2: 0.1 });
  }
  if (h.style === "long" || h.style === "wavy") {
    const wave = h.style === "wavy" ? 1 : 0, down = h.length || 44;
    // the back: one broad fall of hair in facets
    const rows = [58.5, 54, 49.5, down].map((y, j) => [-1, -0.5, 0, 0.5, 1].map((u, i) => [u * (4.3 + j * 0.45 + wave * (j % 2) * 0.9), y + (j === 3 ? (i % 2 ? -2.6 : 0.6) : (i % 2) * 0.7), -3.5 - j * 0.55 - (1 - u * u) * 1.1 - (i % 2) * wave * 0.6 + u * u * 1.6]));
    mesh.sheet([...rows].reverse().map((r) => [...r].reverse()), c, loose, { thick: 0.5 });
    // and the locks beside the face, over the shoulders
    for (const k of [-1, 1]) {
      const path = [[k * 3.4 * F, 61.5, 2.0], [k * (4.5 + wave * 0.7), 56, 2.0], [k * (3.9 - wave * 0.3), 51.5, 2.9], [k * (4.9 + wave * 0.3), 47, 3.9], [k * (3.8 + wave * 0.6), (h.length || 44) - 0.5, 4.2]];
      for (let i = 0; i + 1 < path.length; i += 1) mesh.bar(path[i], path[i + 1], 3.0 - i * 0.4, 1.7 - i * 0.18, c, i < 2 ? "head" : "chest", { w2: i + 2 === path.length ? 0.2 : 2.6 - i * 0.4, t2: 0.2 + (i + 2 === path.length ? 0 : 1.2 - i * 0.18) });
    }
  }
}

export function beard(mesh, m, b) {
  if (!b) return;
  const c = b.colour, n = 10;
  if (b.style === "long") { // a great white beard down the chest
    const R = [[56.0, 4.0, 2.6, 1.3], [53.0, 4.3, 2.6, 2.6], [49.0, 3.9, 2.0, 3.9], [45.0, 2.6, 1.4, 4.3], [40.5, 0.5, 0.4, 4.4]].map(([y, rx, rz, z], j) => ring(0, y, z, rx, rz, n).map((p, i) => [p[0], p[1] - (j > 0 && j < 4 ? (i % 2) * 1.5 : 0), p[2]]));
    mesh.loft(R, c, (p) => (p[1] > 51 ? [["head", 1]] : [["chest", 1]]), { bottom: true });
  } else { // short: along the jaw and chin
    const R = [[52.2, 1.5, 1.3, 2.0], [53.6, 3.0, 2.5, 1.35], [55.2, 3.85, 3.45, 0.62]].map(([y, rx, rz, z]) => ring(0, y, z, rx, rz, n));
    mesh.loft(R, c, "head", { bottom: true, skip: (j, i) => Math.min(i + 0.5, n - i - 0.5) / n > 0.3 });
  }
  for (const k of [-1, 1]) mesh.bar([k * 0.15, 55.35, 4.55], [k * (b.style === "long" ? 3.6 : 2.0), b.style === "long" ? 52.6 : 54.0, 3.7], 1.1, 0.8, c, "head", { w2: 0.15, t2: 0.15 });
}

/** A cloth over mouth and nose. */
export function mask(mesh, m, colour) {
  const R = [[52.3, 1.5, 1.4, 1.9], [53.8, 2.85, 2.65, 1.25], [55.6, 3.85, 3.7, 0.65], [57.0, 4.05, 4.05, 0.4]].map(([y, rx, rz, z]) => ring(0, y, z, rx, rz, 10));
  mesh.loft(R, colour, "head", { bottom: true, top: false });
}
