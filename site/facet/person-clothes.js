// The clothes a recipe can name, cut from the wardrobe of our other people. c.first and c.second are names in the palette.
import { shell, patch, skirt } from "./modern-base.js";
import { trousers, legs, shoes, belly, belt, tube, turnedShape } from "./modern-wear.js";
import { neckband, collar, front, buttons, apron, pouch } from "./modern-tops.js";
import { cape } from "./medieval-wear.js";
import { strap } from "./wear.js";

// The shoulders stay plain: there the sleeve goes into the body.
const checks = (c) => (r, k) => (r < 2 ? c.first : c.pattern === "stripes" ? (r % 2 ? c.second : c.first) : c.pattern === "checks" ? ((r + k) % 2 ? c.second : c.first) : c.first);

export function dressTop(p, c, { covers = false } = {}) {
  const w = p.woman, cloth = checks(c);
  if (c.style === "bare") { shell(p, { off: 0.002, colour: "skin", cap: true }); return; }
  if (c.style === "tank") {
    shell(p, { off: 0.007, colour: (r, k) => (r < 2 && (k < 2 || k > 4 || r === 0) ? "skin" : cloth(r, k)), cap: true });
    return;
  }
  const off = { hoodie: 0.024, sweater: 0.019 }[c.style] || 0.009, hem = { hoodie: 0.034, sweater: 0.026 }[c.style];
  // Under a coat the shoulders have the coat's colour, so no seam shows a crack.
  shell(p, { off: covers ? Math.min(off, 0.012) : off, colour: covers ? (r, k) => (k > 1 ? covers : cloth(r, k)) : cloth, cap: true });
  if (hem && !covers) skirt(p, [[1.06, hem - 0.008], [0.95, hem + 0.002], [0.9, hem], [0.895, hem - 0.008], [0.86, hem - 0.012]], (r) => (r === 3 ? c.second : c.first), { lining: c.second });
  if (c.style === "shirt") {
    collar(p, c.first, { off: covers ? 0.03 : 0.018 }); patch(p, [[1.51, -0.8, 0.8], [1.44, -0.05, 0.05]], "skin", { off: 0.015, thick: 0.004 });
    buttons(p, [1.38, 1.29, 1.2, 1.11], c.second, { off: 0.018, r: 0.0075 });
  }
  if (c.style === "tee") neckband(p, c.pattern === "plain" ? c.first : c.second, { high: 0.014, wide: 1.12 });
  if (c.style === "sweater") neckband(p, c.second, { high: 0.034, wide: 1.12 });
  if (c.style !== "hoodie") return;
  neckband(p, c.first, { high: 0.03, wide: w ? 1.45 : 1.2 });
  if (covers) return;
  patch(p, [[1.1, -1.4, 1.4], [1.0, -2.2, 2.2], [0.91, -2.0, 2.0]], c.first, { off: 0.044, thick: 0.014, steps: 6 });
  for (const s of [1, -1]) {
    patch(p, [[1.09, s * 1.45, s * 1.65], [1.0, s * 2.2, s * 2.45]], c.second, { off: 0.06, thick: 0.004, steps: 1 });
    const z = w ? 0 : 0.04; p.put(tube([[s * 0.03, p.h(1.47), 0.09 + z], [s * 0.038, p.h(1.39), 0.138 + z], [s * 0.04, p.h(1.25), 0.172 + z]], 0.006, c.second, "chest", { n: 4 }));
  }
  const k = w ? 1 : 1.18; // The hood, down on the shoulders.
  p.put(turnedShape([0, p.h(w ? 1.46 : 1.44), -0.11], [[0.05, -0.02, 0.022], [0.1, 0.035, 0.05], [0.11, 0.09, 0.058, 0.008], [0.085, 0.12, 0.052, 0.022]].map(([a, y, b, f = 0]) => [a * k, y, b * k, f]), c.first, "chest", { n: 9 }), turnedShape([0, p.h(w ? 1.46 : 1.44), -0.092], [[0.072 * k, 0.118, 0.038 * k], [0.05 * k, 0.128, 0.026 * k]], c.second, "chest", { n: 9 }));
}

export function dressLegs(p, c, feet) {
  const end = feet.style === "high boots" ? 1.3 : feet.style === "bare" ? 1.86 : 1.96, bare = (t) => [[t, 0.001, "skin"], ...[0.8, 1.02, 1.32].filter((v) => v > t + 0.1).map((v) => [v, 0, "skin"])];
  const sock = feet.style === "sneakers" || feet.style === "shoes" ? [[1.62, 0.001, "skin"], [1.63, 0.009, "white"], [2.0, 0.009, "white"]] : [[1.66, 0, "skin"], [2.02, 0.001, "skin"]];
  if (c.style === "trousers") { trousers(p, c.first, { fit: 0.014, end: Math.min(end, 1.96) }); if (end < 1.9) legs(p, [[end - 0.1, 0.002, feet.style === "bare" ? "skin" : c.first], [2.02, 0.001, "skin"]]); return; }
  if (c.style === "leggings") { belly(p, [[1.03, 0.006], [0.93, 0.006], [0.86, 0.004]], c.first); legs(p, [[-0.08, 0.003, c.first], [0.2, 0.004, c.first], [0.8, 0.003, c.first], [1.02, 0.003, c.first], [1.32, 0.003, c.first], [1.8, 0.004, c.second], [1.86, 0.004, c.second], [1.87, 0.001, "skin"], [2.02, 0, "skin"]]); return; }
  if (c.style === "shorts") { belly(p, [[1.02, 0.01], [0.93, 0.016], [0.86, 0.01]], c.first); legs(p, [[-0.08, 0.004, c.first], [0.2, 0.018, c.first], [0.66, 0.026, c.second], [0.74, 0.026, c.second], ...bare(0.75), ...sock]); return; }
  const low = c.style === "skirt" ? 0.55 : 0.2, k = c.style === "skirt" ? 0.5 : 0.28;
  belly(p, [[1.03, 0.01], [0.93, 0.012], [0.86, 0.006]], c.first);
  // Under the skirt the leg is slim and has its colour: a knee that comes up in a stride is a fold, not a hole.
  const hem = c.style === "skirt" ? 0.86 : 1.5;
  legs(p, [[-0.04, -0.006, c.first], [0.42, -0.006, c.first], ...[0.8, 1.02, 1.32].filter((t) => t < hem).map((t) => [t, -0.006, c.first]), [hem, -0.004, "skin"], ...[1.02, 1.32].filter((t) => t > hem).map((t) => [t, 0, "skin"]), ...sock]);
  skirt(p, [[1.04, 0.012], [0.94, 0.022], [0.78, 0.04, k], [low + 0.06, 0.044, k * 1.15], [low, 0.046, k * 1.2]], (r) => (r === 3 ? c.second : c.first), { lining: c.second });
}

export function dressShoes(p, c) {
  if (c.style === "sneakers") return shoes(p, { upper: c.first, sole: "white", toe: "white", lace: "white", stripe: c.second, high: 0.12, thick: 0.042, broad: 1.15 });
  if (c.style === "shoes") return shoes(p, { upper: c.first, sole: c.second, high: 0.09, thick: 0.026, heel: 0.018 });
  if (c.style === "bare") return shoes(p, { upper: "skin", sole: "skin", high: 0.085, thick: 0.012, broad: 1.02 });
  shoes(p, { upper: c.first, sole: c.second, toe: c.first, lace: c.style === "boots" ? c.second : undefined, high: 0.14, thick: 0.04, broad: 1.14 });
  const top = c.style === "boots" ? 1.68 : 1.24;
  legs(p, [[top, 0.016, c.first], [top + 0.02, 0.034, c.style === "boots" ? c.first : c.second], [top + 0.1, 0.034, c.first], ...(c.style === "boots" ? [] : [[1.45, 0.024, c.first], [1.7, 0.02, c.first]]), [1.98, 0.024, c.first]]);
}

export function dressOver(p, c) {
  const { first: a, second: b, style } = c;
  if (style === "cape") { const from = p.out.length; p.put(cape(p.F, { colour: a, lining: b, edge: b, ...(p.woman ? { top: 1.39, wide: 0.2, back: -0.13 } : {}) })); for (const q of p.out.slice(from)) q.cloth = true; p.put(strap([[-1.9, p.h(1.47)], [0, p.h(1.43)], [1.9, p.h(1.47)]], p.Y, b, { off: 0.03, wide: 0.014, table: p.table })); return; }
  if (style === "apron") { apron(p, a, b, { off: 0.058 }); return; }
  if (style === "braces") { for (const s of [1, -1]) { patch(p, [[1.525, s * 1.2, s * 1.75], [1.4, s * 1.05, s * 1.55], [1.25, s * 1.05, s * 1.55], [1.1, s * 1.05, s * 1.55], [1.0, s * 1.05, s * 1.55]], a, { off: 0.018, thick: 0.01, steps: 1 }); patch(p, [[1.525, s * 5.2, s * 5.75], [1.3, s * 5.6, s * 6.15], [1.0, s * 5.8, s * 6.3]], a, { off: 0.018, thick: 0.01, steps: 1 }); buttons(p, [1.01], b, { u: s * 1.3, off: 0.034, r: 0.014 }); } return; }
  const open = [[1.53, 1.75], [1.47, 1.55], [1.4, 1.2], [1.31, 0.85], [1.2, 0.5], [1.1, 0.45], [1.0, 0.5]];
  front(p, open.map(([y, u]) => [y, style === "vest" ? u + 0.25 : u]), a, { off: 0.028, lapel: style === "vest" ? b : a, wide: style === "vest" ? open.map(() => 0.16) : [0.45, 0.85, 0.8, 0.6, 0.14] });
  if (style === "vest") { for (const s of [1, -1]) pouch(p, s * 2.2, 1.12, [0.042, 0.04, 0.012], a, { flap: b, off: 0.034, bone: "spine" }); return; }
  if (style === "jacket") { skirt(p, [[1.03, 0.03], [0.94, 0.04], [0.89, 0.04]], (r) => (r ? b : a), { open: true, lining: b }); }
  else skirt(p, [[1.03, 0.03], [0.93, 0.044], [0.78, 0.066, 0.4], [0.6, 0.07, 0.5], [0.55, 0.07, 0.52]], (r) => (r === 3 ? b : a), { open: true, lining: b });
  buttons(p, [1.17, 1.09], b, { u: 0.72, off: 0.04, r: 0.011 });
}
export function dressBelt(p, c, over) { belt(p, c.first, c.second, { y: 1.0, off: over && over.style !== "braces" && over.style !== "cape" ? 0.024 : 0.03 }); }

export function dressScarf(p, c) {
  const w = p.woman, y = p.h(w ? 1.475 : 1.505), r = w ? 0.066 : 0.092, z = w ? 0.0 : 0.004;
  p.put(turnedShape([0, y, z], [[r * 0.8, -0.028, r * 0.84], [r * 1.42, -0.022, r * 1.36], [r * 1.48, 0.012, r * 1.42], [r * 1.2, 0.044, r * 1.14], [r * 0.86, 0.03, r * 0.82]], c.first, "chest", { n: 10, top: false, bottom: false }));
  patch(p, [[1.47, 0.35, 1.15], [1.34, 0.4, 1.25], [1.22, 0.45, 1.3], [1.17, 0.45, 1.3]], c.first, { off: 0.048, thick: 0.014, steps: 1 });
  patch(p, [[1.205, 0.42, 1.33], [1.18, 0.42, 1.33]], c.second, { off: 0.06, thick: 0.006, steps: 1 });
}
