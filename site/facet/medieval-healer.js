// The herbalist: an old healer with a head cloth, a shawl and her plants.
import { WOMAN } from "./heroine-body.js";
import { colours, armHold, holdBoth, grip, add, rod, under, loft } from "./medieval-kit.js";
import { gown, hose, robeBones, pouch, mantle } from "./medieval-wear.js";
import { womanCap, fringe, bun } from "./medieval-hair.js";
import { kerchief } from "./medieval-hats.js";
import { herbs, flask, ball } from "./medieval-goods.js";
import { womanBase, bodice, sleeve, shoes, neckline, face } from "./medieval-woman.js";

export function herbalist() {
  const F = WOMAN, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), move = robeBones(F), hold = holdBoth(armHold("r", { bend: 74, swing: 2, out: 10 }), armHold("l", { bend: 68, swing: 2, out: 7, twist: -20 }));
  put(womanBase(F, { shirt: "linen", sleeve: 6, left: "fist", right: "fist" }), face(H, { wide: 1.07, chin: 0.97, age: true, look: -0.15, eye: { open: 0.046, tilt: 0.03 } }), womanCap(H), under(H, fringe(H, { down: 0.1, width: 0.7 }).slice(0, 2), 0.86), bun(H, { y: 0.42, z: -0.62 }), kerchief(H, { colour: "ochre", edge: "clay" }));
  for (const s of [1, -1]) put(ball([H.at[0] + s * H.high * 0.33, H.at[1] + H.high * 0.25, H.at[2] - 0.006], 0.013, "ochre", "head", 6));
  put(hose(F, "clay"), gown(F, [[1.035, 0.118, 0.095, -0.004], [0.95, 0.175, 0.138, -0.014, 0.02], [0.84, 0.215, 0.17, -0.018, 0.045], [0.55, 0.245, 0.195, -0.014, 0.06], [0.28, 0.268, 0.215, -0.014, 0.065], [0.11, 0.278, 0.228, -0.016, 0.068]], "moss", { hem: "clay" }));
  put(bodice(F, { colour: "clay", trim: "ochre", top: 1.2 }), neckline(F, "linen"));
  put(sleeve(F, [[0.02, 0.006], [0.3, 0.018], [1.0, 0.014], [1.5, 0.03], [1.8, 0.038], [1.81, 0.028], [1.6, 0.006]], "linen"), sleeve(F, [[1.74, 0.042], [1.83, 0.046], [1.832, 0.036], [1.75, 0.032]], "ochre"));
  // A shawl over both shoulders, its ends crossed and tucked in.
  put(mantle("ochre", { y: 1.405, wide: 0.228, deep: 0.152, drop: 0.14, edge: "clay", z: -0.014 }));
  put(gown(F, [[1.052, 0.124, 0.1, -0.004], [1.0, 0.146, 0.116, -0.006], [0.999, 0.134, 0.104, -0.006]], "leather", { bones: move }));
  // What she carries at the belt: bunches of herbs, two flasks, a bag.
  put(herbs([-0.13, 0.97, 0.175], { leaf: "moss2", tie: "leather", bloom: "clay" }), herbs([-0.215, 0.965, 0.06], { leaf: "moss2", tie: "leather", bloom: "bloom", size: 0.9 }));
  put(flask([0.13, 0.93, 0.172], { glass: "glass", cork: "leather", band: "ochre", size: 1.1 }), pouch([0.205, 0.9, 0.06], "leather", "clay", "ochre", { angle: 1.25, size: 1.15 }));
  put(shoes(F, "leather", "dark"));
  // A bowl with a pestle in the left hand, a bunch of flowers in the right.
  const l = grip(F, hold, "l", 0.84), at = add(l.at, [-0.035, 0.035, 0.02]), bowl = [loft([[-0.035, 0.035, 0.035], [0.0, 0.074, 0.074], [0.035, 0.082, 0.082], [0.036, 0.066, 0.066], [0.01, 0.05, 0.05]], l.bone, { at, colour: (r) => (r > 1 ? "leather" : "clay"), n: 10, top: false }), loft([[0.012, 0.055, 0.055], [0.04, 0.02, 0.02]], l.bone, { at, colour: "moss2", n: 8 }), rod([[add(at, [0.01, 0.02, 0]), 0.018], [add(at, [0.06, 0.13, 0.02]), 0.011]], l.bone, "linen")];
  put(bowl.map((p) => ({ ...p, points: p.points.map(l.back) })));
  const r = grip(F, hold, "r", 0.84);
  put(herbs(add(r.at, [0, 0.01, 0.012]), { leaf: "moss2", tie: "leather", bloom: "bloom", bone: r.bone, down: -1, size: 1.15 }).map((p) => ({ ...p, points: p.points.map(r.back) })));
  return { name: "Herbalist", frame: F, pieces: out, hold, palette: colours({ tone: "deep", hair: [206, 200, 196], lip: [130, 62, 60], moss: [78, 96, 66], moss2: [122, 156, 82], clay: [164, 82, 56], ochre: [212, 156, 60], linen: [232, 222, 198], leather: [126, 84, 54], glass: [122, 156, 82], bloom: [232, 222, 198] }) };
}
