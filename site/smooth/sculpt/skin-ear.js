// The inside of an ear as fine relief: a rolled rim, the groove behind it, the inner fold and the
// dark bowl, ending in a plain lobe. Read by the skin's paint for places on the ear only.
import { STEP } from "./body-head.js";

const { exp, hypot, max, min } = Math;
const bell = (v, at, wide) => exp(-(((v - at) / wide) ** 2));

/** { h: height in head units, shade: 0..1 how much light is lost } at y, z in head units. */
export function earRelief(marks, y, z) {
  const { f, man } = marks, size = 1 + 0.12 * f.ears + 0.05 * man + f.earS * STEP.earS;
  // v runs from -1 at the lobe to 1 at the top, u from -1 at the back to 1 at the cheek.
  const v = (y + 0.055 - f.earY * STEP.earY) / (0.122 * size), u = (z + 0.075 - v * 0.018) / (0.064 * size);
  const r = hypot(u, v), top = min(1, max(0, (v + 0.62) / 0.3));
  const open = 1 - 0.75 * bell(u, 1, 0.45); // the rim runs out into the cheek
  const roll = bell(r, 0.86, 0.11) * open, groove = bell(r, 0.64, 0.11) * top * open;
  const fold = bell(hypot(u - 0.08, v - 0.02), 0.42, 0.1) * top * min(1, max(0, 0.7 - u));
  const bowl = exp(-(((u - 0.14) / 0.34) ** 2) - ((v + 0.02) / 0.36) ** 2);
  const notch = exp(-(((u - 0.3) / 0.12) ** 2) - ((v + 0.42) / 0.16) ** 2);
  return { h: 0.0075 * roll - 0.0085 * groove + 0.0045 * fold - 0.017 * bowl - 0.004 * notch, shade: min(1, 0.36 * groove + 0.62 * bowl + 0.25 * notch) };
}
