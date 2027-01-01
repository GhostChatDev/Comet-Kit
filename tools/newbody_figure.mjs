// The grown woman's figure, over what the free body brings: a waist, hips a little wider, shoulders
// a little narrower. It is added to the shape every person starts from, on skin, cloth and bones
// alike, so all of it stays as it lies on each other. Metres.
const { max, min, exp } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x, at, wide) => exp(-(((x - at) / wide) ** 2));
const WAIST = { at: 1.035, wide: 0.085, in: 0.13, back: 0.05 }, HIPS = { at: 0.86, wide: 0.1, out: 0.045 }, SHOULDER = 0.02;

/** Adds it to a part as it is loaded. */
export function figure(part) {
  const start = part.shapes.gender_female;
  if (!start) return part;
  for (let i = 0; i < part.pos.length / 3; i += 1) {
    const [x, y, z] = [0, 1, 2].map((c) => part.pos[i * 3 + c] + start[i * 3 + c]), bones = Object.entries(part.weight[i]);
    const arm = (side) => bones.reduce((s, [n, v]) => s + (n.endsWith(side) && !/thigh|shin|foot|toe/.test(n) ? v : 0), 0), l = arm("_l"), r = arm("_r"), body = 1 - l - r;
    const waist = bump(y, WAIST.at, WAIST.wide), hips = bump(y, HIPS.at, HIPS.wide);
    start[i * 3] += body * x * (HIPS.out * hips - WAIST.in * waist) - SHOULDER * (l - r) - body * x * 0.06 * smooth(1.18, 1.34, y) * (1 - smooth(1.36, 1.42, y));
    start[i * 3 + 2] += body * (z - 0.02) * (HIPS.out * 0.5 * hips - WAIST.back * waist);
  }
  return part;
}
