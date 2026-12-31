// The fine work on top of the clothes: piping and seams, straps with studs, buckles, clasps, things on
// the belt, a scabbard or a quiver. Most of it follows from what a person already wears; a recipe's
// `extras` add more ("vials", "scroll", "tassel", "chain", "quiver", "feather", "quilt").
import { ring, add, lerp } from "./shapes.mjs";
import { bend, hang, trunk } from "./rig.mjs";

/** A colour mixed toward white (k > 0) or black (k < 0). */
export const tone = (hex, k) => `#${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + ((k > 0 ? 255 : 0) - v) * Math.abs(k)).toString(16).padStart(2, "0"); }).join("")}`;
const light = (hex) => [1, 3, 5].reduce((s, i) => s + parseInt(hex.slice(i, i + 2), 16), 0) / 765;
/** A line that shows on this colour. */
export const against = (hex) => tone(hex, light(hex) > 0.45 ? -0.38 : 0.34);

/** A flat band between two rows of points, a hair outside the cloth it lies on. */
export function strip(mesh, low, high, colour, bind, out = 1.028, axis = [0, 0]) {
  const off = (p) => [axis[0] + (p[0] - axis[0]) * out, p[1], axis[1] + (p[2] - axis[1]) * out];
  for (let i = 0; i + 1 < low.length; i += 1) {
    const [a, b, c, d] = [low[i], low[i + 1], high[i + 1], high[i]].map(off), from = [axis[0], (a[1] + c[1]) / 2, axis[1]];
    mesh.out(a, b, c, from, colour, bind);
    mesh.out(a, c, d, from, colour, bind);
  }
}
const between = (a, b, k) => a.map((p, i) => lerp(p, b[i], k));

/** Piping round the hem and over the band, seams that show the folds, a placket down the front. */
export function coatDetail(mesh, m, r, list) {
  const { colour, band = colour, trim } = r.coat, line = trim || against(band), bind = hang(m), n = list[0].length - 1;
  strip(mesh, between(list[4], list[3], 0.02), between(list[4], list[3], 0.2), line, bind, 1.045);
  strip(mesh, between(list[3], list[4], 0.06), between(list[3], list[2], 0.09), line, bind, 1.04);
  for (const i of [3, n / 2 - 1, n / 2 + 1, n - 4]) {
    const col = [4, 3, 2, 1, 0].map((j) => list[j][i]), beside = [4, 3, 2, 1, 0].map((j) => lerp(list[j][i], list[j][i + 1], 0.13));
    strip(mesh, col, beside, tone(colour, -0.2), bind, 1.022);
  }
  if (!r.coat.edge) for (const [end, next] of [[0, 1], [n, n - 1]]) strip(mesh, list.map((row) => row[end]).reverse(), list.map((row) => lerp(row[end], row[next], 0.24)).reverse(), line, bind, 1.035);
}

/** Straps round the gauntlets with a stud, a band on each upper arm. */
export function armDetail(mesh, m, r) {
  const { cuff, upper, flare = 0 } = r.sleeves, big = m.female ? 0.94 : 1.28;
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    const sh = [k * m.sx, m.shoulder - 0.4, 0], el = [k * m.elbow[0], m.elbow[1], -0.2], wr = [k * m.wrist[0], m.wrist[1], 0.5];
    if (cuff) for (const [at, rad] of [[0.62, 1.78], [0.84, 1.55]]) {
      const size = rad * big + flare * 0.9, a = lerp(el, wr, at), b = lerp(el, wr, at + 0.08);
      mesh.loft([ring(a[0], a[1], a[2], size + 0.14, size + 0.14, 7), ring(b[0], b[1], b[2], size + 0.08, size + 0.08, 7)], tone(cuff, -0.34), `fore_${s}`);
      mesh.gem([b[0] + k * (size + 0.2), (a[1] + b[1]) / 2, a[2]], 0.42, 0.45, "#d8b060", `fore_${s}`, { n: 4 });
    }
    if (!r.pauldrons && !r.mantle) {
      const a = lerp(sh, el, 0.52), b = lerp(sh, el, 0.72);
      mesh.loft([ring(a[0], a[1], a[2], 1.95 * big, 1.95 * big, 7), ring(b[0], b[1], b[2], 1.78 * big, 1.78 * big, 7)], tone(upper, -0.26), `arm_${s}`);
    }
  }
}

/** Buckles on the boot straps and a patch over each knee. */
export function legDetail(mesh, m, r) {
  const { colour, strap, high = 13 } = r.boots, tall = high + (m.female ? 0 : 0.8), wide = m.female ? 1.08 : 1.24;
  for (const [s, k] of [["l", -1], ["r", 1]]) {
    const x = (y) => k * (m.footX + (m.kneeX - m.footX) * ((y - m.ankle) / (m.knee - m.ankle))), shin = bend(`shin_${s}`, `boot_${s}`, m.ankle + 0.6, 0.8);
    if (strap) for (const y of [m.ankle + 1.9, tall - 3.7]) {
      mesh.box([x(y) + k * 0.5, y, 2.05 * wide + 0.15], [1.25, 1.35, 0.45], "#c8a458", shin);
      mesh.box([x(y) + k * 0.5, y, 2.05 * wide + 0.4], [0.5, 0.6, 0.2], strap, shin);
    }
    if (!r.legs.baggy) mesh.gem([x(m.knee), m.knee + 0.4, m.female ? 1.8 : 2.2], m.female ? 1.2 : 1.55, 1.9, tone(colour, 0.12), bend(`leg_${s}`, `shin_${s}`, m.knee, 1.2), { n: 4, turn: 0 });
  }
}

/** A clasp where the cape or scarf closes, buttons down the chest, quilting on a padded shirt. */
export function chestDetail(mesh, m, r) {
  const front = (x, y, lift) => [x, y, (mesh.depthAt(x, y, "torso") ?? 3.4) + lift];
  if (r.mantle || r.scarf || r.cape) {
    const y = r.mantle ? 47.4 : 48.6, lift = r.mantle ? 1.9 : 1.1;
    mesh.gem(front(0, y, lift), 1.25, 1.35, "#d8a84a", "chest", { n: 8 });
    mesh.gem(front(0, y, lift + 0.75), 0.62, 0.75, r.mantle?.band || "#4aa8b8", "chest", { n: 6 });
  }
  if (r.coat && !r.collar?.cross && !r.mantle) for (const y of [45.6, 43, 40.4]) mesh.gem(front(0.9, y, 0.45), 0.42, 0.45, "#d8b060", trunk(m), { n: 4 });
  if (r.extras?.includes("quilt")) {
    const seam = tone(r.shirt, -0.24);
    for (const x of [-3.6, -1.2, 1.2, 3.6]) for (const back of [false, true]) mesh.ribbon([[x, 39.8], [x * 1.1, 48.6]], 0.28, "torso", seam, trunk(m), { lift: 0.3, back });
    for (const y of [42.4, 45.4]) for (const back of [false, true]) mesh.ribbon([[-4.6 * m.broad, y], [4.6 * m.broad, y]], 0.26, "torso", seam, trunk(m), { lift: 0.34, back });
  }
}

/** Loops on every belt, and what hangs from it. */
export function beltDetail(mesh, m, r) {
  if (!r.belt) return;
  const { colour, y = 37.2, high = 2.3 } = r.belt, w = m.broad, want = new Set(r.extras || []), bind = hang(m, 0.4);
  const at = (deg, out = 0, down = 0) => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * (5.4 * w + out), y - down, Math.cos(a) * (3.85 + out)]; };
  for (const deg of [-118, -36, 36, 118, 180]) mesh.box(at(deg, 0.2, -high / 2), [1.0, high + 0.9, 0.7], tone(colour, -0.3), "hips");
  if (want.has("vials")) for (const [deg, liquid] of [[34, "#4ab4c4"], [47, "#c0503c"]]) {
    const p = at(deg, 1.1, 1.6);
    mesh.loft([ring(p[0], p[1] - 1.5, p[2], 0.85, 0.85, 6), ring(p[0], p[1] + 0.5, p[2], 0.85, 0.85, 6), ring(p[0], p[1] + 1.1, p[2], 0.4, 0.4, 6)], liquid, bind, { bottom: true });
    mesh.box([p[0], p[1] + 1.55, p[2]], [0.75, 0.8, 0.75], "#8a5a34", bind);
  }
  if (want.has("scroll")) {
    const a = at(-112, 1.6, 1.0), b = at(-64, 1.6, 2.4);
    mesh.bar(a, b, 2.1, 2.1, "#e6d9b4", bind, { sides: 7 });
    for (const k of [0.14, 0.86]) mesh.bar(lerp(a, b, k - 0.06), lerp(a, b, k + 0.06), 2.45, 2.45, "#8a3c30", bind, { sides: 7 });
  }
  if (want.has("tassel")) {
    const top = at(-30, 0.9, 0.6), end = [top[0] - 0.4, y - 7.5, top[2] + 1.4];
    mesh.bar(top, end, 0.55, 0.4, "#b4432f", hang(m));
    mesh.gem(end, 0.75, 0.6, "#d8a84a", hang(m), { n: 6 });
    mesh.gem([end[0], end[1] - 1.9, end[2] + 0.1], 0.85, 0.7, "#b4432f", hang(m), { n: 5, low: 1.8 });
  }
  if (want.has("chain")) for (let i = 0; i <= 8; i += 1) mesh.gem(at(14 + i * 4.6, 0.75, 0.8 + Math.sin((i / 8) * Math.PI) * 3.2), 0.46, 0.5, i % 2 ? "#c8ccd4" : "#8a909c", hang(m, 0.4), { n: 4 });
}

/** An empty scabbard for a sword in the hand, or a quiver of arrows on the back. */
export function gearDetail(mesh, m, r) {
  for (const g of r.gear || []) if (g.type === "sword" && g.at === "hand") {
    const k = -(g.side ?? -1), a = [k * 6.9 * m.broad, 37.6, 1.2], b = [k * 11.4 * m.broad, 17.5, -5.4];
    mesh.bar(a, b, 2.2, 1.1, "#3a2620", "hips", { w2: 1.3, t2: 0.7 });
    for (const t of [0.06, 0.42]) mesh.bar(lerp(a, b, t), lerp(a, b, t + 0.07), 2.5, 1.4, "#c89c3e", "hips");
    mesh.gem(b, 0.85, 0.8, "#c89c3e", "hips", { n: 4, low: 1.6 });
  }
  if (r.extras?.includes("quiver")) {
    const a = [3.6, 33.5, -7.0], b = [-3.4, 50.5, -6.4];
    mesh.bar(a, b, 3.4, 3.4, "#6a4028", "chest", { w2: 4.0, t2: 4.0, sides: 7 });
    for (const t of [0.12, 0.86]) mesh.bar(lerp(a, b, t), lerp(a, b, t + 0.08), 4.3, 4.3, "#3e2618", "chest", { sides: 7 });
    for (const [dx, dz, up] of [[-0.9, 0.5, 6.4], [0.6, -0.6, 7.4], [-0.2, -0.2, 5.4], [1.0, 0.7, 6.0]]) {
      const from = add(b, [dx, -0.5, dz]), to = add(b, [dx - up * 0.38, up, dz]);
      mesh.bar(from, to, 0.34, 0.34, "#caa878", "chest");
      for (const [x, z] of [[0.95, 0], [-0.95, 0], [0, 0.95]]) mesh.sheet([[lerp(from, to, 0.62), add(lerp(from, to, 0.66), [x, 0, z])], [to, add(to, [x * 0.6, -0.4, z * 0.6])]], "#b4432f", "chest");
    }
  }
}

/** Wraps of leather on a staff and a ribbon under its head. */
export function staffDetail(mesh, m, r) {
  for (const g of r.gear || []) if (g.type === "staff") {
    const k = g.side ?? 1, x = k * (m.wrist[0] + 0.7), z = 1.3, bind = k < 0 ? "hand_l" : "hand_r", more = { part: k < 0 ? "held_l" : "held_r" }, high = g.high ?? 62;
    for (const [from, turns] of [[22.5, 3], [33.6, 3], [high - 7, 2]]) for (let i = 0; i < turns; i += 1) mesh.loft([ring(x, from + i * 1.3, z, 0.86, 0.86, 6), ring(x, from + i * 1.3 + 0.9, z, 0.86, 0.86, 6)], "#8a5a34", bind, { more });
    for (const [dx, long, hue] of [[0.5, 7.5, "#b4432f"], [-0.5, 5.6, "#d8c8a0"]]) mesh.sheet([[[x + k * (dx + 2.0), high - 3 - long, z - 1.2], [x + k * (dx + 2.9), high - 2.6 - long, z - 1.2]], [[x + k * 0.4, high - 2.2, z], [x + k * 0.9, high - 1.8, z]]], hue, bind, { more, thick: 0.2 });
  }
}

/** Piping along the lower edge of the shoulder cape and round the long cape. */
export function capeDetail(mesh, m, r, mantle, cape) {
  if (mantle) {
    const line = against(r.mantle.band || r.mantle.colour), n = mantle.lo.length;
    const round = [...Array(r.mantle.open === false ? n + 1 : n - 2).keys()].map((i) => (r.mantle.open === false ? i % n : i + 1));
    strip(mesh, round.map((i) => mantle.lo[i]), round.map((i) => lerp(mantle.lo[i], mantle.cut[i], 0.3)), line, mantle.bind, 1.035);
    for (const i of round.filter((_, j) => j % 2 === 0)) mesh.gem([mantle.cut[i][0] * 1.06, mantle.cut[i][1], mantle.cut[i][2] * 1.08], 0.42, 0.45, "#d8b060", mantle.bind, { n: 4 });
  }
  if (cape) {
    const line = r.cape.band ? against(r.cape.band) : against(r.cape.colour), [low, up] = [cape.rows.at(-1), cape.rows.at(-2)];
    strip(mesh, low, between(low, up, 0.4), line, cape.bind, 1.02);
    for (const [end, next] of [[0, 1], [cape.rows[0].length - 1, cape.rows[0].length - 2]]) strip(mesh, cape.rows.map((row) => row[end]).reverse(), cape.rows.map((row) => lerp(row[end], row[next], 0.2)).reverse(), line, cape.bind, 1.02);
  }
}

/** On the head, before it is made larger with all on it: lids, nostrils, locks, and trim on the hat. */
export function headDetail(mesh, m, r, skin) {
  const f = r.face || {}, flat = { flat: true };
  if (!f.shadow) {
    for (const k of [-1, 1]) mesh.ribbon([[k * 0.65, 58.55], [k * 1.5, 58.85], [k * 2.4, 58.8]], 0.22, "head", tone(skin, -0.45), "head", { lift: 0.3, more: flat });
    if (!f.mask) {
      for (const k of [-1, 1]) mesh.stamp([[k * 0.25, 55.95], [k * 0.65, 56.05], [k * 0.5, 55.7]], "head", tone(skin, -0.4), "head", { lift: 1.0, more: flat });
      mesh.ribbon([[-0.6, 54.0], [0, 53.9], [0.6, 54.0]], 0.3, "head", tone(skin, 0.14), "head", { lift: 0.3, more: flat });
    }
  }
  if (r.hair && r.hair.style !== "none" && !r.hat) {
    const c = tone(r.hair.colour, 0.14);
    for (const [x, z, dx, dz] of [[-1.6, 1.8, -2.4, -0.6], [0.6, 2.2, 0.2, -1.2], [2.0, 0.8, 2.6, -1.6], [-2.2, -1.0, -2.2, -2.0], [0.2, -1.4, 0.4, -3.2], [1.8, -2.2, 2.0, -2.4]]) mesh.bar([x * 0.5, 65.3, z * 0.5 - 0.4], [x + dx * 0.55, 62.6, z + dz], 1.1, 0.5, c, "head", { w2: 0.1, t2: 0.1 });
  }
  const hat = r.hat;
  if (hat?.type === "witch") {
    const wide = hat.wide ?? 10, edge = ring(0, 61.0, -0.2, wide, wide * 0.94, 12).map((p, i) => [p[0], p[1] + (i % 2 ? 0.7 : -0.35) - (p[2] > 4 ? 0.5 : 0), p[2]]);
    const lip = (k) => [...edge, edge[0]].map((p) => [p[0] * k, p[1] + (1 - k) * 2 + 0.42, p[2] * k]);
    strip(mesh, lip(1), lip(0.87), against(hat.colour), "head", 1);
    for (let i = 1; i < 12; i += 2) { const a = (i / 12) * Math.PI * 2; mesh.gem([Math.sin(a) * 4.45, 63.0, Math.cos(a) * 4.45 - 0.5], 0.42, 0.5, "#d8b060", "head", { n: 4 }); }
  }
  if (hat?.type === "cone") for (const [y, rad] of [[62.5, 7.45], [64.9, 3.05]]) mesh.loft([ring(0, y, -0.25, rad, rad * 0.96, 12), ring(0, y + 0.55, -0.27, rad - 0.95, (rad - 0.95) * 0.96, 12)], hat.knob || against(hat.colour), "head");
  if (hat && r.extras?.includes("feather")) {
    const root = [3.9, 63.2, -0.6], c = "#4a8a8c";
    for (const [a, b, w] of [[root, [6.6, 67.4, -2.4], 2.1], [[6.6, 67.4, -2.4], [7.4, 71.6, -4.6], 2.0], [[7.4, 71.6, -4.6], [6.8, 75.0, -7.2], 1.3]]) mesh.bar(a, b, w, 0.4, c, "head", { w2: w * 0.72, t2: 0.2 });
    mesh.bar(root, [6.9, 74.4, -6.9], 0.25, 0.5, "#e8dcc0", "head");
  }
}
