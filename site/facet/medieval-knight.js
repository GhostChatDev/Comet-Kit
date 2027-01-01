// Arms and armour: a knight in plate.
import { strip, wraps, disc, band } from "./wear.js";
import { BROAD, colours, manHead, neck, fists, trunkOf, loft, grip, add } from "./medieval-kit.js";
import { cape, belt, boots, gown, hung } from "./medieval-wear.js";
import { beard } from "./medieval-hair.js";
import { helm } from "./medieval-hats.js";
import { sword, heater } from "./medieval-arms.js";

/** Plates on the shoulder: three lames that overlap, going with the upper arm. */
function pauldrons(J) {
  const lame = (a, z, off, edge) => wraps(J, "arm", [[a, off * 0.2], [a + (z - a) * 0.4, off], [z - 0.05, off * 0.95], [z, off * 0.9], [z - 0.01, off * 0.3]], (r) => (r === 2 || r === 3 ? edge : "steel"), { size: 1.26, top: true }).map((p, i) => ({ ...p, bones: p.points.map(() => [[`upperarm_${i ? "r" : "l"}`, 0.8], ["chest", 0.2]]) }));
  return [...lame(-0.36, 0.2, 0.07, "gold"), ...lame(0.14, 0.36, 0.05, "steel"), ...lame(0.3, 0.5, 0.034, "gold")];
}
export function knight() {
  const F = BROAD, { joints: J, spine: Y, head: H } = F, out = [], put = (...l) => out.push(...l.flat()), hang = hung(Y, J), T = trunkOf(1.14, 1.22);
  put(manHead(H, { frown: 0.9, brow: 1.2 }), neck(1.05), beard(H, { style: "short" }), helm(H, { colour: "steel", dark: "iron", trim: "gold", plume: "red" }));
  put(loft([[1.46, 0.15, 0.125, -0.012], [1.5, 0.118, 0.108, -0.006], [1.545, 0.09, 0.09, 0.006]], (p) => [["chest", 1]], { colour: (r) => (r ? "iron" : "steel"), n: 10, top: false, bottom: false }));
  // The breastplate with a ridge down its middle.
  const plate = band([[1.5, 0.0], [1.44, 0.016], [1.36, 0.022], [1.27, 0.024], [1.17, 0.012], [1.06, 0.008], [1.0, 0.01]], Y, "steel", { table: T, top: true });
  plate.points = plate.points.map(([x, y, z]) => (Math.abs(x) < 0.01 && z > 0 ? [x, y, z + 0.02] : [x, y, z]));
  put(plate, pauldrons(J));
  // Arms: mail under, plate over it, a flared cuff, iron gloves.
  put(wraps(J, "arm", [[0.0, 0.004], [0.5, 0.0], [1.0, 0.002], [1.4, 0.0], [1.95, -0.002]], "iron", { size: 1.22 }), wraps(J, "arm", [[0.46, 0.002], [0.47, 0.016], [0.86, 0.012], [0.87, 0.0]], "steel", { size: 1.22 }), wraps(J, "arm", [[1.14, 0.002], [1.16, 0.018], [1.5, 0.016], [1.76, 0.012], [1.77, 0.03], [1.94, 0.048], [1.93, 0.01]], (r) => (r === 3 || r === 4 ? "gold" : "steel"), { size: 1.22 }));
  for (const [i, s] of [1, -1].entries()) put(disc(add([s * J.elbow[0], J.elbow[1], J.elbow[2]], [s * 0.05, 0, -0.035]), [s * 0.8, 0, -0.55], [[0.062, -0.02], [0.056, 0.02], [0.024, 0.042], [0.008, 0.062]], (r) => (r === 0 ? "gold" : "steel"), i ? "forearm_r" : "forearm_l", { n: 8 }));
  put(fists(J, 1.2, "iron"));
  // Hips and legs.
  put(wraps(J, "leg", [[-0.05, 0.01], [0.5, 0.0], [1.0, 0.004], [1.5, -0.002], [1.95, -0.004]], "iron", { size: 1.18 }), wraps(J, "leg", [[0.22, 0.004], [0.24, 0.022], [0.62, 0.02], [0.86, 0.016], [0.87, 0.004]], "steel", { size: 1.18 }), wraps(J, "leg", [[0.86, 0.008], [0.9, 0.026], [1.0, 0.038], [1.1, 0.026], [1.14, 0.008]], (r) => (r === 0 || r === 3 ? "gold" : "steel"), { size: 1.18 }), wraps(J, "leg", [[1.12, 0.002], [1.14, 0.018], [1.34, 0.02], [1.7, 0.01], [1.86, 0.012]], "steel", { size: 1.18 }));
  for (const [i, x] of [J.knee[0], -J.knee[0]].entries()) put(disc([x, J.knee[1], J.knee[2] + 0.085], [0, 0, 1], [[0.052, -0.022], [0.042, 0.016], [0.014, 0.038]], "steel", i ? "shin_r" : "shin_l", { n: 6 }));
  put(boots(F, { colour: "steel", sole: "iron", top: 1.82, point: 0.035, size: 1.18 }));
  const lames = [[1.0, 0.215, 0.168, 0], [0.91, 0.25, 0.2, 0], [0.908, 0.234, 0.186, 0], [0.82, 0.268, 0.214, 0]];
  put(gown(F, lames, "steel", { n: 12, bones: hang, hem: "gold" }));
  // The blue tabard, split at the sides, with a gold hem and a tower.
  const coat = (line, look) => strip(line, (r) => (r === line.length - 3 ? "gold" : "blue"), (p) => (p[1] > Y.hips ? [[p[1] > 1.18 ? "chest" : "spine", 1]] : hang(p)), { look, thick: 0.016 });
  put(coat([[0, 1.43, 0.192, 0.105], [0, 1.33, 0.23, 0.118], [0, 1.2, 0.215, 0.115], [0, 1.04, 0.168, 0.11], [0, 0.93, 0.225, 0.13], [0, 0.82, 0.246, 0.145], [0, 0.66, 0.245, 0.155], [0, 0.62, 0.246, 0.157], [0, 0.55, 0.247, 0.158]], [0, 0, 1]));
  put(coat([[0, 1.0, -0.17, 0.13], [0, 0.86, -0.235, 0.145], [0, 0.66, -0.235, 0.155], [0, 0.62, -0.236, 0.157], [0, 0.55, -0.237, 0.158]], [0, 0, -1]));
  const badge = (x, y, w, h) => ({ points: [[x - w, y - h, 0], [x + w, y - h, 0], [x + w, y + h, 0], [x - w, y + h, 0]].map(([a, b]) => [a, b, 0.252 - Math.abs(b - 1.31) * 0.22]), faces: [{ v: [0, 1, 2, 3], c: "gold" }], bones: Array(4).fill([["chest", 1]]), open: true });
  put(badge(0, 1.3, 0.042, 0.05), badge(0, 1.358, 0.058, 0.01), [-0.044, 0, 0.044].map((x) => badge(x, 1.384, 0.014, 0.018)));
  put(belt(Y, T, "leather", "gold", { y: 0.975, off: 0.04, size: 1.15 }));
  put(cape(F, { colour: "red", edge: "gold", hem: 0.3, wide: 0.27, spread: 0.12, top: 1.48, back: -0.19, out: -0.19 }));
  for (const s of [1, -1]) put(disc([s * 0.13, 1.45, 0.168], [s * 0.25, 0.4, 1], [[0.032, -0.012], [0.034, 0.012], [0.016, 0.024]], "gold", "chest", { n: 6 }));
  put(sword(grip(F, {}, "r", 1.2), { way: [-0.06, -0.62, 0.78], flat: [1, 0, 0], long: 0.78, blade: "steel", metal: "gold", hilt: "leather" }), heater(F, { field: "blue", rim: "steel", device: "gold", back: "leather", size: 1.05 }));
  return { name: "Knight", frame: F, pieces: out, palette: colours({ tone: "tan", hair: [70, 46, 38], steel: [184, 192, 204], iron: [100, 108, 124], blue: [50, 80, 148], gold: [220, 170, 70], red: [172, 50, 46], leather: [112, 72, 50] }) };
}
