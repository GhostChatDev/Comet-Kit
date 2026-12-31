// What is sewn, riveted and painted on each kind of shoe: { h, tone, colour?, cloth } at a place of it. Read by the bake.
import { pen } from "./wear-lines.js";
import { smooth } from "./body-loft.js";

const { abs, max, min, floor, sin, cos, exp, hypot } = Math, mm = (v) => v / 1000;
const RUBBER = [206, 200, 188], IRON = [134, 134, 138], SOCK = [142, 136, 124];

/** The colours of a shoe from the person's look. */
const dye = (look) => ({ own: look.boots || [118, 88, 62], sole: look.soles || [86, 78, 66], sock: look.socks || SOCK, metal: look.metal || IRON });

/** Row i of the lacing as a height over the ground, in shares of the person's size, and how far to the side its holes lie. */
export const LACING = { boots: [0.062, 0.018, 0.5], sneakers: [0.052, 0.0105, 0.44], shoes: [0.052, 0.0105, 0.36] };

export function shoeLines(form, m, look) {
  const { kind, L, W, K } = form, { s } = m, c = dye(look), knots = LACING[kind];
  return (x, y, z, chart) => {
    const p = pen(s), u = z / L, side = x / W, w = form.welt(u), out = { colour: c.own, cloth: "boot" };
    const done = () => ({ ...p.done(), ...out });
    if (chart === "lace") { out.colour = kind === "sneakers" ? RUBBER : c.own.map((v) => v * 0.5); out.cloth = "denim"; return done(); }
    if (y < w - mm(0.5) * s) {
      out.colour = kind === "sneakers" ? RUBBER : kind === "plated" ? c.sole.map((v) => v * 0.7) : c.sole; out.cloth = "sole";
      const low = form.under(u), up = y - low;
      if (up < mm(1.5) * s && kind !== "shoes") { const k = z / (0.017 * s) - floor(z / (0.017 * s)), cut = min(1, max(0, (0.2 - abs(k - 0.5)) * 12)); p.raise(-mm(2.4) * s * cut); p.shade(1 - 0.4 * cut); }
      // Boots: a sewn welt over cut treads. Sneakers: a line round the rubber. Others: stacked leather in the heel.
      if (kind === "boots") { p.seam(y - w + mm(7) * s, 0.7); const k = (z + x * 0.5) / (0.02 * s) - floor((z + x * 0.5) / (0.02 * s)); if (up < 0.011 * s && u > 0.4) { const cut = min(1, max(0, (0.16 - abs(k - 0.5)) * 14)); p.raise(-mm(2.6) * s * cut); p.shade(1 - 0.5 * cut); } }
      else if (kind === "sneakers") { p.seam(y - w + mm(9) * s, 0.5); if (abs(y - w + mm(14) * s) < mm(1.6) * s) out.colour = c.own; }
      else if (u < 0.3) for (let i = 1; i < 5; i += 1) p.seam(up - i * 0.0062 * s, 0.35);
      return done();
    }
    if (form.low && y > form.rim(z) - mm(0.4) * s) { const rib = 0.5 + 0.5 * sin(Math.atan2(x, z - 0.2 * L) * 46); p.raise(mm(0.7) * s * rib); p.shade(0.86 + 0.14 * rib); out.colour = c.sock; out.cloth = "wool"; return done(); }
    p.seam(y - w - mm(1) * s, 0.7);
    if (kind === "plated") {
      // Bands of metal over the foot, each a little under the one behind it, with a rivet at both sides.
      const t = (u + 0.55 * max(0, (y / s - 0.06)) * (u < 0.5 ? -1 : 0)) * 8.2, k = t - floor(t), edge = min(k, 1 - k) * L / 8.2;
      out.colour = c.metal; out.cloth = "metal"; p.raise(mm(2.2) * s * (1 - k)); p.seam(edge, 0.8);
      const far = hypot((k - 0.5) * L / 8.2, abs(x) - 0.62 * W); if (far < mm(3.4) * s && y > w + 0.012 * s) { p.raise(mm(1.6) * s * (1 - (far / (mm(3.4) * s)) ** 2)); p.shade(1.12); }
      return done();
    }
    if (kind === "boots") p.stitch(y - w - mm(4.5) * s, z + x);
    // Leather bends where the toes do: soft waves across the ball.
    const bend = exp(-(((u - 0.6) / 0.07) ** 2)) * smooth(0.3, 0.7, (y - w) / (0.04 * s)); p.raise(mm(1.1) * s * bend * sin(u * 190 + side * 1.4 + 2 * sin(side * 3)));
    // The toe piece.
    const toe = (u - (kind === "shoes" ? 0.77 : 0.74) + (kind === "sneakers" ? -0.05 : 0.04) * side * side) * L;
    if (kind !== "tall") {
      if (kind === "sneakers") { if (toe > 0) { out.colour = RUBBER; out.cloth = "sole"; } p.patch(-toe, 1); } else { p.patch(-toe, 0.8); p.stitch(toe - mm(2.6) * s, x); if (kind === "shoes") p.stitch(toe - mm(5.6) * s, x); }
    }
    // The heel piece and the side seam.
    const back = (u - 0.2 - 0.05 * sin(min(1, max(0, (y / s - 0.03) / 0.06)) * 3)) * L;
    p.patch(back, 0.9); p.stitch(back + mm(3) * s, y);
    if (form.low) { const rim = form.rim(z) - y; p.seam(rim - 0.013 * s, 0.6); if (rim < 0.013 * s) p.raise(mm(1.6) * s * sin((max(0, rim) / (0.013 * s)) * 3.1)); }
    if (kind === "tall") { const strap = abs(y - 0.082 * s - 0.1 * (z - 0.25 * L)) - 0.0085 * s; if (u > 0.05) { p.patch(strap, 1.6); p.stitch(strap + mm(2.4) * s, z + x); } }
    if (knots) {
      // The tongue lies deeper between two edges that the holes are punched in.
      const [first, step, wide] = knots, over = (y / s - first) / step, half = W * wide * (0.82 + 0.05 * max(0, min(5, over))), front = z - 0.2 * L > 0, rows = K.laces, inside = max(abs(x) - half * 0.62, front ? (first - 0.6 * step) * s - y : 9);
      if (front) {
        p.seam(inside, 0.9);
        if (inside < 0) { p.raise(-mm(1.6) * s * min(1, -inside / mm(2))); p.shade(0.8); }
        else p.stitch(inside - mm(2.4) * s, y);
        const near = Math.round(over); if (near >= 0 && near < rows) { const far = hypot(abs(x) - half, (over - near) * step * s * (kind === "boots" ? 1 : 1.7)); if (far < mm(3.6) * s) { const ring = far > mm(1.9) * s; p.raise(ring ? mm(0.9) * s : -mm(1) * s); if (ring) { out.colour = [150, 132, 98]; out.cloth = "metal"; } else p.shade(0.35); } }
      }
    }
    return done();
  };
}

/** Real laces: cords crossing from hole to hole and a bow, each [[x, y, z], ...] with how thick it is. `on` finds the shoe's surface before the foot. */
export function laces(form, m, on) {
  const knots = LACING[form.kind], out = []; if (!knots) return out;
  const { s } = m, [first, step, wide] = knots, n = form.K.laces, at = (i) => (first + step * i) * s, half = (i) => form.W * wide * (0.82 + 0.05 * i), thick = (form.kind === "shoes" ? 0.0017 : 0.0024) * s;
  for (let i = 0; i < n; i += 1) for (const side of i === n - 1 ? [1] : [1, -1]) {
    const line = [];
    for (let k = 0; k <= 4; k += 1) { const t = k / 4, a = half(i) + (half(i + 1) - half(i)) * t, h = i === n - 1 ? at(i) : at(i) + (at(i + 1) - at(i)) * t; line.push(on(side * a * (1 - 2 * t), h, thick * (k === 0 || k === 4 ? -0.4 : 0.9 + (side > 0 ? 0.9 * sin(t * 3.14) : 0)))); }
    out.push({ line, thick });
  }
  const top = at(n - 1) + 0.003 * s, knot = on(0, top, thick * 2.4), big = 0.021 * s;
  for (const side of [1, -1]) {
    // A loop that falls to the side, and a loose end below it.
    out.push({ line: Array.from({ length: 8 }, (_, k) => { const a = (k / 7) * 2 * Math.PI, r = sin(a / 2) * big; return [knot[0] + side * r * 1.05, knot[1] - 0.45 * r - 0.0065 * s * sin(a), knot[2] + 0.35 * r + thick * sin(a / 2) * 1.5]; }), thick });
    out.push({ line: Array.from({ length: 5 }, (_, k) => { const t = k / 4, q = on(side * 0.017 * s * t, top - 0.016 * s * t, thick * (2.4 - t)); return q; }), thick });
  }
  out.push({ line: [[knot[0] - thick * 1.6, knot[1], knot[2]], [knot[0], knot[1] - thick * 0.4, knot[2] + thick * 0.8], [knot[0] + thick * 1.6, knot[1], knot[2]]], thick: thick * 1.5 });
  return out;
}
