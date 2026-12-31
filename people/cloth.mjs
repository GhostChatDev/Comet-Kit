// Folds and paint of cloth and leather. One fold formula makes both the big form in the net and
// the fine relief that is baked into the normal picture, so the two always agree.
import { noise } from "./form/skin-noise.js";

const { abs, max, min, exp, sin, cos, floor, PI } = Math;
export const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * min(1, max(0, t)));
const ridge = (x, y, z) => { const n = 1 - abs(2 * noise(x, y, z) - 1); return n * n; };
const bell = (x, at, wide) => exp(-(((x - at) / wide) ** 2));

/** Height of the folds in metres at a base place. `loose` 0 tight to 1 wide. */
export function foldsOf(m) {
  const { joints: { shoulder: S, elbow: E, wrist: W }, y } = m;
  const long = (a, b) => { const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d); return [d.map((v) => v / l), l]; };
  const [d1, l1] = long(S, E), [, l2] = long(E, W);
  return (kind, p, loose = 1) => {
    const x = abs(p[0]), [, Y, z] = p, s = p[0] < 0 ? 31 : 0;
    if (kind === "arm") {
      // How far down the sleeve, and round it.
      const t = (x - S[0]) * d1[0] + (Y - S[1]) * d1[1], c = (x - S[0]) * d1[1] - (Y - S[1]) * d1[0];
      const hold = 0.35 + 1.1 * bell(t, l1, 0.075) + 0.9 * bell(t, l1 + l2 * 0.86, 0.06) + 0.35 * bell(t, 0.03, 0.05);
      return loose * 0.0085 * hold * (ridge(t * 17 + s, c * 7 + t * 3, z * 7) - 0.32);
    }
    if (kind === "leg") {
      const hold = 0.28 + 1.0 * bell(Y, y.knee, 0.07) + 1.15 * bell(Y, y.ankle + 0.2, 0.09) + 0.8 * bell(Y, y.crotch - 0.03, 0.06);
      return loose * 0.0085 * hold * (ridge(Y * 15 + x * 5 + s, x * 6, z * 7) - 0.32);
    }
    if (kind === "foot") return 0.0035 * bell(Y, y.ankle + 0.02, 0.04) * (ridge(Y * 34 + z * 8 + s, x * 9, z * 12) - 0.3);
    // The torso: pulled in at the waist, and creases that run from the arm to the chest.
    const waist = bell(Y, y.waist + 0.05, 0.06), arm = bell(x, S[0], 0.06) * bell(Y, y.armpit + 0.02, 0.08);
    return loose * 0.0095 * ((0.22 + waist) * (ridge(Y * 14 + p[0] * 4, p[0] * 6 + 5, z * 6) - 0.32) + 0.9 * arm * (ridge(x * 13 + Y * 13, Y * 4 + s, z * 4) - 0.32));
  };
}

const weave = (p, size) => sin(p[0] * size) * sin(p[1] * size) + 0.6 * sin((p[2] + p[0]) * size);
const grain = (p) => ridge(p[0] * 210, p[1] * 210, p[2] * 210);

/** The paint of the pieces: (place) -> { colour, rough, metal, bump }. */
export function clothPaint(m, look) {
  const folds = foldsOf(m), { y } = m;
  const cloth = (kind, p, base, loose, size, worn) => {
    const f = folds(kind, p, loose), far = noise(p[0] * 9 + 4, p[1] * 9, p[2] * 9) - 0.5, fine = noise(p[0] * 160, p[1] * 160, p[2] * 160) - 0.5;
    let colour = base.map((v) => v * (1 + 0.16 * far + 0.09 * fine));
    // Shade gathers in the folds; the tops are rubbed a little paler.
    colour = colour.map((v, k) => v * (1 - min(0.42, max(0, -f) * 190) * [0.9, 1, 1][k]));
    colour = mixed(colour, worn, min(0.4, max(0, f - 0.0012) * 120));
    return { colour, rough: 0.88 - 0.05 * fine, metal: 0, bump: 0.00011 * weave(p, size) };
  };
  const stitched = (out, edge, thread, at = 0.011, run) => {
    const d = abs(edge - at);
    if (d < 0.0016 && sin(run * 900) > -0.35) { out.colour = thread; out.bump += 0.0006; }
    if (edge < at + 0.004) out.bump += 0.0005 * smooth(at + 0.004, at, edge);
    if (abs(edge - at - 0.003) < 0.0015) { out.colour = out.colour.map((v) => v * 0.72); out.bump -= 0.0004; }
    return out;
  };
  const seam = (out, d, wide = 0.0035) => { if (d < wide) { out.bump -= 0.0009 * (1 - d / wide); out.colour = out.colour.map((v) => v * (0.62 + 0.38 * (d / wide))); } return out; };
  return {
    top({ p, kind, row, edge }) {
      const out = cloth(kind, p, look.top, 1, 2600, look.topWorn), x = abs(p[0]), { chest, shoulder } = y;
      if (kind === "body") {
        seam(out, abs(p[2] + 0.004 + 0.1 * (p[1] - chest)) + (x < 0.06 ? 1 : 0));
        if (look.name === "ranger" && p[2] > 0) {
          // The zip under its flap, and a pocket with a flap on each side of the chest.
          const flap = p[0] - 0.012;
          if (flap > -0.034 && flap < 0) out.bump += 0.0016 * smooth(-0.034, -0.03, flap);
          seam(out, abs(flap)); if (abs(flap + 0.027) < 0.0011 && sin(p[1] * 900) > -0.3) { out.colour = look.thread; }
          const px = abs(x - 0.075) - 0.034, py = abs(p[1] - chest - 0.012) - 0.04, d = max(px, py);
          if (d < 0) { out.bump += 0.0022 * smooth(0, -0.004, d); out.colour = out.colour.map((v) => v * 1.06); }
          seam(out, abs(d), 0.0028); if (d < 0) seam(out, abs(p[1] - chest - 0.03), 0.003);
          if (d < 0 && abs(d + 0.005) < 0.001 && sin((p[1] + p[0]) * 900) > -0.3) out.colour = look.thread;
          const b = Math.hypot(x - 0.075, p[1] - chest - 0.022); if (b < 0.006) { out.colour = look.metal; out.metal = 1; out.rough = 0.4; out.bump += 0.0014 * smooth(0.006, 0.004, b); }
        }
        // A yoke of the second cloth over the shoulders.
        const yoke = p[1] - (shoulder - 0.052 + 0.03 * smooth(0, 0.14, x));
        if (look.yoke && yoke > 0) { const c2 = cloth(kind, p, look.yoke, 1, 2600, look.topWorn); out.colour = c2.colour; out.bump += 0.0009 * smooth(0, 0.004, yoke); }
        if (look.yoke) { seam(out, abs(yoke), 0.003); if (abs(yoke - 0.006) < 0.001 && sin(p[0] * 900) > -0.3) out.colour = look.thread; }
        if (look.name === "courier" && p[2] > 0) {
          // The front is wrapped over from one shoulder to the other hip, with a coloured border.
          const over = p[0] * 0.72 + (p[1] - (y.waist + 0.1)) * 0.5 - 0.03;
          if (abs(over) < 0.011) { out.colour = cloth(kind, p, look.edge, 0.6, 2600, look.topWorn).colour; out.bump += 0.0011; }
          seam(out, abs(abs(over) - 0.012), 0.003);
        }
      } else {
        // Seam under the arm, a patch at the elbow, a cuff.
        if (look.name === "ranger") {
          const patch = max(abs(row - 6) - 1.25, -p[2] - 0.6); // rows 4.75 to 7.25
          if (patch < 0 && p[2] < 0.0) { out.colour = cloth(kind, p, look.leather, 0.8, 1300, look.topWorn).colour; out.bump += 0.0012 * smooth(0, -0.12, patch); out.rough = 0.7; }
          if (p[2] < 0) seam(out, abs(patch) * 0.03, 0.003);
          if (row > 9.6) { out.colour = cloth(kind, p, look.yoke || look.leather, 0.5, 2600, look.topWorn).colour; out.bump += 0.0008; }
          seam(out, abs(row - 9.6) * 0.04, 0.003);
        } else if (edge < 0.02) { out.colour = cloth(kind, p, look.edge, 0.6, 2600, look.topWorn).colour; out.bump += 0.0008; }
      }
      if (kind === "body" && look.name === "courier") return out;
      return stitched(out, edge, look.thread, look.name === "courier" ? 0.021 : 0.011, p[0] + p[1] + p[2]);
    },
    trousers({ p, kind, edge }) {
      const out = cloth(kind, p, look.trousers, look.name === "ranger" ? 1 : 0.6, 2300, look.trousersWorn), x = abs(p[0]), out1 = m.joints.hip[0];
      if (kind === "leg") {
        if (x > out1) seam(out, abs(p[2] + 0.004), 0.0035);
        if (x < out1) seam(out, abs(p[2] + 0.006), 0.003);
        if (look.name === "ranger") {
          // Cargo pocket on the outside of the thigh and a stitched knee.
          const py = p[1] - (y.knee + 0.17), pz = p[2] + 0.006, d = x > out1 + 0.03 ? max(abs(py) - 0.062, abs(pz) - 0.055) : 1;
          if (d < 0) { out.bump += 0.0035 * smooth(0, -0.007, d); out.colour = out.colour.map((v) => v * 1.07); seam(out, abs(py - 0.03), 0.0035); }
          seam(out, abs(d), 0.0035); if (abs(d + 0.006) < 0.0011 && sin((p[1] + p[2]) * 850) > -0.3) out.colour = look.thread;
          const kn = max(abs(p[1] - y.knee) - 0.075, -p[2] + 0.018);
          if (kn < 0) { out.colour = out.colour.map((v) => v * 0.84); out.bump += 0.0012 * smooth(0, -0.004, kn); }
          seam(out, abs(kn), 0.003);
        }
      }
      return edge < 0.03 ? stitched(out, edge, look.thread, 0.011, p[0] + p[2]) : out;
    },
    boots({ p, kind, edge }) {
      const f = folds("foot", p), g = grain(p), far = noise(p[0] * 14, p[1] * 14, p[2] * 14) - 0.5;
      let colour = look.leather.map((v) => v * (1 + 0.28 * far - 0.12 * g)), rough = 0.56 + 0.12 * g, bump = -0.00022 * g + f * 0.4, metal = 0;
      const toe = p[2] - (m.joints.ankle[2] + m.foot.long * 0.56), heel = m.joints.ankle[2] - 0.022 - p[2];
      // Dust from the ground, rubbed edges, and shade in the bends.
      colour = colour.map((v) => v * (1 - min(0.35, max(0, -f) * 260)));
      colour = mixed(colour, look.dust, 0.34 * smooth(0.07, 0.0, p[1]) + 0.12 * smooth(0.02, 0, edge));
      const out = { colour, rough, metal, bump };
      if (kind === "foot") {
        seam(out, abs(toe), 0.0035); if (toe > 0) out.bump += 0.0012 * smooth(0, 0.004, toe);
        seam(out, abs(heel), 0.0035);
      }
      // Laces up the front of the shaft, or straps.
      if (p[1] > 0.075 && p[2] > m.joints.ankle[2] + 0.02) {
        const c = abs(p[0]) - (m.joints.ankle[0] + 0.003), k = (p[1] - 0.075) / 0.021, u = k - floor(k);
        if (look.name === "ranger" && abs(c) < 0.03) {
          const d = min(abs(u - 0.5 - c * 9), abs(u - 0.5 + c * 9)) * 0.021;
          if (abs(c) < 0.021) { out.bump -= 0.0014; out.colour = out.colour.map((v) => v * 0.7); }
          if (d < 0.0028 && abs(c) < 0.024) { out.colour = mixed(look.thread, [40, 34, 30], 0.25); out.bump += 0.0024 * (1 - (d / 0.0028) ** 2); out.rough = 0.85; }
          const e = Math.hypot(abs(c) - 0.025, (u - 0.5) * 0.021); if (e < 0.0036) { out.colour = look.metal; out.metal = 1; out.rough = 0.42; }
        }
      }
      if (look.name === "courier" && kind === "leg") {
        const k = (p[1] - 0.1 + 0.02 * sin(abs(p[0]) * 20)) / 0.052, u = k - floor(k);
        if (u < 0.36) { out.colour = mixed(look.edge, out.colour, 0.25); out.bump += 0.0016 * smooth(0, 0.05, u) * smooth(0.36, 0.31, u); out.rough = 0.8; }
      }
      return stitched(out, edge, look.thread, 0.009, p[0] + p[2]);
    },
  };
}

/** The trim picture: four strips that repeat along x. Belt, scarf or sash, skirt, sole and metal. */
export function trimPaint(look) {
  const wrap = (x, n) => [cos(x * 2 * PI) * n, sin(x * 2 * PI) * n];
  const strips = [
    (x, v) => { // leather, or linen wraps
      const [a, b] = wrap(x, 6), g = ridge(a * 5, b * 5, v * 34), far = noise(a, b, v * 3) - 0.5, e = min(v, 1 - v);
      if (look.name === "courier") { const t = noise(a * 9, b * 9, v * 60) - 0.5, h = sin(v * 36 * PI) * 0.5; return { colour: look.linen.map((c) => c * (1 + 0.14 * far + 0.16 * t + 0.07 * h)), rough: 0.92, metal: 0, h: 0.35 * t + 0.25 * h }; }
      const st = abs(e - 0.1) < 0.014 && sin(x * 2 * PI * 22) > -0.3;
      return { colour: st ? look.thread : mixed(look.leather.map((c) => c * (1 + 0.25 * far - 0.16 * g)), look.dust, 0.25 * smooth(0.06, 0, e)), rough: 0.55 + 0.12 * g, metal: 0, h: (st ? 0.6 : 0) - 0.4 * g + smooth(0, 0.07, e) * 1.2 };
    },
    (x, v) => { // knitted scarf or woven sash
      const [a, b] = wrap(x, 5), far = noise(a, b, v * 4) - 0.5, r = sin(x * 2 * PI * 34 + 2.5 * abs(((v * 26) % 1) - 0.5)), k = sin(v * 26 * 2 * PI);
      const fold = ridge(a * 0.22, b * 0.22, v * 5), h = 0.5 * r + 0.25 * k;
      const band = look.scarfBand && abs(v - 0.88) < 0.035 ? look.scarfBand : look.scarf;
      return { colour: band.map((c) => c * (0.86 + 0.18 * far + 0.07 * r + 0.2 * fold)), rough: 0.95, metal: 0, h: h + 5 * fold };
    },
    (x, v) => { // the skirt: hanging folds and a hem
      const [a, b] = wrap(x, 4), t = noise(a * 30, b * 30, v * 120) - 0.5, far = noise(a, b, v * 2) - 0.5;
      const fold = ridge(a * 0.3, b * 0.3, v * 0.7), hem = v > 0.88, st = abs(v - 0.87) < 0.008 && sin(x * 2 * PI * 40) > -0.3;
      const base = hem && look.edge ? look.edge : look.skirt;
      return { colour: st ? look.thread : base.map((c) => c * (0.8 + 0.16 * far + 0.1 * t + 0.22 * fold)), rough: 0.88, metal: 0, h: 14 * fold * smooth(0.02, 0.4, v) + 0.4 * t + (hem ? 0.9 : 0) };
    },
    (x, v) => { // left dark rubber with a tread, brushed metal in its upper third
      if (v < 0.3) { const [a, b] = wrap(x, 7), n = noise(a * 8, b * 8, v * 20) - 0.5; return { colour: look.metal.map((c) => c * (1 + 0.2 * n)), rough: 0.38 + 0.2 * n, metal: 1, h: 0.5 * n }; }
      const k = sin(x * 2 * PI * 12) > 0.1 && v > 0.6 ? 1 : 0; return { colour: k ? [38, 34, 32] : [52, 46, 42], rough: 0.9, metal: 0, h: k * 2 };
    },
  ];
  return (x, y) => { const k = min(3, floor(y * 4)); return strips[k](x, y * 4 - k); };
}

export const LOOKS = {
  ranger: { name: "ranger", top: [84, 98, 94], topWorn: [112, 134, 128], yoke: [96, 78, 62], thread: [196, 168, 120], trousers: [72, 68, 66], trousersWorn: [120, 114, 106], leather: [104, 68, 44], dust: [148, 126, 100], metal: [196, 164, 104], scarf: [160, 88, 58], scarfBand: [222, 178, 110], skirt: [76, 89, 86], linen: [200, 184, 156], edge: null },
  courier: { name: "courier", top: [206, 188, 152], topWorn: [232, 220, 192], yoke: null, thread: [96, 62, 50], trousers: [58, 54, 74], trousersWorn: [100, 94, 116], leather: [92, 58, 46], dust: [156, 134, 110], metal: [186, 186, 190], scarf: [138, 54, 56], scarfBand: [214, 162, 84], skirt: [200, 182, 146], linen: [196, 178, 146], edge: [52, 70, 110] },
};
