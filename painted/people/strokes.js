// What every painted person shares: locks of hair, limbs with one bend, fingers, soft spots of colour.
import { shape, ribbon, lockW, open, paint, fold, ink, LAYER } from "./brush.js";

// strokes that run along a line of points
export const along = (pts) => { const s = open(pts, 8); return (x, y) => {
  let b = 0, d = 1e9;
  s.forEach((q, i) => { const e = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (e < d) { d = e; b = i; } });
  const a = s[Math.max(0, b - 1)], z = s[Math.min(s.length - 1, b + 1)];
  return Math.atan2(z[1] - a[1], z[0] - a[0]);
}; };

// One lock with a tip. `pal` = { C, P }, the colours of the person.
export function lock(ctx, pal, pts, w, { shine = [.2, .48], n = 3, line = 2.8, key = "hair", glint = "#ffd59a" } = {}) {
  paint(ctx, ribbon(pts, lockW(w)), pal.P(key, { dir: along(pts), len: 30, wid: 2.6, den: 1.6, sh: [w * .35, -w * .2], lt: [-w * .16, w * .14], ink: line, more: (c) => {
    for (let i = 0; i < n; i++) { const off = (i - 1) * w * .42; fold(c, pts.map(([x, y], j) => [x + off * (1 - j / pts.length) * .8, y + off * .25]), 1.7, pal.C[key][1], .7); }
    const s = open(pts.map(([x, y]) => [x + w * .24, y - w * .14]), 14);
    ink(c, s.slice(Math.floor(s.length * shine[0]), Math.floor(s.length * shine[1])), w * .3, glint, { raw: true, a: .8, taper: .8 });
  } }));
}

export const glow = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
export const oval = (c, x, y, a, b, col, turn = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 7); c.fill(); };

export const finger = (ctx, pal, pts, w) => paint(ctx, ribbon(pts, (t) => w * (1 - .18 * t) * Math.sqrt(Math.min(1, .3 + t / .12, .12 + (1 - t) / .12)), 16), pal.P("skin", { len: 12, wid: 3, sh: [3, -6], lt: [-2, 3], ink: 3 }));

// Draw something made round (ox, oy) at (x, y), turned and scaled.
export const place = (ctx, x, y, turn, k, ox, oy, draw) => { ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(k, Math.abs(k)); ctx.translate(-ox, -oy); if (LAYER.hand) LAYER.hand.off = [ox, oy]; draw(ctx); ctx.restore(); };

export const mid = (a, b, t = .5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// An arm or a leg from a over the joint b to c as one closed form. w = half widths [at a, middle, at b, middle, at c].
// The inner side of the bend is one point, so the line never runs through itself.
// `side` (1 or -1) says which side is the outer one where the three points lie in a line and the bend cannot tell.
export function limb(a, b, c, w, side) {
  const dir = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  const u = dir(a, b), v = dir(b, c), turn = u[0] * v[1] - u[1] * v[0], s = side || (turn > 0 ? 1 : -1);    // s: the outer side
  const n = [u[1] * s, -u[0] * s], m = [v[1] * s, -v[0] * s], h = dir([0, 0], [n[0] + m[0], n[1] + m[1]]), half = Math.max(.45, Math.sqrt((1 + u[0] * v[0] + u[1] * v[1]) / 2));
  const off = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
  const la = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, near = w[2] * Math.sqrt(1 - half * half) / half + 8;      // how far the bend eats into both sides
  const up = mid(a, b), low = mid(b, c, .4), upIn = mid(a, b, Math.min(.5, Math.max(.12, 1 - near / la))), lowIn = mid(b, c, Math.max(.4, Math.min(.85, near / lc))), start = off(a, u, -w[0] * .5), stop = off(c, v, w[4] * .25);
  const form = shape([start, off(a, n, w[0]), off(up, n, w[1]), off(b, h, w[2] * 1.04), off(low, m, w[3]), off(c, m, w[4]), stop,
    off(c, m, -w[4]), off(lowIn, m, -w[3] * .92), [...off(b, h, -w[2] / half * .94), "c"], off(upIn, n, -w[1]), off(a, n, -w[0])]);
  form.side = s; return form;
}

// Paints a form that follows the joints: `form(J)` gives its line; the strokes come from the standing body and go along.
// An arm bent the other way than it stands has its corner on the other side: its points are counted so that left stays left.
export const draw = (ctx, b, form, o) => {
  const now = form(b.J); if (b.J === b.J0) return paint(ctx, now, o);
  const rest = form(b.J0), n = now.length; return paint(ctx, now.side && now.side !== rest.side ? now.map((_, i) => now[(n * 1.5 - i) % n]) : now, { ...o, rest });
};
