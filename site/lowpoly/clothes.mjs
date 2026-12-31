// What a person wears over the body: coats and skirts, mantles, capes, scarves, boots and wraps.
import { ring, add, lerp } from "./shapes.mjs";
import { bend, hang, trunk } from "./rig.mjs";

const close = (r) => [...r, r[0]];

/**
 * A coat or robe skirt from the waist down. hem: how low (y). flare: how wide. open: the front is split.
 * band: a colour along the hem; zig: how ragged the hem is; panel: a tabard in the opening.
 */
export function coat(mesh, m, { colour, inner = colour, hem = 12, flare = 1, open = true, gap = 1, band, zig = 1, slit = false, sides, tall = 2.6, points, trim }) {
  const n = 16, w = m.broad, top = m.waist + 0.4, mid = m.hips - 2.5, knee = (mid + hem) / 2;
  const rows = [[top, 4.55 * w, 3.15], [mid, 6.5 * w, 4.4], [knee, 7.4 * w + flare, 4.8 + flare * 0.8], [hem + tall, 8.1 * w + flare * 1.7, 5.1 + flare * 1.3], [hem, 8.3 * w + flare * 2, 5.2 + flare * 1.5]]
    .map(([y, rx, rz]) => ring(0, y, 0, rx, rz, n));
  for (const i of rows[4].keys()) { const drop = (i % 2 ? -1 : 0.5) * zig; rows[4][i] = add(rows[4][i], [0, drop, 0]); rows[3][i] = add(rows[3][i], [0, drop * 0.7, 0]); }
  // columns go round from the front; the front split pulls its two edges apart, more the lower it is
  const list = rows.map((r, j) => {
    const c = close(r).map((p) => [...p]);
    if (open) { const pull = gap * (0.25 + j * 0.55); c[0][0] += pull; c[n][0] -= pull; c[0][2] += 0.15; c[n][2] += 0.15; }
    return c;
  });
  const back = slit ? [n / 2 - 1, n / 2] : [];
  const paint = (j, i) => (band && j === 0 ? band : sides && (i < 3 || i >= n - 3) ? sides : colour);
  const up = [...list].reverse(); // from the hem to the waist
  for (let j = 0; j + 1 < up.length; j += 1) for (let i = 0; i < n; i += 1) {
    if (j < 2 && back.includes(i) && slit === "wide") continue;
    mesh.sheet([[up[j][i], up[j][i + 1]], [up[j + 1][i], up[j + 1][i + 1]]], paint(j, i), hang(m), { back: inner, thick: 0.3 });
  }
  // points that rise from the band
  if (points) for (let i = 1; i < n - 1; i += 2) {
    const a = list[3][i], b = list[3][i + 1], mid = lerp(a, b, 0.5), peak = lerp(mid, list[2][i], 0.45), out = (p) => [p[0] * 1.02, p[1], p[2] * 1.03];
    mesh.out(out(a), out(b), out(peak), [0, peak[1], 0], points, hang(m));
  }
  // a row of cut diamonds round the hem
  if (trim) for (let i = 1; i < n - 1; i += 1) {
    const quad = [list[3][i], list[3][i + 1], list[4][i + 1], list[4][i]], c = lerp(lerp(quad[0], quad[1], 0.5), lerp(quad[3], quad[2], 0.5), 0.45);
    const out = (p) => [p[0] * 1.035, p[1], p[2] * 1.05], at = (a, k) => out(lerp(c, a, k));
    const up = at(lerp(quad[0], quad[1], 0.5), 0.95), down = at(lerp(quad[3], quad[2], 0.5), 0.75), left = at(lerp(quad[0], quad[3], 0.5), 0.6), right = at(lerp(quad[1], quad[2], 0.5), 0.6);
    mesh.out(up, right, down, [0, c[1], 0], trim, hang(m));
    mesh.out(up, down, left, [0, c[1], 0], trim, hang(m));
  }
  return list;
}

/** The trim down both front edges of an open coat. */
export function edges(mesh, m, list, colour, wide = 0.85) {
  for (const end of [0, list[0].length - 1]) for (let j = 0; j + 1 < list.length; j += 1) mesh.bar(add(list[j][end], [0, 0, 0.25]), add(list[j + 1][end], [0, 0, 0.25]), wide, 0.3, colour, hang(m));
}

/** A tabard: a flat panel hanging from the belt, ending in a point. */
export function panel(mesh, m, { colour, edge, hem = 14, wide = 4.6, back = false, tip = true, out = 0 }) {
  const k = back ? -1 : 1, ys = [m.waist, m.hips - 2, (m.hips + hem) / 2, hem + 2.5], zs = (back ? [3.0, 4.55, 5.3, 5.9] : [3.1, 4.55, 5.0, 5.5]).map((z, j) => z + out * (j / 3));
  const row = (y, z, w) => [[-w / 2, y, k * (z - 0.5)], [0, y, k * z], [w / 2, y, k * (z - 0.5)]];
  const rows = ys.map((y, j) => row(y, zs[j], wide * (0.75 + j * 0.12)));
  const up = [...rows].reverse().map((r) => (back ? [...r].reverse() : r));
  mesh.sheet(up, colour, hang(m), { thick: 0.3 });
  if (tip) { const [a, b, c] = back ? [...rows[3]].reverse() : rows[3], p = [0, hem - 1.6, k * zs[3]]; mesh.tri(a, p, b, colour, hang(m)); mesh.tri(b, p, c, colour, hang(m)); }
  if (edge) for (const i of [0, 2]) for (let j = 0; j + 1 < rows.length; j += 1) mesh.bar(add(rows[j][i], [0, 0, k * 0.3]), add(rows[j + 1][i], [0, 0, k * 0.3]), 0.7, 0.25, edge, hang(m));
}

/** A V of lapels or a crossed collar, and what shows under it. */
export function collar(mesh, m, { colour, shirt, cross = false, stand, wide = 1.5 }) {
  const w = m.broad;
  if (shirt) mesh.stamp([[-2.3 * w, 50.6], [2.3 * w, 50.6], [0, 42.6]], "torso", shirt, "chest", { lift: 0.18, more: { flat: true } });
  if (cross) {
    mesh.ribbon([[-3.0 * w, 50.8], [-1.0, 46.5], [2.6, 39.5]], wide, "torso", colour, trunk(m), { lift: 0.34 });
    mesh.ribbon([[3.0 * w, 50.8], [1.4, 47.4], [0, 45.4]], wide, "torso", colour, trunk(m), { lift: 0.28 });
  } else for (const k of [-1, 1]) mesh.ribbon([[k * 3.1 * w, 50.9], [k * 1.9, 46.6], [k * 0.6, 40.2]], wide, "torso", colour, trunk(m), { lift: 0.35 });
  if (stand) {
    const lo = ring(0, 50.4, 0, 3.3, 3.0, 12), hi = ring(0, 54.0, -0.2, 3.9, 3.6, 12).map((p) => [p[0], p[1] - Math.max(0, p[2]) * 0.55, p[2]]);
    for (let i = 1; i < 11; i += 1) mesh.sheet([[lo[i], lo[i + 1]], [hi[i], hi[i + 1]]], stand, "chest", { back: colour, thick: 0.3 });
  }
}

/** The short cape over the shoulders. */
export function mantle(mesh, m, { colour, band, long = 0, open = true, under = colour }) {
  const n = 16, w = m.broad;
  const hi = ring(0, 52.0, -0.2, 2.6, 2.5, n), mid = ring(0, 49.9, -0.1, 8.9 * w, 4.55, n);
  const lo = ring(0, 45.2 - long, 0, 10.9 * w, 5.7 + long * 0.1, n).map((p, i) => [p[0], p[1] + (i % 2 ? 1.1 : -0.7), p[2]]);
  const lip = lerp; // the band is the lower third
  const cut = lo.map((p, i) => lip(mid[i], p, 0.7));
  const bind = (p) => (Math.abs(p[0]) > m.sx * 0.95 && p[1] < 50.4 ? [["chest", 0.45], [p[0] < 0 ? "arm_l" : "arm_r", 0.55]] : [["chest", 1]]);
  for (const [a, b, c] of [[lo, cut, band || colour], [cut, mid, colour], [mid, hi, colour]]) for (let i = 0; i < n; i += 1) {
    if (open && (i === 0 || i === n - 1) && a !== mid) continue;
    mesh.sheet([[a[i], a[(i + 1) % n]], [b[i], b[(i + 1) % n]]], c, bind, { back: under, thick: 0.3 });
  }
  return { lo, cut, bind };
}

/** A long cape down the back, in folds. */
export function cape(mesh, m, { colour, inner = colour, hem = 8, wide = 1, band, over = false, hooded = false }) {
  const cols = 8, w = m.broad * wide;
  const rows = [[51.2, 6.2, -3.3], [47.5, 9.0, -4.4], [38, 8.6, -5.0], [24, 10.2, -6.4], [hem + 2.4, 11.3, -7.3], [hem, 11.6, -7.6]].map(([y, half, z], j) => Array.from({ length: cols + 1 }, (_, i) => {
    const u = (i / cols) * 2 - 1, fold = (i % 2 ? 1 : -0.4) * Math.min(1.1, j * 0.3);
    return [u * half * w, y + (j >= 4 ? (i % 2 ? -1.3 : 0.6) : 0), z - fold + u * u * (j < 2 ? 2.2 : 1.6)];
  }));
  // the top stays on the shoulders, the rest swings on two bones
  const bind = (p) => {
    const t = Math.min(1, Math.max(0, (47 - p[1]) / 8)), u = Math.min(1, Math.max(0, (33 - p[1]) / 9));
    return t <= 0 ? [["chest", 1]] : t < 1 ? [["chest", 1 - t], ["cape", t]] : u <= 0 ? [["cape", 1]] : u < 1 ? [["cape", 1 - u], ["cape2", u]] : [["cape2", 1]];
  };
  const up = [...rows].reverse().map((r) => [...r].reverse());
  mesh.sheet(up, (j) => (band && j === 0 ? band : colour), bind, { back: inner, thick: 0.35 });
  if (over) for (const k of [-1, 1]) mesh.bar([k * 5.8 * w, 50.6, -2.6], [k * 2.6, 50.0, 3.4], 2.2, 0.8, colour, "chest", { w2: 1.4 });
  if (hooded) { const a = [-4.4 * w, 50.6, -4.6], b = [4.4 * w, 50.6, -4.6], c = [0, 41.5, -6.3], d = [0, 51.8, -4.2]; mesh.out(a, b, c, [0, 46, 0], colour, "chest"); mesh.out(a, d, b, [0, 46, 0], colour, "chest"); }
  return { rows, bind };
}

export function scarf(mesh, m, { colour, tail = true }) {
  const n = 10;
  mesh.loft([ring(0, 49.8, 0.2, 3.7 * m.broad, 3.3, n), ring(0, 52.0, 0.3, 3.0, 2.9, n), ring(0, 53.1, 0, 2.2, 2.2, n)], colour, "chest", { bottom: true });
  if (tail) mesh.stamp([[-4.0, 50.4], [4.0, 50.4], [1.2, 45.6], [-0.6, 43.8]], "torso", colour, "chest", { lift: 0.75 });
}

/** Boots: a shaft on the shin, a foot and a sole on the boot joint, the toes turned a little out. */
export function boots(mesh, m, { colour, sole = "#2a1d17", cuff, high = 13, strap, size }) {
  const wide = size ?? (m.female ? 1.08 : 1.24), tall = high + (m.female ? 0 : 0.8);
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    const from = mesh.tris.length, x = k * m.footX, up = (y) => k * (m.footX + (m.kneeX - m.footX) * ((y - m.ankle) / (m.knee - m.ankle)));
    const shin = bend(`shin_${s}`, `boot_${s}`, m.ankle + 0.6, 0.8);
    mesh.loft([ring(x, 2.4, 0, 1.55, 1.75, 8), ring(x, m.ankle + 1.2, 0, 1.45, 1.6, 8), ring(up(tall - 3.5), tall - 3.5, -0.1, 1.85, 2.0, 8), ring(up(tall), tall, -0.1, 2.25, 2.4, 8)], colour, shin, { top: true });
    if (cuff) mesh.loft([ring(up(tall - 2.2), tall - 2.2, -0.05, 2.35, 2.5, 8), ring(up(tall + 0.6), tall + 0.6, -0.1, 2.85, 3.0, 8)], cuff, `shin_${s}`, { top: true, bottom: true });
    mesh.bar([x, 2.6, -2.0], [x, 2.0, 2.4], 3.2, 3.4, colour, `boot_${s}`, { w2: 3.4, t2: 2.7 });
    mesh.bar([x, 2.0, 2.4], [x, 1.45, 4.7], 3.4, 2.7, colour, `boot_${s}`, { w2: 2.4, t2: 1.5 });
    mesh.bar([x, 0.5, -2.2], [x, 0.5, 4.85], 3.7, 1.05, sole, `boot_${s}`, { w2: 2.8 });
    if (strap) for (const y of [m.ankle + 1.4, tall - 4.2]) mesh.loft([ring(up(y), y, 0, 1.78, 1.98, 8), ring(up(y + 1.1), y + 1.1, 0, 1.86, 2.06, 8)], strap, shin);
    // a little bigger than the leg round its own line, and turned on the heel; the soles stay on the ground
    const a = k * m.toes * (Math.PI / 180);
    for (const t of mesh.tris.slice(from)) t.p = t.p.map(([px, y, z]) => {
      const c = k * (m.footX + (m.kneeX - m.footX) * Math.max(0, Math.min(1, (y - m.ankle) / (m.knee - m.ankle)))), dx = (px - c) * wide, dz = z * wide;
      const turn = y < m.ankle + 2 ? a : a * 0.4;
      return [c + dx * Math.cos(turn) + dz * Math.sin(turn), y, dz * Math.cos(turn) - dx * Math.sin(turn)];
    });
  }
}

/** Bands wound round the shins or the forearms. */
export function wraps(mesh, m, { colour, other = colour, shins = false, arms = false }) {
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    if (shins) for (let i = 0; i < 5; i += 1) { const y = 8.6 + i * 1.7, x = k * (m.footX + (m.kneeX - m.footX) * ((y - m.ankle) / (m.knee - m.ankle))); mesh.loft([ring(x, y, 0, 2.15, 2.3, 8), ring(x, y + 1.35, 0, 2.25, 2.4, 8)], i % 2 ? other : colour, `shin_${s}`); }
    if (arms) { const el = [k * m.elbow[0], m.elbow[1], -0.2], wr = [k * m.wrist[0], m.wrist[1], 0.5]; for (let i = 0; i < 4; i += 1) mesh.bar(lerp(el, wr, 0.3 + i * 0.17), lerp(el, wr, 0.44 + i * 0.17), 3.9 - i * 0.25, 3.9 - i * 0.25, i % 2 ? other : colour, `fore_${s}`, { sides: 7 }); }
  }
}
