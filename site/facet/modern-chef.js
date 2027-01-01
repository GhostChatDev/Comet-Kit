// The chef: a tall pleated hat, a double-breasted jacket, a red neckcloth, a striped apron, a pan and a whisk.
import { onTrunk, block } from "./wear.js";
import { begin, finish, face, patch, arms, hands, holdArm } from "./modern-base.js";
import { trousers, shoes } from "./modern-wear.js";
import { neckband, front, plate, buttons, pocket, apron } from "./modern-tops.js";
import { shortHair, beard } from "./modern-hair.js";
import { toque } from "./modern-hats.js";
import { pan, whisk } from "./modern-tools.js";

export function chef() {
  const p = begin({ name: "Chef", tone: [[244, 190, 152], [208, 136, 112]], hair: [150, 76, 42], wide: 1.2, tall: 0.985,
    colours: { shade: [190, 192, 202], red: [192, 52, 44], grey: [78, 82, 100], apron: [60, 96, 140], silver: [176, 186, 198], yolk: [244, 180, 44] } });
  holdArm(p, "r", { forward: 4, bend: 72, turnIn: 2, out: 12 }); holdArm(p, "l", { forward: -2, bend: 58, turnIn: 4, out: 12 });
  face(p, { brow: 1.3, frown: -0.3 }); shortHair(p, "hat"); beard(p, "short");
  // The white jacket in flat rings: one front laid over the other, two rows of buttons.
  const rows = [1.53, 1.47, 1.38, 1.28, 1.17, 1.08, 1.0].map((y) => [y, 0]);
  front(p, rows, "white", { off: 0.022 });
  patch(p, [[1.47, 1.3, 1.75], [1.38, 1.5, 1.9], [1.28, 1.6, 2.0], [1.17, 1.65, 2.0], [1.08, 1.7, 2.0], [1.0, 1.7, 2.0]], "shade", { off: 0.026, thick: 0.006, steps: 1 });
  for (const u of [-0.9, 0.9]) buttons(p, [1.33, 1.25, 1.16, 1.07], "grey", { u, off: 0.032, r: 0.011 });
  // The neckcloth: a band round the neck and one flat three-cornered cloth with a fold down its middle.
  neckband(p, "red", { high: 0.026, wide: 1.04 });
  const on = (u, y, off) => onTrunk(u, y, off, p.table), mid = [0, 1.37, on(0, 1.37, 0.05)[2]], top = [0, 1.505, on(0, 1.49, 0.04)[2]];
  for (const s of [1, -1]) { const corner = [s * 0.098, 1.49, on(s * 1.7, 1.47, 0.038)[2] + 0.01]; plate(p, s > 0 ? [top, mid, corner] : [top, corner, mid], "red"); }
  p.put(block([0, 1.49, top[2] + 0.004], [0.022, 0.018, 0.014], "red", "chest", { cut: 0.35 }));
  pocket(p, 2.7, 1.33, "white", { flap: "shade", off: 0.02, wide: 0.5, high: 0.06 });
  arms(p, [[-0.34, -0.012, "white"], [0.08, 0.01, "white"], [0.6, 0.012, "white"], [1.02, 0.014, "white"], [1.03, 0.028, "shade"], [1.24, 0.026, "shade"], [1.25, 0.002, "skin"], [1.6, 0, "skin"], [1.97, 0, "skin"]]);
  hands(p, { left: "fist", right: "fist", size: 1.16 });
  trousers(p, "grey", { fit: 0.018, waist: 1.0 });
  apron(p, "apron", "white", { low: 0.52, bib: false, off: 0.052, stripe: "shade" });
  shoes(p, { upper: "dark", sole: "shade", toe: "dark", high: 0.11, thick: 0.034, broad: 1.2 });
  toque(p); pan(p, "r"); whisk(p, "l");
  return finish(p);
}
