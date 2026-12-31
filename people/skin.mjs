// Skin: the head with neck, and the arms with hands. Each its own flat picture, baked from the formula.
import { unfold, rowOf, kindOf } from "./wear-pieces.mjs";
import { lipCharts, bakeSkin, formPicture } from "./form/skin-bake.js";
import { skinPaint } from "./form/skin-paint.js";
import { noise, spot } from "./form/skin-noise.js";
import { addTangents } from "./form/tangents.js";

const { max, min, abs, hypot } = Math;
const HAND = ["hand", "index", "middle", "ring", "little", "thumb"];
export const SKINS = {
  fair: { skin: [216, 172, 143], lips: [188, 104, 96], freckles: 0.6 },
  tan: { skin: [178, 126, 92], lips: [158, 86, 76] },
  deep: { skin: [122, 82, 60], lips: [126, 68, 62] },
};

const chartOf = (f) => (f.right ? `${kindOf(f)}_r` : f.chart);

export function headPiece(net) {
  const picked = net.faces.filter((f) => ["ear", "mouth", "crown"].includes(kindOf(f)) || (kindOf(f) === "body" && (!f.r || rowOf(f) > 11))).sort((a, b) => (kindOf(a) === "ear") - (kindOf(b) === "ear"));
  const named = lipCharts(net, picked.map((f) => f.v), picked.map(chartOf));
  const flat = unfold(net, picked.map((f, i) => ({ ...f, named: named[i] })));
  // The ears come last, so that hair which covers them can leave them out.
  return { name: "head", mat: "head", earFrom: picked.findIndex((f) => kindOf(f) === "ear") * 2, ids: flat.ids, off: flat.ids.map(() => 0), uv: flat.uv, tris: flat.tris, chart: flat.chart, row: flat.row };
}

/** Arms from above the elbow down. `rowMin` of a triangle says which outfits show it. */
export function armPiece(net) {
  const picked = net.faces.filter((f) => HAND.includes(kindOf(f)) || (kindOf(f) === "arm" && rowOf(f) > 3)).sort((a, b) => (rowOf(a) ?? 99) - (rowOf(b) ?? 99));
  const flat = unfold(net, picked), rows = [];
  picked.forEach((f) => rows.push(rowOf(f) ?? 99, rowOf(f) ?? 99));
  return { name: "arms", mat: "arms", ids: flat.ids, off: flat.ids.map(() => 0), uv: flat.uv, tris: flat.tris, chart: flat.chart, row: flat.row, rows };
}

export function meshFor(net, piece) {
  const at = (from) => Float32Array.from(piece.ids.flatMap((v, i) => [0, 1, 2].map((k) => from[v * 3 + k] + (from === net.positions ? net.calm[v * 3 + k] * piece.off[i] : 0))));
  return addTangents({ positions: at(net.positions), normals: at(net.normals), uv: Float32Array.from(piece.uv), indices: Uint32Array.from(piece.tris), chartOf: piece.chart });
}

/** Hands and forearms: redder knuckles and finger ends, soft veins, nails. */
function armPaint(net, look) {
  const H = net.field.parts.hand, m = net.measure, tips = [...H.fingers, H.thumb].map((f) => { const [, a, b] = f.joints, d = b.map((v, k) => v - a[k]), l = hypot(...d); return { at: b, d: d.map((v) => v / l), r: f.radii(1.9)[0] }; });
  const joints = H.fingers.flatMap((f) => [f.joints[0], f.joints[1]]), { skin } = look;
  return (X, Y, Z) => {
    const x = abs(X), m1 = noise(X * 60, Y * 60, Z * 60) - 0.5, m2 = noise(X * 260, Y * 260, Z * 260) - 0.5;
    let red = 0, c = skin.map((v, k) => v + m1 * [8, 1, 0][k] + m2 * [9, 7, 6][k]), rough = 0.58, bump = 0.00012 * (noise(X * 900, Y * 900, Z * 900) - 0.5);
    for (const j of joints) { const d = hypot(x - j[0], Y - j[1], Z - j[2]); if (d < 0.02) { red += max(0, 1 - d / 0.018); bump += 0.00035 * Math.sin((Y + x) * 2600) * max(0, 1 - d / 0.011); } }
    for (const t of tips) {
      const q = [x - t.at[0], Y - t.at[1], Z - t.at[2]], along = q[0] * t.d[0] + q[1] * t.d[1] + q[2] * t.d[2], up = q[0] * H.back[0] + q[1] * H.back[1] + q[2] * H.back[2], d = hypot(...q);
      if (d < 0.02) red += 0.7 * max(0, 1 - d / 0.02);
      const side = Math.sqrt(max(0, d * d - along * along - up * up)), nail = max(abs(along + 0.001) - 0.0062, side - t.r * 0.66);
      if (d < 0.02 && up > t.r * 0.35 && nail < 0.001) { const k = min(1, max(0, 0.5 - nail / 0.001)); c = c.map((v, i) => v + (skin[i] * [1.02, 0.92, 0.9][i] + [22, 14, 14][i] - v) * k); rough = 0.34; bump += 0.0004 * min(1, max(0, -nail / 0.0012)); }
    }
    red = min(1, red);
    c = [c[0] + 3 * red, c[1] - 11 * red, c[2] - 10 * red];
    const pore = spot(X * 420, Y * 420, Z * 420); bump -= 0.00006 * max(0, 1 - pore.d / 0.4);
    return { colour: c.map((v) => max(0, min(255, v))), rough, bump: bump * (m.s || 1) };
  };
}

/** { name: { colour, normal, orm } } for the three skins; form and relief are shared. */
export function bakeSkins(net, head, arms, { size = 1024 } = {}) {
  const out = {}, H = meshFor(net, head), A = meshFor(net, arms), formH = formPicture(H, net.field, size / 2), formA = formPicture(A, net.field, size / 4);
  for (const [name, look] of Object.entries(SKINS)) {
    out[name] = {
      head: bakeSkin(H, net.field, skinPaint(net.field, { ...look, hairColour: [90, 68, 54], brows: look.skin.map((v) => v * 0.62) }, { brows: false }), { size, form: formH }),
      arms: bakeSkin(A, net.field, armPaint(net, look), { size: size / 2, form: formA }),
    };
  }
  return out;
}
