// A cape: a short collar piece that lies on the shoulders all round, and the long cloth down the back.
import { shell, share } from "./shell.js";
import { shoulders } from "./cloth-collar.js";
import { hang, behind } from "./shell-skirt.js";
import { pen } from "./wear-lines.js";
import { foldsOf } from "./folds.js";

const { sin, cos, PI, max, min, abs, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// The long folds, drawn by hand: [place across, -1 to 1; where it starts; how deep].
const FOLDS = [[-0.95, 0.1, 0.6], [-0.7, 0.02, 1], [-0.44, 0.2, 0.75], [-0.2, 0.05, 1], [0.04, 0.24, 0.6], [0.26, 0.04, 1.05], [0.52, 0.18, 0.7], [0.74, 0.03, 1], [0.96, 0.12, 0.6]];

/** The forms of collar piece and long cloth. `plain` leaves the folds out, `open` is the wider cloth that Blender lets fall. */
export function capeForm(person, { plain = false, open = 0 } = {}) {
  const { field, measure: m } = person, { s, y, w } = m, N = shoulders(field, m), low = m.cut.back === "shortcape" ? mix(y.crotch, y.hip, 0.4) : mix(y.ankle, y.knee, 0.42);
  // The place on the shoulders at each angle round the neck: read once, then taken from the table.
  const table = (rows, make) => { const list = Array.from({ length: rows * 61 }, (_, i) => make((i % 61) * 6, floor(i / 61) / (rows - 1))); return (deg, v) => { const x = (((deg % 360) + 360) % 360) / 6, r = min(rows - 1.0001, max(0, v * (rows - 1))), i = floor(x), j = floor(r), a = x - i, b = r - j, q = (jj, ii) => list[jj * 61 + ii]; return [0, 1, 2].map((k) => mix(mix(q(j, i)[k], q(j, i + 1)[k], a), mix(q(j + 1, i)[k], q(j + 1, i + 1)[k], a), b)); }; };
  const floor = Math.floor, tops = Array.from({ length: 61 }, (_, i) => N.solve(i * 6, (p) => p[1] > N.neckY(i * 6) - 0.004)), RAD = PI / 180;
  // How far down it goes: over the shoulder's round, a little deeper at the front and behind.
  const ends = tops.map((_, i) => 6 + 9 * sin(i * 6 * RAD) ** 2 + 4 * cos(i * 12 * RAD));
  const over = m.cut.torso?.plates ? 0.017 : 0; // plates lie between
  const lies = table(10, (deg, v) => { const i = deg / 6, p = N.hit(deg, mix(tops[i], ends[i], v)); return N.lift(p, (0.009 + over + (0.008 + 0.016 * soft(0.1, -0.7, cos(deg * RAD))) * v) * s); });
  const collar = (u, v) => { const deg = u * 360, p = lies(deg, v), wave = 0.0045 * s * v * sin(deg * RAD * 9 + 0.6 * sin(deg * RAD * 2)); return [p[0] * (1 + wave * 4), p[1] - wave * 0.4, (p[2] - N.z0) * (1 + wave * 4) + N.z0]; };
  const real = plain ? null : foldsOf("cape"), top = y.shoulder, back = max(w.back * 1.5, 0.15 * s) + over * s, wide = w.shoulder * 1.12;
  const push = max(0, behind(m) + 0.03 * s - back * 1.55);
  const fold = (x, v) => { let r = 0; for (const [at, from, deep] of FOLDS) { const d = abs(x - at - 0.05 * sin(at * 9) * v) / 0.125; r += deep * soft(from, 0.9, v) * (exp(-d * d) - 0.45 * exp(-((d - 1.4) ** 2) * 3)); } return r; };
  const drape = (u, v) => {
    const x = u * 2 - 1, deg = 180 - x * 68, q = lies(deg, 0.42), fall = soft(0, 0.17, v), h = mix(q[1], low, v) + 0.012 * s * v * sin(x * 5 + 0.7);
    // Off the shoulder blades it falls straight, wider and further back the lower it is.
    const X = x * wide * (0.86 + 0.48 * v), Z = -back * (1 + 0.55 * v) - push * soft(0.02, 0.8, v) + 0.055 * s * x * x * (1 - 0.3 * v) - 0.01;
    return [mix(q[0], X * (1 + open * v), fall), h, mix(q[2] - 0.004 * s, Z * (1 + open * 0.7 * v), fall) - (plain || real ? 0 : fold(x, v) * 0.03 * s * (0.35 + 0.65 * v)) - (real ? (real.cape(v, u * 2 * PI * 0.999) + 0.1) * s * soft(0.04, 0.2, v) : 0) /* its folds go inward: the whole cloth stands that much further out */];
  };
  const depth = (u, v) => (real ? (real.cape(v, u * 2 * PI * 0.999) - (real.cape(v, max(0, u - 0.03) * 2 * PI * 0.999) + real.cape(v, min(1, u + 0.03) * 2 * PI * 0.999)) / 2) * 14 : fold(u * 2 - 1, v));
  return { collar, drape, depth, wide, long: top - low };
}

export function capeOf(person, look, finish, { size, fine, light }) {
  const { collar, drape, depth, wide, long } = capeForm(person), m = person.measure, { s, y, w } = m, own = look.cape || [122, 38, 42];
  const border = (pn, d, along) => { pn.patch(d - 0.016 * s, 1.1); pn.stitch(d - 0.0035 * s, along); return d < 0.016 * s; }, trim = look.trim || [184, 148, 82];
  const parts = [shell({
    name: "capelet", at: collar, around: fine ? 72 : 40, rows: fine ? 14 : 8, light, thick: 0.004 * s, size,
    shade: (u, v) => 1 - 0.2 * max(0, -sin(u * 18 * PI)) * v,
    paint: (p, u, v) => {
      const pn = pen(s), edge = border(pn, (1 - v) * 0.13 * s, u * 1.2); let colour = edge ? trim : own, stuff = edge ? "linen" : "felt";
      // A round clasp holds it at the throat.
      const d = Math.hypot(p[0], (v - 0.34) * 0.13 * s) - 0.017 * s; if (p[2] > 0) { pn.patch(d, 3.4); pn.patch(d + 0.006 * s, 1.2); pn.seam(d > 0.004 * s ? p[0] : 1, 0.8); if (d < 0) { colour = [196, 156, 76]; stuff = "metal"; } }
      return finish(...p, colour, stuff, pn.done());
    },
    bones: (p) => { const up = soft(w.shoulder * 0.62, w.shoulder * 1.05, abs(p[0])) * 0.55, side = p[0] > 0 ? "l" : "r"; return share({ chest: 1 - up, [`upperarm_${side}`]: up }); }, metal: true,
  })];
  const legs = hang(m, 0.25);
  parts.push(shell({
    name: "cape", at: drape, closed: false, around: fine ? 72 : 44, rows: fine ? 30 : 18, light, thick: 0.004 * s, size,
    shade: (u, v) => (1 - 0.6 * min(1, max(0, -depth(u, v)))) * (1 - 0.45 * soft(0.14, 0.05, v)),
    paint: (p, u, v) => { const pn = pen(s), d = min((1 - v) * long, min(u, 1 - u) * wide * 2.4), edge = border(pn, d, u + v * long); return finish(...p, edge ? trim : own, edge ? "linen" : "felt", pn.done(), { dirt: 0.25 * soft(0.12, 0, (1 - v) * long) }); },
    bones: (p, u, v) => { const down = soft(y.chest, y.hip, p[1]); return share(Object.fromEntries([["chest", 1 - down], ...legs(p, u, v).map(([b, k]) => [b, k * down])])); },
  }));
  return parts;
}
