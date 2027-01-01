// Hair in the way of each style: anime in sharp locks, real hair in many flowing ones, low poly in a few big planes,
// round hair as one soft cap with a curl.
import { shade } from "./block-hero.js";
import { ball, sheet, tube } from "./figure-mesh.js";

// [cut, colour (null: the hero's own)]; a hat covers the top of the head.
export const CUTS = { hero: ["spiky"], knight: ["short"], wizard: ["long", "#ece8de"], adventurer: ["short"], archer: ["short", "#a8652f"], ninja: ["none"], farmer: ["short", "#c98d45"], pirate: ["long", "#2b2024"], viking: ["long", "#b5622e"], samurai: ["knot", "#1e1c22"],
  princess: ["flowing", "hat"], astronaut: ["short", "#2a1f1c"], doctor: ["bob", "hat"], chef: ["short", "#3a2a22"], skater: ["long", "#e0b75e"], police: ["short", "#2e2320"], grandpa: ["sides", "#dedad0"], grandma: ["bun", "hat"] };

const ease = (v, a, b) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const off = (t) => Math.abs(((t + Math.PI * 3) % (Math.PI * 2)) - Math.PI); // how far a turn is from the front

/** Whose hair a hero has: a princess's, a doctor's or a grandma's comes with their "hat". */
const ownerOf = ({ part, kindOf }) => (part("hat_top") && CUTS[kindOf("hat_top")]?.[1] === "hat" ? kindOf("hat_top") : kindOf("head"));
export function hairColour(me) {
  const { part, colour } = me, own = CUTS[ownerOf(me)]?.[1];
  if (own && own !== "hat") return own;
  return own === "hat" && part("hat_top") && ownerOf(me) === me.kindOf("hat_top") ? colour("hat_top") : part("hair_top") ? colour("hair_top") : part("hair") ? colour("hair") : "#5a3822";
}

export function hair(f) {
  const { put, headAt, hz, h, w, d, CX, CY, b, part, robot, style, low } = f, kind = ownerOf(f), [cut] = CUTS[kind] || ["spiky"];
  const top = ["hair_top", "hat_top", "helm", "hair"].find(part); // the part that holds it
  if (robot || cut === "none" || !top) return;
  const hex = f.hairHex, covered = f.covered;
  const name = top === "hair" ? "hair_top" : top, thick = { anime: 0.9, real: 0.75, lowpoly: 0.8, round: 1.1, pixel: 1.1 }[style] * (covered ? 0.5 : 1), cap = headAt(thick), girl = ["flowing", "bob", "bun"].includes(cut), long = ["long", "flowing", "bob"].includes(cut);
  const line = (t) => { const a = off(t); return hz + h * (0.44 - 0.5 * ease(a, 0.72, 1.35) - (long ? 0.5 : 0.42) * ease(a, 1.5, 2.3)); };
  const cols = low ? 10 : 36, lock = (path, more = {}) => () => tube(path, { sides: low ? 4 : 10, steps: low ? 1 : 5, flat: 0.55, round: false, ...more });
  // A place out from the head: under its widest height hair hangs straight down.
  const air = (t, z, out) => cap.at(t, Math.max(z, hz - h * 0.05), out).map((v, i) => (i === 2 ? z : v));
  if (cut === "sides") { put(name, hex, () => sheet(cap, { low: (t) => line(t) - 0.2, high: (t) => hz + h * (0.12 + 0.12 * ease(off(t), 1.6, 2.6)), a: 1.15, b: Math.PI * 2 - 1.15, lift: 0, thick, cols, rows: low ? 2 : 6 })); return; }
  put(name, hex, () => sheet(cap, { low: line, high: hz + (h + thick) * 0.998, lift: low && !part("helm") && kind !== "wizard" ? (covered ? 0.45 : 0.3) : 0, thick: thick * 0.9, cols, rows: low ? 3 : 10 }));
  const tone = (i) => shade(hex, [1, 1.12, 0.92][i % 3]), strand = (root, rz, tip, tz, out, r, i, mid = 0.6) => put(name, tone(i), lock([[...air(root, rz, -0.4), r * 0.75], [...air((root + tip) / 2, (rz + tz) / 2 + h * 0.06, mid), r], [...air(tip, tz, out), r * 0.08]], { thin: [Math.sin(root), Math.cos(root), 0.01] }));
  const crisp = style === "anime", fine = style === "real", boy = crisp && !b.lady, trim = !b.lady && !fine; // trim: a short cut, clear of the ears
  // The fringe.
  const fringe = { anime: [[-0.95, -1.02, -0.1], [-0.55, -0.62, 0.1], [-0.2, -0.24, 0.02], [0.14, 0.05, 0.18], [0.48, 0.4, 0.04], [0.85, 0.95, -0.06]], real: [[-0.85, -0.95, 0.24], [-0.55, -0.75, 0.3], [-0.25, -0.5, 0.36], [0.05, -0.2, 0.4], [0.35, 0.1, 0.4], [0.62, 0.45, 0.36], [0.9, 0.85, 0.24]], lowpoly: [[-0.6, -0.8, 0.2], [0, -0.25, 0.32], [0.6, 0.55, 0.22]], round: [], pixel: [[-0.75, -0.9, 0.24], [-0.1, -0.25, 0.34], [0.55, 0.65, 0.26]] }[style];
  if (!covered || (style === "anime" && !part("helm") && !f.hooded)) fringe.map(([from, to, z]) => (boy ? [from, to + 0.16, z + 0.16] : [from, to, z])).forEach(([from, to, z], i) => strand(from * 0.8, hz + h * (covered ? 0.45 : 0.86), to, hz + h * (z + (covered ? 0.02 : 0)), 0.15, w * { anime: 0.24, real: 0.17, lowpoly: 0.34, pixel: 0.36 }[style], i, crisp ? 0.75 : 0.45));
  // Locks before the ears.
  if ((crisp && !part("helm") && !f.hooded) || girl) for (const k of [-1, 1]) strand(k * (boy ? 1.3 : 1.2), hz + h * 0.3, k * (boy ? 1.32 : 1.25), hz - h * (girl ? 1.15 : boy ? 0.04 : 0.62), crisp ? (boy ? 0.2 : 0.5) : 0.2, w * (low ? 0.22 : boy ? 0.15 : 0.19), k + 1, boy ? 0.3 : 0.5);
  if (!covered && cut === "spiky") {
    if (crisp) { // spikes that stand away from the head, the big ones up and back
      for (const [t, rz, tt, tz, out, r] of [[0.5, 0.8, 0.75, 1.5, 1.2, 0.3], [-0.5, 0.82, -0.9, 1.58, 2, 0.32], [0, 0.92, -0.1, 1.72, 0.6, 0.34], [1.5, 0.66, 1.7, 1.05, 4.2, 0.32], [-1.5, 0.66, -1.75, 1.1, 4.4, 0.32], [2.5, 0.72, 2.4, 1.3, 4.4, 0.36], [-2.5, 0.72, -2.4, 1.36, 4.6, 0.36], [Math.PI, 0.6, Math.PI, 0.86, 5.2, 0.36], [1.9, 0.2, 2, 0.1, 4, 0.3], [-1.9, 0.2, -2, 0.14, 4.1, 0.3], [2.6, 0.05, 2.6, -0.3, 3.6, 0.32], [-2.6, 0.05, -2.6, -0.28, 3.7, 0.32], [Math.PI, -0.1, Math.PI, -0.62, 2.8, 0.32]]) put(name, tone(Math.round(Math.abs(t) * 3)), lock([[...cap.at(t, hz + h * rz, -1.4), w * r], [...cap.at((t + tt) / 2, hz + h * ((rz + tz) / 2), out * 0.35), w * r * 0.8], [...cap.at(tt, hz + h * Math.min(0.9, tz), out).map((v, i) => (i === 2 ? hz + h * tz : v)), w * 0.02]], { flat: 0.72 }));
    } else if (style === "round") put(name, hex, lock([[CX, CY - 1, hz + h * 0.95, w * 0.17], [CX + 0.6, CY - 0.4, hz + h * 1.22, w * 0.14], [CX + 2.6, CY + 0.4, hz + h * 1.3, w * 0.09]], { flat: 1, round: true }));
    else for (let i = 0; i < (fine ? 7 : 3); i += 1) { const u = i / (fine ? 6 : 2) * 2 - 1; put(name, tone(i), lock([[CX + u * w * 0.55, CY + d * 0.5, hz + h * 0.82, w * 0.2], [CX + u * w * 0.6 + 0.6, CY + d * 0.1, hz + h * (1.2 - Math.abs(u) * 0.14), w * 0.24], [CX + u * w * 0.7 + 1, CY - d * 0.65, hz + h * 0.98, w * 0.06]])); }
  }
  const count = low ? 7 : fine ? 13 : style === "round" ? 9 : 9, back = (length, out, r) => { for (let i = 0; i < count; i += 1) { const u = (i / (count - 1)) * 2 - 1, t = Math.PI + u * (trim && length < 0.6 ? 1.3 : 1.75), tip = hz - h * (length - Math.abs(u) * 0.25 - (i % 2) * 0.12); put(name, tone(i), lock([[...air(t, hz + h * 0.25, -0.5), w * r * 0.9], [...air(t, hz - h * Math.min(0.45, length * 0.5), Math.min(0.35, out)), w * r], [...air(Math.PI + u * (trim && length < 0.6 ? 1.22 : 1.55), length < 0.6 ? hz - h * length * 0.75 : (hz + tip) / 2 - h * 0.3, out), w * r * 0.9], [...air(Math.PI + u * (trim && length < 0.6 ? 1.1 : 1.4), tip, out * 0.8), w * r * (crisp || fine ? 0.1 : 0.45)]], { thin: [Math.sin(t), Math.cos(t), 0.01], round: !low && !crisp })); } };
  if (cut === "flowing") back(crisp ? 3.4 : b.ball ? 1.5 : 2.9, 0.9, low ? 0.36 : 0.24);
  else if (cut === "long" && !f.hooded) back(b.ball ? 1.05 : 1.65, 0.5, low ? 0.36 : 0.23);
  else if (cut === "bob") back(b.ball ? 0.8 : 1.2, 0.6, low ? 0.38 : 0.25);
  else if (!covered || ((crisp || fine) && !part("helm") && !f.hooded)) back(b.lady ? 0.95 : 0.5, fine ? 0.1 : trim ? 0.25 : 0.35, low ? 0.36 : 0.22);
  if (cut === "bun") { put(name, shade(hex, 1.08), () => ball([CX, CY - d * 0.35, hz + h * 1.14], [w * 0.46, d * 0.44, h * 0.36], low ? 7 : 20, low ? 5 : 11)); }
  if (cut === "knot" && !covered) put(name, hex, lock([[CX, CY - d * 0.5, hz + h * 0.9, w * 0.2], [CX, CY - d * 0.6, hz + h * 1.35, w * 0.16]], { flat: 1, round: true }));
}
