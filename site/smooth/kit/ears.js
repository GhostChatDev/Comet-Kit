// Ears, written in the measures of the hand made cat's head.
const two = { mirror: true, bone: "ear" };
const bone = (b, f, at) => b.bone("ear", "head", f(...at), true);

/** Upright ears with a pink hollow: a cat's, or taller ones with dark tips for a fox. */
export function pointedEars(b, f, { tall = 1, wide = 1, tip } = {}) {
  bone(b, f, [0.33, 1.87, 0]);
  const end = [0.33 + 0.15 * tall, 1.88 + 0.3 * tall, -0.04];
  b.limb("ear", f(0.33, 1.88, -0.02), f(...end), f.len([0.165 * wide, 0.042]), "skin", { ...two, blend: 0.09 * f.k });
  const mid = [0.355 + 0.115 * tall, 1.9 + 0.19 * tall, 0.05];
  b.limb("ear hollow", f(0.355, 1.9, 0.14), f(...mid), f.len([0.095 * wide, 0.012]), "pink", { ...two, blend: 0.05 * f.k, cut: true });
  b.paint("pink", "limb", { from: f(0.352, 1.895, 0.11), to: f(mid[0], mid[1], 0.03), r: f.len([0.104 * wide, 0.02]) }, { soft: 0.008, mirror: true });
  if (tip) b.dot(tip, f(end[0], end[1], -0.04), f.len([0.11, 0.13, 0.12]), { soft: 0.012, mirror: true });
}

export function roundEars(b, f) {
  bone(b, f, [0.45, 1.88, -0.02]);
  b.ball("ear", f(0.47, 1.92, -0.03), f.len([0.2, 0.2, 0.12]), "skin", { ...two, blend: 0.07 * f.k });
  b.ball("ear hollow", f(0.485, 1.935, 0.12), f.len([0.11, 0.11, 0.075]), "belly", { ...two, blend: 0.04 * f.k, cut: true });
  b.dot("belly", f(0.485, 1.935, 0.07), f.len([0.115, 0.115, 0.09]), { soft: 0.008, mirror: true });
}

/** Soft hanging ears, their own flat solids. */
export function floppyEars(b, f) {
  bone(b, f, [0.45, 1.83, -0.02]);
  b.mesh("ears", { swept: true });
  b.curve("ear", f.all([[0.37, 1.88, -0.03], [0.58, 1.9, -0.02], [0.69, 1.72, 0.02], [0.71, 1.48, 0.05], [0.67, 1.3, 0.08]]),
    f.len([0.11, 0.15, 0.17, 0.16, 0.06]), "dark", { ...two, mesh: "ears", flat: 0.45 });
}

/** Long upright ears, pink inside. */
export function longEars(b, f) {
  bone(b, f, [0.22, 1.93, -0.04]);
  b.curve("ear", f.all([[0.2, 1.9, -0.03], [0.27, 2.2, -0.05], [0.36, 2.48, -0.07], [0.45, 2.68, -0.1]]), f.len([0.12, 0.15, 0.135, 0.06]), "skin", { ...two, blend: 0.07 * f.k });
  b.stroke("pink", f.all([[0.235, 2.05, 0.1], [0.3, 2.27, 0.1], [0.37, 2.48, 0.06], [0.42, 2.6, 0.01]]), f.len([0.035, 0.08, 0.07, 0.02]), { soft: 0.008, mirror: true });
}
