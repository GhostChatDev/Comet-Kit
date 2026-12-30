// Colour mixing in OKLab, where halfway between two colours does not turn to mud. Colours are
// linear [r, g, b], 0 to 1.
export function toLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

export function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((v) => Math.min(1, Math.max(0, v)));
}

const { PI, hypot, atan2, cos, sin, max, min, abs, sign } = Math;

/**
 * A cheek's warm glow of colour `pink` over `base`, by share 0 to 1. On warm skin it turns to
 * the pink the warm way, never darker and never weaker in colour. On cool skin (teal, blue,
 * green) the way to pink runs through grey, violet or brown, so there it only brightens and
 * leans a little toward yellow.
 */
export function warmGlow(base, pink, share) {
  if (share <= 0) return [...base];
  const from = toLab(base), to = toLab(pink);
  const strong = (c) => hypot(c[1], c[2]), hue = (c) => atan2(c[2], c[1]);
  const start = strong(from) < 0.02 ? hue(to) : hue(from);
  let turn = hue(to) - start;
  while (turn > PI) turn -= 2 * PI;
  while (turn < -PI) turn += 2 * PI;
  const warm = abs(turn) < 1.75;
  // Cool skin: toward yellow (about 100 degrees), at most 25 degrees of the way.
  let yellow = (100 * PI) / 180 - start;
  while (yellow > PI) yellow -= 2 * PI;
  while (yellow < -PI) yellow += 2 * PI;
  const lean = sign(yellow) * min(0.44, abs(yellow));
  const h = start + (warm ? turn : lean) * share;
  const chroma = warm ? max(strong(from) + (strong(to) - strong(from)) * share, min(strong(from), strong(to))) : strong(from) * (1 + 0.1 * share);
  const light = from[0] + (warm ? (to[0] - from[0]) * share * (to[0] > from[0] ? 1 : 0.55) : 0.09 * share) + 0.02 * sin(PI * share);
  return fromLab([light, chroma * cos(h), chroma * sin(h)]);
}
