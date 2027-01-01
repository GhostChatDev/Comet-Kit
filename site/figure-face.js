// The face of each style. Anime: big shining eyes under thick lashes, hardly any nose. Real: lids, a true nose, lips and ears.
// Low poly: a few planes. Round: two glossy beads and a smile. Pixelated: eyes of a few dots.
import { shade } from "./block-hero.js";
import { LADIES } from "./figure-builds.js";
import { CUTS } from "./figure-hair.js";
import { ball, oval, patch, plate, stroke, tube } from "./figure-mesh.js";

const IRIS = { hero: "#3f7fd8", knight: "#3f7fd8", wizard: "#4aa0c8", adventurer: "#8a5a2c", archer: "#3f9a58", ninja: "#b23a48", farmer: "#5a8a3c", pirate: "#7a5a34", viking: "#4b8fc4", samurai: "#6a4a30", princess: "#4f8fe0", astronaut: "#8a5a2c", doctor: "#6e4526", chef: "#5a4030", skater: "#37a08c", police: "#5a4030", grandpa: "#5f8fb0", grandma: "#6f8f5a" };
const OLD = ["grandpa", "grandma", "wizard"], BEARD = { wizard: ["#ece8de", 2.1], viking: ["#b5622e", 1.35], pirate: ["#2b2024", 0.7], grandpa: null };

export function face(f) {
  const { put, head, hz, w, d, h, CX, b, skin, part, colour, robot, low } = f, kind = f.kindOf("head"), style = f.style, old = OLD.includes(kind), lady = LADIES.includes(kind);
  if (robot) return robotFace(f);
  const eye = (s) => `eye_${s}`, lips = part("mouth") ? colour("mouth") : "#a8524a", mouth = part("mouth") ? "mouth" : "head", N = low ? 6 : 24;
  const ez = hz - h * { anime: 0.2, real: -0.02, low: 0.02, ball: -0.02, pixel: -0.16 }[b.face], ex = w * { anime: 0.45, real: 0.4, low: 0.4, ball: 0.34, pixel: 0.46 }[b.face];
  const given = part("eye_l") ? colour("eye_l") : "#2b2b33", dark = parseInt(given.slice(1, 3), 16) + parseInt(given.slice(3, 5), 16) + parseInt(given.slice(5), 16) < 200, iris = dark ? IRIS[kind] || "#4a6fb0" : given;
  const brow = old ? "#dedad0" : f.hairHex ? shade(f.hairHex, 0.6) : "#4a2f1f", hidden = { ninja: 1 }[kind];
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    if (!part(eye(s))) continue;
    const x = CX + k * ex, on = (hex, line, lift) => put(eye(s), hex, () => patch(head, line, { lift })), name = eye(s);
    if (kind === "pirate" && s === "l") {
      put(name, "#1b1c24", () => patch(head, oval(x, ez, w * 0.27, h * 0.22, N), { lift: 0.35 }));
      put(name, "#1b1c24", () => tube(Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * Math.PI * 2, z = ez + h * 0.2 - Math.sin(t) * h * 0.24; return [...head.at(t, z, 0.15), w * 0.045]; }), { sides: 6, loop: true }));
      continue;
    }
    if (b.face === "anime") {
      const ew = w * (lady ? 0.255 : 0.225), eh = h * (lady ? 0.27 : 0.165) * (old ? 0.8 : 1);
      on("#ffffff", oval(x, ez, ew, eh, 24, 0.9), 0.1);
      on(shade(iris, 0.5), oval(x - k * ew * 0.08, ez - eh * 0.04, ew * 0.74, eh * 0.92, 24), 0.17);
      on(iris, oval(x - k * ew * 0.08, ez - eh * 0.2, ew * 0.66, eh * 0.68, 24), 0.23);
      on(shade(iris, 1.45), oval(x - k * ew * 0.08, ez - eh * 0.52, ew * 0.46, eh * 0.3, 18), 0.29);
      on("#12131f", oval(x - k * ew * 0.08, ez + eh * 0.02, ew * 0.3, eh * 0.42, 18), 0.34);
      on("#ffffff", oval(x - ew * 0.3, ez + eh * 0.42, ew * 0.27, eh * 0.25, 14), 0.42);
      on("#ffffff", oval(x + ew * 0.26, ez - eh * 0.46, ew * 0.13, eh * 0.12, 10), 0.42);
      const lash = lady ? [[x - k * ew * 0.98, ez + eh * 0.38, 0.12], [x - k * ew * 0.55, ez + eh * 0.86, 0.3], [x + k * ew * 0.15, ez + eh * 0.98, 0.42], [x + k * ew * 0.85, ez + eh * 0.66, 0.4], [x + k * ew * 1.28, ez + eh * 0.2, 0.1]]
        : [[x - k * ew * 1.05, ez + eh * 0.5, 0.12], [x - k * ew * 0.4, ez + eh * 0.86, 0.28], [x + k * ew * 0.4, ez + eh * 0.92, 0.32], [x + k * ew * 1.08, ez + eh * 0.66, 0.16]]; // a boy's lid is a straight line, with no lashes
      put(name, "#1a1524", () => stroke(head, lash, { lift: 0.3 }));
      if (lady) put(name, "#1a1524", () => stroke(head, [[x - k * ew * 0.3, ez - eh * 0.98, 0.05], [x + k * ew * 0.4, ez - eh * 0.96, 0.11], [x + k * ew * 0.95, ez - eh * 0.55, 0.05]], { lift: 0.12 }));
      const tilt = { knight: -0.5, ninja: -0.9, samurai: -0.9, viking: -0.7, pirate: -0.6 }[kind] || 0.25;
      put(name, brow, () => stroke(head, lady ? [[x - k * ew * 0.75, ez + eh * 1.5 + tilt * 0.5, 0.17], [x + k * ew * 0.2, ez + eh * 1.62, 0.21], [x + k * ew * 1.15, ez + eh * 1.4, 0.06]] : [[x - k * ew * 0.95, ez + eh * 1.55 + Math.min(0, tilt) * 0.6, 0.36], [x + k * ew * 0.25, ez + eh * 1.95, 0.34], [x + k * ew * 1.25, ez + eh * 1.75, 0.08]], { lift: 0.14 }));
      if (lady) put(name, shade(skin, 0.96).replace(/^#(..)(..)(..)$/, (_, r, g, bl) => `#${r}${Math.round(parseInt(g, 16) * 0.8).toString(16).padStart(2, "0")}${Math.round(parseInt(bl, 16) * 0.8).toString(16).padStart(2, "0")}`), () => patch(head, oval(x + k * ew * 0.5, ez - eh * 1.42, ew * 0.55, eh * 0.2, 14), { lift: 0.06 }));
    } else if (b.face === "real") {
      const ew = w * 0.2, eh = h * (old ? 0.08 : lady ? 0.108 : 0.095);
      on("#f7f4ef", oval(x, ez, ew, eh, 22, 1.1), 0.12);
      on(shade(iris, 0.6), oval(x, ez + eh * 0.08, ew * 0.58, eh * 1.06, 20), 0.2);
      on(iris, oval(x, ez + eh * 0.04, ew * 0.48, eh * 0.9, 18), 0.25);
      on("#0e0f14", oval(x, ez, ew * 0.24, eh * 0.44, 14), 0.3);
      on("#ffffff", oval(x - ew * 0.18, ez + eh * 0.34, ew * 0.12, eh * 0.18, 10), 0.36);
      put(name, shade(skin, 0.86), () => stroke(head, [[x - k * ew * 1.12, ez - eh * 0.1, 0.14], [x - k * ew * 0.4, ez + eh * 1.08, 0.34], [x + k * ew * 0.4, ez + eh * 1.12, 0.36], [x + k * ew * 1.2, ez + eh * 0.05, 0.16]], { lift: 0.24, flat: 0.8 }));
      put(name, lady ? "#2a1c1c" : "#4a3026", () => stroke(head, [[x - k * ew * 1.0, ez + eh * 0.2, 0.05], [x, ez + eh * 0.72, lady ? 0.16 : 0.11], [x + k * ew * 1.14, ez + eh * 0.28, lady ? 0.1 : 0.06]], { lift: 0.5 }));
      put(name, shade(skin, 0.9), () => stroke(head, [[x - k * ew, ez - eh * 0.5, 0.08], [x, ez - eh * 1.2, 0.15], [x + k * ew, ez - eh * 0.4, 0.08]], { lift: 0.1 }));
      const tilt = { knight: -0.35, ninja: -0.5, samurai: -0.5, viking: -0.5 }[kind] || 0;
      put(name, brow, () => stroke(head, [[x - k * ew * 1.0, ez + eh * 2.3 + tilt, 0.2], [x + k * ew * 0.1, ez + eh * 2.75, old ? 0.36 : 0.27], [x + k * ew * 1.35, ez + eh * 2.1, 0.1]], { lift: 0.18, flat: 0.7 }));
    } else if (b.face === "low") {
      on("#f6f2ea", [[x - w * 0.18, ez], [x - w * 0.12, ez + h * 0.06], [x + w * 0.12, ez + h * 0.06], [x + w * 0.18, ez], [x + w * 0.1, ez - h * 0.065], [x - w * 0.1, ez - h * 0.065]], 0.12);
      on(dark ? "#2a2530" : given, oval(x, ez, w * 0.09, h * 0.064, 6), 0.24);
      const fierce = lady || old ? -0.02 : 0.02, thick = lady ? 0.45 : 1;
      put(name, brow, () => plate([[-w * 0.2, -h * 0.03 * thick - k * h * fierce], [w * 0.2, -h * 0.03 * thick + k * h * fierce], [w * 0.18, h * 0.035 * thick + k * h * fierce], [-w * 0.18, h * 0.035 * thick - k * h * fierce]], [...head.front(x, ez + h * 0.15, 0.1).slice(0, 2), ez + h * 0.15], 0.7, { edge: 0.1 }));
    } else if (b.face === "ball") {
      on(dark ? "#17181f" : given, oval(x, ez, w * 0.115, h * 0.19, 24), 0.2);
      on("#ffffff", oval(x - w * 0.03, ez + h * 0.085, w * 0.042, h * 0.055, 14), 0.3);
      on("#ffffff", oval(x + w * 0.035, ez - h * 0.08, w * 0.018, h * 0.022, 10), 0.3);
      put(name, "#f28f8f", () => patch(head, oval(x + k * w * 0.2, ez - h * 0.27, w * 0.11, h * 0.07, 18), { lift: 0.1 }));
      if (old || ["viking", "knight", "samurai", "ninja"].includes(kind)) put(name, brow, () => stroke(head, [[x - k * w * 0.1, ez + h * 0.27, 0.35], [x + k * w * 0.12, ez + h * 0.33, 0.35]], { lift: 0.25 }));
    } else { // pixel: a tall dark eye with one light dot
      on("#1b1a2a", [[x - 1.5, ez - 2.1], [x + 1.5, ez - 2.1], [x + 1.5, ez + 2.1], [x - 1.5, ez + 2.1]], 0.25);
      on("#ffffff", [[x - 1.5, ez + 0.6], [x - 0.1, ez + 0.6], [x - 0.1, ez + 2.1], [x - 1.5, ez + 2.1]], 0.5);
      on(iris, [[x - 1.5, ez - 2.1], [x + 1.5, ez - 2.1], [x + 1.5, ez - 0.7], [x - 1.5, ez - 0.7]], 0.45);
      on("#f0958a", [[x + k * 1.1 - 0.9, ez - 3.6], [x + k * 1.1 + 0.9, ez - 3.6], [x + k * 1.1 + 0.9, ez - 2.7], [x + k * 1.1 - 0.9, ez - 2.7]], 0.2);
    }
    if (["grandpa", "grandma"].includes(kind) && b.face !== "pixel") {
      const r = { anime: 0.33, real: 0.27, low: 0.28, ball: 0.26 }[b.face] * w, at = head.front(x, ez, b.face === "real" ? 0.9 : 0.6), rim = kind === "grandpa" ? "#3a3f4d" : "#b0486a", many = low ? 6 : 24;
      put("head", rim, () => tube(Array.from({ length: many }, (_, i) => { const a = (i / many) * Math.PI * 2; return [x + Math.cos(a) * r, at[1] - Math.abs(x + Math.cos(a) * r - CX) * 0.12 + 0.3, ez + Math.sin(a) * r, 0.22]; }), { loop: true, sides: low ? 4 : 8 }));
      put("head", rim, () => tube([[CX + k * (ex + r), at[1] - 0.3, ez + 0.3, 0.18], [CX + k * w * 1.02, f.CY + d * 0.2, ez + 0.5, 0.18]], { sides: 6, steps: 1 }));
      if (k > 0) put("head", rim, () => tube([[CX - ex + r, at[1] + 0.1, ez + 0.3, 0.2], [CX, at[1] + 0.5, ez + 0.6, 0.2], [CX + ex - r, at[1] + 0.1, ez + 0.3, 0.2]], { sides: 6 }));
    }
  }
  const under = f.hooded || part("helm") || ["long", "flowing", "bob"].includes(CUTS[kind]?.[0]); // ears under a helmet or long hair
  if (!under && (["real", "low"].includes(b.face) || (b.face === "anime" && !lady))) for (const k of [-1, 1]) put("head", shade(skin, 0.95), () => tube([[CX + k * w * 0.97, f.CY - 0.3, hz + h * 0.1, h * 0.1], [CX + k * w * 1.09, f.CY - 0.6, hz - h * 0.02, h * 0.15], [CX + k * w * 0.98, f.CY - 0.1, hz - h * 0.2, h * 0.08]], { sides: low ? 5 : 12, flat: 0.55, thin: [1, 0, 0], steps: low ? 1 : 4 }));
  if (b.face === "real" || b.face === "low") { // a nose
    const nz = hz - h * 0.3, top = head.front(CX, hz + h * 0.04, 0)[1], tip = head.front(CX, nz, 0)[1], big = old ? 1.18 : lady ? 0.85 : 1, tone = low ? shade(skin, 0.93) : skin;
    if (!hidden) put("head", tone, () => tube([[CX, top - 0.5, hz + h * 0.06, 0.45 * big], [CX, tip + 0.35, nz + h * 0.16, 0.6 * big], [CX, tip + 0.9 * big, nz, 0.74 * big], [CX, tip + 0.1, nz - h * 0.06, 0.5 * big]], { sides: low ? 4 : 14, steps: low ? 1 : 5 }));
    if (!hidden && !low) for (const k of [-1, 1]) put("head", skin, () => ball([CX + k * 0.72 * big, tip + 0.25, nz - 0.1], [0.42 * big, 0.55 * big, 0.38 * big], 12, 7));
  } else if (b.face === "anime" && !hidden) put("head", shade(skin, 0.9), () => tube([[CX, head.front(CX, hz - h * 0.38, 0)[1] - 0.1, hz - h * 0.38, 0.2], [CX, head.front(CX, hz - h * 0.46, 0)[1] + 0.25, hz - h * 0.46, 0.24]], { sides: 8 }));
  if (hidden) return;
  const mz = hz - h * { anime: 0.68, real: 0.56, low: 0.56, ball: 0.36, pixel: 0.56 }[b.face], line = { anime: "#8a3a3e", real: shade(lips, 0.7), low: lips, ball: "#5a2a2a", pixel: "#8a3f38" }[b.face], glad = ["adventurer", "farmer", "skater", "chef"].includes(kind);
  const mw = w * { anime: lady ? 0.16 : 0.21, real: 0.27, low: 0.24, ball: 0.15, pixel: 0.16 }[b.face];
  if (glad && b.face !== "low" && b.face !== "real") { // an open laugh
    put(mouth, "#7a2530", () => patch(head, [[CX - mw * 1.2, mz + mw * 0.35], [CX + mw * 1.2, mz + mw * 0.35], [CX + mw * 0.8, mz - mw * 0.6], [CX, mz - mw * 0.95], [CX - mw * 0.8, mz - mw * 0.6]], { lift: 0.15 }));
    put(mouth, "#ffffff", () => patch(head, [[CX - mw, mz + mw * 0.34], [CX + mw, mz + mw * 0.34], [CX + mw * 0.85, mz + mw * 0.02], [CX - mw * 0.85, mz + mw * 0.02]], { lift: 0.25 }));
  } else if (b.face === "real") {
    put(mouth, lady ? "#c25a5f" : shade(skin, 0.78), () => stroke(head, [[CX - mw, mz + 0.05, 0.1], [CX - mw * 0.35, mz + 0.3, 0.27], [CX, mz + 0.2, 0.24], [CX + mw * 0.35, mz + 0.3, 0.27], [CX + mw, mz + 0.05, 0.1]], { lift: 0.05, flat: 0.8 }));
    put(mouth, lady ? "#cf6b6e" : shade(skin, 0.84), () => stroke(head, [[CX - mw * 0.85, mz - 0.15, 0.1], [CX, mz - 0.42, 0.36], [CX + mw * 0.85, mz - 0.15, 0.1]], { lift: 0.06, flat: 0.8 }));
    put(mouth, line, () => stroke(head, [[CX - mw * 1.05, mz + 0.16, 0.05], [CX, mz - 0.05, 0.09], [CX + mw * 1.05, mz + 0.16, 0.05]], { lift: 0.3 }));
  } else if (b.face === "low") put(mouth, line, () => patch(head, [[CX - mw, mz + h * 0.03], [CX + mw, mz + h * 0.03], [CX + mw * 0.6, mz - h * 0.05], [CX - mw * 0.6, mz - h * 0.05]], { lift: 0.14 }));
  else put(mouth, line, () => stroke(head, [[CX - mw, mz + mw * 0.3, 0.08 * (b.ball ? 3 : 1)], [CX, mz - mw * 0.1, 0.14 * (b.ball ? 2.4 : b.face === "pixel" ? 3 : 1)], [CX + mw, mz + mw * 0.3, 0.08 * (b.ball ? 3 : 1)]], { lift: 0.12 }));
  beard(f, kind, mouth, mz, mw);
}

function beard({ put, headAt, hz, h, w, CX, low, b, d }, kind, mouth, mz, mw) {
  const own = BEARD[kind], tip = (k, hex, long) => { // one lock of the moustache
    const y = headAt(0).front(CX + k * mw, mz + h * 0.1, 0)[1];
    return put(mouth, hex, () => tube([[CX + k * 0.3, y + 0.7, mz + h * 0.13, h * 0.06], [CX + k * w * 0.26, y + 0.75, mz + h * 0.1, h * 0.085], [CX + k * w * (0.36 + long * 0.1), y + 0.2, mz - h * 0.08 * long, h * 0.02]], { sides: low ? 4 : 10, steps: low ? 1 : 4, round: !low }));
  };
  if (kind === "grandpa" || kind === "chef") for (const k of [-1, 1]) tip(k, kind === "chef" ? "#3a2a22" : "#e2dfd6", kind === "chef" ? -1.1 : 1.2);
  if (!own || !b) return;
  const [hex, long] = own, out = headAt(0.5), locks = low ? 5 : 9, drop = h * 0.62 * long;
  for (let i = 0; i < locks; i += 1) { // locks side by side along the jaw, the longest in the middle
    const u = (i / (locks - 1)) * 2 - 1, t = u * 1.15, from = out.at(t, mz + h * (0.02 + Math.abs(u) * 0.38), 0), r = (w * 1.5) / locks;
    put(mouth, shade(hex, i % 2 ? 1 : 0.9), () => tube([[...from, r * 0.7], [from[0] * 0.9 + CX * 0.1, from[1] + d * 0.05, mz - h * 0.25, r], [CX + u * w * 0.34, from[1] + d * 0.02 * (1 - Math.abs(u)), mz - h * 0.22 - drop * (1 - Math.abs(u) * 0.62), r * (long > 1.5 ? 0.12 : 0.3)]], { sides: low ? 4 : 10, steps: low ? 1 : 5, flat: 0.75, round: !low }));
  }
  for (const k of [-1, 1]) tip(k, shade(hex, 1.15), 1.2);
  put(mouth, "#a8524a", () => stroke(headAt(0.6), [[CX - mw * 0.6, mz, 0.16], [CX, mz - 0.1, 0.24], [CX + mw * 0.6, mz, 0.16]], { lift: 0.35 }));
}

function robotFace({ put, head, hz, h, w, CX, CY, colour, part, low, b }) {
  const N = low ? 6 : 22, wide = 0.78;
  put("head", "#1c2433", () => patch(head, b.ball ? oval(CX, hz + h * 0.1, w * 0.68, h * 0.36, 28) : [[CX - w * wide, hz - h * 0.25], [CX + w * wide, hz - h * 0.25], [CX + w * wide, hz + h * 0.42], [CX - w * wide, hz + h * 0.42]], { lift: 0.35 }));
  for (const [s, k] of [["l", -1], ["r", 1]]) if (part(`eye_${s}`)) put(`eye_${s}`, colour(`eye_${s}`), () => patch(head, oval(CX + k * w * 0.38, hz + h * 0.1, w * 0.17, h * 0.17, N), { lift: 0.5 }));
  for (let i = -2; i <= 2; i += 1) put("head", "#39445a", () => patch(head, [[CX + i * w * 0.16 - 0.35, hz - h * 0.66], [CX + i * w * 0.16 + 0.35, hz - h * 0.66], [CX + i * w * 0.16 + 0.35, hz - h * 0.45], [CX + i * w * 0.16 - 0.35, hz - h * 0.45]], { lift: 0.15 }));
  for (const k of [-1, 1]) put("head", "#8d97a8", () => tube([[CX + k * w * 0.9, CY, hz, h * 0.28], [CX + k * (w + 1.3), CY, hz, h * 0.2]], { sides: N, steps: 1, round: false }));
}
