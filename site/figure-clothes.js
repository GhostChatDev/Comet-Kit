// Clothes of the figures, cut and sewn for each style's own body. Every kind of hero has its own.
import { shade } from "./block-hero.js";
import { ball, plate, sheet, stack, stroke, tube } from "./figure-mesh.js";
import { tailor } from "./figure-tailor.js";

const GOLD = "#e8c547", CREAM = "#f4efe2", LEATHER = "#7a4b2b", RED = "#c23b32", STEEL = "#c3cad6", INK = "#252a38", FUR = "#b99a76";
const TAU = Math.PI * 2;

const CUTS = {
  knight(f, t, main) {
    const { b, put, x, sx, sz, legX, CY, low, part } = f, light = shade(main, 1.3), dark = shade(main, 0.72);
    t.wrap(main, 0.12, 0.86, { lift: 0.5, thick: 0.6 });
    for (const v of [0.14, 0.86]) t.wrap(light, v - 0.035, v + 0.035, { lift: 0.66, thick: 0.5 });
    t.on(RED, [[-0.42, 0.72], [0.42, 0.72], [0.4, 0.42], [0.2, 0.24], [0, 0.14], [-0.2, 0.24], [-0.4, 0.42]], 0.72);
    t.box(GOLD, -0.07, 0.2, 0.07, 0.68, 0.92); t.box(GOLD, -0.3, 0.46, 0.3, 0.56, 0.92);
    t.collar(light, 0.9);
    t.skirt(dark, 0.3, { wide: 0.2, hem: light });
    t.each((s, k) => {
      const r = b.arm[0];
      if (part(`arm_${s}`)) {
        put(`arm_${s}`, light, () => ball([sx[s] + k * r * 0.12, CY, sz + r * 0.35], [r * 1.34, r * 1.4, r * 1.1], low ? 7 : 20, low ? 4 : 10));
        t.band(`arm_${s}`, sx[s] + k * r * 0.1, sz - r * 0.55, r * 1.3, dark, 0.7);
      }
      if (part(`fore_${s}`)) t.band(`fore_${s}`, x[s], (f.elbow + f.wrist) / 2, b.arm[1] * 1.28, light, (f.elbow - f.wrist) * 0.55);
      if (part(`shin_${s}`)) { put(`shin_${s}`, light, () => ball([legX[s], CY + b.leg[1] * 0.55, b.knee - 0.4], [b.leg[1] * 0.85, b.leg[1] * 0.75, b.leg[1] * 0.95], low ? 6 : 16, low ? 4 : 8)); t.band(`shin_${s}`, legX[s], (b.knee + b.ankle) / 2, b.leg[1] * 1.14, main, (b.knee - b.ankle) * 0.5); }
    });
    return { sleeve: shade(main, 0.85) };
  },
  wizard(f, t, main) {
    const { b, put, x, CY, elbow, wrist, low, part } = f;
    t.skirt(shade(main, 0.92), 0.84, { wide: 0.26, hem: GOLD, folds: 9 });
    t.box(shade(main, 1.28), -0.24, 0.02, 0.24, 0.8);
    for (const [u, v, r] of [[-0.58, 0.62, 1], [0.6, 0.4, 0.8], [0, 0.45, 1.05]]) t.star(GOLD, u, v, r * f.k * 1.25, 0.4);
    t.collar(GOLD, 0.9);
    t.each((s) => { // sleeves that open like bells
      if (!part(`fore_${s}`)) return;
      const r = b.arm[1], cone = (a, z, c, e) => () => tube([[...f.armAt(s, a), a, c], [...f.armAt(s, z), z, e]], { sides: low ? 7 : 22, steps: 1, round: false });
      put(`fore_${s}`, main, cone(elbow + 0.4, wrist - 0.4, r * 1.12, r * 1.95)); put(`fore_${s}`, GOLD, cone(wrist + 0.5, wrist - 0.6, r * 1.9, r * 2.05));
    });
  },
  robot(f, t) {
    const { b, put, x, sx, sz, CY, shoulder, elbow, low, part } = f;
    t.box("#39445a", -0.62, 0.22, 0.62, 0.78, 0.4);
    t.dot("#7ef0ff", -0.3, 0.6, t.W * 0.14, 0.65); t.dot("#ffb347", 0.3, 0.6, t.W * 0.14, 0.65);
    for (let i = 0; i < 3; i += 1) t.box(i < 2 ? "#7ef0ff" : "#58667f", -0.42 + i * 0.3, 0.3, -0.2 + i * 0.3, 0.4, 0.65);
    t.collar(STEEL, 1);
    t.each((s) => { if (part(`arm_${s}`)) { put(`arm_${s}`, STEEL, () => ball([sx[s], CY, sz], [b.arm[0] * 1.35, b.arm[0] * 1.35, b.arm[0] * 1.35], low ? 7 : 20, low ? 5 : 11)); for (const z of [0.3, 0.6]) t.band(`arm_${s}`, x[s], elbow + (shoulder - elbow) * z, b.arm[0] * 1.13, "#39445a", 0.5); } });
  },
  adventurer(f, t, main) {
    t.on(CREAM, [[-0.34, 0.98], [0.34, 0.98], [0, 0.3]], 0.2);
    t.skirt(main, 0.2, { wide: 0.2, hem: shade(main, 0.75), open: 0.12 });
    for (const u of [-0.62, 0.62]) { t.seam(LEATHER, [[u * 0.9, 0.96], [u, 0.5], [u, 0.03]], 0.62, 0.3); t.button(u, 0.5, GOLD, 0.5 * f.k); }
    t.collar(RED, 1.1, 0.9);
    t.on(RED, [[-0.4, 0.94], [0.4, 0.94], [0.08, 0.56], [-0.08, 0.56]], 0.7);
    t.seam(shade(main, 0.75), [[0, 0.3], [0, 0.03]], 0.14);
  },
  archer(f, t, main) {
    t.on(CREAM, [[-0.24, 0.98], [0.24, 0.98], [0, 0.46]], 0.2);
    for (let i = 0; i < 3; i += 1) t.seam(LEATHER, [[-0.17 + i * 0.045, 0.86 - i * 0.12], [0.17 - i * 0.045, 0.8 - i * 0.12]], 0.13, 0.35);
    t.skirt(main, 0.36, { wide: 0.26, hem: shade(main, 1.35), folds: 7 });
    t.strap(LEATHER, 0.66, -0.62, 0.7 * f.k + 0.15);
    t.collar(shade("#35683a", 1.05), 1.1, 0.8);
    bracers(f, t, LEATHER);
  },
  ninja(f, t, main) {
    const { b, legX, part } = f;
    for (const [u, lift] of [[1, 0.25], [-1, 0.5]]) t.on(shade(main, u > 0 ? 1.18 : 1.3), [[-0.7 * u, 0.97], [-0.28 * u, 0.98], [0.66 * u, 0.1], [0.3 * u, 0.02], [-0.74 * u, 0.02]], lift);
    t.seam("#8d96a8", [[0.3, 0.97], [0, 0.66], [-0.5, 0.06]], 0.16, 0.68);
    t.skirt(shade(main, 1.1), 0.2, { wide: 0.22, open: 0.4 });
    bracers(f, t, "#5b6378");
    t.each((s) => { if (part(`shin_${s}`)) for (const k of [0.3, 0.55, 0.8]) t.band(`shin_${s}`, legX[s], b.ankle + (b.knee - b.ankle) * k, b.leg[1] * 1.08, "#8d96a8", 0.55); });
  },
  farmer(f, t, main) {
    const denim = f.colour("leg_l");
    for (const [v, tone] of [[0.25, 0.8], [0.5, 1.2], [0.75, 0.8]]) t.wrap(shade(main, tone), v - 0.035, v + 0.035, { lift: 0.06, thick: 0.3 });
    t.on(denim, [[-0.52, 0], [0.52, 0], [0.46, 0.62], [-0.46, 0.62]], 0.4);
    t.box(shade(denim, 0.82), -0.24, 0.24, 0.24, 0.5, 0.58);
    for (const u of [-1, 1]) { t.seam(denim, [0.58, 0.68, 0.79, 0.89].map((v) => [u * (0.26 + v * 0.24), v]), 0.62, 0.35); t.seam(denim, [0.02, 0.2, 0.4, 0.6, 0.76, 0.89].map((v) => [u * (0.18 + v * 0.33), v]), 0.62, 0.4, true); t.button(u * 0.4, 0.57, GOLD, 0.5 * f.k); }
    t.collar(shade(main, 1.15), 0.7);
  },
  pirate(f, t, main) {
    coat(f, t, main, 0.56, { gap: 0.42, hem: GOLD });
    for (let i = 0; i < 3; i += 1) t.seam("#3a2c28", [[-0.1, 0.8 - i * 0.16], [0.1, 0.74 - i * 0.16]], 0.12);
    for (const u of [-1, 1]) for (let i = 0; i < 3; i += 1) t.button(u * 0.52, 0.18 + i * 0.2, GOLD, 0.48 * f.k + 0.05);
    epaulettes(f, t, GOLD);
    t.collar(CREAM, 0.8);
    return { shirt: CREAM, sleeve: main, cuff: GOLD };
  },
  viking(f, t, main) {
    const { b, trunk, put, chest, low, x, part } = f;
    t.skirt(main, 0.38, { wide: 0.24, hem: GOLD, folds: 6 });
    t.strap(LEATHER, -0.6, 0.62, 0.85 * f.k + 0.1);
    for (const u of [-0.45, 0, 0.45]) t.seam(shade(main, 0.68), [[u, 0.1], [u, 0.6]], 0.13, 0.12);
    const many = low ? 9 : 20; // a collar of fur, tuft by tuft
    for (const [v, r, c] of [[0.96, 1.5, 1], [0.83, 1.35, 0.86]]) for (let i = 0; i < many; i += 1) { const a = ((i + (c < 1 ? 0.5 : 0)) / many) * TAU, p = trunk.at(a, t.Z(v), 0.2), q = trunk.at(a, t.Z(v) - r * 1.35, 1.1); put(chest, shade(FUR, c * (i % 2 ? 1.06 : 0.94)), () => tube([[...p, r * 0.95 * f.k], [...q, r * 0.18]], { sides: low ? 4 : 7, steps: low ? 1 : 3, round: !low })); }
    t.each((s) => { if (part(`arm_${s}`)) t.band(`arm_${s}`, x[s], f.elbow + (f.shoulder - f.elbow) * 0.45, b.arm[0] * 1.14, GOLD, 0.8); });
    bracers(f, t, LEATHER);
    return { sleeve: f.skin };
  },
  samurai(f, t, main) {
    const { b, put, sx, sz, CY, CX, hips, shoulder, part } = f, rows = 5;
    for (let i = 0; i < rows; i += 1) t.wrap(shade(main, i % 2 ? 1.16 : 0.94), i * 0.17 + 0.01, i * 0.17 + 0.185, { lift: 0.75 - i * 0.05, thick: 0.6 });
    for (let i = 0; i < rows; i += 1) for (const u of [-0.5, 0, 0.5]) t.seam(GOLD, [[u, i * 0.17 + 0.04], [u, i * 0.17 + 0.14]], 0.16, 0.85);
    t.collar(CREAM, 0.9);
    const drop = (b.hip - 2) * 0.36, wide = b.hips * 0.62; // plates that hang from the belt
    for (const [u, back] of [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) for (let i = 0; i < 3; i += 1) put(hips, i === 2 ? GOLD : shade(main, i % 2 ? 1.16 : 0.94), () => plate([[-wide / 2, 0], [wide / 2, 0], [wide * 0.55, -drop / 3], [-wide * 0.55, -drop / 3]], [CX + u * wide * 1.05, CY + (back ? -1 : 1) * (b.depth + 1 + i * 0.6 - Math.abs(u) * 0.7), b.hip + 0.6 - (i * drop) / 3], 0.6, { edge: 0.12 }));
    t.each((s, k) => { if (part(`arm_${s}`)) for (let i = 0; i < 3; i += 1) { const r = b.arm[0], h = (shoulder - f.elbow) * 0.36; put(`arm_${s}`, shade(main, i % 2 ? 1.16 : 0.94), () => plate([[-r * 1.35, 0], [r * 1.35, 0], [r * 1.4, -h], [-r * 1.4, -h]], [sx[s] + k * (r * 1.15 + i * 0.28), CY, sz + r * 0.9 - i * h * 0.9], 0.6, { look: "x", edge: 0.12 })); } });
    return { sleeve: "#33303f", cuff: GOLD };
  },
  princess(f, t, main) {
    const { b, put, sx, sz, CY, low, part } = f, pale = shade(main, 1.5);
    t.skirt(main, 0.9, { wide: 0.5, hem: GOLD, folds: 11, from: 0.5 });
    t.skirt(pale, 0.9, { part: 0.55, wide: 0.5, folds: 11, from: 0.5, lift: 0.7, hem: shade(main, 1.25) });
    t.on(pale, [[-0.34, 0.72], [0.34, 0.72], [0.12, 0], [-0.12, 0]], 0.22);
    for (let i = 0; i < 3; i += 1) t.button(0, 0.14 + i * 0.17, GOLD, 0.36 * f.k);
    t.collar(CREAM, 0.7, 1.6);
    t.dot(GOLD, 0, 0.84, 0.95 * f.k, 0.5); t.dot("#5fd0e6", 0, 0.84, 0.62 * f.k, 0.72);
    t.each((s) => { if (part(`arm_${s}`)) { put(`arm_${s}`, pale, () => ball([sx[s], CY, sz - 0.4], [b.arm[0] * 1.55, b.arm[0] * 1.55, b.arm[0] * 1.5], low ? 7 : 20, low ? 5 : 11)); t.band(`arm_${s}`, sx[s] + (b.ball ? (s === "l" ? -1 : 1) * 2 : 0), sz - b.arm[0] * 1.65, b.arm[0] * 1.14, GOLD, 0.6); } });
    return { sleeve: f.skin, cuff: CREAM };
  },
  astronaut(f, t, main) {
    const { b, x, legX, part } = f;
    t.wrap(main, 0.05, 0.8, { lift: 0.9, thick: 0.9 });
    t.box(STEEL, -0.55, 0.2, 0.55, 0.62, 1.25);
    for (const [u, hex] of [[-0.32, RED], [0, GOLD], [0.32, "#4fc3d9"]]) t.dot(hex, u, 0.5, 0.75 * f.k, 1.55);
    t.box(INK, -0.36, 0.27, 0.36, 0.35, 1.5);
    t.collar(STEEL, 1.5, 0.8);
    t.each((s) => {
      if (part(`arm_${s}`)) for (const k of [0.05, 0.4, 0.75]) t.band(`arm_${s}`, x[s], f.elbow + (f.shoulder - f.elbow) * k, b.arm[0] * 1.24, k === 0.4 ? "#3f6fa8" : main, 1.5 * f.k);
      if (part(`fore_${s}`)) for (const k of [0.25, 0.65]) t.band(`fore_${s}`, x[s], f.wrist + (f.elbow - f.wrist) * k, b.arm[1] * 1.28, main, 1.6 * f.k);
      for (const [name, lo, hi, r] of [[`leg_${s}`, b.knee, b.hip, b.leg[0]], [`shin_${s}`, b.ankle, b.knee, b.leg[1]]]) if (part(name)) for (const k of [0.3, 0.68]) t.band(name, legX[s], lo + (hi - lo) * k, r * 1.14, k > 0.5 ? main : shade(main, 0.9), 1.8 * f.k);
    });
  },
  doctor(f, t, main) {
    const { b, trunk, put, chest, low } = f, pipe = (pts) => put(chest, INK, () => stroke(trunk, pts.map(([u, v]) => [t.X(u), t.Z(v), 0.26 * f.k + 0.04]), { lift: 0.85, flat: 1, steps: low ? 1 : 5 }));
    coat(f, t, main, 0.62, { gap: 0.42, hem: shade(main, 0.9) });
    t.on(f.skin, [[-0.17, 0.99], [0.17, 0.99], [0, 0.72]], 0.15);
    pipe([[-0.3, 0.95], [-0.34, 0.6], [-0.1, 0.38]]); pipe([[0.3, 0.95], [0.34, 0.66], [0.1, 0.42], [-0.1, 0.38]]);
    t.dot(STEEL, -0.1, 0.34, 0.85 * f.k, 1);
    t.box(shade(main, 0.86), 0.48, 0.38, 0.8, 0.58, 0.78); t.seam(RED, [[0.64, 0.5], [0.64, 0.66]], 0.17, 0.95);
    return { shirt: "#6fb7c4", sleeve: main };
  },
  chef(f, t, main) {
    const { b, CY, low } = f;
    for (const u of [-0.3, 0.3]) for (let i = 0; i < 4; i += 1) t.button(u, 0.24 + i * 0.16, INK, 0.42 * f.k + 0.04);
    t.seam(shade(main, 0.8), [[0.48, 0.96], [0.44, 0.1]], 0.14);
    t.collar(RED, 1.2, 0.5);
    t.on(RED, [[-0.2, 0.92], [0.2, 0.92], [0.1, 0.72], [0, 0.66], [-0.1, 0.72]], 0.75);
    apron(f, CREAM, stack([[b.hip - (b.hip - 1.5) * 0.5, t.hipW + 1.6, t.hipD + 2.4, CY], [b.hip, t.hipW + 0.9, t.hipD + 0.9, CY], [b.waist + 0.5, t.waistW + 0.7, t.hipD + 0.7, CY]], { steps: low ? 1 : 4 }), 0.5, 1.4, 0.2);
    return { cuff: CREAM };
  },
  skater(f, t, main) {
    const { b, put, chest, CX, CY, low } = f;
    t.star(CREAM, 0, 0.52, t.W * 0.42, 0.2); t.star(GOLD, 0, 0.52, t.W * 0.3, 0.34);
    for (const u of [-0.14, 0.14]) t.seam(CREAM, [[u, 0.92], [u * 1.2, 0.72]], 0.17, 0.45);
    t.on(shade(main, 0.84), [[-0.5, 0.02], [0.5, 0.02], [0.34, 0.26], [-0.34, 0.26]], 0.3);
    t.skirt(main, 0.16, { wide: 0.25, hem: shade(main, 0.75) });
    put(chest, shade(main, 0.88), () => tube([[CX - b.chest * 0.55, CY + b.depth * 0.3, b.top - 0.8, 1.1], [CX - b.chest * 0.45, CY - b.depth * 0.7, b.top - 0.6, 1.7], [CX, CY - b.depth * 1.15, b.top - 1.4, 2.1], [CX + b.chest * 0.45, CY - b.depth * 0.7, b.top - 0.6, 1.7], [CX + b.chest * 0.55, CY + b.depth * 0.3, b.top - 0.8, 1.1]], { sides: low ? 5 : 14, steps: low ? 1 : 5 }));
    t.each((s) => { if (f.part(`leg_${s}`)) t.band(`leg_${s}`, f.legX[s], b.knee + 1.2, b.leg[1] * 1.34, f.colour(`leg_${s}`), 2.4); }); // wide shorts
    return { shinSkin: true };
  },
  police(f, t, main) {
    t.on(CREAM, [[-0.3, 0.98], [0.3, 0.98], [0, 0.56]], 0.2);
    t.on(INK, [[-0.07, 0.9], [0.07, 0.9], [0.11, 0.3], [0, 0.18], [-0.11, 0.3]], 0.45);
    t.star(GOLD, 0.52, 0.64, 1.35 * f.k, 0.45);
    for (const u of [-0.52, 0.52]) t.box(shade(main, 1.16), u - 0.2, 0.3, u + 0.2, 0.5, 0.22);
    t.box(INK, -0.66, 0.66, -0.44, 0.9, 0.65);
    t.collar(shade(main, 1.2), 0.8); epaulettes(f, t, GOLD);
    return { cuff: shade(main, 0.75) };
  },
  grandpa(f, t, main) {
    coat(f, t, main, 0.18, { gap: 0.3, hem: shade(main, 0.8) });
    for (let i = 0; i < 3; i += 1) t.button(0.36, 0.14 + i * 0.2, LEATHER, 0.44 * f.k + 0.04);
    for (const u of [-1, 1]) t.on(RED, [[0, 0.86], [u * 0.26, 0.96], [u * 0.26, 0.76]], 0.7);
    t.dot(shade(RED, 0.7), 0, 0.86, 0.5 * f.k, 0.95);
    for (const u of [-0.62, 0.62]) t.box(shade(main, 1.2), u - 0.16, 0.12, u + 0.16, 0.3, 0.8);
    return { shirt: CREAM, sleeve: main };
  },
  grandma(f, t, main) {
    apron(f, CREAM, t.skirt(shade(main, 0.9), 0.68, { wide: 0.3, hem: CREAM, folds: 8 }), 0.5, 0.8, f.low ? 0.9 : 1.5);
    t.wrap("#c9a0c8", 0.62, 0.97, { lift: 0.9, thick: 0.8 }); // the shawl, and its fringe
    const many = f.low ? 9 : 24;
    for (let i = 0; i < many; i += 1) { const a = (i / many) * TAU, p = f.trunk.at(a, t.Z(0.63), 0.5), q = f.trunk.at(a, t.Z(0.52), 0.8); f.put(f.chest, "#b184b0", () => tube([[...p, 0.4], [...q, 0.25]], { sides: 5, steps: 1 })); }
    t.dot(GOLD, 0, 0.72, 0.8 * f.k, 1.25);
  },
  hero(f, t, main) {
    t.on(shade(main, 1.75), [[-0.26, 0.98], [0.26, 0.98], [0.05, 0.55], [-0.05, 0.55]], 0.2);
    for (const u of [-1, 1]) t.on(shade(main, 1.25), [[u * 0.2, 0.99], [u * 0.52, 0.94], [u * 0.3, 0.66], [u * 0.08, 0.56]], 0.45);
    t.seam(GOLD, [[0, 0.56], [0, 0.03]], 0.17);
    t.box(shade(main, 0.82), 0.3, 0.14, 0.68, 0.36, 0.25); t.box(shade(main, 0.82), -0.68, 0.14, -0.3, 0.36, 0.25);
    t.skirt(main, 0.12, { wide: 0.2, hem: shade(main, 0.7) });
  },
};

function bracers(f, t, hex) { t.each((s) => { if (f.part(`fore_${s}`)) t.band(`fore_${s}`, f.x[s], f.wrist + (f.elbow - f.wrist) * 0.4, f.b.arm[1] * 1.16, hex, (f.elbow - f.wrist) * 0.6); }); }
function epaulettes(f, t, hex) { const r = f.b.arm[0]; t.each((s, k) => { if (f.part(`arm_${s}`)) f.put(`arm_${s}`, hex, () => ball([f.sx[s] - k * r * 0.15, f.CY, f.sz + r * 0.75], [r * 1.05, r * 0.85, r * 0.42], f.low ? 6 : 16, f.low ? 3 : 7)); }); }
/** A coat that stands open in front, with its tails. */
function coat(f, t, hex, long, { gap, hem }) {
  t.wrap(hex, 0, 0.95, { lift: 0.6, open: gap, thick: 0.5 });
  t.skirt(hex, long, { wide: 0.22, open: gap * 0.9, hem, from: 0.5, lift: 0.1 });
  for (const u of [-1, 1]) t.on(shade(hex, 1.14), [[u * 0.22, 0.97], [u * 0.5, 0.94], [u * 0.56, 0.72], [u * 0.3, 0.42]], 0.85);
}
/** An apron over `body`, the skirt it lies on. */
function apron({ b, put, hips, low }, hex, body, long, half, lift) {
  const bottom = b.hip - long * (b.hip - 1.5);
  for (const [a, e] of [[0, half], [TAU - half, TAU]]) put(hips, hex, () => sheet(body, { low: bottom, high: b.waist + 0.4, a, b: e, lift: (_, q) => lift * (1 - q * 0.6), thick: 0.4, cols: low ? 3 : 10, rows: low ? 2 : 8 }));
}

/** Dress the body. Says what the skin under the clothes is coloured: { shirt, legs, sleeve, cuff }. */
export function clothes(f) {
  const t = tailor(f), made = (CUTS[f.kind] || CUTS.hero)(f, t, f.main) || {};
  belt(f, t);
  return { shirt: f.main, legs: f.part("leg_l") ? f.colour("leg_l") : shade(f.main, 0.5), ...made };
}

function belt(f, t) {
  const { part, colour, kindOf, put, trunk, b, CX, low } = f;
  if (!part("belt")) return;
  const kind = kindOf("belt"), own = !String(part("belt").colour).startsWith("trim"), strap = own ? colour("belt") : { ninja: RED, pirate: "#b5402f", farmer: "#6e4526", samurai: RED, princess: "#a8456f", police: "#23252e" }[kind] || "#3a2c28", gold = own ? GOLD : colour("belt");
  const z = b.ball ? b.waist - 0.6 : b.waist - 0.2, half = b.ball ? 1.1 : kind === "ninja" || kind === "samurai" ? 1.5 : 1, lift = ["pirate", "astronaut", "knight", "samurai", "princess", "chef", "grandma"].includes(kind) ? 1.5 : 1.1;
  put("belt", strap, () => sheet(trunk, { low: z - half, high: z + half, lift, thick: 0.9, cols: t.ring, rows: 2 }));
  if (kind === "ninja" || kind === "samurai") { // a knot with its ends hanging
    const y = trunk.front(CX + 1.5, z, lift)[1];
    put("belt", shade(strap, 1.2), () => ball([CX + 1.6, y + 0.3, z], [1.2, 0.8, 1.1], low ? 6 : 14, low ? 4 : 8));
    for (const [dx, long] of [[0.9, 5.5], [2.6, 4.2]]) put("belt", shade(strap, dx < 1 ? 1 : 0.85), () => tube([[CX + 1.5, y + 0.2, z - 0.5, 0.55], [CX + 1.5 + dx * 0.6, y + 0.9, z - long * 0.5 * f.k, 0.75], [CX + 1.5 + dx, y + 0.8, z - long * f.k, 0.8]], { sides: low ? 4 : 10, flat: 0.3, steps: low ? 1 : 4, round: false }));
    return;
  }
  const r = (kind === "pirate" ? 1.9 : 1.5) * (0.5 + f.k / 2), y = trunk.front(CX, z, lift)[1], frame = (k) => [[-r * k, -r * k * 0.85], [r * k, -r * k * 0.85], [r * k, r * k * 0.85], [-r * k, r * k * 0.85]];
  put("belt", gold, () => plate(frame(1), [CX, y + 0.15, z], 0.7, { edge: 0.18 }));
  put("belt", shade(gold, 0.55), () => plate(frame(0.5), [CX, y + 0.35, z], 0.6, { edge: 0.1 }));
  if (["hero", "knight", "wizard", "adventurer", "archer"].includes(kind)) { // a pouch at the side
    const p = trunk.at(-0.95, z, lift + 0.7);
    put("belt", "#8a5a33", () => ball([p[0], p[1], z - 1.1], [1.5 * f.k + 0.2, 1.1, 1.6 * f.k + 0.2], low ? 6 : 16, low ? 4 : 9));
    put("belt", "#6e4526", () => ball([p[0], p[1] + 0.25, z - 0.4], [1.6 * f.k + 0.2, 1.1, 0.9], low ? 6 : 16, low ? 4 : 7));
  }
}
