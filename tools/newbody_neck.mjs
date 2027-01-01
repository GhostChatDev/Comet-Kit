// Our own scarf, draped by rays: seen from a point inside the chest, the cloth and the neck are
// measured in every direction, and the scarf is laid that far out plus its own thickness. Its
// inner edge ends inside the neck and its hem inside the clothes, so no gap can open.
// The free collars stood off the neck and showed as torn: what lies under the scarf is cut away.
// Metres, on the starting person. The picture of the cloth: tools/newbody_scarf.py.
import fs from "node:fs";
import { normalsOf } from "../site/person-kit.js";

const { sin, cos, hypot, atan2, acos, max, min, abs, PI, floor, sqrt } = Math;
const AXIS = 0.026, LOW = 1.27, AROUND = 48; // the neck's middle, front to back; the point inside; corners round
const mix = (front, side, back, t, point) => (cos(t) < 0 ? side + (back - side) * cos(t) ** 2 : side + (front - side) * (point ? 1.13 - sqrt(sin(t) ** 2 * 1.26 + 0.017) : cos(t) ** 2));
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RAD = PI / 180;

/** How high the scarf's top fold is at angle t, and how high the neck skin it hides reaches. */
const crest = (t) => mix(1.358, 1.39, 1.4, t);
export const roll = (t) => crest(t) - 0.03;
export const angle = (x, z) => atan2(x, z - AXIS);

/** Each outfit wears it its own way: how far down it hangs, in degrees from straight up (its folds: FOLDS). */
const WEAR = {
  ranger: { hem: (t) => mix(110, 58, 66, t, "point") * RAD },
  courier: { hem: (t) => mix(96, 60, 64, t) * RAD },
};

/** How far along d from o the faces of these parts are met: [nearest, farthest], or null. */
export function meets(parts, o, d) {
  let near = 9, far = 0;
  for (const { pos: P, tris: T } of parts) for (let i = 0; i < T.length; i += 3) {
    const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
    if (abs(P[a] - o[0]) > 0.3 || abs(P[a + 1] - o[1]) > 0.3) continue;
    const e = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], f = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
    if (abs(det) < 1e-12) continue;
    const q = [o[0] - P[a], o[1] - P[a + 1], o[2] - P[a + 2]], u = (q[0] * h[0] + q[1] * h[1] + q[2] * h[2]) / det, r = [q[1] * e[2] - q[2] * e[1], q[2] * e[0] - q[0] * e[2], q[0] * e[1] - q[1] * e[0]];
    const v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / det, s = (f[0] * r[0] + f[1] * r[1] + f[2] * r[2]) / det;
    if (u >= -1e-3 && v >= -1e-3 && u + v <= 1.001 && s > 0.02 && s < 0.25) { near = min(near, s); far = max(far, s); }
  }
  return far ? [near, far] : null;
}

/** The mean of the corners near a point: how the thing it lies on moves there. */
function follow(source, p, reach) {
  const close = [];
  let best = [9, 0];
  for (let i = 0; i < source.pos.length / 3; i += 1) { const d = hypot(source.pos[i * 3] - p[0], source.pos[i * 3 + 1] - p[1], source.pos[i * 3 + 2] - p[2]); if (d < best[0]) best = [d, i]; if (d < reach + 0.02) close.push([d, i]); }
  const list = close.map(([d, i]) => [Math.exp(-(((d - best[0]) / reach) ** 2)), i]).filter(([w]) => w > 0.05);
  return list.length ? list : [[1, best[1]]];
}

// Folds of real cloth, let down onto these shoulders in Blender: tools/blender/scarf_drape.py.
const FOLDS = JSON.parse(fs.readFileSync(new URL("./blender/scarf_folds.json", import.meta.url)));
for (const f of Object.values(FOLDS)) f.data = Buffer.from(f.data, "base64");
const OUTER = 12; // rows from the top fold to the hem
/** The scarf as its own part. `skin` is the neck it lies on, `garments` what it lies over. */
export function scarf(garments, skin, skip, outfit) {
  const { hem } = WEAR[outfit], inside = [0, LOW, AXIS], turns = Array.from({ length: AROUND }, (_, j) => (j / AROUND) * 2 * PI);
  const out = (t, a) => [sin(a) * sin(t), cos(a), sin(a) * cos(t)];
  const neck = (t, y) => meets([skin], [0, y, AXIS], out(t, PI / 2))?.[0] || 0.045;
  // The neck's own radius at the top fold and lower, evened out round it.
  const even = (list, often = 2) => { let l = list; for (let n = 0; n < often; n += 1) l = l.map((v, j) => (l[(j + AROUND - 1) % AROUND] + 2 * v + l[(j + 1) % AROUND]) / 4); return l; };
  const tops = even(turns.map((t) => neck(t, crest(t) - 0.004)), 1), lows = turns.map((t) => neck(t, crest(t) - 0.03));
  const start = turns.map((t, j) => atan2(tops[j] + 0.016, crest(t) - 0.004 - LOW));
  const at = (j, k) => start[j] + (hem(turns[j]) - start[j]) * (k / (OUTER - 1));
  // What lies under every corner. A standing collar or a hood counts for 3 cm at most: it is tucked in.
  const lies = turns.map((t, j) => Array.from({ length: OUTER }, (_, k) => {
    const d = out(t, at(j, k)), cloth = meets(garments, inside, d), body = meets([skin], inside, d);
    return [min(cloth?.[1] || 9, (cloth?.[0] || (body?.[0] || 0.085) + 0.004) + 0.03), cloth?.[0] || body?.[0] || 0.08];
  }));
  let over = lies.map((row) => row.map(([far]) => far));
  // Cloth spans hollows: the bed may only be filled up, never pressed in.
  for (let n = 0; n < 5; n += 1) over = over.map((row, j) => row.map((v, k) => max(v, (over[(j + 1) % AROUND][k] + over[(j + AROUND - 1) % AROUND][k] + row[max(0, k - 1)] + row[min(OUTER - 1, k + 1)]) / 4)));
  const thick = (j, k) => {
    const s = k / (OUTER - 1), { across, down, most, data } = FOLDS[outfit], row = s * (down - 1), r0 = min(down - 2, floor(row)), c = Math.round((j / AROUND) * across) % across;
    return 0.006 + ((data[r0 * across + c] * (1 - row + r0) + data[(r0 + 1) * across + c] * (row - r0)) / 255) * most;
  };
  const grid = turns.map((t, j) => {
    const rows = [[lows[j] - 0.004, crest(t) - 0.032], [tops[j] + 0.0015, crest(t) - 0.012], [tops[j] + 0.006, crest(t) - 0.001]];
    for (let k = 0; k < OUTER; k += 1) { const a = at(j, k), r = k ? over[j][k] + thick(j, k) : max(over[j][k] + 0.008, (crest(t) - LOW) / cos(a)); rows.push([r * sin(a), LOW + r * cos(a)]); }
    const a = at(j, OUTER - 1), r = lies[j][OUTER - 1][1] - 0.004;
    rows.push([r * sin(a - 0.03), LOW + r * cos(a - 0.03)]);
    return rows;
  });
  const count = grid[0].length, pos = [], uv = [], weight = [], from = [], tris = [];
  // The column where the cloth's picture starts over stands twice.
  for (let j = 0; j <= AROUND; j += 1) grid[j % AROUND].forEach(([r, y], k) => {
    const t = turns[j % AROUND], p = [r * sin(t), y, AXIS + r * cos(t)], mostly = smooth(2, 8, k);
    const list = [[skin, 1 - mostly], ...garments.map((g) => [g, mostly / garments.length])].filter(([, w]) => w > 0).flatMap(([part, w]) => { const near = follow(part, p, 0.012), sum = near.reduce((s, [v]) => s + v, 0); return near.map(([v, i]) => [(v / sum) * w, part, i]); });
    const bones = {};
    for (const [w, part, i] of list) for (const [n, v] of Object.entries(part.weight[i])) bones[n] = (bones[n] || 0) + v * w;
    pos.push(...p); uv.push(j / AROUND, k / (count - 1)); weight.push(bones); from.push(list);
  });
  for (let j = 0; j < AROUND; j += 1) for (let k = 0; k < count - 1; k += 1) { const a = j * count + k, b = a + count; tris.push(a, a + 1, b + 1, a, b + 1, b); }
  const keys = new Set([...garments, skin].flatMap((p) => Object.keys(p.shapes)).filter((k) => !skip(k)));
  const shapes = Object.fromEntries([...keys].map((key) => [key, Float32Array.from(from.flatMap((list) => [0, 1, 2].map((c) => list.reduce((s, [w, part, i]) => s + w * (part.shapes[key]?.[i * 3 + c] || 0), 0))))]));
  const made = { pos: Float32Array.from(pos), uv: Float32Array.from(uv), weight, tris: Uint32Array.from(tris), shapes };
  made.nor = normalsOf({ ...made, nor: made.pos }, made.pos);
  const bed = { start, over, tops, crest: turns.map(crest), hem: turns.map(hem), reach: grid.map((rows) => rows.slice(3, 3 + OUTER).map(([r, y]) => hypot(r, y - LOW))) };
  return { ...made, bed };
}

/** A garment made to lie under the scarf: what stands out of it is laid under its surface, easing
 * off below the hem, and faces wholly hidden by it are cut away. */
export function tuck(g, { bed }, layer = 0) {
  const hidden = new Uint8Array(g.pos.length / 3);
  for (let i = 0; i < hidden.length; i += 1) {
    const d = [g.pos[i * 3], g.pos[i * 3 + 1] - LOW, g.pos[i * 3 + 2] - AXIS], far = hypot(...d);
    if (far > 0.25) continue;
    const a = acos(d[1] / far), j = ((atan2(d[0], d[2]) / (2 * PI) + 1) % 1) * AROUND, j0 = floor(j) % AROUND, j1 = (j0 + 1) % AROUND, f = j - floor(j);
    const between = (x, y) => x + (y - x) * f, start = between(bed.start[j0], bed.start[j1]), hem = between(bed.hem[j0], bed.hem[j1]);
    const k = max(0, min(OUTER - 1, ((a - start) / (hem - start)) * (OUTER - 1))), k0 = min(OUTER - 2, floor(k)), on = (c) => bed.reach[c][k0] + (bed.reach[c][k0 + 1] - bed.reach[c][k0]) * (k - k0);
    const past = max(0, a - hem) * far, most = between(on(j0), on(j1)) - 0.007 - layer * 0.004 + past * 1.2;
    if (far > most) for (let c = 0; c < 3; c += 1) g.pos[i * 3 + c] = [0, LOW, AXIS][c] + (d[c] * most) / far;
    hidden[i] = a < hem - 0.14 ? 1 : 0;
  }
  const tris = [];
  for (let i = 0; i < g.tris.length; i += 3) if (!(hidden[g.tris[i]] && hidden[g.tris[i + 1]] && hidden[g.tris[i + 2]])) tris.push(g.tris[i], g.tris[i + 1], g.tris[i + 2]);
  g.tris = Uint32Array.from(tris);
}
