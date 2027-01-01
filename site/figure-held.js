// What the figures carry: on the back, and in the hands.
import { shade } from "./block-hero.js";
import { ball, level, oval, plate, sheet, stack, tube } from "./figure-mesh.js";

const GOLD = "#e8c547", CREAM = "#f4efe2", LEATHER = "#7a4b2b", RED = "#c23b32", STEEL = "#c3cad6", INK = "#252a38", FUR = "#b99a76", WHITE = "#ffffff";

export function backs(f) {
  const { part, colour, kindOf, put, b, CX, CY, low, k } = f, H = b.top - b.waist, W = b.chest, back = (z, out = 0) => f.trunk.front(CX, z, out, true)[1], n = low ? 7 : 20;
  const soft = (hex, x, y, z, rx, ry, rz) => put("cape", hex, () => stack([-1, -0.86, -0.4, 0.4, 0.86, 1].map((t) => [z + t * rz, rx * (1 - Math.abs(t) ** 5 * 0.45), ry * (1 - Math.abs(t) ** 5 * 0.45), y, x - CX]), { power: 3, steps: low ? 1 : 4 }).mesh(low ? 8 : 24));
  if (part("hair") && !f.robot) { // the hair in the neck, no longer than the head
    const hex = colour("hair"), low_ = f.hz - f.h * 0.5;
    for (let i = -2; i <= 2; i += 1) put("hair", shade(hex, i % 2 ? 1.1 : 1), () => tube([[CX + i * f.w * 0.26, CY - f.d * 0.78, f.hz + f.h * 0.2, f.w * 0.17], [CX + i * f.w * 0.25, CY - f.d * (0.94 - Math.abs(i) * 0.05), f.hz - f.h * 0.2, f.w * 0.18], [CX + i * f.w * 0.22, CY - f.d * 0.84, low_ + Math.abs(i) * f.h * 0.06, f.w * 0.05]], { sides: low ? 4 : 10, steps: low ? 1 : 5, flat: 0.6 }));
  }
  if (!part("cape")) return;
  const kind = kindOf("cape"), hex = colour("cape");
  if (kind === "adventurer" || kind === "skater") {
    const ry = 2.6 * k + 0.4, z = b.waist + H * 0.5, y = back(z, ry + 0.3);
    soft(hex, CX, y, z, W * 0.62, ry, H * 0.46); soft(shade(hex, 0.82), CX, y - ry * 0.75, z - H * 0.14, W * 0.42, ry * 0.5, H * 0.2);
    soft(shade(hex, 1.15), CX, y - 0.15, z + H * 0.32, W * 0.65, ry * 1.06, H * 0.16);
    if (kind === "adventurer") { put("cape", "#c9a46a", () => tube([[CX - W * 0.85, y, b.top + 0.6, 1.9 * k], [CX + W * 0.85, y, b.top + 0.6, 1.9 * k]], { sides: low ? 7 : 20, steps: 1, round: false })); for (const u of [-0.5, 0.5]) put("cape", LEATHER, () => tube([[CX + u * W - 0.5, y, b.top + 0.6, 2.05 * k], [CX + u * W + 0.5, y, b.top + 0.6, 2.05 * k]], { sides: low ? 7 : 20, steps: 1, round: false })); }
    else put("cape", GOLD, () => tube([[CX - W * 0.32, y - ry * 1.25, z, 0.25], [CX + W * 0.32, y - ry * 1.25, z, 0.25]], { sides: 6, steps: 1 }));
  } else if (kind === "archer") { // a quiver across the back
    const y = back(b.waist + H * 0.5, 1.6 * k + 0.4), a = [CX - W * 0.45, y, b.waist + H * 0.05], c = [CX + W * 0.45, y, b.top + 0.5], go = (t, dx = 0) => a.map((v, i) => v + (c[i] - v) * t + (i === 0 ? dx : 0));
    put("cape", LEATHER, () => tube([[...go(0), 1.3 * k], [...go(1), 1.7 * k]], { sides: low ? 7 : 20, steps: 1, round: false }));
    for (const t of [0.02, 0.9]) put("cape", GOLD, () => tube([[...go(t), 1.75 * k], [...go(t + 0.09), 1.85 * k]], { sides: low ? 7 : 20, steps: 1, round: false }));
    [[-0.8, 1.35], [0, 1.5], [0.8, 1.38]].forEach(([dx, t], i) => { put("cape", "#b98a55", () => tube([[...go(0.9, dx * k), 0.22], [...go(t, dx * k), 0.22]], { sides: 6, steps: 1 })); put("cape", i === 1 ? RED : CREAM, () => tube([[...go(t - 0.17, dx * k), 0.3], [...go(t - 0.1, dx * k), 0.95 * k], [...go(t + 0.03, dx * k), 0.75 * k]], { sides: low ? 4 : 8, steps: 1, flat: 0.2, round: false })); });
  } else if (kind === "ninja") { // a long scarf that flies
    put("cape", hex, () => sheet(f.trunk, { low: b.top - 2.4, high: b.top - 0.2, lift: 1, thick: 1.2, cols: low ? 8 : 28, rows: low ? 1 : 4 }));
    for (const [dx, drop, c] of [[1, 0.35, 1], [0.35, 0.75, 0.82]]) put("cape", shade(hex, c), () => tube([[CX + 1, back(b.top - 1.5, 0.6), b.top - 1.3, 1.1 * k], [CX + dx * 4 + 1, back(b.top - 2, 3.5), b.top - 1.4 - H * drop * 0.3, 1.8 * k], [CX + dx * 9, back(b.top - 2, 5), b.top - H * drop * 0.5, 2 * k], [CX + dx * 13, back(b.top - 2, 8), b.top - 1 - H * drop, 1.5 * k]], { sides: low ? 4 : 12, steps: low ? 1 : 6, flat: 0.16, thin: [0, 0.4, 1], round: false }));
  } else if (kind === "samurai") { // a banner on a pole
    const y = back(b.waist + H * 0.5, 0.9), top = f.hz + f.h * 2.5, wide = W * 1.1, tall = (top - b.top) * 0.62;
    put("cape", LEATHER, () => tube([[CX, y, b.waist, 0.45], [CX, y, top, 0.4]], { sides: low ? 5 : 10, steps: 1 })); put("cape", LEATHER, () => tube([[CX, y, top - 0.5, 0.35], [CX + wide + 0.5, y, top - 0.5, 0.35]], { sides: low ? 5 : 10, steps: 1 }));
    put("cape", hex, () => plate([[0.3, 0], [wide, 0], [wide, -tall], [0.3, -tall]], [CX, y, top - 0.9], 0.35, { edge: 0.05 }));
    put("cape", CREAM, () => plate(oval(0, 0, wide * 0.3, wide * 0.3, low ? 7 : 24), [CX + wide * 0.55, y, top - 0.9 - tall * 0.42], 0.75, { edge: 0.05 }));
  } else if (kind === "astronaut") {
    const ry = 2.9 * k + 0.4, z = b.waist + H * 0.45, y = back(z, ry + 0.6);
    soft(hex, CX, y, z, W * 0.78, ry, H * 0.58);
    for (const u of [-0.38, 0.38]) { put("cape", shade(hex, 0.84), () => tube([[CX + u * W, y - ry * 0.85, z - H * 0.38, W * 0.27], [CX + u * W, y - ry * 0.85, z + H * 0.32, W * 0.27]], { sides: low ? 7 : 18, steps: 1 })); put("cape", "#39445a", () => tube([[CX + u * W, y, z - H * 0.55, W * 0.14], [CX + u * W, y, z - H * 0.72, W * 0.22]], { sides: low ? 7 : 18, steps: 1, round: false })); }
  } else { // a cape in folds; a viking's is short, with fur on the shoulders
    const fur = kind === "viking", low_ = fur ? b.hip * 0.42 : Math.max(2.4, b.hip * 0.2), drop = b.top - low_, cols = low ? 10 : 40;
    const robe = f.hem && !fur, out = b.ball ? 1 : 0; // over a long robe a cape hangs further out
    if (!fur) f.hem = Math.min(f.hem || 1, 0.4); // no boot through a long cape
    const body = stack([[low_, W * 1.25 + 1, b.depth + drop * (robe ? 0.34 : 0.24), CY], [b.hip, W * 1.1 + 0.6 + out * 0.6, b.depth + drop * (robe ? 0.17 : 0.13) + 0.8 + out, CY], [b.top - 3, W * 1.06, b.depth + 1.2, CY], [b.top - 0.4, b.neck * 2.2, b.neck * 1.9 + 0.6, CY]], { power: 2.1, steps: low ? 1 : 5 });
    put("cape", hex, () => sheet(body, { low: (t) => low_ + (fur ? Math.abs(Math.sin(t * 7)) * 1.6 : 0), high: b.top - 0.4, a: Math.PI - 1.25, b: Math.PI + 1.25, lift: (t, q) => Math.cos((t - Math.PI) * 9) * (1 - q) * 0.75, thick: 0.45, cols, rows: low ? 4 : 14 }));
    if (!fur) put("cape", shade(hex, 0.7), () => sheet(body, { low: low_ - 0.05, high: low_ + 1.1, a: Math.PI - 1.25, b: Math.PI + 1.25, lift: (t) => Math.cos((t - Math.PI) * 9) * 0.75 + 0.15, thick: 0.75, cols, rows: 1 }));
    else for (let i = 0; i < (low ? 6 : 12); i += 1) { const t = Math.PI - 1.2 + (2.4 * i) / (low ? 5 : 11), p = body.at(t, b.top - 2.2, 0.4); put("cape", shade(FUR, i % 2 ? 1.05 : 0.9), () => tube([[...p, 1.5 * k], [...body.at(t, b.top - 5, 1.2), 0.25]], { sides: low ? 4 : 8, steps: low ? 1 : 3 })); }
  }
}

/** A hand's own workbench: places are [side away from the body, to the front, up] from the middle of the fist. */
function bench(f, name, s, fwd = 1.1) {
  const [x, y, z] = f.handAt(s), way = s === "l" ? -1 : 1, { low, k } = f, at = ([a, c, u]) => [x + way * a * k, y + f.b.hand * fwd + c * k, Math.max(0.15, z + u * k)];
  const t = { k, x, z, at, way,
    rod: (hex, path, more = {}) => f.put(name, hex, () => level(tube(path.map(([a, c, u, r]) => [...at([a, c, u]), r * k]), { sides: low ? 6 : 14, steps: low ? 1 : 4, ...more }), 0.02)),
    pipe: (hex, path, more = {}) => t.rod(hex, path, { steps: 1, round: false, ...more }),
    cut: (hex, outline, thick, where = [0, 0, 0], more = {}) => f.put(name, hex, () => plate(outline.map(([a, u]) => [(more.look === "x" ? 1 : way) * a * k, u * k]), at(where), thick * k, { edge: 0.22 * k, ...more })),
    knob: (hex, where, r) => f.put(name, hex, () => ball(at(where), (Array.isArray(r) ? r : [r, r, r]).map((v) => v * k), low ? 7 : 18, low ? 5 : 10)),
  };
  return t;
}

const TOOLS = {
  robot(t, own) { t.rod(own, [[0, 0, -4, 0.8], [0, 0, 11, 0.8]]); t.cut(own, [[-1.4, 10], [1.4, 10], [3.1, 12], [3.3, 16], [1.5, 17], [1.3, 13.6], [-1.3, 13.6], [-1.5, 17], [-3.3, 16], [-3.1, 12]], 1.6); t.pipe("#39445a", [[0, 0, -1.6, 1.05], [0, 0, 1.6, 1.05]]); },
  farmer(t, own) { t.rod(own, [[0, 0, -60, 0.6], [0, 0, 24, 0.55]]); t.rod(STEEL, [[-2.6, 0, 24, 0.5], [2.6, 0, 24, 0.5]], { steps: 1 }); for (const a of [-2.6, 0, 2.6]) t.rod(STEEL, [[a, 0, 24, 0.42], [a, 0.6, 28, 0.36], [a, 0.2, 32, 0.08]]); },
  viking(t, own) {
    t.rod(own, [[0, 0, -7, 0.65], [0, 0, 20, 0.65]]); for (const u of [-1.5, 0, 1.5]) t.pipe(LEATHER, [[0, 0, u - 0.5, 0.82], [0, 0, u + 0.5, 0.82]]);
    const blade = [[0.4, 14], [2.6, 13.4], [4.6, 11.2], [6.2, 9.4], [7.2, 13], [7.3, 16], [6.6, 20], [4.6, 18.4], [2.4, 17], [0.4, 17]];
    t.cut(STEEL, blade, 1.1); t.cut(shade(STEEL, 1.5), [[6.0, 9.7], [6.2, 9.2], [7.4, 13], [7.5, 16], [6.6, 20.3], [6.3, 19.6], [6.7, 15.6], [6.6, 13]], 0.8);
    t.cut(shade(STEEL, 0.75), [[-1.6, 14.4], [1, 13.8], [1, 17.2], [-1.6, 16.6]], 1.9); t.knob(GOLD, [0, 0, -7], 0.95);
  },
  princess(t, own) { t.rod(own, [[0, 0, -4, 0.4], [0, 0, 11, 0.4]]); t.cut(GOLD, star(0, 14, 3.4), 1.1); t.knob(WHITE, [0, 0.7, 14], 0.8); t.knob(GOLD, [0, 0, -4], 0.65); for (const a of [-1, 1]) t.rod("#f2a7c4", [[0, 0.2, 10.6, 0.3], [a * 1.4, 0.4, 8.6, 0.5], [a * 1.8, 0.4, 6, 0.4]], { flat: 0.3 }); },
  astronaut(t, own) { t.rod(STEEL, [[0, 0, -60, 0.42], [0, 0, 27, 0.42]]); const wave = (u0, u1) => [0, 2.5, 5, 7.5, 10].map((a) => [a + 0.3, u0 + Math.sin(a * 0.7) * 0.5]).concat([10, 7.5, 5, 2.5, 0].map((a) => [a + 0.3, u1 + Math.sin(a * 0.7) * 0.5])); t.cut(own, wave(20, 26.5), 0.35); t.cut(WHITE, wave(22.2, 24.3), 0.6); t.knob(GOLD, [0, 0, 27.2], 0.8); },
  doctor(t, own) { const u = -5.4; t.cut(own, [[-3.8, u - 2.6], [3.8, u - 2.6], [4, u + 1.6], [3, u + 2.6], [-3, u + 2.6], [-4, u + 1.6]], 3, [0, 0, 0], { look: "x", edge: 0.5 }); for (const a of [1.55]) { t.cut(WHITE, [[-1.6, u - 0.5], [1.6, u - 0.5], [1.6, u + 0.5], [-1.6, u + 0.5]], 0.4, [a, 0, 0], { look: "x" }); t.cut(WHITE, [[-0.5, u - 1.6], [0.5, u - 1.6], [0.5, u + 1.6], [-0.5, u + 1.6]], 0.45, [a, 0, 0], { look: "x" }); } t.rod(INK, [[0, -2, u + 2.4, 0.35], [0, -1.4, -0.2, 0.35], [0, 1.4, -0.2, 0.35], [0, 2, u + 2.4, 0.35]]); },
  chef(t, own) { t.rod(own, [[0, -1, 0, 0.62], [0, 5, 0.2, 0.5]]); t.pipe(INK, [[0, 9, -0.5, 3.6], [0, 9, 0.7, 4.3]], { sides: 24 }); t.pipe("#454b5c", [[0, 9, 0.62, 3.7], [0, 9, 0.78, 3.7]], { sides: 24 }); t.knob(WHITE, [0.2, 9, 0.9], [2.5, 2.2, 0.35]); t.knob("#f2b632", [0.4, 9.2, 1.2], [1, 1, 0.55]); },
  skater(t, own) { const u = -0.5, deck = (k, a) => [[-10 * k, u + 1.2], [-8.5 * k, u + 2 * k], [8.5 * k, u + 2 * k], [10 * k, u + 1.2], [10 * k, u - 1.2], [8.5 * k, u - 2 * k], [-8.5 * k, u - 2 * k], [-10 * k, u - 1.2]].map(([p, q]) => [p, q + a]); t.cut(INK, deck(1, 0), 0.7, [0.6, 0, 0], { look: "x" }); t.cut(own, deck(0.94, 0), 0.5, [1, 0, 0], { look: "x" }); for (const c of [-6, 6]) { t.pipe(STEEL, [[1.9, c, u - 2, 0.35], [1.9, c, u + 2, 0.35]]); for (const q of [-1.9, 1.9]) t.pipe(CREAM, [[1.9, c, u + q - 0.5, 1], [1.9, c, u + q + 0.5, 1]], { sides: 14 }); } },
  police(t, own) { t.rod(INK, [[0, -2.4, 0, 0.75], [0, 4, 0, 0.75]], { thin: [0, 0, 1] }); t.pipe(STEEL, [[0, 3.6, 0, 0.9], [0, 6, 0, 1.6]], { thin: [0, 0, 1], sides: 18 }); t.knob(own, [0, 6, 0], [1.35, 0.5, 1.35]); },
  grandpa(t, own) { t.rod(own, [[0, -2.6, -0.4, 0.55], [0, -1.6, 1, 0.58], [0, 0, 1.1, 0.58], [0, 0.6, -0.6, 0.55], [0, 0.6, -6, 0.5], [0, 0.6, -60, 0.45]]); },
  grandma(t, own) { const u = -5; t.cut(own, [[-3, u - 2.6], [3, u - 2.6], [3.5, u], [2.4, u + 2.4], [-2.4, u + 2.4], [-3.5, u]], 2.4, [0, 0, 0], { look: "x", edge: 0.6 }); t.cut(shade(own, 0.72), [[-2.6, u + 1], [2.6, u + 1], [2.3, u + 2.6], [-2.3, u + 2.6]], 2.7, [0, 0, 0], { look: "x" }); t.knob(GOLD, [1.3, 0, u + 1.1], 0.5); t.rod(shade(own, 0.72), [[0, -1.8, u + 2, 0.32], [0, -1.3, -0.1, 0.32], [0, 1.3, -0.1, 0.32], [0, 1.8, u + 2, 0.32]]); },
  adventurer(t, own) { t.rod(own, [[0, 0, -6, 0.65], [0, 0, 18, 0.7]]); t.cut(STEEL, [[-7.4, 13.6], [-4, 16.4], [0, 17.4], [4, 16.4], [7.4, 13.6], [4, 18.2], [0, 19.4], [-4, 18.2]], 1.4); t.pipe("#8d96a8", [[0, 0, 16.6, 1.1], [0, 0, 19.6, 1.1]]); },
};
const star = (x, z, r) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * 0.48 : r; return [x + Math.cos(a) * q, z + Math.sin(a) * q]; });

function sword(t, kind, steel) {
  if (kind === "ninja" || kind === "samurai") { // a long blade with a soft curve
    const edge = (a, c) => [0, 0.25, 0.5, 0.75, 1].map((v) => [a + v * v * 2.4 + c * (1 - v * 0.3), 3.2 + v * 23]);
    t.cut(steel, [...edge(-0.75, 0), [2.9, 27.6], ...edge(0.55, 0.2).reverse()], 0.6); t.cut(shade(steel, 1.5), [...edge(0.1, 0), ...edge(0.5, 0.2).reverse()], 0.75);
    t.pipe(GOLD, [[0, 0, 2.5, 1.7], [0, 0, 3.2, 1.7]]); t.rod("#232733", [[-0.1, 0, -4.6, 0.72], [0, 0, 2.6, 0.72]]); for (let i = 0; i < 4; i += 1) t.pipe(RED, [[0, 0, -3.8 + i * 1.7, 0.82], [0, 0, -3.3 + i * 1.7, 0.82]]);
    return;
  }
  if (kind === "pirate") { // a broad cutlass
    t.cut(steel, [[-0.9, 3], [0.9, 3], [1.5, 9], [3, 15], [4.8, 20.5], [2, 19], [0, 14.5], [-0.9, 9]], 0.7); t.cut(shade(steel, 1.5), [[0.7, 3.4], [1, 3.4], [1.7, 9], [3.2, 15], [4.9, 20.6], [3.6, 18.4], [2.2, 14.6], [1, 9]], 0.85);
    t.rod(LEATHER, [[0, 0, -3, 0.75], [0, 0, 2.6, 0.75]]); t.rod(GOLD, [[0, 0, 2.9, 0.5], [2.4, 0, 2.2, 0.45], [2.6, 0, -0.8, 0.42], [0.2, 0, -3.2, 0.5]]); t.knob(GOLD, [0, 0, -3.3], 1); t.rod(GOLD, [[-1.8, 0, 3, 0.55], [1.6, 0, 3, 0.55]], { steps: 1 });
    return;
  }
  t.cut(steel, [[-1.35, 3.2], [1.35, 3.2], [1.15, 21], [0, 25], [-1.15, 21]], 0.9); t.cut(shade(steel, 1.5), [[-0.28, 3.4], [0.28, 3.4], [0.2, 20], [0, 22], [-0.2, 20]], 1.15);
  t.rod(GOLD, [[-3.4, 0, 3.1, 0.55], [0, 0, 2.7, 0.75], [3.4, 0, 3.1, 0.55]]); t.rod("#6e4526", [[0, 0, -3, 0.72], [0, 0, 2.5, 0.72]]); t.knob(GOLD, [0, 0, -3.6], 1.1); t.knob(RED, [0, 0.8, 2.8], 0.55);
}

const LEAN = 2.6; // a staff stands a little away from the hat
export function held(f) {
  const { part, colour, kindOf, put, low, b } = f;
  if (part("staff")) {
    const t = bench(f, "staff", "l"), wood = colour("staff"), top = (b.top - t.z) / t.k + 7;
    t.rod(wood, [[0, 0, -60, 0.6], [0.4, 0, top * 0.3, 0.7], [1.2, 0, top * 0.7, 0.62], [LEAN, 0, top, 0.8]]);
    for (const a of [-1, 1]) t.rod(GOLD, [[LEAN, 0, top - 0.6, 0.7], [LEAN + a * 2.2, 0, top + 1.2, 0.55], [LEAN + a * 2.5, 0, top + 4, 0.4], [LEAN + a * 1.5, 0, top + 6, 0.1]]);
    t.pipe(LEATHER, [[0, 0, -1.8, 0.95], [0, 0, 1.8, 0.95]]);
    if (part("orb")) bench(f, "orb", "l").knob(colour("orb"), [LEAN, 0, top + 3], 1.95);
  } else if (part("orb")) bench(f, "orb", "l", 2).knob(colour("orb"), [0, 1, 1], 2.2);
  if (part("tool")) {
    const kind = kindOf("tool"), own = colour("tool");
    if (kind === "archer") { // a bow with its string
      const t = bench(f, "tool", "l"), bow = (u) => [1.2 - 5 * (u / 15) ** 2, 0, u, 0.75 - Math.abs(u) * 0.03];
      t.rod(own, [-15, -11, -7, -3, 3, 7, 11, 15].map((u) => bow(u))); for (const u of [-15, 15]) t.rod(GOLD, [bow(u * 0.97), [-4.4, 0, u * 1.06, 0.3]], { steps: 1 });
      t.pipe(LEATHER, [[1.1, 0, -1.9, 0.98], [1.1, 0, 1.9, 0.98]]); t.rod(CREAM, [[-3.7, 0, -14.8, 0.14], [-3.7, 0, 14.8, 0.14]], { steps: 1, sides: 4 });
    } else (TOOLS[kind] || TOOLS.adventurer)(bench(f, "tool", "r"), own);
  }
  if (part("sword")) sword(bench(f, "sword", "r"), kindOf("sword"), colour("sword"));
  if (part("shield")) {
    const kind = kindOf("shield"), hex = colour("shield"), t = bench(f, "shield", "l", 1.5), R = kind === "viking" ? 7 : 1;
    if (kind === "viking") {
      const disc = (c, r, y, deep) => put("shield", c, () => { const [x, v, z] = t.at([1.5, y, 2]); return tube([[x, v, z, r * t.k], [x, v + deep * t.k, z, r * t.k]], { sides: low ? 9 : 32, steps: 1, round: false, thin: [0, 0, 1] }); });
      disc(LEATHER, R, 0, 1); disc(hex, R * 0.9, 0.2, 1.05);
      for (const [dx, dz] of [[1, 0], [0, 1]]) t.cut(CREAM, [[-R * 0.88 * dx - 0.7 * dz, -R * 0.88 * dz - 0.7 * dx], [R * 0.88 * dx + 0.7 * dz, -R * 0.88 * dz - 0.7 * dx], [R * 0.88 * dx + 0.7 * dz, R * 0.88 * dz + 0.7 * dx], [-R * 0.88 * dx - 0.7 * dz, R * 0.88 * dz + 0.7 * dx]], 0.5, [1.5, 1.3, 2]);
      t.knob(STEEL, [1.5, 1.4, 2], [2, 1.5, 2]);
      for (let i = 0; i < 8; i += 1) t.knob(GOLD, [1.5 + Math.cos(i * 0.785 + 0.4) * R * 0.94, 1.1, 2 + Math.sin(i * 0.785 + 0.4) * R * 0.94], 0.42);
    } else {
      const shape = (q) => [[-5, 6], [-2.5, 6.6], [0, 7], [2.5, 6.6], [5, 6], [5, 0], [4, -3.6], [2.2, -6.4], [0, -8], [-2.2, -6.4], [-4, -3.6], [-5, 0]].map(([a, u]) => [a * q + 1, u * q + 2]);
      t.cut("#d3d9e2", shape(1), 1.1); t.cut(hex, shape(0.87), 1.1, [0, 0.35, 0]);
      t.cut(GOLD, [[0.3, -4], [1.7, -4], [1.7, 7.6], [0.3, 7.6]], 0.6, [0, 0.9, 0]); t.cut(GOLD, [[-2.9, 2.6], [4.9, 2.6], [4.9, 4], [-2.9, 4]], 0.6, [0, 0.9, 0]);
    }
  }
}
