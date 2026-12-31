// The outfit's colour, shine and relief at any place of the body: which piece it is, its cloth,
// its sewn lines, and the wear on it. Read by the bake, as skin-paint.js is for the head.
import { placeOn } from "./wear-form.js";
import { jacketLines, sleeveLines, trouserLines } from "./wear-lines.js";
import { topLines, armLines, plainLeg } from "./cut-lines.js";
import { noise, dots } from "./bake-noise.js";

const { max, min, abs, hypot, exp } = Math;
const clamp = (v) => min(1, max(0, v)), mm = (v) => v / 1000;

/** The cloths. weave: threads in a metre; fuzz and grain are heights in millimetres. */
const FELT = { rough: 0.92, fuzz: 0.13, weave: 0, grain: 0, mottle: 0.1 };
const TWILL = { rough: 0.88, fuzz: 0.04, weave: 900, grain: 0, mottle: 0.12 };
const HIDE = { rough: 0.62, fuzz: 0.02, weave: 0, grain: 0.16, mottle: 0.24 };

// Thin shirt cloth, soft jersey, thick wool, blue jeans' cloth with its pale threads, and metal.
const MORE = {
  linen: { rough: 0.9, fuzz: 0.03, weave: 700, grain: 0, mottle: 0.028 }, jersey: { rough: 0.94, fuzz: 0.05, weave: 0, grain: 0, mottle: 0.06 }, wool: { rough: 0.97, fuzz: 0.3, weave: 0, grain: 0, mottle: 0.1 },
  denim: { rough: 0.9, fuzz: 0.04, weave: 1100, grain: 0, mottle: 0.2 }, straw: { rough: 0.85, fuzz: 0.1, weave: 0, grain: 0, mottle: 0.2 }, metal: { rough: 0.36, fuzz: 0.012, weave: 0, grain: 0, mottle: 0.1, metal: 0.55 },
};
const KINDS = { ...MORE, felt: FELT, twill: TWILL, hide: HIDE, softHide: { ...HIDE, grain: 0.1, rough: 0.78 }, boot: { ...HIDE, mottle: 0.16 }, sole: { ...HIDE, grain: 0.05, rough: 0.9 } };

/** Lays cloth, wear and dirt under the sewn lines. `s` is the person's size; `all`: how worn and how dirty, 0 to 1, everything is. */
export function finisher(s, all = {}) {
  return (X, Y, Z, base, cloth, { h, tone }, { dirt = 0, worn = 0 } = {}) => {
    const kind = KINDS[cloth];
    // Dirt climbs from the ground and sits in clouds; what is worn goes pale in patches.
    if (all.dirt) dirt += all.dirt * (0.24 + 0.85 * clamp(1 - Y / (0.75 * s)) + 0.9 * (noise(X * 6 + 5, Y * 6, Z * 6) - 0.5));
    if (all.worn) worn += all.worn * clamp(0.16 + 1.5 * (noise(X * 11, Y * 11 + 3, Z * 11) - 0.45));
    const big = noise(X * 9 + 3, Y * 9, Z * 9) - 0.5, mid = noise(X * 34, Y * 34 + 9, Z * 34) - 0.5, small = noise(X * 900, Y * 900, Z * 900) - 0.5;
    let k = tone * (1 + kind.mottle * (1.1 * big + 0.8 * mid) + 0.07 * small), rough = kind.rough + 0.1 * mid;
    let bump = h + mm(kind.fuzz) * s * (small + noise(X * 380, Y * 380, Z * 380) - 0.5);
    if (kind.weave) {
      // Threads finer than a dot of the picture would swim as stripes: the weave is shown by short
      // uneven threads instead.
      const thread = noise(X * 520, Y * 150, Z * 520) - 0.5, cross = noise(X * 190, Y * 640, Z * 190) - 0.5;
      bump += mm(0.07) * s * (thread + cross); k *= 1 + 0.18 * thread + 0.15 * cross;
    }
    if (kind.grain) {
      // Grain in small cells, soft lines of bending, and an even, cloudy patina.
      const cell = dots(X * 260, Y * 260, Z * 260), bend = noise(X * 7, Y * 7, Z * 7) * 5;
      const line = 1 - 2 * abs(noise(X * 42 + bend, Y * 70, Z * 42 + bend) - 0.5), line2 = 1 - 2 * abs(noise(X * 95, Y * 130 + bend, Z * 95) - 0.5);
      bump += mm(kind.grain) * s * (0.5 - cell) - mm(0.2) * s * (clamp((line - 0.86) * 7) + 0.5 * clamp((line2 - 0.86) * 7));
      k *= 1 - 0.05 * clamp((line - 0.84) * 6) + 0.1 * (noise(X * 17, Y * 17, Z * 17) - 0.5) + 0.05 * (noise(X * 120, Y * 120, Z * 120) - 0.5); rough -= 0.12 * big;
      // Rubbed pale where it is handled most.
      worn += 0.25 * clamp(big * 3);
    }
    worn += clamp((h - mm(1.1) * s) / (mm(1.6) * s)) * 0.16;
    let c = base.map((v) => v * k);
    c = c.map((v, i) => v + (base[i] * 1.28 + 14 - v) * clamp(worn));
    if (dirt > 0) c = c.map((v, i) => v + ([98, 84, 64][i] - v) * clamp(dirt * (0.55 + 1.2 * mid)));
    return { colour: c.map((v) => max(0, min(255, v))), rough: max(0.3, min(1, rough)), bump, ...(kind.metal ? { metal: kind.metal * (1 - min(1, max(0, dirt))) } : {}) };
  };
}

/** Bare arms and legs: warm blotches, a little redder where the bone is near. */
function bareSkin(skin, X, Y, Z, bone) {
  const big = noise(X * 22, Y * 22, Z * 22) - 0.5, fine = noise(X * 260, Y * 260, Z * 260) - 0.5, k = 1 + 0.08 * big + 0.04 * fine, red = 0.1 * bone + 0.08 * max(0, big);
  return { colour: skin.map((v, i) => max(0, min(255, v * k * (1 - red * [0, 0.55, 0.6][i])))), rough: 0.56 + 0.06 * fine, bump: fine * 0.00006 };
}

export function wearPaint(person, look = {}) {
  const { field: F, measure: m } = person, P = F.parts, { s } = m;
  const jacket = look.cloth || [120, 116, 108], trousers = look.trousers || [86, 74, 54];
  const skin = look.skin || [210, 171, 138], coat = look.leather ? "hide" : "felt";
  const arm = P.arm.segs, leg = P.leg.segs, len = { upper: arm[0].len, fore: arm[1].len, thigh: leg[0].len, shin: leg[1].len };

  const finish = finisher(s, look), { torso: cut, leg: low } = m.cut || {}, sleeve = cut ? cut.sleeve + 0.004 : 1.921, legEnd = low?.end ? low.end + 0.004 : 9;
  const fabric = cut ? (look.leather && (cut.lines === "coat" || cut.lines === "jacket") ? "hide" : cut.cloth) : coat, sewn = (X, Y, Z, l, wear) => finish(X, Y, Z, l.colour || jacket, l.cloth || fabric, l, l.cloth ? { ...wear, worn: 0 } : wear);

  return (X, Y, Z) => {
    const x = abs(X), da = P.arm.distance(x, Y, Z), dl = P.leg.distance(x, Y, Z), dt = P.torso.distance(x, Y, Z);
    const lp = placeOn(P.leg, x, Y, Z);
    // The sleeve begins at a seam round the shoulder.
    const ap = placeOn(P.arm, x, Y, Z), down = ap.i === 0 ? ap.along : len.upper + ap.along;
    // The armhole: from the tip of the shoulder in and down to the arm pit.
    const rise = (Y - m.y.armpit) / (m.y.shoulder - m.y.armpit), in_ = m.w.chest * 0.93, tip = m.w.shoulder * 0.9;
    const armhole = rise > -0.25 ? (x - in_ - (tip - in_) * max(0, rise) ** 1.7) * 0.94 : da < dt ? 0.05 : -0.05;
    if (da < 0.03 && armhole > 0 && (rise > -0.25 || da < dt) && Y > m.y.crotch - 0.1) {
      if (ap.t > sleeve && sleeve > 1.8) return { colour: jacket.map((v) => v * 0.42), rough: 0.95, bump: 0 }; // the inside of a cuff
      if (ap.t > sleeve) return cut ? bareSkin(skin, X, Y, Z, exp(-(((ap.t - 1) / 0.12) ** 2)) * max(0, -Math.cos(ap.th))) : { colour: skin, rough: 0.55, bump: 0 };
      const r = m.w.arm * 1.1 + 0.01, lines = cut && cut.lines !== "jacket" ? armLines(cut, ap, down, r, m, len) : sleeveLines(ap, down, r, m, len);
      const d = armhole / mm(1.3 * s);
      lines.h += mm(0.8) * s * (0.8 * exp(-((d + 2) ** 2) / 4) - 1.4 * exp(-d * d)); lines.tone *= 1 - 0.32 * exp(-d * d);
      return sewn(X, Y, Z, lines, { worn: 0.1 * exp(-(((ap.t - 1) / 0.14) ** 2)) });
    }
    if (Y > m.y.hem + 0.0008) {
      const lines = cut && cut.lines !== "jacket" ? topLines(cut, X, Y, Z, m) : jacketLines(X, Y, Z, m), d = armhole / mm(1.3 * s);
      if (x > m.w.chest * 0.7 && d < 0) { lines.h += mm(0.8) * s * (0.8 * exp(-((d + 2) ** 2) / 4) - 1.4 * exp(-d * d)); lines.tone *= 1 - 0.32 * exp(-d * d); }
      return sewn(X, Y, Z, lines);
    }
    if (lp.t > legEnd && lp.t < 1.878) return bareSkin(skin, X, Y, Z, exp(-(((lp.t - 1) / 0.13) ** 2)) * max(0, Math.cos(lp.th)));
    const lines = low?.plain ? plainLeg(lp, m.w.leg * 0.7, m) : trouserLines(lp, x, X, Y, Z, hypot(m.w.leg * 0.72, 0.01), m, len);
    // The jacket throws its shade on the first hand's width of the trousers.
    lines.tone *= 1 - 0.42 * clamp(1 - (m.y.hem - Y) / (0.028 * s));
    return finish(X, Y, Z, trousers, low?.cloth || (look.leather ? "softHide" : "twill"), lines, { dirt: 0.22 * clamp(1 - (Y - 0.1 * s) / (0.16 * s)), worn: 0.12 * exp(-(((lp.t - 0.96) / 0.16) ** 2)) * clamp(Math.cos(lp.th)) });
  };
}
