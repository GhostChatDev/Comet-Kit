// Hats: a drawn profile turned round the head, wide enough for the head's own shape. Hair above the
// band lies inside the hat and is left out.
import { shell } from "./shell.js";
import { pen } from "./wear-lines.js";

const { sin, cos, PI, max, min, abs, exp, floor, hypot } = Math;
const soft = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The profiles, drawn from the crown to the edge as [times the head's width, further out, height over the band]; in heads.
const HATS = {
  beanie: { band: 0.1, tilt: 0.05, cut: -0.1, cloth: "wool", draw: [[0, 0, 0.48], [0.4, 0, 0.465], [0.74, 0.005, 0.37], [0.95, 0.02, 0.22], [1, 0.035, 0.1], [1, 0.045, 0.045], [1, 0.07, 0.04], [1, 0.078, -0.03], [1, 0.07, -0.1], [1, 0.045, -0.115]] },
  cap: { band: 0.14, tilt: 0.05, cloth: "twill", draw: [[0, 0, 0.44], [0.4, 0, 0.425], [0.75, 0.01, 0.33], [0.95, 0.025, 0.19], [1, 0.035, 0.08], [1, 0.035, 0], [1, 0.032, -0.02]] },
  widehat: { band: 0.16, tilt: 0.05, cut: -0.06, cloth: "straw", ribbon: 0.1, draw: [[0, 0, 0.435], [0.35, 0, 0.44], [0.62, 0, 0.465], [0.82, 0, 0.43], [0.94, 0.01, 0.27], [1, 0.03, 0.09], [1, 0.035, 0.01], [1, 0.07, -0.015], [1, 0.2, -0.02], [1, 0.36, 0], [1, 0.47, 0.035], [1, 0.49, 0.05]], sway: 0.05 },
  tophat: { band: 0.17, tilt: 0.05, cut: -0.05, cloth: "felt", ribbon: 0.11, draw: [[0, 0, 0.66], [0.6, 0, 0.665], [0.95, 0.03, 0.665], [1, 0.045, 0.65], [0.98, 0.03, 0.5], [0.95, 0.02, 0.3], [1, 0.03, 0.08], [1, 0.035, 0.01], [1, 0.06, -0.012], [1, 0.14, 0], [1, 0.2, 0.035], [1, 0.215, 0.055]], sway: -0.03 },
  witchhat: { band: 0.16, tilt: 0.05, cut: -0.05, cloth: "felt", ribbon: 0.11, draw: [[0, 0, 1.12], [0.09, 0, 1.06], [0.24, 0, 0.84], [0.44, 0, 0.58], [0.68, 0.01, 0.34], [0.92, 0.02, 0.13], [1, 0.035, 0.02], [1, 0.07, -0.015], [1, 0.2, -0.035], [1, 0.36, -0.045], [1, 0.48, -0.03], [1, 0.5, -0.02]], sway: 0.045, bend: 0.3 },
  crown: { band: 0.2, tilt: 0.02, cloth: "metal", points: 8, draw: [[1.06, 0.075, 0.2], [1.04, 0.065, 0.12], [1.01, 0.055, 0.05], [1, 0.055, 0.02], [1, 0.062, 0.01], [1, 0.062, -0.02], [1, 0.052, -0.03]] },
  helmet: { band: 0.1, tilt: 0.06, cloth: "metal", draw: [[0, 0, 0.5], [0.4, 0, 0.48], [0.76, 0.01, 0.375], [0.97, 0.025, 0.2], [1.01, 0.045, 0.06], [1.01, 0.05, -0.04], [1.01, 0.055, -0.14], [1.0, 0.06, -0.24]], low: true },
};
export const COLOUR = { beanie: [128, 34, 42], cap: [66, 90, 134], widehat: [186, 156, 104], tophat: [44, 44, 48], witchhat: [62, 50, 86], crown: [196, 156, 76], helmet: [150, 152, 158] };

/** Through the drawn points as one soft line: the curve of Catmull and Rom. */
const curve = (list) => (t) => {
  const x = min(0.99999, max(0, t)) * (list.length - 1), i = floor(x), k = x - i, at = (q) => list[min(list.length - 1, max(0, q))];
  return [0, 1, 2].map((c) => { const [a, b, d, e] = [at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c]]; return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))); });
};

/** The head's own outline at the band, from the formula: how far it is out in each direction. */
function bandOf(field, h) {
  const { centre: c, H } = field, reach = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * 2 * PI; let far = 0;
    for (const y of [h - 0.05, h, h + 0.06]) { let lo = 0, hi = 0.9 * H; for (let k = 0; k < 16; k += 1) { const q = (lo + hi) / 2; if (field.head(c[0] + sin(a) * q, c[1] + y * H, c[2] + cos(a) * q) < 0) lo = q; else hi = q; } far = max(far, lo / H); }
    return far;
  });
  // Made even all round, so ears and brows leave no dents in a hat.
  const even = reach.map((_, i) => { let s = 0; for (let k = -5; k <= 5; k += 1) s += reach[(i + k + 48) % 48] / 11; return max(s, 0.36); });
  return (a) => { const x = (((a / (2 * PI)) % 1) + 1) % 1 * 48, i = floor(x) % 48, k = x - floor(x); return even[i] * (1 - k) + even[(i + 1) % 48] * k; };
}

/** Is this place above the hat's band? Such hair lies inside the hat. */
export function insideHat(field, hat) {
  const k = HATS[hat], { centre: c, H } = field;
  if (!k || hat === "crown") return () => false;
  return (x, y, z) => (y - c[1]) / H > k.band + k.tilt * min(1, (z - c[2]) / (0.4 * H)) + (k.low && z < c[2] + 0.2 * H ? -0.16 : k.cut || 0);
}

export function hatOf(person, look, finish, { size, fine, light }) {
  const { field: F, measure: m } = person, { s } = m, hat = m.cut.hat, k = HATS[hat], { centre: c, H } = F, line = curve(k.draw), band = bandOf(F, k.band), bones = () => [["head", 1]];
  const room = hat === "crown" ? 0.05 : 0.045, own = look.hatColour || COLOUR[hat], out = [];
  const at = (u, v) => {
    const th = 2 * PI * u, front = cos(th), [wide, more, high] = line(v), b = band(th) + room, edge = max(0, more - 0.05);
    let y = k.band + k.tilt * front + high, r = b * wide + more;
    y += (k.sway || 0) * -cos(2 * th) * (edge / 0.4) - (k.sway ? 0.02 * edge * sin(3 * th + 1) : 0);
    // The helmet is cut out over the face and goes low over ears and neck; the crown has points.
    if (k.low) { const face = soft(0.42, 0.62, front), low = soft(0.5, 1, v); y += low * face * 0.29 - low * 0.05 * soft(-0.2, -0.9, front); r += low * 0.05 * soft(-0.3, -1, front); }
    if (k.points) { const q = abs(((u * k.points) % 1) - 0.5) * 2; y += 0.15 * q ** 1.4 * (1 - soft(0, 0.55, v)); }
    let x = sin(th) * r, z = front * r;
    // The tip of a witch's hat has fallen over, with creases where it bends.
    if (k.bend) { const up = max(0, high - 0.3); x += k.bend * 0.6 * up ** 1.6; z -= k.bend * up ** 1.4; y -= 0.16 * up ** 2; const crease = 0.022 * sin(high * 26 + th) * soft(0.3, 0.6, high) * soft(1.1, 0.8, high); x += sin(th) * crease; z += front * crease; }
    return [c[0] + x * H, c[1] + y * H, c[2] + z * H];
  };
  const around = 2 * PI * 0.45 * H, ribbon = (look.ribbon || own.map((v) => v * 0.42));
  const paint = (p, u, v) => {
    const pn = pen(s), [wide, more, high] = line(v), across = u * around; let colour = own, stuff = k.cloth, worn = 0;
    if (hat === "beanie") {
      const n = 46, a = cos(u * n * 2 * PI), rolled = v > 0.6;
      pn.raise((rolled ? 0.0017 : 0.0011) * s * (a > 0 ? a : -(a * a)) * min(1, wide * 1.6)); pn.shade(1 + 0.12 * a);
      if (rolled) pn.shade(1.05); else pn.shade(1 - 0.35 * soft(0.5, 0.6, v));
    } else if (hat === "cap") {
      const g = (u * 6 + 0.5) % 1, d = (min(g, 1 - g) / 6) * around * max(0.15, wide); pn.seam(d, 0.9); pn.stitch(d - 0.004 * s, v * 0.3); pn.stitch((1 - v) * 0.2 * H - 0.006 * s, across);
      pn.patch(wide * 0.42 * H - 0.008 * s, 2.4);
    } else if (k.cloth === "straw") {
      // Plaited straw, sewn in rounds.
      const row = (wide * 0.42 + more) * 34 + high * 26, a = across * 210 / s; pn.raise(0.0008 * s * (sin(row * 2 * PI) * 0.6 + sin(a + floor(row) * PI) * 0.7)); pn.shade(1 + 0.1 * sin(row * 2 * PI) + 0.08 * sin(a + floor(row) * PI));
    } else if (hat === "helmet") {
      // A ridge over the top, a riveted rim, and a plate laid over the brow.
      const side = abs(sin(2 * PI * u)) * wide * 0.42 * H, rim = (1 - v) * 0.4 * H; pn.patch(side - 0.012 * s, 2.6); pn.patch(rim - 0.022 * s, 2.2);
      const g = (u * 26) % 1; pn.patch(hypot((g - 0.5) * around / 26, rim - 0.011 * s) - 0.0032 * s, 2); if (rim < 0.024 * s) worn = 0.25;
    } else if (hat === "crown") {
      pn.patch(abs(v - 0.72) * 0.25 * H - 0.012 * s, 1.6);
      const g = (u * k.points + 0.5) % 1, d = hypot((g - 0.5) * around / k.points, (v - 0.42) * 0.25 * H) - 0.0085 * s; pn.patch(d, 3.2); if (d < 0) colour = floor(u * k.points + 0.5) % 2 ? [122, 28, 40] : [34, 72, 112];
    } else { const e = (1 - v) * 0.5 * H; pn.stitch(e - 0.006 * s, across); }
    if (k.ribbon && more < 0.045 && high < k.ribbon && high > -0.01) { colour = ribbon; stuff = "linen"; pn.raise(0.0016 * s * soft(0, 0.012, k.ribbon - high)); }
    return finish(p[0], p[1], p[2], colour, stuff, pn.done(), { worn });
  };
  const shade = (u, v) => { const [, more, high] = line(v); return k.cloth === "metal" ? 1 : 1 - 0.34 * exp(-((more - 0.05) ** 2) / 0.0012) * (abs(high) < 0.08 ? 1 : 0); };
  out.push(shell({ name: "hat", at, paint, shade, bones, around: fine ? 60 : 36, rows: fine ? 32 : 20, light, thick: (hat === "crown" ? 0.012 : 0.014) * H, size, metal: k.cloth === "metal" }));
  if (hat === "cap") {
    // The peak: out over the brow, bent down at its sides.
    const peak = (u, v) => { const a = (u - 0.5) * 1.7, e = abs(a / 0.85), b = band(a) + room + 0.012, long = (0.31 * max(0, 1 - e ** 2.6) ** 0.5 + 0.012) * v; return [c[0] + sin(a) * (b + long * 0.35) * H, c[1] + (k.band + k.tilt * cos(a) - 0.004 - 0.07 * v * v - 0.075 * e * e * v) * H, c[2] + (cos(a) * b + long) * H]; };
    out.push(shell({ name: "peak", at: peak, closed: false, bones, around: 18, rows: 6, light, thick: 0.014 * H, size: size && size / 2, paint: (p, u, v) => { const pn = pen(s); for (let i = 1; i < 5; i += 1) pn.stitch((v - 0.2 * i) * 0.3 * H, u * 0.3); return finish(...p, own, k.cloth, pn.done()); } }));
  }
  return out;
}
