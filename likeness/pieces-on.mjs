// What is worn over the coat: the cloth in front, the wound belt with its buckle and tails, the box on his back with two straps.
import { trunk } from "../site/facet/hero-body.js";
import { block } from "../site/facet/wear.js";
import { robeBones } from "../site/facet/medieval-wear.js";
import { cloth } from "./fit.mjs";
import { around, layer } from "./pieces-coat.mjs";

const { PI, sin, cos, max } = Math;
/** Straight rays to the front (or the back) from a flat net: rows of [y, [x, ...], least z]. */
const flat = (rows, way, gap) => rows.map(([y, xs, least = 0]) => xs.map((x) => ({ o: [x, y, 0], d: [0, 0, way], least, gap })));
const spread = (x0, x1, n) => Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
/** Hard things are blocks of one colour: they get the small flat chart of that colour. */
const hard = (piece, tone) => ({ ...piece, uv: null, faces: piece.faces.map((f) => ({ ...f, c: tone })) });

export function frontCloth(c, b, under) {
  const k = b.wide, w = c.width * k, H = [1.04, c.from * 1.8 - 0.05, 0.86, 0.75, 0.66, c.to * 1.8], robe = robeBones(b.frame);
  return [layer("frontcloth", flat(H.map((y, i) => [b.at(y), spread(-w, w, 4), (0.145 + i * 0.005) * k]), 1, 0.005), under, ["trunk"], "trunk", robe, { thick: 0.007, deco: { border: [1, 3, 5].map((i) => parseInt((c.trim || c.dark).slice(i, i + 2), 16)) } })];
}

export function belt(c, b, under) {
  const k = b.wide, Y = b.frame.spine, top = c.from * 1.8, low = c.to * 1.8, n = c.turns ?? 1, own = (p) => trunk(p[1], Y), rows = [], list = [];
  for (let t = 0; t < n; t += 1) for (const [q, out] of [[0.02, 0.002], [0.25, 0.007], [0.75, 0.008], [0.97, 0.002]]) rows.push([b.at(top + (low - top) * ((t + q) / n)), 0, 360, 0.143 * k, 0.144 * k, 0.005, out + 0.003 * (t % 2)]);
  const ring = around(rows, 20).map((r) => r.slice(0, 20)), wound = layer("belt", ring, under, ["trunk"], "trunk", own, { thick: 0.005, closed: true, deco: { turns: n, wound: true } });
  list.push(wound); under.add("trunk", [wound.piece]);
  const mid = b.at(top - (top - low) * 0.5), front = max(...[-0.05, 0, 0.05].map((x) => under.far([x * k, mid, 0], [0, 0, 1], ["trunk"])));
  if (c.buckle) for (const [w, h, d, z, tone] of [[0.053, 0.031, 0.007, 0.006, "buckle"], [0.04, 0.02, 0.004, 0.015, "buckleDark"], [0.028, 0.011, 0.004, 0.018, "buckle"]]) list.push({ piece: hard(block([0, mid, front + z], [w, h, d], "buckle", "spine", { cut: 0.12 }), tone), region: "trunk" });
  if (c.tails) {
    // A knot on his left side and the loose ends that hang from it.
    const x = 0.128 * k, at = under.far([x, mid, 0], [0, 0, 1], ["trunk"]), robe = robeBones(b.frame);
    list.push({ piece: hard(block([x, mid - 0.008, at + 0.012], [0.02, 0.026, 0.015], "belt", "hips", { cut: 0.25 }), "beltLight"), region: "trunk" });
    // They hang round his side: [height, degrees from the front, half width].
    const ends = [[[mid, 43, 0.016], [mid - 0.1, 44, 0.018], [mid - 0.2, 45, 0.019], [mid - 0.3, 45, 0.018]], [[mid, 46, 0.012], [mid - 0.06, 52, 0.014], [mid - 0.14, 57, 0.015], [mid - 0.23, 59, 0.014]]], rays = (line, gap) => line.map(([y, a, w]) => [-1, 0, 1].map((i) => { const t = (a * PI) / 180 + (i * w) / 0.19; return { o: [0, y, 0], d: [sin(t), 0, cos(t)], least: 0.06, gap }; }));
    ends.slice(0, c.tails).forEach((line, i) => { const t = layer(`tail${i + 1}`, rays(line, 0.004 + i * 0.009), under, ["trunk"], "trunk", robe, { thick: 0.006, deco: { edge: true } }); list.push(t); under.add("trunk", [t.piece]); });
  }
  return list;
}

export function backpack(c, b, under) {
  const k = b.wide, top = b.at(c.from * 1.8), low = b.at(c.to * 1.8), w = c.width * k, deep = c.deep * k, own = () => [["chest", 0.75], ["spine", 0.25]], list = [];
  // It lies against the top of his back; low down it may sink a little into the folds.
  const backs = spread(-w * 0.9, w * 0.9, 8).flatMap((x) => spread(low, top, 6).map((y) => under.far([x, y, 0], [0, 0, -1], ["trunk"]))), back = max(...backs) * 0.45 + (backs.reduce((q, v) => q + v, 0) / backs.length) * 0.55;
  const z0 = -back - 0.004, mid = z0 - deep / 2, high = top - low;
  // The box: eight corners round, a little narrower at both ends. Its front lies against the back of the coat.
  const ring = (t, s) => { const y = low + high * t, W = w * s, D = (deep / 2) * (0.5 + 0.5 * s), q = 0.86; return [[-W * q, D], [W * q, D], [W, D * 0.7], [W, -D * 0.7], [W * q, -D], [-W * q, -D], [-W, -D * 0.7], [-W, D * 0.7]].map(([x, z]) => [x, y, mid + z]); };
  const shape = [[1, 0.9], [0.93, 1], [0.62, 1], [0.6, 0.985], [0.06, 0.985], [0, 0.93]].map(([t, s]) => ring(t, s)), inner = shape.map((r) => r.map(([x, y, z]) => [x * 0.94, y, mid + (z - mid) * 0.94]));
  const box = cloth("pack", { outside: shape, inside: inner }, own, { closed: true, deco: { box: true } });
  for (const [r, turned] of [[0, false], [shape.length - 1, true]]) { const from = box.points.length, all = shape[r].map((_, i) => from + i); box.points.push(...shape[r]); box.uv.push(...shape[r].map((_, i) => [0.1 + 0.1 * (i % 3), r ? 0.97 : 0.03])); box.bones.push(...shape[r].map(own)); box.faces.push({ v: turned ? all.reverse() : all, chart: "pack/out", c: "pack" }); }
  list.push({ piece: box, region: "pack" });
  const put = (at, size, tone, cut = 0.15) => list.push({ piece: hard({ ...block(at, size, tone, "chest", { z: [0, 0, -1], x: [-1, 0, 0], cut }), bones: Array(8).fill(own()) }, tone), region: "pack" }), zb = mid - deep / 2;
  // The lid's edge, two straps with buckles, and the clasp.
  put([0, low + high * 0.6, zb - 0.004], [w * 0.95, 0.007, 0.006], "packDark");
  for (const s of [-1, 1]) { put([s * w * 0.55, low + high * 0.69, zb - 0.006], [0.022 * k, high * 0.3, 0.006], "strap"); put([s * w * 0.55, low + high * 0.5, zb - 0.012], [0.026 * k, high * 0.08, 0.008], "strapDark"); put([s * w * 0.55, low + high * 0.42, zb - 0.01], [0.016 * k, high * 0.07, 0.006], "strap"); }
  put([0, low + high * 0.46, zb - 0.008], [0.042 * k, 0.014, 0.008], "strap"); for (const s of [-1, 1]) put([s * 0.029 * k, low + high * 0.37, zb - 0.008], [0.012 * k, high * 0.09, 0.008], "strap"); put([0, low + high * 0.34, zb - 0.006], [0.026 * k, 0.008, 0.006], "strapDark");
  // The straps: from the lower corner of the box round his side, up the chest, over the shoulder and down to the lid.
  const J = b.frame.joints, x = 0.155 * k, ym = J.shoulder[1] - 0.06, rows = [], wide = 0.023 * k;
  for (const [a, h] of [[118, 1.11], [96, 1.13], [78, 1.16], [64, 1.2], [54, 1.25]]) rows.push([-1, 0, 1].map((i) => { const t = (a * PI) / 180, lean = a > 70 ? 0.2 : 0.8; return { o: [0, b.at(h) - i * wide * (1 - lean), 0], d: [sin(t + i * 0.13 * lean), 0, cos(t + i * 0.13 * lean)], least: 0.05, gap: 0.003 }; }));
  for (const y of [(b.at(1.25) + ym) / 2, ym]) rows.push([-1, 0, 1].map((i) => ({ o: [x + i * wide, y, 0], d: [0, 0, 1], least: 0.05, gap: 0.003 })));
  for (const a of [68, 51, 34, 17, 0, -17, -34, -51, -68]) rows.push([-1, 0, 1].map((i) => ({ o: [x + i * wide, ym, 0], d: [0, cos((a * PI) / 180), sin((a * PI) / 180)], least: 0.05, gap: 0.003 })));
  for (const y of [ym, (ym + top) / 2, top + 0.01, top - 0.05]) rows.push([-1, 0, 1].map((i) => ({ o: [x * 0.86 + i * wide, y, 0], d: [0, 0, -1], least: 0.05, gap: 0.003 })));
  list.push(layer("strap", rows, under, ["trunk"], "trunk", (p) => trunk(p[1], b.frame.spine), { thick: 0.006, both: true, deco: { edge: true } }));
  return list;
}
