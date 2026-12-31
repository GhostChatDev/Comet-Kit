// Skirts, the skirt of a dress, the tail of a long coat and the plates that hang from a belt. They
// hang from the waist over the legs, and follow the thighs and shins so that no step comes through.
import { shell, share } from "./shell.js";
import { pen } from "./wear-lines.js";
import { foldsOf } from "./folds.js";
import { button } from "./cut-lines.js";

const { sin, cos, PI, max, min, abs, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Folds drawn by hand, as [place round the body in degrees, where it starts (0 the waist, 1 the hem), how deep].
const FOLDS = {
  soft: [[8, 0.2, 0.8], [38, 0.05, 1], [63, 0.35, 0.6], [92, 0.1, 1], [118, 0.3, 0.7], [147, 0.05, 1], [176, 0.25, 0.7], [204, 0.08, 1], [236, 0.3, 0.75], [262, 0.06, 1], [291, 0.32, 0.7], [318, 0.04, 1], [342, 0.3, 0.6]],
  heavy: [[52, 0.25, 0.8], [98, 0.12, 1], [139, 0.3, 0.7], [180, 0.02, 1.3], [223, 0.28, 0.75], [264, 0.14, 1], [309, 0.24, 0.8]],
};
/** Ridge of the drawn folds at an angle: wider the lower it is, round on top and deep between. */
function drawn(list, th, v) {
  const deg = ((th * 180) / PI + 360) % 360;
  let sum = 0;
  for (const [at, from, deep] of list) {
    const lean = 5 * sin(at * 1.7) * v, d = abs(((deg - at - lean + 540) % 360) - 180) / (360 / list.length / 2.1);
    sum += deep * soft(from, 1.05, v) * (exp(-d * d) - 0.42 * exp(-((d - 1.45) ** 2) * 3));
  }
  return sum;
}

/** What each point of a hanging cloth follows. `free` is how little it minds the legs. Cloth before a leg goes with that leg nearly
 *  whole, or the knee comes through; behind, it goes with the shin that kicks up. Tried over the whole walk, by how deep a leg came out. */
export const hang = (m, free = 0) => (p, u, v) => {
  const { y, s } = m, left = soft(-0.105 * s, 0.105 * s, p[0]), back = soft(0.1, -0.1, p[2]);
  const thigh = soft(y.hip, mix(y.crotch, y.knee, 0.4), p[1]) * 0.98 * (1 - free), shin = soft(y.knee + 0.1 * s, y.knee - 0.12 * s, p[1]) * mix(0.3, 0.96, back);
  return share({ hips: 1 - thigh, thigh_l: thigh * left * (1 - shin), thigh_r: thigh * (1 - left) * (1 - shin), shin_l: thigh * left * shin, shin_r: thigh * (1 - left) * shin });
};

const KINDS = {
  // to: 0 the crotch, 1 the knee, 2 the ankle. flare: how much wider than the hips the hem is.
  skirt: { from: "hem", to: 0.86, flare: 1.32, folds: "soft", deep: 0.024, band: 0.03 },
  longskirt: { from: "hem", to: 1.72, flare: 1.62, folds: "soft", deep: 0.036, band: 0.03 },
  dress: { from: "waist", to: 1.62, flare: 1.62, folds: "soft", deep: 0.036, band: 0.034, sash: true },
  sundress: { from: "waist", to: 0.8, flare: 1.42, folds: "soft", deep: 0.028, band: 0.034, sash: true },
  coat: { from: "waist", to: 1.12, flare: 1.26, folds: "heavy", deep: 0.026, band: 0, slit: 0.13, buttons: true, cloth: "coattail" },
};

/** Half the hem's width, and how far it stands out behind. */
const spread = ({ w, s }, k, legX) => { const wide = max(w.hip * k.flare, legX + w.leg * 0.95 + 0.02 * s); return [wide, max(w.back * 1.35, wide * 0.82)]; };
/** How far behind the body's middle the hem of the worn skirt reaches with its folds; 0 without one. */
export const behind = (m) => { const k = KINDS[m.cut?.tail]; return k ? spread(m, k, m.joints.ankle[0])[1] + (0.02 + k.deep * 1.7) * m.s : 0; };

/** The skirt's form: at(u, v). `open` widens the hem for the cloth that Blender lets fall; `plain` leaves the folds out. */
export function skirtForm(person, { plain = false, open = 1 } = {}) {
  const m = person.measure, { cut, s, y, joints: J, w } = m, k = KINDS[cut.tail], P = person.field.parts, y0 = y.crotch - 0.005, y1 = y.neck + m.H * 0.04;
  const top = k.from === "waist" ? y.waist + 0.012 * s : y.hem + 0.012 * s, low = k.to < 1 ? mix(y.crotch, y.knee, k.to) : mix(y.knee, y.ankle, k.to - 1), list = FOLDS[k.folds];
  const waist = (h, th) => P.torso.surface((h - y0) / (y1 - y0), th);
  // The hem goes clear of both legs at its height, and the hips push the cloth out on the way down.
  const legX = low > y.knee ? mix(J.hip[0], J.knee[0], (J.hip[1] - low) / (J.hip[1] - J.knee[1])) : mix(J.knee[0], J.ankle[0], (J.knee[1] - low) / (J.knee[1] - J.ankle[1]));
  const [wide, deepB] = spread(m, k, legX), deepF = max(w.belly * 1.15, wide * 0.8), lap = k.slit ? 0.3 : 0;
  const angle = (u, v) => (k.slit ? lap + (k.slit * soft(0.4, 1.05, v)) * (1 - 2 * u) + 2 * PI * u : 2 * PI * u);
  const real = foldsOf(k.cloth || "skirt"), name = k.cloth || "skirt";
  // How far out the legs reach in each direction at a height: the cloth lies on them and never in them.
  const L = P.leg, legs = (h, th) => {
    if (h > y.hip) return 0;
    const t = h > J.knee[1] ? (J.hip[1] - h) / (J.hip[1] - J.knee[1]) : 1 + (J.knee[1] - h) / (J.knee[1] - J.ankle[1]), { centre } = L.at(max(0, t)), r = max(...L.radii(max(0, t))) + (k.to < 1 ? 0.038 : 0.027) * s, d = [sin(th), cos(th)];
    let far = 0;
    for (const x of [centre[0], -centre[0]]) { const z = centre[2] + 0.008, along = d[0] * x + d[1] * z, q = r * r - x * x - z * z + along * along; if (q > 0) far = max(far, along + Math.sqrt(q)); }
    return far;
  };
  const both = (a, b, k) => { const q = max(k - abs(a - b), 0) / k; return max(a, b) + q * q * k * 0.25; };
  const at = (u, v) => {
    const th = angle(u, v), h = mix(top, low, v), over = soft(0, 0.09, v), hips = waist(max(y.hem + 0.004, h), th).p, q = waist(top, th).p, fall = soft(-0.1, 1.0, v) * 0.75 + 0.25 * v;
    const out = [sin(th) * wide * open, cos(th) * (cos(th) > 0 ? deepF : deepB) * open - 0.008], r = plain ? 0 : real ? real[name](v, th) * s * soft(0, 0.12, v) : drawn(list, th, v) * k.deep * s * (1 + 0.4 * v);
    // Never inside the body: whichever lies further out, the falling cloth or the hips.
    const a = [mix(q[0], out[0], fall), mix(q[2] + 0.008, out[1] + 0.008, fall)], b = [hips[0], hips[2] + 0.008], la = Math.hypot(...a) || 1, lb = k.from === "waist" ? mix(Math.hypot(q[0], q[2] + 0.008), Math.hypot(...b), soft(-0.1, 1, (top - h) / (top - y.hem))) - 0.004 * s : Math.hypot(...b), long = both(max(la, lb + 0.004 * s) + (0.0035 + 0.006 * over) * s + r, legs(h, th) * soft(y.hip, y.hip - 0.16 * s, h), 0.03 * s);
    // Where the coat closes, one side lies over the other.
    const lift = k.slit ? 0.006 * s * soft(0.06, 0, u) : 0;
    return [(a[0] / la) * (long + lift), h + 0.006 * s * v * v * sin(th * 3 + 1), (a[1] / la) * (long + lift) - 0.008];
  };
  // Shade lies where the cloth goes in: against the mean of its neighbours.
  const depth = (u, v) => { const th = angle(u, v), f = (a) => (real ? real[name](v, a) : 0); return real ? (f(th) - (f(th - 0.16) + f(th + 0.16)) / 2) * 14 : drawn(list, th, v); };
  return { at, k, top, low, wide, depth, closed: !k.slit };
}

export function skirtOf(person, look, finish, { size, fine, light }) {
  const { at, k, top, low, wide, depth, closed } = skirtForm(person), m = person.measure, { s } = m;
  const own = look.top && k.from === "waist" ? look.cloth : look.skirt || look.trousers || look.cloth, cloth = k.slit ? (look.leather ? "hide" : "felt") : "linen", long = top - low, around = wide * 6;
  const sash = (look.sash || own).map((v) => v * 0.62);
  const paint = (p, u, v) => {
    const pn = pen(s), down = v * long, up = long - down;
    let colour = own, stuff = cloth;
    if (k.band && down < k.band * s) { pn.seam(down - k.band * s * 0.96, 0.9); if (k.sash) { colour = sash; pn.raise(0.0012 * s * sin((down / (k.band * s)) * PI)); } }
    pn.seam(up - 0.03 * s, 0.45); pn.stitch(up - 0.026 * s, u * around);
    if (k.slit) { const edge = min(u, 1 - u) * around; pn.stitch(edge - 0.008 * s, down); if (u < 0.2 && button(pn, edge - 0.03 * s, down - 0.05 * s, 0.0098 * s, s)) { colour = [142, 114, 62]; stuff = "metal"; } }
    const l = pn.done();
    return finish(p[0], p[1], p[2], colour, stuff, l, { dirt: 0.12 * max(0, 1 - up / (0.12 * s)) });
  };
  const shade = (u, v) => 1 - 0.62 * min(1, max(0, -depth(u, v))) - 0.1 * v - 0.25 * soft(0.05, 0, v) * (k.from === "hem" ? 1 : 0);
  return shell({ name: "skirt", at, paint, shade, bones: hang(m), closed, around: fine ? 110 : 64, rows: fine ? 26 : 16, even: [0.6, 0.8, 1], light, thick: 0.0035 * s, size, metal: !!k.buttons });
}
/** Where the body under a skirt can not be seen: it is left out of the model. */
export function hiddenUnder(m) {
  const k = KINDS[m.cut?.tail];
  if (!k) return null;
  // A coat is open below: only what lies behind its closed part goes.
  if (k.slit) return [m.y.hem + 0.02 * m.s, m.y.waist - 0.03 * m.s];
  const low = k.to < 1 ? mix(m.y.crotch, m.y.knee, k.to) : mix(m.y.knee, m.y.ankle, k.to - 1);
  return [low + (k.to < 1 ? 0.045 : 0.09) * m.s, (k.from === "waist" ? m.y.waist : m.y.hem) - 0.03 * m.s];
}
