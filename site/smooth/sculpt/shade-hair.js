// Light on hair (Kajiya-Kay, two lobes) in linear light and camera space.
import { wave } from "./hair-picture.js";

const { max, sqrt, pow, min, exp, hypot } = Math;
const unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const shift = wave(97, 13);

/** The studio the goal was lit by. */
export const LIGHTS = { key: [-0.262, 0.643, 0.72], strength: 1.0, wrap: 0.25, ambient: [0.17, 0.17, 0.2], rimRight: [0.54, 0.85, 1.17], rimLeft: [0, 0.17, 0.26] };

export function rim(n, lights, power = 3) {
  // look-light.js names them rimR and rimL.
  const k = pow(max(0, 1 - max(0, n[2])), power), from = n[0] > 0 ? lights.rimR || lights.rimRight : lights.rimL || lights.rimLeft;
  return [from[0] * k, from[1] * k, from[2] * k];
}

/** normal and tangent in camera space, base linear rgb -> linear rgb. */
export function shadeHair(normal, tangent, uv, base, lights = LIGHTS) {
  // Dark hair turns steeply from light to shade; pale hair lets light through and stays soft.
  const lum = (base[0] + base[1] + base[2]) / 3, pale = min(1, lum * 2.5), L = lights.key, wrap = 0.12 + 0.46 * pale, ndl = dot(normal, L);
  const lit = max(0, (ndl + wrap) / (1 + wrap)) * (1.06 - 0.3 * pale) * (lights.strength ?? 1);
  const half = unit([L[0], L[1], L[2] + 1]), n = 0.5 + 0.35 * (shift(uv[1] * 7) - 0.5);
  const lobe = (by, power) => {
    const t = unit([tangent[0] + normal[0] * by, tangent[1] + normal[1] * by, tangent[2] + normal[2] * by]), th = dot(t, half);
    return pow(sqrt(max(0, 1 - th * th)), power);
  };
  const seen = max(0, min(1, (ndl + 0.3) * 1.6));
  // The sheen: a broad soft band of the hair's own colour where it bends, broken up strand by strand,
  // and over it a narrower pale one, which is nearly all that shows on black hair.
  const white = lobe(0.08 + 0.22 * (n - 0.5), 60) * (0.022 + 0.16 * lum) * seen * (0.4 + 1.2 * n);
  const tone = lobe(-0.06 + 0.3 * (n - 0.5), 16) * (1.05 - 0.45 * pale) * seen;
  const from = rim(normal, lights, 2.3).map((v) => v * (normal[0] > 0 ? 1 : 0.35)), mean = (from[0] + from[1] + from[2]) / 3, edge = from.map((v) => v + (mean - v) * (0.8 + 0.2 * pale));
  // White hair takes less of the coloured edge light, or it turns blue.
  const cool = 1.5 - 1.3 * pale;
  // The warm fill is skin's own; pale hair would turn pink in it.
  const amb = lights.ambient, grey = (amb[0] + amb[1] + amb[2]) / 3;
  return [0, 1, 2].map((c) => base[c] * (lit + amb[c] + (grey - amb[c]) * pale + 0.02 + 0.07 * pale + edge[c] * cool) + base[c] * tone + white + edge[c] * 0.035 * (1 - pale));
}
