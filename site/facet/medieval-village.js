// The village: a woman with a basket of bread and apples.
import { strip } from "./wear.js";
import { WOMAN } from "./heroine-body.js";
import { colours, armHold, holdBoth, standing, mix, add } from "./medieval-kit.js";
import { gown, hose, robeBones } from "./medieval-wear.js";
import { womanCap, fringe, braid } from "./medieval-hair.js";
import { kerchief } from "./medieval-hats.js";
import { basket } from "./medieval-goods.js";
import { womanBase, bodice, neckline, sleeve, shoes, front, face } from "./medieval-woman.js";

export function villager() {
  const F = WOMAN, { joints: J } = F, out = [], put = (...l) => out.push(...l.flat()), hold = holdBoth(armHold("l", { bend: 82, swing: 4, out: 10 }));
  put(womanBase(F, { shirt: "linen", sleeve: 3, left: "fist" }), face(F.head), womanCap(F.head), fringe(F.head, { down: -0.12 }), braid(F.head, { over: -1, tie: "green" }), kerchief(F.head, { colour: "green", edge: "linen" }));
  put(sleeve(F, [[0.12, 0.004], [0.34, 0.024], [0.74, 0.02], [0.9, 0.008]], "linen"), sleeve(F, [[0.88, 0.003], [0.9, 0.017], [1.08, 0.018], [1.1, 0.002]], "linen"));
  put(neckline(F, "linen"), bodice(F, { colour: "green", trim: "leather", lace: "linen" }));
  // Straps of the bodice over the shoulders.
  for (const s of [1, -1]) put(strip([[s * 0.075, 1.19, front(0.075, 1.19, 0.022)[2]], [s * 0.09, 1.27, front(0.09, 1.27, 0.012)[2]], [s * 0.095, 1.345, front(0.095, 1.345, 0.01)[2]], [s * 0.092, 1.4, 0.012], [s * 0.086, 1.395, -0.085]].map((p) => [...p, 0.016]), "green", "chest", { look: [0, 0.4, 1], thick: 0.008 }));
  const move = robeBones(F);
  put(hose(F, "linen"), gown(F, [[1.035, 0.115, 0.092, -0.004], [0.97, 0.165, 0.128, -0.012], [0.87, 0.205, 0.16, -0.016, 0.035], [0.6, 0.245, 0.19, -0.01, 0.055], [0.32, 0.282, 0.228, -0.016, 0.065], [0.14, 0.3, 0.248, -0.018, 0.07]], "rust", { hem: "leather" }));
  put(gown(F, [[1.052, 0.118, 0.095, -0.004], [1.0, 0.138, 0.108, -0.006], [0.999, 0.13, 0.1, -0.006]], "leather", { bones: move }));
  put(strip([[0, 1.02, 0.112, 0.078], [0, 0.9, 0.165, 0.098], [0, 0.66, 0.194, 0.12], [0, 0.45, 0.212, 0.132], [0, 0.34, 0.222, 0.136]], (r) => (r === 3 ? "green" : "linen"), move, { thick: 0.016, point: 0.012 }));
  put(shoes(F, "leather", "dark"));
  const arm = standing(F, hold, "forearm_l"), under = arm.world(mix(J.elbow, J.wrist, 0.62));
  put(basket({ ...arm, at: under, bone: "forearm_l" }, { weave: "straw", rim: "leather", bread: "crust", fruit: "apple", cloth: "linen" }, add(under, [0.01, -0.2, 0.015])));
  return { name: "Village woman", frame: F, pieces: out, hold, palette: colours({ tone: "fair", hair: [172, 82, 40], lip: [202, 108, 96], iris: [76, 112, 82], linen: [236, 224, 198], green: [76, 112, 82], rust: [164, 76, 52], leather: [124, 80, 52], straw: [206, 162, 92], crust: [206, 162, 92], apple: [190, 56, 46] }) };
}
