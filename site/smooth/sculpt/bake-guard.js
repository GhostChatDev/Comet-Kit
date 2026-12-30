// Our own lizard guard. BLOCK is the block-out as a plain engine recipe (the old way builds it
// too, so the two can be compared). MUSCLES is the first sculpt layer: forms that lie over
// each other. y is up, he looks to +z, he stands on y = 0.
const ball = (mesh, id, at, size, blend = 0.05, more = {}) => ({ mesh, id, shape: "ball", at, size, blend, ...more });
const limb = (mesh, id, from, to, r, blend = 0.05, more = {}) => ({ mesh, id, shape: "limb", from, to, r, blend, ...more });
const box = (mesh, id, at, size, round, more = {}) => ({ mesh, id, shape: "box", at, size, round, ...more });
const curve = (mesh, id, points, r, blend = 0.05, more = {}) => ({ mesh, id, shape: "curve", points, r, blend, ...more });
const cone = (mesh, id, from, to, r, more = {}) => ({ mesh, id, shape: "cone", from, to, r, ...more });
const both = { mirror: true };

const skin = [
  ball("skin", "hips", [0, 0.93, -0.01], [0.17, 0.12, 0.125], 0.08),
  limb("skin", "belly", [0, 0.98, 0.0], [0, 1.18, 0.01], [0.135, 0.165], 0.09),
  ball("skin", "ribs", [0, 1.29, 0.0], [0.225, 0.185, 0.16], 0.09),
  limb("skin", "yoke", [-0.22, 1.40, -0.02], [0.22, 1.40, -0.02], [0.09, 0.09], 0.09),
  curve("skin", "neck", [[0, 1.34, -0.02], [0, 1.52, 0.0], [0, 1.64, 0.05]], [0.13, 0.095, 0.088], 0.06),
  ball("skin", "skull", [0, 1.70, 0.07], [0.115, 0.098, 0.118], 0.04),
  limb("skin", "snout", [0, 1.685, 0.12], [0, 1.655, 0.325], [0.082, 0.05], 0.045),
  limb("skin", "jaw", [0, 1.625, 0.08], [0, 1.608, 0.28], [0.07, 0.034], 0.022),
  limb("skin", "brow", [0.052, 1.752, 0.10], [0.072, 1.738, 0.19], [0.032, 0.02], 0.025, both),
  ball("skin", "cheek", [0.072, 1.652, 0.10], [0.05, 0.048, 0.07], 0.03, both),
  ball("skin", "nose", [0.026, 1.685, 0.322], [0.028, 0.022, 0.03], 0.02, both),
  ball("skin", "socket", [0.098, 1.708, 0.162], [0.034, 0.026, 0.034], 0.014, { ...both, cut: true }),
  ball("skin", "nostril", [0.032, 1.688, 0.352], [0.011, 0.009, 0.016], 0.008, { ...both, cut: true }),
  limb("skin", "upperarm", [0.285, 1.385, -0.01], [0.425, 1.14, -0.035], [0.082, 0.062], 0.05, both),
  limb("skin", "forearm", [0.425, 1.14, -0.035], [0.525, 0.90, 0.065], [0.068, 0.043], 0.035, both),
  ball("skin", "palm", [0.542, 0.842, 0.082], [0.036, 0.062, 0.054], 0.03, { ...both, turn: [-12, 0, 18] }),
  ...[0.128, 0.097, 0.066, 0.038].flatMap((z, i) => [
    limb("skin", `fingerA${i}`, [0.556, 0.815, z - 0.004], [0.572, 0.765, z + 0.008], [0.019, 0.016], 0.012, both),
    limb("skin", `fingerB${i}`, [0.572, 0.765, z + 0.008], [0.558, 0.722, z + 0.016], [0.016, 0.012], 0.01, both),
  ]),
  curve("skin", "thumb", [[0.525, 0.865, 0.115], [0.515, 0.82, 0.152], [0.52, 0.782, 0.158]], [0.024, 0.018, 0.013], 0.012, both),
  limb("skin", "thigh", [0.125, 0.93, -0.01], [0.195, 0.58, 0.105], [0.11, 0.07], 0.05, both),
  limb("skin", "shin", [0.195, 0.565, 0.11], [0.215, 0.24, -0.075], [0.068, 0.043], 0.035, both),
  limb("skin", "hock", [0.215, 0.24, -0.075], [0.222, 0.07, 0.04], [0.045, 0.047], 0.03, both),
  ball("skin", "foot", [0.225, 0.045, 0.06], [0.062, 0.04, 0.07], 0.035, both),
  ...[[0.165, 0.175], [0.228, 0.205], [0.292, 0.168]].map(([x, z], i) =>
    limb("skin", `toe${i}`, [0.225, 0.045, 0.07], [x, 0.026, z], [0.035, 0.022], 0.018, both)),
  curve("skin", "tail", [[0, 0.93, -0.08], [0, 0.73, -0.30], [0, 0.42, -0.44], [0.08, 0.17, -0.55], [0.25, 0.08, -0.62], [0.45, 0.06, -0.56]],
    [0.115, 0.092, 0.07, 0.05, 0.032, 0.012], 0.06),
];

export const MUSCLES = [
  // Lids over and under the eye, which give him a look.
  curve("skin", "lidUp", [[0.074, 1.718, 0.188], [0.097, 1.731, 0.172], [0.108, 1.722, 0.146], [0.102, 1.708, 0.13]], [0.008, 0.012, 0.011, 0.007], 0.008, both),
  curve("skin", "lidDown", [[0.074, 1.702, 0.19], [0.095, 1.686, 0.172], [0.104, 1.688, 0.148]], [0.007, 0.008, 0.007], 0.006, both),
  ball("skin", "pec", [0.09, 1.335, 0.112], [0.105, 0.068, 0.062], 0.024, { ...both, turn: [0, 14, 10] }),
  ...[1.20, 1.135, 1.07].map((y, i) => ball("skin", `ab${i}`, [0.037, y, 0.128 - i * 0.006], [0.038, 0.032, 0.03], 0.016, both)),
  limb("skin", "lat", [0.17, 1.35, -0.06], [0.09, 1.10, -0.08], [0.07, 0.035], 0.03, both),
  limb("skin", "trap", [0.04, 1.55, -0.05], [0.22, 1.43, -0.04], [0.045, 0.055], 0.03, both),
  limb("skin", "scm", [0.075, 1.63, 0.05], [0.025, 1.45, 0.095], [0.022, 0.018], 0.022, both),
  ball("skin", "delt", [0.305, 1.37, -0.01], [0.088, 0.104, 0.092], 0.024, { ...both, turn: [0, 0, 28] }),
  limb("skin", "bicep", [0.335, 1.32, 0.025], [0.405, 1.185, 0.022], [0.04, 0.048], 0.022, both),
  limb("skin", "tricep", [0.34, 1.33, -0.06], [0.415, 1.17, -0.066], [0.048, 0.032], 0.022, both),
  limb("skin", "brach", [0.447, 1.135, 0.0], [0.488, 1.005, 0.035], [0.05, 0.028], 0.022, both),
  limb("skin", "flexor", [0.425, 1.115, -0.052], [0.50, 0.96, 0.02], [0.042, 0.022], 0.02, both),
  limb("skin", "quad", [0.155, 0.87, 0.06], [0.19, 0.64, 0.135], [0.062, 0.038], 0.025, both),
  limb("skin", "calf", [0.20, 0.50, 0.05], [0.212, 0.34, -0.07], [0.05, 0.025], 0.025, both),
];

const plates = [
  // Breast and back plate: a band round the ribs, open at the arms and the neck.
  ball("plate", "cuirass", [0, 1.31, 0.02], [0.30, 0.205, 0.30], 0.03),
  box("plate", "waistline", [0, 1.075, 0], [0.34, 0.10, 0.34], 0.02, { cut: true, blend: 0.01 }),
  ball("plate", "armhole", [0.29, 1.40, -0.01], [0.092, 0.14, 0.17], 0.02, { ...both, cut: true }),
  ball("plate", "throat", [0, 1.525, 0.11], [0.13, 0.09, 0.15], 0.02, { cut: true }),
  // Shoulder of the shield side: three lames over each other. Each box's faces are its edges.
  box("lame1", "p1", [0.385, 1.475, -0.01], [0.135, 0.085, 0.13], 0.06, { turn: [0, 0, -28] }),
  box("lame2", "p2", [0.415, 1.375, -0.01], [0.135, 0.048, 0.115], 0.04, { turn: [0, 0, -28] }),
  box("lame3", "p3", [0.445, 1.30, -0.012], [0.135, 0.040, 0.10], 0.035, { turn: [0, 0, -28] }),
  box("small", "p4", [-0.36, 1.455, -0.01], [0.11, 0.08, 0.115], 0.06, { turn: [0, 0, 28] }),
  box("bracer", "br", [0.483, 1.0, 0.027], [0.13, 0.082, 0.13], 0.02, { ...both, turn: [-22, 0, 22] }),
  box("knee", "kn", [0.197, 0.572, 0.21], [0.058, 0.07, 0.12], 0.05, both),
  box("greave", "gr", [0.207, 0.375, 0.085], [0.085, 0.12, 0.11], 0.035, { ...both, turn: [30, 0, 0] }),
];

const straps = [
  box("belt", "waist", [0, 0.995, 0], [0.3, 0.038, 0.3], 0.008),
  box("strap", "cross", [0.02, 1.27, 0.0], [0.028, 0.40, 0.3], 0.006, { turn: [0, 0, -38] }),
  box("band", "armband", [0.375, 1.225, -0.02], [0.14, 0.024, 0.14], 0.006, { turn: [0, 0, 30] }),
  box("band", "wrap1", [-0.375, 1.225, -0.02], [0.14, 0.018, 0.14], 0.006, { turn: [0, 0, -30] }),
  box("band", "thighband", [0.17, 0.705, 0.06], [0.13, 0.02, 0.16], 0.006, { turn: [-20, 0, 10] }),
  box("band", "anklet", [0.215, 0.215, -0.06], [0.08, 0.04, 0.09], 0.008, both),
];

const cloth = [
  box("wrap", "seat", [0, 0.875, 0], [0.34, 0.165, 0.27], 0.03),
  ball("wrap", "tailhole", [0, 0.83, -0.24], [0.11, 0.11, 0.12], 0.01, { cut: true }),
  box("tabard", "front", [0, 0.79, 0.16], [0.105, 0.21, 0.014], 0.01),
  box("tabard", "rear", [0, 0.80, -0.155], [0.12, 0.19, 0.014], 0.01),
];

const hard = [
  ...[[0, 1.80, 0.035, 0, 1.875, -0.045, 0.024], [0, 1.765, -0.035, 0, 1.815, -0.135, 0.023], [0, 1.685, -0.075, 0, 1.705, -0.165, 0.021],
    [0, 1.60, -0.092, 0, 1.605, -0.165, 0.019]].map(([a, b, c, d, e, f, r], i) => cone("horn", `crest${i}`, [a, b, c], [d, e, f], r)),
  curve("horn", "browhorn", [[0.07, 1.775, 0.085], [0.11, 1.815, 0.02], [0.125, 1.82, -0.07]], [0.028, 0.019, 0.003], 0, both),
  cone("horn", "jawspike", [0.085, 1.632, 0.07], [0.135, 1.60, -0.005], 0.022, both),
  cone("horn", "nosehorn", [0, 1.718, 0.29], [0, 1.755, 0.292], 0.015),
  ...[[0.033, 0.339, 0.02], [0.052, 0.285, 0.014], [0.062, 0.225, 0.016], [0.073, 0.175, 0.012]].map(([x, z, long], i) =>
    cone("horn", `tooth${i}`, [x - 0.004, 1.645, z], [x + 0.003, 1.645 - long, z + 0.002], 0.0065, both)),
  ...[0.128, 0.097, 0.066, 0.038].map((z, i) => cone("horn", `claw${i}`, [0.558, 0.724, z + 0.016], [0.536, 0.692, z + 0.022], 0.011, both)),
  cone("horn", "clawT", [0.52, 0.784, 0.158], [0.522, 0.752, 0.17], 0.012, both),
  ...[[0.165, 0.175, 0.15, 0.215], [0.228, 0.205, 0.23, 0.255], [0.292, 0.168, 0.315, 0.205]].map(([x, z, u, w], i) =>
    cone("horn", `toeclaw${i}`, [x, 0.03, z], [u, 0.006, w], 0.02, both)),
  ball("eye", "eyeball", [0.084, 1.708, 0.162], [0.024, 0.022, 0.024], 0, both),
];

export const BLOCK = {
  smooth: 1, name: "Lizard guard", height: 1.9, plan: "biped",
  colours: { hide: "#3f6b5c", steel: "#6f747c", cloth: "#6d2430", leather: "#5b3524", horn: "#cdbb93", eye: "#d9a11e" },
  meshes: {
    skin: { pattern: { name: "scales", size: 0.07, depth: 0.012 } },
    plate: { over: "skin", thick: 0.042, sink: 0.03, look: "metal" },
    lame1: { over: "skin", thick: 0.052, sink: 0.02, look: "metal" }, lame2: { over: "skin", thick: 0.044, sink: 0.02, look: "metal" },
    lame3: { over: "skin", thick: 0.036, sink: 0.02, look: "metal" }, small: { over: "skin", thick: 0.035, sink: 0.02, look: "metal" },
    bracer: { over: "skin", thick: 0.022, sink: 0.03, look: "metal" }, knee: { over: "skin", thick: 0.03, sink: 0.03, look: "metal" },
    greave: { over: "skin", thick: 0.024, sink: 0.03, look: "metal" },
    wrap: { over: "skin", thick: 0.016, sink: 0.03, look: "soft" }, tabard: { look: "soft" },
    belt: { over: "skin", thick: 0.032, sink: 0.03 }, strap: { over: "skin", thick: 0.054, sink: 0.03 }, band: { over: "skin", thick: 0.028, sink: 0.03 },
    horn: {}, eye: { look: "shiny" },
  },
  bones: [],
  parts: [...skin, ...plates, ...straps, ...cloth, ...hard].map((p) => ({
    ...p,
    colour: p.mesh === "skin" ? "hide" : p.mesh === "horn" ? "horn" : p.mesh === "eye" ? "eye"
      : ["wrap", "tabard"].includes(p.mesh) ? "cloth" : ["belt", "strap", "band"].includes(p.mesh) ? "leather" : "steel",
  })),
};
