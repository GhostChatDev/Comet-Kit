// One light for looking at a person, done in linear light and fitted to the goal pictures.
// Directions are in camera space: x to the right, y up, z to the viewer.
const { max, min, exp, pow, hypot } = Math;

export const LIGHTS = {
  key: [-0.3894, 0.6785, 0.623], wrap: 0.2, shoulder: 0.8,
  ambient: [0.2523, 0.13, 0.1301], gain: 0.9, rimR: [0.6191, 1.345, 2], rimL: [0.05534, 0.9324, 1.5],
  // Skin lets light through: a cast shadow keeps this much of the key on skin, and less on the rest.
  through: { skin: 0.5, other: 0.22 },
  // Where the two edge lights stand, behind the figure: what they cannot see they do not light.
  behindR: [0.47, 0.2, -0.86], behindL: [-0.47, 0.2, -0.86],
  // What lies behind the figure, sRGB 0 to 255.
  backdrop: { centre: [53, 63, 75], edge: [32, 40, 50], at: [576, 432], wide: [620, 470], sheet: [1152, 864] },
};

export const toLinear = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4); };
export const toSrgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * pow(max(0, v), 1 / 2.4) - 0.055);

/** Bright light bends over instead of clipping. */
export const soften = (v, at = LIGHTS.shoulder) => (v <= at ? v : at + (1 - at) * (1 - exp(-(v - at) / (1 - at))));

/** The backdrop's colour (linear) at a place on the sheet, x and y from 0 to 1. */
export function backdrop(x, y) {
  const B = LIGHTS.backdrop, X = x * B.sheet[0], Y = y * B.sheet[1];
  const k = exp(-(((X - B.at[0]) / B.wide[0]) ** 2) - ((Y - B.at[1]) / B.wide[1]) ** 2);
  return B.edge.map((e, i) => toLinear(e + (B.centre[i] - e) * k));
}

/**
 * Colour of a surface point, linear. n: unit normal, base: linear colour.
 * shadow 0..1 takes the key light away, edge 0..1 the edge light; rough 0..1 sets the small shine.
 */
export function shade(n, base, { shadow = 1, rough = 0.6, shine = 0.028, edge = 1, L = LIGHTS } = {}) {
  const [kx, ky, kz] = L.key;
  const nl = n[0] * kx + n[1] * ky + n[2] * kz;
  const key = max(0, (nl + L.wrap) / (1 + L.wrap)) * shadow * (L.gain ?? 1);
  // The rim lights stand level with the figure: what faces down hardly catches them.
  const rim = pow(1 - min(1, max(0, n[2])), 3) * min(1, max(0, 1 + n[1] * 1.4)) * edge;
  // A small mirror shine of the key, seen from the front.
  const h = hypot(kx, ky, kz + 1) || 1;
  const nh = max(0, (n[0] * kx + n[1] * ky + n[2] * (kz + 1)) / h);
  const power = 2 / max(0.002, rough ** 4);
  const spec = shine * ((power + 8) / 8) * pow(nh, power) * max(0, min(1, nl * 3)) * shadow;
  const side = n[0] > 0 ? L.rimR : L.rimL;
  return base.map((b, i) => soften(b * (key + L.ambient[i] + side[i] * rim) + spec));
}
