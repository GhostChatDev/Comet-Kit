// Plate armour over the padded shirt: breast and back, shoulders in three lames, arms, belt plates,
// knees and shins. Every plate follows one bone or two, as metal does.
import { shell, pair, share } from "./shell.js";
import { pen } from "./wear-lines.js";

const { sin, cos, PI, max, min, abs, exp, floor, hypot } = Math;
const mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };

export function armourOf(person, look, finish, { size, fine, light }) {
  const { field: F, measure: m } = person, P = F.parts, { s, y, w, joints: J } = m, y0 = y.crotch - 0.005, y1 = y.neck + m.H * 0.04, steel = look.metal || [150, 152, 158], brass = [186, 148, 80], parts = [];
  const N = (a, b) => (fine ? b : a), half = size && size / 2;
  /** Plate paint: d = metres to the nearest rim. `more` draws on it and may give a colour. */
  const plate = (rim, more = () => null) => (p, u, v) => {
    const pn = pen(s), d = rim(p, u, v);
    pn.patch(d - 0.009 * s, 1.7); pn.seam(d - 0.0125 * s, 0.5);
    const colour = more(pn, p, u, v) || (d < 0.009 * s && look.trim !== false ? brass : steel);
    return finish(...p, colour, "metal", pn.done(), { worn: 0.35 * exp(-((d / (0.004 * s)) ** 2)) + 0.06 });
  };
  const rivet = (pn, a, b, r = 0.0038) => { const d = hypot(a, b) - r * s; pn.patch(d, 2.2); return d < 0 ? brass : null; };

  // Breast and back in one: cut out for the neck and both arms, with a ridge down the middle.
  const low = y.hem + 0.056 * s, neck = (th) => { const a = abs(((th + PI) % (2 * PI)) - PI) , f = a < PI / 2 ? a : PI - a, strap = soft(0.35, 0.62, f) * soft(1.18, 0.86, f); return mix(mix(y.shoulder - (a < PI / 2 ? 0.05 : 0.02) * s, y.shoulder + 0.012 * s, strap), y.armpit - 0.018 * s, soft(0.92, 1.32, f)); };
  const chest = (u, v) => {
    const th = u * 2 * PI, top = neck(th), h = mix(top, low, v), front = max(0, cos(th)), q = P.torso.surface((h - y0) / (y1 - y0), th, 0.0115 * s).p, up = (h - low) / (y.shoulder - low);
    const ridge = exp(-((th > PI ? 2 * PI - th : th) ** 2) / 0.05) * 0.011 * soft(0.95, 0.5, up) + 0.012 * front * exp(-(((up - 0.5) / 0.3) ** 2)), lame = 0.0035 * ((1 - v) * 0 + soft(0.8, 0.79, v) + soft(0.9, 0.89, v)), flare = 0.012 * soft(0.9, 1, v);
    const k = (ridge + lame + flare) * s, r = hypot(q[0], q[2] + 0.008) || 1;
    return [q[0] * (1 + k / r), h, (q[2] + 0.008) * (1 + k / r) - 0.008];
  };
  parts.push(shell({
    name: "cuirass", at: chest, around: N(56, 84), rows: N(18, 30), light, thick: 0.005 * s, size, metal: true, bones: (p) => { const k = soft(y.hem, y.waist + 0.06 * s, p[1]) * 0.6 + 0.4 * soft(y.waist, y.chest, p[1]); return share({ chest: k, spine: 1 - k }); },
    paint: plate((p, u, v) => min(v, 1 - v) * (y.shoulder - low), (pn, p, u, v) => {
      for (const at of [0.795, 0.895]) { pn.seam((v - at) * 0.4 * s, 1); pn.shade(1 - 0.25 * exp(-(((v - at - 0.012) / 0.012) ** 2))); }
      // A drawn line follows the chest, as an engraver would cut it.
      const x = abs(p[0]) / w.chest, h = (p[1] - y.chest) / s; if (p[2] > 0) { pn.seam(h + 0.052 - 0.05 * x * x, 0.8); pn.seam(h + 0.06 - 0.05 * x * x, 0.5); }
      const side = abs(abs(p[2] + 0.008) - 0.018 * s); return p[1] < y.armpit && abs(sin(u * 2 * PI)) > 0.8 ? rivet(pn, side, ((v * 14) % 1 - 0.5) * 0.03 * s) : null;
    }),
  }));

  // One shoulder: three lames bent over the arm, closed like a bowl toward the neck.
  const d = unit(J.elbow.map((v, i) => v - J.shoulder[i])), pole = unit([-d[1], d[0], 0]), R = w.arm * 1.24 + 0.021 * s, c = J.shoulder, from = -1.02, to = 1.62;
  const cap = (u, v) => {
    const k = mix(from, to, v), turn = (u - 0.5) * mix(2.5, 3.5, soft(-0.6, 0.6, k)), bowl = k < 0 ? Math.sqrt(max(0.05, 1 - (k * 0.93) ** 2)) : 1;
    const lame = 0.007 * s * (soft(0.3, 0.27, v) + soft(0.62, 0.59, v) - 1) + 0.007 * s * soft(0.92, 1, v), r = R * bowl + lame + 0.01 * s * bowl * cos(turn);
    return [0, 1, 2].map((q) => c[q] + d[q] * k * R * (k < 0 ? 1.12 : 1) + r * (pole[q] * cos(turn) + (q === 2 ? sin(turn) * 1.05 : 0)));
  };
  const left = shell({ name: "shoulders", at: cap, closed: false, around: N(24, 36), rows: N(16, 26), light, thick: 0.005 * s, size: half, metal: true, bones: (p, u, v) => share({ upperarm_l: mix(0.45, 0.85, v), chest: mix(0.55, 0.15, v) }), paint: plate((p, u, v) => min(min(u, 1 - u) * R * 2.8, min(v, 1 - v) * R * 2.6), (pn, p, u, v) => {
    for (const at of [0.285, 0.605]) { pn.seam((v - at) * R * 2.6, 1); pn.shade(1 - 0.24 * exp(-(((v - at - 0.02) / 0.02) ** 2))); }
    const row = v < 0.285 ? 0.24 : v < 0.605 ? 0.56 : 9; return rivet(pn, ((u * 9) % 1 - 0.5) * R * 0.31, (v - row) * R * 2.6);
  }) });
  parts.push(pair(left));

  /** A tube of plate along a limb between two stations. */
  const tube = (name, loft, from, to, grow, bone, extra = () => 0, more) => {
    const at = (u, v) => loft.surface(mix(from, to, v), u * 2 * PI, (grow + 0.006 * (soft(0.12, 0, v) + soft(0.88, 1, v))) * s + extra(u, v) * s).p, long = 0.2 * s;
    const one = shell({ name, at, around: N(22, 32), rows: N(9, 14), light, thick: 0.004 * s, size: half, metal: true, bones: () => [[`${bone}_l`, 1]], paint: plate((p, u, v) => min(v, 1 - v) * long, more) });
    parts.push(pair(one));
  };
  const ridge = (u, v) => 0.008 * exp(-((min(u, 1 - u) / 0.05) ** 2)) * sin(v * PI);
  tube("bracers", P.arm, 1.22, 1.88, 0.0065, "forearm", () => 0, (pn, p, u, v) => { pn.seam((v - 0.2) * 0.17 * s, 0.6); pn.seam((v - 0.8) * 0.17 * s, 0.6); const a = abs(u - 0.5) * 0.24 * s; pn.seam(a, 0.8); return rivet(pn, a - 0.009 * s, ((v * 5) % 1 - 0.5) * 0.034 * s); });
  tube("greaves", P.leg, 1.17, 1.84, 0.008, "shin", ridge, (pn, p, u, v) => { pn.seam((v - 0.16) * 0.26 * s, 0.6); const a = abs(u - 0.5) * 0.4 * s; pn.seam(a, 0.8); return rivet(pn, a - 0.01 * s, ((v * 6) % 1 - 0.5) * 0.042 * s); });
  // The knee: a small dome with a pointed middle, half with the thigh and half with the shin.
  const K = J.knee, kr = w.leg * 0.8 + 0.012 * s, knee = (u, v) => { const az = u * 2 * PI, a = 1.32 * v, q = sin(a); return [K[0] + kr * q * sin(az) * 0.98, K[1] + kr * q * cos(az) * 1.02, K[2] + kr * (cos(a) * 1.02 + 0.09 * exp(-((q * sin(az) / 0.16) ** 2)) * (1 - v * v))]; };
  const cop = shell({ name: "knees", at: knee, around: N(22, 32), rows: N(8, 12), light, thick: 0.004 * s, size: half, metal: true, bones: () => [["thigh_l", 0.5], ["shin_l", 0.5]], paint: plate((p, u, v) => (1 - v) * kr * 1.3, (pn, p, u, v) => { pn.seam((v - 0.72) * kr * 1.3, 0.7); return v > 0.7 ? rivet(pn, ((u * 8) % 1 - 0.5) * kr * 0.7, (v - 0.86) * kr * 1.3) : null; }) });
  parts.push(pair(cop));

  // Plates from the belt over the hips, one for each thigh, in three overlapping rows.
  const hip = (u, v) => { const th = mix(0.2, 2.35, u), h = mix(y.hem + 0.012 * s, y.crotch - 0.045 * s, v * (1 - 0.16 * (2 * u - 1) ** 2)), rx = w.hip * 1.06 + 0.02 * s + 0.045 * s * v, rz = (cos(th) > 0 ? w.belly * 1.12 : w.back * 1.3) + 0.016 * s + 0.04 * s * v, row = (v * 3) % 1; const r = 0.006 * s * (row - 0.5); return [sin(th) * (rx + r), h, cos(th) * (rz + r) - 0.006]; };
  const tasset = shell({ name: "tassets", at: hip, closed: false, around: N(20, 30), rows: N(12, 18), light, thick: 0.0045 * s, size: half, metal: true, bones: (p, u, v) => share({ hips: 1 - 0.75 * v, thigh_l: 0.75 * v }), paint: plate((p, u, v) => min(min(u, 1 - u) * 0.3 * s, (1 - v) * 0.16 * s), (pn, p, u, v) => { const row = (v * 3) % 1; pn.shade(1 - 0.35 * exp(-((row / 0.12) ** 2))); return min(u, 1 - u) < 0.16 ? rivet(pn, (min(u, 1 - u) - 0.09) * 0.3 * s, (row - 0.5) * 0.055 * s) : null; }) });
  parts.push(pair(tasset));
  return parts;
}
