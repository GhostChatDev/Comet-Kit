// How each style is built: where the joints are and how thick everything is, in cells (a figure stands 50 to 72 high).
// head.rows = [height -1 to 1, width, depth, forward]; they are what makes a face read as that style.
const BUILDS = {
  anime: { hip: 31, knee: 16.5, ankle: 4, waist: 35, top: 47, chin: 48.6, head: { w: 7.9, d: 8, h: 8.9, power: 2.05, rows: [[-1, 0.1, 0.16, 0.52], [-0.9, 0.34, 0.4, 0.38], [-0.66, 0.66, 0.68, 0.18], [-0.3, 0.9, 0.9, 0.04], [0.1, 1, 1, 0], [0.5, 0.92, 0.95, -0.03], [0.82, 0.62, 0.66, -0.04], [0.97, 0.25, 0.28, -0.04], [1, 0.05, 0.05, -0.04]] },
    chest: 5.3, slim: 3.9, hips: 4.9, depth: 3.3, arm: [1.75, 1.4, 1.02], armX: 6.75, leg: [2.65, 1.85, 1.35], legX: 2.75, hand: 1.4, boot: [2.2, 6.4], neck: 1.6, sides: 22, steps: 5, face: "anime", fingers: true },
  real: { hip: 31, knee: 16.5, ankle: 4, waist: 36, top: 50, chin: 51.8, head: { w: 5.9, d: 6.5, h: 7.5, power: 2.15, rows: [[-1, 0.26, 0.3, 0.36], [-0.9, 0.5, 0.54, 0.24], [-0.62, 0.76, 0.8, 0.1], [-0.25, 0.9, 0.95, 0.02], [0.15, 0.99, 1, -0.02], [0.5, 1, 1, -0.05], [0.8, 0.74, 0.76, -0.06], [0.96, 0.34, 0.36, -0.06], [1, 0.08, 0.08, -0.06]] },
    chest: 7.1, slim: 5.5, hips: 6, depth: 4.4, arm: [2.45, 1.9, 1.35], armX: 8.6, leg: [3.3, 2.35, 1.75], legX: 3.3, hand: 1.85, boot: [2.7, 7.4], neck: 2.35, sides: 26, steps: 6, face: "real", fingers: true },
  lowpoly: { hip: 27, knee: 14.5, ankle: 4.4, waist: 31, top: 43, chin: 44.4, head: { w: 6.3, d: 6.5, h: 7.2, power: 2.3, rows: [[-1, 0.42, 0.46, 0.2], [-0.6, 0.8, 0.82, 0.08], [0.1, 1, 1, 0], [0.62, 0.92, 0.94, -0.03], [1, 0.45, 0.5, -0.05]] },
    chest: 7.2, slim: 5.3, hips: 5.9, depth: 4.2, arm: [2.55, 2.05, 1.5], armX: 8.7, leg: [3.1, 2.4, 1.85], legX: 3.1, hand: 2, boot: [2.9, 7], neck: 2.3, sides: 7, steps: 1, face: "low", flat: true },
  round: { hip: 11, knee: 8, ankle: 5, waist: 15, top: 27, chin: 25.5, head: { w: 12, d: 11, h: 11, power: 2, rows: [[-1, 0.06, 0.06, 0], [-0.92, 0.39, 0.39, 0], [-0.7, 0.71, 0.71, 0], [-0.38, 0.925, 0.925, 0], [0, 1, 1, 0], [0.38, 0.925, 0.925, 0], [0.7, 0.71, 0.71, 0], [0.92, 0.39, 0.39, 0], [1, 0.06, 0.06, 0]] },
    chest: 9.6, slim: 10.6, hips: 9.4, depth: 9.2, arm: [3, 3, 3], armX: 12.4, leg: [3.4, 3.3, 3.3], legX: 4.6, hand: 3.3, boot: [4, 8.4], neck: 3, sides: 28, steps: 5, face: "ball", ball: true },
  pixel: { hip: 14, knee: 8.5, ankle: 4, waist: 17, top: 27, chin: 26.5, head: { w: 9.4, d: 8.6, h: 9, power: 2.8, rows: [[-1, 0.62, 0.66, 0.06], [-0.82, 0.86, 0.9, 0.02], [-0.3, 0.99, 1, 0], [0.4, 1, 1, 0], [0.84, 0.86, 0.88, 0], [1, 0.6, 0.62, 0]] },
    chest: 6.4, slim: 5.9, hips: 6.2, depth: 4.4, arm: [2.5, 2.3, 2.2], armX: 8.6, leg: [2.9, 2.8, 2.7], legX: 3.2, hand: 2.4, boot: [3.1, 7], neck: 2.6, sides: 18, steps: 3, face: "pixel" },
};
// Who is built how: [shoulders, waist, hips, height]. Everyone else is [1, 1, 1, 1].
const WHO = { princess: [0.84, 0.8, 1.06, 0.97], grandma: [0.88, 1.08, 1.12, 0.9], grandpa: [0.94, 1.08, 1, 0.94], viking: [1.16, 1.14, 1.06, 1.02], knight: [1.1, 1.08, 1.04, 1.02], robot: [1.12, 1.2, 1.1, 1], ninja: [0.96, 0.95, 0.97, 1], chef: [1.02, 1.22, 1.12, 0.98], skater: [0.9, 0.92, 0.95, 0.93], wizard: [0.95, 1.02, 1.04, 1] };

/** The women among the heroes. Everyone else is drawn as a man or a boy, in every style. */
export const LADIES = ["princess", "grandma", "doctor", "skater"];

/** The build of `kind` in `style`; `size` -1 is a child, 1 a giant. */
export function buildOf(style, kind, size = 0) {
  const b = structuredClone(BUILDS[style]), [wide, waist, hips, tall] = WHO[kind] || [1, 1, 1, 1], big = size > 0 ? 1.12 : size < 0 ? 0.86 : 1, leg = tall * (size < 0 ? 0.74 : size > 0 ? 1.03 : 1), lost = b.hip * (1 - leg), body = (b.top - b.waist) * (size < 0 ? 0.14 : 0);
  for (const key of ["hip", "knee", "waist", "top", "chin"]) b[key] -= key === "knee" ? lost / 2 : lost;
  b.top -= body; b.chin -= body;
  b.chest *= wide * big; b.slim *= waist * big; b.hips *= hips * big; b.armX = b.armX * wide * big; b.legX *= (1 + hips) / 2;
  b.arm = b.arm.map((r) => r * (wide > 1 ? 1 + (wide - 1) * 1.2 : 1) * (size ? (big + 1) / 2 : 1)); b.leg = b.leg.map((r) => r * (big + 1) / 2);
  const lady = LADIES.includes(kind);
  if (style === "anime" && !lady) { // a boy: a firm jaw, a stronger neck, broad shoulders
    b.head.rows = [[-1, 0.24, 0.24, 0.46], [-0.9, 0.46, 0.46, 0.34], [-0.62, 0.77, 0.76, 0.14], ...b.head.rows.slice(3)];
    b.chest *= 1.17; b.armX *= 1.15; b.slim *= 1.1; b.neck *= 1.25; b.arm = b.arm.map((r) => r * 1.13); b.hand *= 1.1;
  }
  return { ...b, style, kind, lady, soft: waist < 0.9 };
}
