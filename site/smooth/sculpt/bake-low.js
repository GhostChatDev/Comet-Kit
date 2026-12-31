// The light game model: for each piece a net on its form, its hidden side taken away, thinned
// to its share of the triangles.
import { surfaceNets } from "../nets.js";
import { settle } from "../tidy.js";
import { simplify } from "../simplify.js";

const inBox = (b, x, y, z) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5];

// Triangles buried in another piece are never seen: they would only cost texels.
function seen(made, others) {
  const P = made.positions, keep = [];
  for (let f = 0; f < made.indices.length; f += 3) {
    let hidden = true;
    for (let k = 0; k < 3 && hidden; k++) {
      const v = made.indices[f + k] * 3;
      hidden = others.some((o) => inBox(o.box, P[v], P[v + 1], P[v + 2]) && o.F(P[v], P[v + 1], P[v + 2]) < -0.008);
    }
    if (!hidden) keep.push(made.indices[f], made.indices[f + 1], made.indices[f + 2]);
  }
  const place = new Map(), positions = [], normals = [];
  const indices = Uint32Array.from(keep, (v) => {
    if (!place.has(v)) {
      place.set(v, place.size);
      positions.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      normals.push(made.normals[v * 3], made.normals[v * 3 + 1], made.normals[v * 3 + 2]);
    }
    return place.get(v);
  });
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices };
}

/** `coarse` over 1 makes a rougher net, several times sooner, for a first look. */
export function lowModel(list, triangles = 32000, coarse = 1) {
  return list.map((piece, i) => {
    const h = piece.cell * coarse;
    const raw = surfaceNets(piece.F, piece.box, h, 0, { slack: piece.name === "skin" ? 1.6 : piece.kind === "leather" ? 3 : 2.4 });
    if (!raw.indices.length) throw new Error(`nothing of ${piece.name}`);
    const made = { ...settle(piece.F, raw.positions, h), indices: Uint32Array.from(raw.indices) };
    const open = seen(made, list.filter((o, j) => j !== i));
    const slim = simplify(open, { triangles: Math.round(triangles * piece.share) });
    // The normals of the form itself, not of the thinned triangles.
    const s = settle(piece.F, slim.positions, h * 0.5);
    return { name: piece.name, positions: s.positions, normals: s.normals, indices: Uint32Array.from(slim.indices) };
  });
}
