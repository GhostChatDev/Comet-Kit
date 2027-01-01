// What a person paints on a figure by hand. Every form has a name that stays (`near leg/shoes/0`), and paint is kept with that
// name in the form's own standing shape. The brush lays it under the shadows and the ink line and bends it along in a move.
import { LAYER, box, cv } from "./brush.js";
import { three } from "./tones.js";
import { warp } from "./warp.js";

// Hands change their shape and hair is many locks: they take paint as one thing, in the units of the hand or the head.
const TOGETHER = ["head", "hair", "beard", "near hand", "far hand"];
export const together = (key) => TOGETHER.includes(key);

const whole = (p) => box(p).map(Math.round);
const shift = (line, [x, y]) => line.map((q) => [q[0] - x, q[1] - y]);

/** Everything `draw` paints belongs to one hand. place() tells where that hand has its middle. A hand on the hip has another
 *  shape than one that waves: if it is painted on, its size is measured first, and the paint goes from one shape to the other. */
export function asHand(ctx, name, draw) {
  const old = LAYER.hand, touch = LAYER.touch, hand = LAYER.hand = { name, off: [0, 0] };
  if (LAYER.piece === "hands" && touch?.hands) { const all = []; LAYER.touch = (p) => { all.push(...shift(p, hand.off)); return false; }; ctx.save(); ctx.globalAlpha = 0; draw(); ctx.restore(); LAYER.touch = touch; if (all.length) hand.box = whole(all); }
  draw(); LAYER.hand = old;
}

function nameOf(o) {
  if (LAYER.hand) return LAYER.hand.name;
  if (o.key === "hair" || o.key === "beard") return o.key;
  if ((LAYER.piece === "head" || LAYER.piece === "face") && o.key === "skin") return "head";
  const part = `${LAYER.piece}/${o.key || "other"}`, n = LAYER.count[part] = (LAYER.count[part] ?? -1) + 1;
  return `${part}/${n}`;
}
// From one box to another: for a person who got other clothes or another build after they were painted.
const fit = (a, b) => (x, y) => [b[0] + (x - a[0]) / Math.max(1, a[2] - a[0]) * (b[2] - b[0]), b[1] + (y - a[1]) / Math.max(1, a[3] - a[1]) * (b[3] - b[1])];

/** The colour a whole hand, head of hair, beard or head was filled with; the palette of that piece takes it. */
export const fillOf = (list, key) => list?.findLast((one) => one.on === key && one.fill)?.fill;

/** The hook of the brush: what was painted by hand on the form that is about to be painted. */
export function byHand(list) {
  if (!list?.length) return null;
  const on = new Map(), own = (t) => { let h = 7; for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h | 0; };      // a line keeps its look when others go
  for (const one of list) on.set(one.on, [...(on.get(one.on) || []), { ...one, seed: own(`${one.on} ${one.line}`) }]);
  const hook = (p, o) => {
    const key = nameOf(o), mine = on.get(key); if (!mine) return undefined;
    const one = together(key), off = (one && LAYER.hand?.off) || [0, 0], fill = one ? null : fillOf(mine, key), now = one ? null : whole(o.rest || p);
    return { tones: fill && three(fill), lines: mine.filter((m) => m.line).map((m) => { const go = one ? LAYER.hand?.box && fit(m.box, LAYER.hand.box) : fit(m.box, now), to = (x, y) => { const q = go ? go(x, y) : [x, y]; return [q[0] + off[0], q[1] + off[1]]; }; return { ...m, line: m.line.map((q) => to(...q)) }; }) };
  };
  hook.hands = list.some((one) => one.line && one.on.endsWith("hand")); return hook;
}

/** Every form of a standing figure, back to front, without painting: { key, line, m, off, base }; m = from the form's units to the board. */
export function formsOf(figure) {
  const all = [], c = cv(4, 4).getContext("2d"), before = LAYER.touch;
  LAYER.touch = (p, o, ctx) => { const m = ctx.getTransform(); all.push({ key: nameOf(o), piece: LAYER.piece, line: o.rest || p, m: [m.a, m.b, m.c, m.d, m.e, m.f], off: LAYER.hand?.off || [0, 0], base: o.base }); return false; };
  try { for (const piece of figure.pieces) { LAYER.piece = piece.name; LAYER.count = {}; c.save(); piece.draw(c); c.restore(); } } finally { LAYER.touch = before; }
  for (const key of ["near hand", "far hand"]) { const mine = all.filter((f) => f.key === key), size = whole(mine.filter((f) => f.piece === "hands").flatMap((f) => shift(f.line, f.off))); for (const f of mine) f.box = size; }
  return all;
}

export const toBoard = ({ m: [a, b, c, d, e, f] }, [x, y]) => [a * x + c * y + e, b * x + d * y + f];
const raw = ({ m: [a, b, c, d, e, f] }, [x, y]) => { const D = a * d - b * c, u = x - e, v = y - f; return [(d * u - c * v) / D, (a * v - b * u) / D]; };
/** A place of the board in the units that paint on this form is kept in. */
export const toForm = (form, at) => { const [x, y] = raw(form, at); return [x - form.off[0], y - form.off[1]]; };
function inside(line, [x, y]) { let on = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [a, b] = line[i], [c, d] = line[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; }

/** The form that lies on top at a place of the board; a finger may miss a thin one by a little. */
export function formAt(forms, [x, y], miss = 8) {
  for (const [dx, dy] of [[0, 0], [miss, 0], [-miss, 0], [0, miss], [0, -miss]]) { const f = forms.findLast((one) => inside(one.line, raw(one, [x + dx, y + dy]))); if (f) return f; }
  return null;
}

/** The colour that was put at a place of a form: the last line of the brush there, or the fill, or the form's own. */
export function colourAt(list, form, at) {
  const p = toForm(form, at), near = (one) => one.line?.some((q, i) => { const a = one.line[Math.max(0, i - 1)], dx = q[0] - a[0], dy = q[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]) < one.size / 2; });
  return list.findLast((one) => one.on === form.key && near(one))?.colour || fillOf(list, form.key) || form.base;
}

/** Paint for the recipe: a fill, or a line of the brush through points of the form. */
export const filled = (form, colour) => ({ on: form.key, fill: colour });
export const brushed = (form, colour, size, points) => ({ on: form.key, colour, size, box: form.box || whole(form.line), line: points.map((p) => p.map(Math.round)) });

/** The same paint on the other side: on the other arm, leg or hand, or across the middle of the form. null = it has no other side. */
export function otherSide(one, forms) {
  const key = one.on.replace(/^(near|far)/, (s) => (s === "near" ? "far" : "near")), from = forms.find((f) => f.key === one.on), to = forms.find((f) => f.key === key);
  if (key === one.on) { if (one.fill) return null; const sum = together(key) ? 0 : one.box[0] + one.box[2]; return { ...one, line: one.line.map(([x, y]) => [sum - x, y]) }; }
  if (!to) return null; if (one.fill) return { ...one, on: key };
  const go = together(key) ? fit(one.box, to.box) : (from.line.length === to.line.length && warp(from.line, to.line)) || fit(whole(from.line), whole(to.line));
  return { ...one, on: key, box: to.box || whole(to.line), line: one.line.map((p) => go(...p).map(Math.round)) };
}
