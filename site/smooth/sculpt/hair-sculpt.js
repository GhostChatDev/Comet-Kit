// A whole head of long hair from its drawn curves: the combed mass, the big locks over it, a tail or
// a coiled bun, and a few loose hairs. All one mesh with one picture.
import { DRAWN, THICK } from "./hair-drawn.js";
import { lookupRound, reachTable, angles } from "./hair-shell.js";
import { random, spline, dirOf, ORIGIN } from "./hair-flow.js";
import { patch, ring, around, outward, fray } from "./hair-lock.js";
import { openness, paint, uvOf } from "./hair-paint.js";
import { builder } from "./hair-cards.js";
import { fadeOf, pile } from "./hair-fade.js";
import { landmarks } from "./body-head.js";
import { PEOPLE } from "./body-people.js";

const { min, max, sin, cos, PI, hypot } = Math;
// Whose curves a person wears who has none of their own.
const LIKE = { tail: "Tamsin", bun: "Ines", bob: "Noor", swept: "Ozren", crop: "Bram", coils: "Kofi" };

export const drawnFor = (who) => DRAWN[who.name] || DRAWN[LIKE[who.style]] || null;

/** What the locks lie on: the skin's reach and the hair's thickness over it. */
export function ground(F, drawn) {
  const reach = reachTable(F), thick = lookupRound(THICK, Float32Array.from(drawn.thick.split(" "), (v) => v / 1000));
  const point = (az, el, h) => { const d = dirOf(az, el), r = reach(az, el) + h; return [0, 1, 2].map((k) => ORIGIN[k] + d[k] * r); };
  return { reach, thick, point };
}

/** Every patch of a head. */
export function pieces(S, drawn, detail = 1) {
  const fine = detail > 0.6, list = [], put = (piece, size) => {
    list.push(patch(S, piece, size));
    // Thinner locks lie over the drawn one, so no surface is one smooth shell.
    if (fine && piece.split) for (const thin of fray(S, piece, piece.split, list.length)) list.push(patch(S, thin, { cols: 5, segs: 14 }));
  };
  if (drawn.ring) {
    const { ridge = 0.004, clumps = 26, cut = 0, dark = 1, soft = 0.75, split = 0, ...rest } = drawn.ring;
    put({ rails: ring(S, rest), closed: true, ridge, clumps, cut, dark, soft, split, rag: 0.03, seed: 11 }, fine ? { cols: 96, segs: 26 } : { cols: 36, segs: 9 });
  }
  // Short hair falls the other way: from the crown to a soft hem.
  if (drawn.fall) {
    const { hem, top, cuts, split = 0, least = 0.006, low = 0.006, rise = 0.12, away = 0.12, ridge = 0.008, clumps = 30, cut = 0.09 } = drawn.fall;
    put({ rails: ring(S, { root: hem, to: top, end: 0.985, least, low, rise, away, pace: 1 }).map((r) => r.reverse()), closed: true, ridge, clumps, cut, cuts, split, dark: drawn.fall.dark ?? 1, from: 0.35, seed: 11, rootLong: 0.08 }, fine ? { cols: 90, segs: 18 } : { cols: 34, segs: 9 });
  }
  for (const l of drawn.locks || []) {
    // A wide sheet keeps enough columns in the light model too: with four it would cut through the head.
    const n = fine ? l.size || [8, 18] : l.size ? [max(4, Math.round(l.size[0] * 0.6)), max(7, Math.round(l.size[1] * 0.5))] : [4, 7];
    put(l, { cols: n[0], segs: n[1] });
  }
  if (drawn.tail) {
    const { middle, wide, deep, lobes = 7, relief = 0.06, twist = 0.5 } = drawn.tail;
    put({ rails: around(middle, wide, deep, { count: 28, lobes, relief, twist }), closed: true, cut: 0.14, seed: 21, apart: true, rootLong: 0.1 }, fine ? { cols: 42, segs: 26 } : { cols: 14, segs: 9 });
  }
  if (drawn.bun) for (const l of coil(drawn.bun, fine)) put(l, fine ? { cols: l.closed ? 48 : 7, segs: l.closed ? 26 : 16 } : { cols: l.closed ? 16 : 4, segs: l.closed ? 10 : 5 });
  return list;
}

/** A bun: a ball of hair wound round a small hole, with coils lying over it. */
function coil({ c, n, R, r, flat = 1, coils = 7 }, fine) {
  const l = hypot(...n), N = n.map((v) => v / l), s0 = [N[2], 0, -N[0]], ls = hypot(...s0), s = s0.map((v) => v / ls);
  const t = [N[1] * s[2] - N[2] * s[1], N[2] * s[0] - N[0] * s[2], N[0] * s[1] - N[1] * s[0]];
  const on = (u, v, k = 1) => ({ p: [0, 1, 2].map((a) => c[a] + (s[a] * cos(u) + t[a] * sin(u)) * (R + r * k * cos(v)) + N[a] * r * k * flat * sin(v)) });
  const rail = (u, turn, k, from, to) => Array.from({ length: 12 }, (_, j) => { const q = j / 11, v = from + (to - from) * q; return on(u + turn * q, v, k); });
  // Strands run from the hole over the ball to its foot, a little aslant.
  const out = [{ rails: Array.from({ length: 32 }, (_, i) => rail((i / 32) * PI * 2, 0.7, 1, PI * 0.93, -PI * 0.55)), closed: true, ridge: 0.004, clumps: 14, cut: 0, apart: true, seed: 31, rootLong: 0.14 }];
  if (fine) for (let i = 0; i < coils; i += 1) {
    const u = (i / coils) * PI * 2 + 0.3 * sin(i * 7), w = 0.42 + 0.12 * sin(i * 5);
    out.push({ rails: [0, 0.5, 1].map((x) => rail(u + w * x, 0.7 + 0.35 * sin(i * 3), 1.03, PI * 0.88, -PI * 0.5)), puff: 0.01, tuck: 0.012, cut: 0.04, apart: true, seed: 32 + i, rootLong: 0.1 });
  }
  return out;
}

// A few single hairs that stand off the outline.
function loose(S, F, mesh, list, uv, { count = 36, seed = 9 }) {
  const r = random(seed), from = list.filter((P) => P.rows.length > 8 && !P.piece.apart);
  for (let i = 0; i < count; i += 1) {
    const P = from[i % 2 ? 0 : (r() * from.length) | 0], n = P.rows[0].length, col = 1 + ((r() * (n - 2)) | 0), a = r() * 0.4, b = a + 0.35 + 0.35 * r(), up = 0.004 + 0.009 * r(), side = (r() - 0.5) * 0.02;
    const line = P.rows.map((row) => row[col]), segs = 10, rows = [];
    for (let j = 0; j <= segs; j += 1) {
      const q = j / segs, t = min(1, a + (b - a) * q), p = spline(line, t), d = outward(p), e = spline(line, min(1, t + 0.04)), g = [e[0] - p[0], e[1] - p[1], e[2] - p[2]];
      const s = [d[1] * g[2] - d[2] * g[1], d[2] * g[0] - d[0] * g[2], d[0] * g[1] - d[1] * g[0]], l = hypot(...s) || 1, lift = 0.002 + up * sin(PI * min(1, q * 0.8)), w = 0.0014 * (1 - 0.7 * q);
      rows.push([-w, w].map((x) => F.world([0, 1, 2].map((k) => p[k] + d[k] * (lift + x) + (s[k] / l) * side * q))));
    }
    mesh.grid(rows, (x, j) => uv(P)(0.3 + 0.3 * (j / segs), 0.4 + 0.02 * x), (p) => mesh.outOfHead(p));
  }
}

/** Patches -> one mesh with one picture. */
export function press(F, S, list, who, { kind = "hair", look = {}, detail = 1, strays = null, ...info }) {
  openness(list);
  const pic = paint(list, who.colours, { detail, look });
  const mesh = builder(F, { kind, colour: who.colours[1], round: 0.45, tucked: true, ...info, ...pic }), uv = (P) => uvOf(P, pic.map);
  for (const P of list) {
    const at = uv(P), rows = P.rows.map((row) => row.map((p) => F.world(p))), J = rows.length - 1;
    const mids = P.piece.apart && P.closed ? P.rows.map((row) => F.world([0, 1, 2].map((k) => row.reduce((s, p) => s + p[k] / row.length, 0)))) : null;
    mesh.grid(rows, (i, j) => at(j / J, P.closed ? i / P.us.length : P.us[i]), (p, j) => (mids ? p.map((v, k) => v - mids[j][k]) : mesh.outOfHead(p)), P.closed, P.piece.round);
  }
  if (strays) loose(S, F, mesh, list, uv, strays);
  return mesh;
}

/** The mesh of a drawn head of hair. */
export function sculptHair(F, who, { detail = 1 } = {}) {
  const drawn = drawnFor(who), S = ground(F, drawn);
  return { mesh: press(F, S, pieces(S, drawn, detail), who, { detail, look: { ...drawn.look, ...who.paint }, strays: detail > 0.6 ? drawn.loose || {} : null }), drawn, S };
}

/** Cropped hair: a close dense body, and a soft pile of thin shells over it. */
export function sculptCrop(F, who, { detail = 1 } = {}) {
  const drawn = drawnFor(who), S = ground(F, drawn), fade = fadeOf(drawn.fade), n = 60;
  const hem = Array.from({ length: n + 1 }, (_, i) => { const az = (i / n) * 360 - 180; return [az, fade.edge(az) - (drawn.fade.drop ?? 2.4) - 0.2 * min(1, max(0, (Math.abs(az) - 46) / 10))]; });
  const list = pieces(S, { ...drawn, fall: { ...drawn.fall, hem } }, detail);
  const body = press(F, S, list, who, { detail, look: { ...drawn.look, ...who.paint }, round: 0.4 });
  return [body, ...pile(S, F, () => builder(F, { kind: "hair", colour: who.colours[1], round: 0.6 }), { fade, colours: who.colours, detail, tight: who.style === "coils", least: drawn.fall.least, ...drawn.pile })];
}

/** cover of a crop in the skin at a point in head units. */
export function cropRoots(drawn) {
  const fade = fadeOf(drawn.fade);
  return (h) => fade.cover(...angles(h));
}

// The beard was drawn on Ozren's face: where his nose, mouth and mouth corners are, in head units.
const DRAWN_ON = landmarks(PEOPLE.find((p) => p.name === "Ozren").face, 1, 0.55);
/** Moves a drawn place from his nose, mouth and chin to the wearer's own. */
function onFace(S, marks) {
  const from = [DRAWN_ON.nose.y - 0.045, DRAWN_ON.mouth.y, -0.5], to = [marks.nose.y - 0.045, marks.mouth.y, -0.5], wide = marks.mouth.w / DRAWN_ON.mouth.w;
  const move = (y) => (y >= from[0] ? y + (to[0] - from[0]) : y >= from[1] ? to[1] + ((y - from[1]) / (from[0] - from[1])) * (to[0] - to[1]) : to[2] + ((max(y, from[2]) - from[2]) / (from[1] - from[2])) * (to[1] - to[2]) + min(0, y - from[2]));
  return ([az, el, h]) => {
    const p = S.point(az, el, 0), near = min(1, max(0, (0.36 - Math.abs(p[0])) / 0.14)), x = p[0] * (1 + (wide - 1) * near), y = p[1] + (move(p[1]) - p[1]) * near;
    let a = az, e = el;
    for (let k = 0; k < 9; k += 1) { const q = S.point(a, e, 0), r = hypot(q[0] - ORIGIN[0], q[1] - ORIGIN[1], q[2] - ORIGIN[2]); e += (((y - q[1]) / r) * 180) / PI; a += (((x - q[0]) / max(0.12, r * cos((e * PI) / 180))) * 180) / PI; }
    return [a, e, h];
  };
}

/** A full short beard: rows of soft tufts lying over each other like tiles, and a moustache. */
export function sculptBeard(F, who, { detail = 1 } = {}) {
  const drawn = drawnFor(who), S = ground(F, drawn), fine = detail > 0.6, B = drawn.beard, list = [];
  const flip = (r) => r.map(([az, el, h]) => [-az, el, h]);
  // Part of each rail, sunk at its root and standing off at its tip.
  const row = (rails, from, to, sink, up) => rails.map((r) => Array.from({ length: 7 }, (_, j) => {
    const q = j / 6, k = spline(r, min(1, from + (to - from) * q)), over = max(0, from + (to - from) * q - 1);
    return [k[0], k[1] - over * 14, max(0.002, k[2] * (0.35 + 0.65 * min(1, q * 2.2)) - sink * (1 - q) + up * q)];
  }));
  // Rows of tufts from the drawn upper edge to the lower one, the later rows under the earlier.
  const fit = onFace(S, F.marks);
  const fur = (drawnHalf, { rows, reach, seed, cols, shape = (k) => k, most = 2 }) => {
    const half = drawnHalf.map((r) => r.map((k) => fit(shape(k)))), rails = [...half, ...half.slice(0, -1).reverse().map(flip)], n = fine ? rows : 4;
    for (let i = n - 1; i >= 0; i -= 1) {
      const from = (i / n) * (1 - reach * 0.55);
      list.push(patch(S, { rails: row(rails, from, min(most, from + (fine ? reach : 0.46)), i ? 0.007 : 0.005, 0.003), puff: 0, tuck: 0.01, ridge: 0.008, clumps: 27, tail: 1, cut: 0.34, rag: i ? 0 : 0.03, apart: true, rim: 0, fine: 2.6, rootLong: 0.06, seed: seed + i }, fine ? { cols, segs: 5 } : { cols: Math.round(cols * 0.6), segs: 3 }));
    }
  };
  fur(B.jaw, { rows: 7, reach: 0.42, seed: 51, cols: 44 });
  // The moustache lies close to the lip, begins right under the nose and runs out beside the mouth: hanging lower it frowns.
  const lip = ([az, el, h]) => { const side = Math.abs(az), low = min(1, max(0, (h - 0.008) / 0.026)); return [az * 1.02, el + 0.0085 * side * side + 0.7 - low * (0.9 - 0.02 * side), h * 0.74]; };
  fur(B.lip, { rows: 5, reach: 0.6, seed: 71, cols: 34, shape: lip, most: 0.98 });
  return press(F, S, list, who, { kind: "beard", detail, look: { contrast: 0.9, root: 0.3, streak: 0.4, ...B.look }, round: 0.5 });
}

/** cover 0..1 of hair roots in the skin under drawn hair: soft at the hairline, so no bald gap shows. */
export function rootCover(S, drawn) {
  const line = drawn.root || drawn.ring?.root;
  if (!line) return () => 0;
  return (h) => {
    const [az, el] = angles(h);
    let i = 0;
    while (i < line.length - 2 && line[i + 1][0] < az) i += 1;
    const [p, q] = [line[i], line[i + 1]], low = p[1] + (q[1] - p[1]) * min(1, max(0, (az - p[0]) / (q[0] - p[0]))), k = min(1, max(0, (el - low + 3) / 9));
    return k * k * (3 - 2 * k);
  };
}

