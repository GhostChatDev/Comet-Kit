// One colour becomes three: the base, a dark that goes to blue violet or wine (never grey), a warmer light.
import { hex, mix } from "./brush.js";
import { INK } from "./walker-colours.js";
const code = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");

export function three(base, soft = 0) {
  const c = hex(base), lum = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;
  let d = mix([c[0] * .58, c[1] * .42, c[2] * .72], "#3a1a6a", .28);
  d = mix(d, c, soft + .22 * lum);
  d[2] = Math.max(d[2], d[1] + 12);                                         // always bluer than green
  if ((Math.max(...d) - Math.min(...d)) / Math.max(...d) < .3) d = [d[0] * .95, d[1] * .78, d[2] * 1.08];
  return [base, code(d), code(mix(c, "#fff0b4", lum < .25 ? .3 : .45))];
}

// All colours of a person: C.top = [base, dark, light]; P("top", {...}) = what the brush wants.
export function palette(colours) {
  const C = {};
  for (const [k, v] of Object.entries(colours)) if (v) C[k] = three(v, k === "skin" ? .16 : 0);
  return paletteOf(C);
}
export const paletteOf = (C) => ({ C, P: (k, o = {}) => ({ key: k, base: C[k][0], dark: C[k][1], light: C[k][2], rim: "#8fb8ff", rimAt: [3, -2], inkc: INK, ...o }) });
