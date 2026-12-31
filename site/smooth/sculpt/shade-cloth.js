// Light on felted cloth: soft, with a pale edge where the fuzz catches it.
import { LIGHTS, rim } from "./shade-hair.js";

const { max, pow } = Math;

export function shadeCloth(normal, tangent, uv, base, lights = LIGHTS) {
  const L = lights.key, ndl = normal[0] * L[0] + normal[1] * L[1] + normal[2] * L[2];
  // A steeper turn from light to shade than skin has: felt lets no light through.
  const lit = 1.08 * max(0, (ndl + 0.12) / 1.12) ** 1.15 * (lights.strength ?? 1);
  const fuzz = pow(1 - max(0, normal[2]), 2) * 0.16, edge = rim(normal, lights);
  return [0, 1, 2].map((c) => base[c] * (lit + lights.ambient[c] + fuzz * max(0.2, ndl) + edge[c] * 0.32));
}
