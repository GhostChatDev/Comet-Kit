// The wardrobe of today, part three: collars, open vests, buttons, pockets, aprons and pouches.
import { skin, slab, add, unit, sub, cross } from "./kit.js";
import { trunk } from "./hero-body.js";
import { onTrunk, block } from "./wear.js";
import { patch, hanging } from "./modern-base.js";
import { turnedShape } from "./modern-wear.js";

/** A ring round the neck that stands up: a crew neck or a stand collar. */
export function neckband(p, colour, { high = 0.022, wide = 1 } = {}) {
  const y = p.h(p.woman ? 1.495 : 1.518), r = (p.woman ? 0.048 : 0.076) * wide * p.wide, z = p.woman ? -0.014 : -0.012;
  p.put(turnedShape([0, y, z], [[r * 1.12, -0.018, r * 1.08], [r, high, r * 0.95], [r * 0.86, high, r * 0.82], [r * 0.82, -0.01, r * 0.78]], colour, "chest", { n: 10, top: false, bottom: false }));
}
/** A turned-down shirt collar: a low band close to the neck and two small flat stiff points lying on the shirt. */
export function collar(p, colour, { off = 0.014 } = {}) {
  const w = p.woman, y = p.h(w ? 1.5 : 1.525), r = (w ? 0.047 : 0.066) * p.wide, z = w ? -0.012 : -0.01;
  p.put(turnedShape([0, y, z], [[r * 1.1, -0.014, r * 1.06], [r * 1.02, 0.014, r], [r * 0.94, 0.014, r * 0.92], [r * 0.94, -0.01, r * 0.92]], colour, "chest", { n: 10, top: false, bottom: false }));
  const at = (u, h, o) => onTrunk(u, p.h(h), o, p.table), bones = (q) => trunk(q[1], p.Y);
  for (const s of [1, -1]) {
    const corners = [[0.08, 1.512], [1.25, 1.522], [0.95, 1.432], [0.34, 1.47]], outer = corners.map(([u, h], i) => at(s * u, h, off + (i > 1 ? 0.01 : 0.006))), inner = corners.map(([u, h]) => at(s * u, h, off - 0.006)), points = [...outer, ...inner];
    p.put({ points, faces: [[0, 1, 2, 3], [7, 6, 5, 4], [1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4]].map((v) => ({ v, c: colour })), bones: points.map(bones) });
  }
}
/** A flat stiff plate with a little thickness through corners given in the world. */
export function plate(p, corners, colour, { thick = 0.012 } = {}) {
  const n = corners.length, points = [...corners, ...corners.map(([x, y, z]) => [x, y, z - thick])];
  p.put({ points, faces: [{ v: corners.map((_, i) => i), c: colour }, { v: corners.map((_, i) => 2 * n - 1 - i), c: colour }, ...corners.map((_, i) => ({ v: [i, i + n, ((i + 1) % n) + n, (i + 1) % n], c: colour }))], bones: points.map((q) => trunk(q[1], p.Y)) });
}
/** A layer of cloth in flat rings at chosen heights. rows: [height, open]; open: how far round from the middle of the front it begins, 0 closed. With `lapel` the edge of the opening is turned out in one flat plane. */
export function front(p, rows, colour, { off = 0.018, lapel, wide = [] } = {}) {
  const at = (u, y, o) => onTrunk(u, p.h(y), o, p.table), bones = (q) => trunk(q[1], p.Y);
  const half = (e) => [e, Math.max(e, 1), Math.max(e, 2), 3, 4, 5, 6, 7];
  const net = rows.map(([y, e]) => [...half(e).map((u) => at(u, y, off)), ...half(e).slice(0, 7).reverse().map((u) => at(-u, y, off))]);
  p.put({ ...skin(net, bones, { closed: false, colour }), open: true });
  if (!lapel) return;
  for (const s of [1, -1]) {
    const cut = rows.slice(0, wide.length), across = ([y, e], i, o) => [0, 0.5, 1].map((k) => at(s * (e + wide[i] * k), y, o + k * 0.004));
    p.put(slab(cut.map((row, i) => across(row, i, off + 0.008)), cut.map((row, i) => across(row, i, off - 0.002)), bones, { colour: lapel }));
  }
}
/** A round or square button row down the front. */
export function buttons(p, ys, colour, { u = 0, off = 0.03, r = 0.009 } = {}) {
  for (const y of ys) { const at = onTrunk(u, p.h(y), off, p.table), bone = trunk(at[1], p.Y).sort((a, b) => b[1] - a[1])[0][0], x = unit(sub(onTrunk(u + 0.3, p.h(y), off, p.table), onTrunk(u - 0.3, p.h(y), off, p.table))), z = unit(cross(x, [0, 1, 0])); p.put(block(at, [r, r, 0.006], colour, bone, { x, z, y: cross(z, x), cut: 0.35 })); }
}
/** A pocket with a flap at (u, height). */
export function pocket(p, u, y, colour, { flap = colour, off = 0.028, wide = 0.6, high = 0.075 } = {}) {
  patch(p, [[y, u - wide, u + wide], [y - high, u - wide, u + wide]], colour, { off, thick: 0.01 });
  patch(p, [[y + 0.016, u - wide - 0.08, u + wide + 0.08], [y - 0.012, u - wide - 0.08, u + wide + 0.08]], flap, { off: off + 0.006, thick: 0.01 });
}
/** An apron from the waist to the knees, with a band, and a bib if asked. */
export function apron(p, colour, band, { low = 0.56, bib = true, off = 0.05, stripe } = {}) {
  const hang = hanging(p), rows = [[1.02, off - 0.008, 0.16], [0.9, off + 0.008, 0.19], [0.74, off + 0.03, 0.22], [low, off + 0.045, 0.22]];
  const at = ([y, o, w]) => [-1, -0.78, -0.56, -0.34, -0.12, 0.12, 0.34, 0.56, 0.78, 1].map((k) => [k * w * p.wide, p.h(y), (p.woman ? 0.085 : 0.1) * (1 + (p.wide - 1) * 1.6) + o - Math.abs(k) ** 2 * w * 0.3]);
  const front = rows.map(at), back = front.map((r) => r.map(([x, y, z]) => [x, y, z - 0.014]));
  p.put(skin(front, hang, { closed: false, colour: (_, c) => (stripe && c % 2 ? stripe : colour) }), skin(back, hang, { closed: false, colour, flip: true }));
  p.put(skin([front[3], back[3]], hang, { closed: false, colour }), skin([back[0], front[0]], hang, { closed: false, colour }));
  for (const c of [0, 9]) p.put(skin(front.map((r, i) => [r[c], back[i][c]]), hang, { closed: false, colour, flip: c === 0 }));
  if (bib) {
    patch(p, [[1.36, -1.1, 1.1], [1.2, -1.35, 1.35], [1.02, -1.5, 1.5]], colour, { off: 0.038, thick: 0.01, steps: 4 });
    for (const s of [1, -1]) patch(p, [[1.51, s * 1.3, s * 1.7], [1.355, s * 0.8, s * 1.2]], band, { off: 0.04, thick: 0.008, steps: 1 });
  }
  for (const [y, o] of [[1.02, off - 0.002]]) { const tie = [-7, -5.5, -4, -2.5, -1.2, 0, 1.2, 2.5, 4, 5.5, 7].map((u) => [u, y]); p.put(skin([0.022, -0.022].map((d) => tie.map(([u]) => onTrunk(u, p.h(y) + d, o - 0.016, p.table))), (q) => trunk(q[1], p.Y), { closed: false, colour: band, flip: true })); }
}
/** A pouch or box worn on the belt at u, facing outward. */
export function pouch(p, u, y, half, colour, { flap = colour, off = 0.04, bone = "hips" } = {}) {
  const at = onTrunk(u, p.h(y), off, p.table), x = unit(sub(onTrunk(u + 0.4, p.h(y), off, p.table), onTrunk(u - 0.4, p.h(y), off, p.table))), z = unit(cross(x, [0, 1, 0])), how = { x, y: cross(z, x), z, cut: 0.15 };
  p.put(block(at, half, colour, bone, how), block(add(add(at, z, 0.006), [0, 1, 0], half[1] * 0.68), [half[0] * 1.08, half[1] * 0.38, half[2] * 1.05], flap, bone, { ...how, cut: 0.2 }));
}
