// Cloth cut in clear planes of light and dark, as the picture shows the coat: light where a form faces front or back,
// dark where it turns away, and bands across: under the shoulder, under the belt, at the hem.
import { G, R, css, mix, trace } from "../painted/people/brush.js";

// Round the body, by degrees from the front (180 the back), the same on both sides: [up to, tone]. -1 the deepest, 1 the lightest.
// Down the piece: [up to this share, tone]. Both are added.
const PLANES = {
  bodice: { from: 0, to: 360, round: [[12, 0.45], [34, 1.05], [52, -0.25], [78, -0.95], [118, -1], [136, -0.4], [158, 0.3], [180, 0.65]], down: [[0.32, 0.25], [0.46, -0.6], [0.6, 0.25], [0.74, -0.3], [1, -1.5]] },
  skirt: { from: 40, to: 320, round: [[46, -0.6], [60, 0.55], [72, -0.25], [84, 0.45], [104, -1.05], [122, -0.5], [140, 0], [160, 0.4], [180, 0.7]], down: [[0.14, -1.15], [0.27, -0.5], [0.42, 0.1], [0.57, -0.42], [0.72, 0.1], [0.86, -0.3], [1, 0.05]] },
  // A sleeve differs inside and outside: the light lies on its outer half, the side towards the body is deep.
  sleeve: { from: 180, to: 540, round: [[14, 0.35], [44, 0.75], [64, 0.0], [90, -0.85], [116, -0.85], [136, 0.0], [166, 0.75], [180, 0.35]], inner: [[12, -0.2], [34, -0.75], [90, -1.35], [146, -1.35], [168, -0.75], [180, -0.2]], down: [[0.24, 0.05], [0.45, -0.75], [0.62, 0.3], [0.8, 0.0], [1, -1.1]] },
  // A band has no round: it changes along its way, as the cloth turns over the shoulder and the chest.
  band: { from: 0, to: 0, round: [[180, 0]], down: [[0.1, -0.5], [0.22, 0.1], [0.34, -0.35], [0.45, 0.3], [0.55, -0.15], [0.66, 0.6], [0.76, 0.1], [0.87, -0.45], [1, -0.85]] },
};
const at = (list, v) => (list.find(([to]) => v <= to) || list[list.length - 1])[1];
/** The tone of a strip of the net: -1 to 1 at an angle, folded to one side of the body unless the inner side has tones of its own. */
export const roundTone = (kind, degrees) => { const a = ((degrees % 360) + 360) % 360; return at((a > 180 && PLANES[kind].inner) || PLANES[kind].round, a > 180 ? 360 - a : a); };

/** Lays the planes on a chart; the columns are the net's own, so every tone ends at an edge of the form. tone: [base, dark, light]. */
export function paintPlanes(c, { W, H, cols, planes }, [base, dark, light]) {
  const { from, to, down } = PLANES[planes], deep = mix(dark, [44, 16, 12], 0.5), ramp = (v) => (v < -1 ? mix(dark, deep, Math.min(1, -v - 1)) : v < 0 ? mix(base, dark, -v) : mix(base, light, Math.min(1, v * 0.8)));
  for (let x = 0; x < cols; x += 1) {
    const strip = roundTone(planes, from + ((to - from) * (x + 0.5)) / cols) + G() * 0.1, tilt = (R() - 0.5) * 0.02;
    let top = 0;
    for (const [end, band] of down) {
      const v = strip + band + G() * 0.07, l = (x / cols) * W, r = ((x + 1) / cols) * W, y = (s, side) => (s === 0 || s === 1 ? s : s + tilt * side) * H;
      trace(c, [[l - 0.4, y(top, -1)], [r + 0.4, y(top, 1)], [r + 0.4, y(end, 1)], [l - 0.4, y(end, -1)]]); c.fillStyle = css(ramp(v), 0.9); c.fill(); top = end;
    }
  }
}
