// The face, painted by hand in the flat of the head (atlas.mjs, HEAD): calm skin, the planes of the skull, then shade, last thin lines.
import { css, fold, ink, mix, trace } from "../painted/people/brush.js";
import { HEAD } from "./atlas.mjs";

const hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
export function paintFace(c, { W, H }, { skin: [base, shade, light] }, form = {}) {
  // A place on the face, x to his left and y up, in shares of the head's height.
  const at = ([x, y]) => [(0.5 + Math.atan2(x, 0.44 - 2.3 * x * x) / (2 * Math.PI)) * W, ((HEAD.top - y) / (HEAD.top - HEAD.low)) * H], both = (draw) => { draw(1); draw(-1); };
  const area = (points, colour, a) => { trace(c, points.map(at)); c.fillStyle = css(colour, a); c.fill(); };
  const mid = mix(base, shade, 0.42), low = mix(base, shade, 0.72), red = mix(shade, [190, 60, 30], 0.3);
  // Large planes: the crown turns away, the sides of the head lie in shade, brow and cheeks in the light.
  c.fillStyle = css(mid, 0.72); c.fillRect(0, 0, W * 0.345, H); c.fillRect(W * 0.655, 0, W * 0.345, H);
  both((s) => { const u = (k) => (0.5 + s * k) * W, v = (y) => ((HEAD.top - y) / (HEAD.top - HEAD.low)) * H; trace(c, [[u(0.13), v(0.83)], [u(0.155), v(0.8)], [u(0.2), v(0.78)], [u(0.215), v(0.5)], [u(0.19), v(0.22)], [u(0.155), v(0.22)], [u(0.16), v(0.5)]]); c.fillStyle = css(low, 0.5); c.fill(); });
  // The crown: its edge runs in steps over the forehead, lowest in the middle.
  trace(c, [[0, 0], [W, 0], [W, H * 0.25], [W * 0.68, H * 0.27], [W * 0.635, H * 0.262], [W * 0.57, H * 0.235], [W * 0.535, H * 0.262], [W * 0.465, H * 0.262], [W * 0.43, H * 0.235], [W * 0.365, H * 0.262], [W * 0.32, H * 0.27], [0, H * 0.25]]); c.fillStyle = css(mid, 0.5); c.fill();
  area([[-0.19, 0.81], [0.19, 0.81], [0.2, 0.6], [-0.2, 0.6]], light, 0.6);
  both((s) => { area([[s * 0.06, 0.5], [s * 0.2, 0.5], [s * 0.22, 0.38], [s * 0.15, 0.26], [s * 0.08, 0.3]], light, 0.4); area([[s * 0.24, 0.36], [s * 0.29, 0.42], [s * 0.3, 0.2], [s * 0.18, 0.2]], low, 0.7); });
  // The nose: a light ridge, a broad warm underside.
  area([[-0.03, 0.56], [0.03, 0.56], [0.045, 0.37], [-0.045, 0.37]], light, 0.45);
  const n = form.face?.nose === "broad" ? 1.25 : 1; area([[-0.055 * n, 0.35], [0.055 * n, 0.35], [0.09 * n, 0.26], [0.05, 0.22], [-0.05, 0.22], [-0.09 * n, 0.26]], red, 0.8);
  // Under the brow and round the eyes.
  both((s) => { area([[s * 0.05, 0.56], [s * 0.27, 0.6], [s * 0.25, 0.525], [s * 0.07, 0.5]], red, 0.75); });
  area([[-0.1, 0.16], [0.1, 0.16], [0.07, 0.07], [-0.07, 0.07]], low, 0.7);
  // Lines last: two creases on the forehead, the fold from the nose, the ear's shadow.
  const line = hex(mix(shade, [60, 20, 20], 0.35));
  ink(c, [[-0.1, 0.72], [0, 0.712], [0.1, 0.72]].map(at), 1.8, line, { a: 0.3 }); both((s) => { ink(c, [[s * 0.025, 0.63], [s * 0.03, 0.57]].map(at), 2.2, line, { a: 0.55 }); fold(c, [[s * 0.1, 0.3], [s * 0.16, 0.24], [s * 0.19, 0.16]].map(at), 2.4, line, 0.5); });
}
