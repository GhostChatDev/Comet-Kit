// Hats and caps of today, in shares of the head's height so that they sit on a man's head and a woman's alike.
import { skin } from "./kit.js";
import { placer } from "./hero-head.js";
import { tube } from "./modern-wear.js";

const HEAD = [["head", 1]];
const put = (p, piece) => p.put({ ...piece, points: piece.points.map(placer(p.H)), bones: piece.points.map(() => HEAD) });
/** Rings of [half width, height, half depth]; `pleat` presses every second corner in; lean tips the crown back. */
function dome(p, rows, colour, { n = 12, z = -0.05, pleat = () => 1, lean = 0, top = true, bottom = true } = {}) {
  const list = rows.map(([rx, y, rz], r) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2, k = i % 2 ? pleat(r) : 1; return [Math.sin(a) * rx * k, y, z + Math.cos(a) * rz * k - lean * Math.max(0, y - 0.85)]; }));
  put(p, skin(list, "head", { colour, top, bottom }));
}
/** A peak or a brim at the front (or back), a curved solid plate. */
function peak(p, y, colour, { out = 0.3, wide = 0.36, drop = 0.07, z = 0.38, back = false } = {}) {
  const s = back ? -1 : 1, edge = (o, d) => [-1, -0.7, -0.3, 0.3, 0.7, 1].map((k) => [k * wide * (1 - o * 0.12), y - d - Math.abs(k) * 0.02, s * (z - Math.abs(k) ** 2 * 0.24 + o * out * (1 - Math.abs(k) ** 2 * 0.45))]);
  const rows = [edge(0, 0), edge(0.55, drop * 0.45), edge(1, drop), edge(1, drop + 0.035), edge(0, 0.05)];
  put(p, skin(rows, "head", { closed: false, colour, flip: back }));
  for (const c of [0, 5]) put(p, { points: rows.map((r) => r[c]), faces: [{ v: (c === 0) !== back ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4], c: colour }] });
}
/** The chef's tall pleated hat. */
export function toque(p, colour = "white") {
  dome(p, [[0.4, 0.74, 0.52], [0.4, 0.98, 0.52]], colour, { lean: 0.12 });
  dome(p, [[0.4, 0.97, 0.52], [0.55, 1.14, 0.65], [0.6, 1.42, 0.7], [0.5, 1.64, 0.58], [0.22, 1.73, 0.26]], colour, { n: 16, lean: 0.22, pleat: (r) => (r > 0 && r < 4 ? 0.86 : 1) });
}
/** A builder's hard hat with a brim and ridges. */
export function hardHat(p, colour, badge) {
  dome(p, [[0.5, 0.73, 0.66], [0.51, 0.785, 0.67], [0.44, 0.8, 0.56], [0.43, 0.98, 0.55], [0.34, 1.14, 0.44], [0.14, 1.23, 0.18]], colour);
  peak(p, 0.785, colour, { out: 0.16, wide: 0.42, z: 0.55, drop: 0.02 });
  for (const x of [0, -0.17, 0.17]) put(p, tube([[x, 0.82, 0.5 - Math.abs(x) * 0.2], [x, 1.06 - Math.abs(x) * 0.1, 0.4], [x, 1.25 - Math.abs(x) * 0.4, -0.05], [x, 1.06 - Math.abs(x) * 0.1, -0.5], [x, 0.82, -0.62 + Math.abs(x) * 0.2]], x ? 0.028 : 0.045, colour, "head", { n: 4 }));
  if (badge) put(p, tube([[0, 0.89, 0.49], [0, 0.89, 0.53]], [0.09, 0.07], badge, "head", { n: 6, face: [0, 1, 0] }));
}
/** A uniform cap: a band, a wider crown, a glossy peak and our own diamond badge. */
export function peakedCap(p, { cloth, band, peakColour, badge }) {
  dome(p, [[0.39, 0.73, 0.51], [0.395, 0.88, 0.52]], band);
  dome(p, [[0.39, 0.87, 0.51], [0.5, 1.07, 0.63], [0.49, 1.14, 0.62], [0.2, 1.17, 0.26]], cloth);
  peak(p, 0.76, peakColour, { out: 0.24, wide: 0.37, z: 0.43, drop: 0.08 });
  put(p, tube([[0, 0.925, 0.47], [0, 0.93, 0.53]], [0.085, 0.05], badge, "head", { n: 4, face: [0, 1, 0] }));
  put(p, tube([-62, -40, -20, 0, 20, 40, 62].map((d) => [Math.sin((d * Math.PI) / 180) * 0.41, 0.8, -0.05 + Math.cos((d * Math.PI) / 180) * 0.545]), 0.02, badge, "head", { n: 4, face: [0, 1, 0] }));
}
/** A straw hat with a wide brim and a ribbon. */
export function strawHat(p, straw, ribbon) {
  dome(p, [[0.9, 0.735, 0.98], [0.93, 0.775, 1.01], [0.45, 0.83, 0.57]], straw, { n: 14 });
  dome(p, [[0.44, 0.79, 0.56], [0.39, 1.17, 0.49], [0.28, 1.25, 0.34], [0.08, 1.22, 0.1]], straw, { n: 14 });
  dome(p, [[0.455, 0.83, 0.575], [0.435, 0.95, 0.548]], ribbon, { n: 14, top: false, bottom: false });
}
/** A soft cap with a bill; backwards turns it round. */
export function ballCap(p, colour, { bill = colour, backwards = false, button = bill } = {}) {
  dome(p, [[0.385, 0.72, 0.54], [0.392, 0.86, 0.545], [0.34, 1.03, 0.48], [0.23, 1.12, 0.34], [0.06, 1.16, 0.1]], colour, { z: -0.07 });
  dome(p, [[0.395, 0.72, 0.552], [0.4, 0.8, 0.556]], bill, { z: -0.07, top: false, bottom: false });
  peak(p, 0.775, bill, { out: 0.34, wide: 0.33, z: backwards ? 0.58 : 0.42, drop: 0.05, back: backwards });
  put(p, tube([[0, 1.17, -0.07], [0, 1.21, -0.07]], 0.045, button, "head", { n: 6 }));
}
/** A bicycle helmet with long vents and a chin strap. */
export function bikeHelmet(p, colour, vent, strap) {
  dome(p, [[0.43, 0.76, 0.58], [0.48, 0.88, 0.67], [0.43, 1.1, 0.6], [0.25, 1.23, 0.4], [0.05, 1.26, 0.1]], colour, { z: -0.08 });
  for (const x of [-0.22, 0, 0.22]) { const out = Math.abs(x); put(p, tube([[x, 0.92, 0.6 - out * 0.3], [x, 1.14 - out * 0.15, 0.48 - out * 0.3], [x, 1.285 - out * 0.3, -0.08], [x, 1.14 - out * 0.15, -0.66 + out * 0.3]], [0.035, 0.06, 0.065, 0.035], vent, "head", { n: 4, flat: 0.5, face: [0, 1, 0] })); }
  for (const s of [1, -1]) put(p, tube([[s * 0.4, 0.8, 0.06], [s * 0.37, 0.45, 0.14], [s * 0.24, 0.1, 0.29], [0, -0.035, 0.4]], 0.022, strap, "head", { n: 4, flat: 0.5 }));
}
/** A tied surgical cap. */
export function scrubCap(p, colour, tie = colour) {
  dome(p, [[0.385, 0.75, 0.53], [0.42, 0.95, 0.58], [0.36, 1.13, 0.52], [0.14, 1.2, 0.26]], colour, { z: -0.07 });
  dome(p, [[0.392, 0.75, 0.537], [0.405, 0.83, 0.553]], tie, { z: -0.07, top: false, bottom: false });
  for (const s of [1, -1]) put(p, tube([[0, 0.78, -0.58], [s * 0.11, 0.74, -0.66], [s * 0.15, 0.56, -0.64]], [0.05, 0.045, 0.02], tie, "head", { n: 4 }));
}
