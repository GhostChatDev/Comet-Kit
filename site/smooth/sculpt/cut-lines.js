// The sewn lines of shirt, T-shirt, sweater, coat, dress and padded armour shirt, drawn with the
// same pen as the jacket's in wear-lines.js. Each gives { h: metres, tone } and sometimes a colour.
import { pen, line } from "./wear-lines.js";

const { abs, max, min, exp, hypot, floor, sin, cos, atan2, PI } = Math;
const mm = (v) => v / 1000, clamp = (v) => min(1, max(0, v));
const box = (x, y, w, h, r) => { const a = abs(x) - w + r, b = abs(y) - h + r; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; };

/** A round button with a sunk middle and four holes; true when the place lies on it. */
export function button(p, dx, dy, r, s) {
  const d = hypot(dx, dy) - r;
  if (d > mm(4) * s) return false;
  p.patch(d, 2);
  if (d < 0) {
    p.raise(-mm(0.7) * s * clamp((r * 0.68 - hypot(dx, dy)) / (0.15 * r)));
    if (hypot(abs(dx) - r * 0.24, abs(dy) - r * 0.24) < r * 0.13) { p.raise(-mm(0.6) * s); p.shade(0.45); }
  }
  return d < 0;
}

/** Ribs of knitted cloth: `across` in metres along the row, one rib each `wide`. */
const ribs = (p, across, wide, deep) => { const c = cos((across / wide) * 2 * PI); p.raise(deep * (c > 0 ? c ** 0.7 : -((-c) ** 1.4))); p.shade(1 + 0.13 * c); };
/** Knit: small slanted stitches standing in columns, like a row of plaits. */
function knit(p, across, y, s) {
  const wide = 0.0165 * s, tall = 0.0125 * s, u = across / wide - floor(across / wide) - 0.5, v = y / tall + abs(u) * 1.5, k = v - floor(v);
  const stitch = sin(k * PI) * (1 - (2 * abs(abs(u) - 0.25)) ** 2 * 2.2);
  p.raise(mm(1.3) * s * stitch); p.shade(0.86 + 0.2 * max(0, stitch));
}

const LEATHER = [70, 48, 32], BRASS = [178, 142, 78];

/** The belt in the hem's band: an edge stitch, a buckle, and holes beside it. */
function belt(p, x, y, z, m, out) {
  const { s, y: Y } = m, band = 0.041 * s, v = y - Y.hem - band / 2;
  if (abs(v) > band * 0.56) return;
  out.colour = LEATHER; out.cloth = "hide";
  p.stitch(abs(v) - band * 0.38, atan2(x, z) * 0.15 * s);
  if (z < 0) return;
  const frame = max(box(x, v, 0.026 * s, band * 0.6, mm(4) * s), -box(x, v, 0.018 * s, band * 0.38, mm(2) * s)), tongue = max(abs(v) - mm(1.8) * s, abs(x + 0.004 * s) - 0.02 * s);
  p.patch(min(frame, tongue), 3);
  if (min(frame, tongue) < 0) { out.colour = BRASS; out.cloth = "metal"; }
  for (let i = 1; i < 4; i += 1) if (hypot(x - (0.026 + 0.017 * i) * s, v) < mm(2) * s) { p.raise(-mm(1.2) * s); p.shade(0.4); }
}

/** Metres round the chest from its middle: even over the flat front and the round sides. */
const roundAt = (x, z, m) => { const a = m.w.chest * 1.05, b = (z > -0.008 ? m.w.front : m.w.back) * 1.05; return atan2(x / a, (z + 0.008) / b) * (a * 0.58 + b * 0.42); };
const throat = (m) => m.y.head - 0.7 * m.H;
const back = (p, x, y, m, wide) => { const { s, y: Y } = m, yoke = y - (Y.armpit + 0.42 * (Y.shoulder - Y.armpit)) - 0.012 * s * (abs(x) / wide) ** 2; p.seam(yoke, 0.8); p.stitch(yoke + mm(4) * s, x); };

const BODY = {
  shirt(p, x, y, z, m, out) {
    const { s, y: Y, w } = m;
    if (z < -0.008) { back(p, x, y, m, w.chest); return; }
    // The button strip, stitched on both sides, and a plain pocket.
    p.patch(abs(x) - 0.0155 * s, 1.1); p.stitch(abs(x) - 0.012 * s, y);
    const gap = 0.074 * s, k = Math.round((y - throat(m) + 0.03 * s) / gap), at = throat(m) - 0.03 * s + k * gap;
    if (k <= 0 && at > Y.hem + 0.05 * s && button(p, x, y - at, 0.0062 * s, s)) { out.colour = [206, 198, 180]; out.cloth = "boot"; }
    const pw = w.chest * 0.26, bag = max(box(x - w.chest * 0.55, y - Y.chest + 0.01 * s, pw, pw * 1.12, mm(4)), (abs(x - w.chest * 0.55) * 0.5 - (y - Y.chest + 0.01 * s) - pw * 1.22) * 0.9);
    p.patch(bag, 0.9); p.stitch(bag + mm(3.5) * s, x + y); p.stitch(y - Y.chest + 0.01 * s - pw * 0.78 + (bag > 0 ? 1 : 0), x);
  },
  tee(p, x, y, z, m) {
    const { s, y: Y } = m, up = y - Y.hem;
    p.stitch(up - mm(16) * s, x + z); p.stitch(up - mm(19) * s, x + z);
  },
  knit(p, x, y, z, m) {
    const { s, y: Y } = m, band = 0.041 * 1.3 * s, across = roundAt(x, z, m);
    if (y - Y.hem < band) { p.seam(y - Y.hem - band, 0.8); ribs(p, across, 0.0125 * s, mm(1.7) * s); } else knit(p, across, y, s);
  },
  coat(p, x, y, z, m, out) {
    const { s, w, y: Y } = m;
    if (z < -0.008) { back(p, x, y, m, w.chest); p.seam(y < Y.armpit ? x : 1, 0.8); return; }
    // Two rows of buttons; the front lies far over, and its edge runs out to the collar.
    const edge = 0.056 * s + 0.35 * max(0, y - Y.chest), lap = clamp(0.5 + (edge - x) / mm(1.8 * s));
    p.raise(mm(2) * s * lap * clamp((x + 0.02 * s) / (0.03 * s)));
    p.shade(1 - 0.36 * exp(-(((x - edge - mm(1) * s) / (mm(1.5) * s)) ** 2))); p.stitch(x - edge + mm(5) * s, y);
    const gap = 0.088 * s, k = Math.round((y - Y.waist - 0.03 * s) / gap), at = Y.waist + 0.03 * s + k * gap;
    if (k >= 0 && k < 3 && button(p, abs(x) - 0.036 * s, y - at, 0.0098 * s, s)) { out.colour = BRASS.map((v) => v * 0.8); out.cloth = "metal"; }
    // The turned lapels: two pointed flaps from the top button to the collar, with a notch.
    const X = abs(x), foot = Y.chest - 0.035 * s, up = (y - foot) / (throat(m) - foot);
    if (up > -0.1) {
      const outer = up < 0.62 ? 0.016 + 0.125 * up : 0.0935 - 0.05 * (up - 0.62), notch = max(0, 0.02 - abs(up - 0.66) * 0.28);
      const flap = max(X - (outer - notch) * s, (0.004 + 0.02 * up) * s - X, -up * 0.1 * s);
      p.patch(flap, 2.6); p.stitch(flap + mm(4.5) * s, y);
    }
  },
  dress(p, x, y, z, m) {
    const { s, w } = m, half = (z > -0.008 ? w.chest * 0.5 : w.chest * 0.42) * (1 + 0.35 * clamp((y - m.y.waist) / (m.y.armpit - m.y.waist)));
    // Two long seams that shape it, and a row of small buttons at the back or a gathered middle.
    p.seam(abs(x) - half, 0.8); p.stitch(abs(x) - half - mm(3.5) * s, y);
    if (z > -0.008) for (const k of [-1, 1]) p.stitch(x - k * mm(9) * s, y);
    else p.seam(x, 0.9);
  },
  quilt(p, x, y, z, m) {
    const { s } = m, across = roundAt(x, z, m), size = 0.034 * s;
    for (const v of [(across + y) / size, (across - y) / size]) { const k = abs(v - Math.round(v)); p.raise(-mm(1.9) * s * exp(-((k / 0.13) ** 2))); p.shade(1 - 0.3 * exp(-((k / 0.07) ** 2))); }
  },
};

/** Lines of the body of a top. */
export function topLines(cut, x, y, z, m) {
  const p = pen(m.s), out = {};
  BODY[cut.lines](p, x, y, z, m, out);
  if (cut.hem === "belt") belt(p, x, y, z, m, out);
  return { ...p.done(), ...out };
}

/** Lines of a sleeve: `a` metres down the arm, place = { t, th }, r its radius. */
export function armLines(cut, { t, th }, a, r, m, len) {
  const { s } = m, p = pen(s), out = {}, low = (cut.sleeve - t) * (cut.sleeve > 1 ? len.fore : len.upper), cuff = low - (cut.sleeve > 1.6 ? 0.215 * len.fore : 0);
  let inside = th - 2.5; if (inside < -PI) inside += 2 * PI;
  if (cut.lines === "knit") { if (cuff < 0) { p.seam(cuff, 0.8); ribs(p, th * r, 0.0115 * s, mm(1.6) * s); } else knit(p, th * r, a, s); return p.done(); }
  if (cut.lines === "quilt") { for (const v of [(th * r + a) / (0.03 * s), (th * r - a) / (0.03 * s)]) { const k = abs(v - Math.round(v)); p.raise(-mm(1.6) * s * exp(-((k / 0.13) ** 2))); p.shade(1 - 0.28 * exp(-((k / 0.07) ** 2))); } return p.done(); }
  p.seam(inside * r, 0.75);
  if (cut.sleeve < 1.6) { p.stitch(low - mm(14) * s, th * r); p.stitch(low - mm(17) * s, th * r); return p.done(); }
  p.seam(cuff, 0.9); p.stitch(cuff + mm(4) * s, th * r); p.stitch(low - mm(4) * s, th * r);
  if (cut.lines !== "dress" && button(p, (inside - 0.32) * r, cuff + 0.1 * len.fore, (cut.lines === "coat" ? 0.0075 : 0.0055) * s, s)) { out.colour = cut.lines === "coat" ? BRASS.map((v) => v * 0.8) : [206, 198, 180]; out.cloth = cut.lines === "coat" ? "metal" : "boot"; }
  return { ...p.done(), ...out };
}

/** Under a skirt and as leggings: one seam, nothing else. */
export function plainLeg({ th }, r, m) { const p = pen(m.s); p.seam((abs(th) - PI / 2) * r, th > 0 ? 0 : 0.5); return p.done(); }
