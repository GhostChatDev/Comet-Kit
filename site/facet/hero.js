// A whole low-poly person: body, head and outfit in one mesh, with the bones and moves of our other people.
import { MOVES, movesOf } from "../smooth/sculpt/person-moves.js";
import { personGlb } from "../smooth/sculpt/skin-glb.js";
import { planes, painted, meshOf, plain } from "./glow.js";
import { along, add } from "./kit.js";
import { fightMoves, FIGHTS } from "./moves-fight.js";

/** Where the joints lie in the drawn man of 1.80 m. */
export const MAN = {
  joints: { shoulder: [0.192, 1.425, -0.01], elbow: [0.352, 1.195, -0.02], wrist: [0.492, 0.99, 0.006], hip: [0.092, 0.93, -0.006], knee: [0.1, 0.49, 0.004], ankle: [0.105, 0.085, -0.02] },
  spine: { hips: 0.93, spine: 1.08, chest: 1.27, neck: 1.5, head: 1.57 }, head: { at: [0, 1.552, 0.018], high: 0.248 }, foot: { long: 0.27 },
};

const PARENT = { spine: "hips", chest: "spine", neck: "chest", head: "neck" };
/** The 37 bones, named as those of the sculpted people, so every move fits. */
export function bonesOf({ joints: J, spine: Y }, size = 1) {
  const list = Object.entries(Y).map(([name, y]) => ({ name, parent: PARENT[name], at: [0, y, name === "neck" || name === "head" ? -0.015 : 0] })), { p: W, d, out, fore } = along([J.elbow, J.wrist], 1), hand = (a, s, u) => add(add(add(W, d, a * size), fore, s * size), out, u * size);
  const fingers = [["index", 0.033, 0.074], ["middle", 0.0115, 0.084], ["ring", -0.0105, 0.077], ["little", -0.0315, 0.06]];
  for (const [side, s] of [["l", 1], ["r", -1]]) {
    const put = (name, parent, p) => list.push({ name: `${name}_${side}`, parent: ["chest", "hips"].includes(parent) ? parent : `${parent}_${side}`, at: [s * p[0], p[1], p[2]] });
    put("upperarm", "chest", J.shoulder); put("forearm", "upperarm", J.elbow); put("hand", "forearm", J.wrist);
    for (const [name, k] of fingers) put(name, "hand", hand(0.076, k, 0.003));
    put("thumb", "hand", hand(0.006, 0.026, -0.008));
    for (const [name, k, long] of fingers) put(`${name}2`, name, hand(0.076 + long * 0.52, k, 0.002));
    put("thumb2", "thumb", hand(0.052, 0.06, -0.014));
    put("thigh", "hips", J.hip); put("shin", "thigh", J.knee); put("foot", "shin", J.ankle);
  }
  return list;
}

/** { mesh, bones, moves, report } of a drawn person: { frame, pieces, palette }. */
// Names every face may use, even where a person's own colours leave them out; and lips that can be seen on any skin.
function complete(palette) {
  const out = { ...palette }, skin = out.skin, far = (c) => !skin || Math.hypot(c[0] - skin[0], c[1] - skin[1], c[2] - skin[2]) > 62, first = (...names) => names.map((n) => out[n]).find(Boolean);
  if (skin) for (const n of ["lip", "lipUp", "lipLow"]) if (out[n] && !far(out[n])) {
    // Twelve colours at most: when they are all taken, the lips borrow the nearest one that can still be seen.
    const mix = [0, 1, 2].map((k) => Math.round(skin[k] * 0.42 + [128, 36, 44][k] * 0.58)), all = [...new Map(Object.values(out).map((c) => [String(c), c])).values()];
    const off = (c) => Math.hypot(c[0] - mix[0], c[1] - mix[1], c[2] - mix[2]), seen = all.filter(far).sort((x, y) => off(x) - off(y))[0];
    out[n] = all.length < 12 || !seen ? mix : seen;
  }
  out.earIn ||= first("skinDeep", "shade", "socket", "lip", "skin");
  return out;
}

// The bare neck is drawn in to a slimmer line, wherever a neck of skin goes into the shoulders.
function slim(piece) {
  if (!piece.faces.every((f) => /^skin/.test(f.c)) || !piece.bones.some((own) => own.some(([b]) => b === "neck")) || piece.points.some(([x]) => Math.abs(x) > 0.14)) return piece;
  return { ...piece, points: piece.points.map(([x, y, z], i) => { const k = piece.bones[i].some(([b, s]) => b === "chest" && s > 0.5) ? 0.86 : 0.75; return [x * k, y, -0.008 + (z + 0.008) * k]; }) };
}

export function build({ frame, pieces: drawn, palette: own, hold, bones: given }, { light = 0 } = {}) {
  const pieces = drawn.map(slim), palette = complete(own);
  const bones = given || bonesOf(frame), list = planes(pieces), meshes = light ? [{ ...meshOf(list, painted(list, palette, { light })), rough: 0.9, label: "facets" }] : plain(list, palette);
  const moves = movesOf(bones, { measure: { foot: frame.foot, joints: frame.joints } });
  // A bone that is held in a move, such as a raised forearm: the same turn in every picture of it.
  for (const [name, held] of Object.entries(hold || {})) for (const track of moves.find((m) => m.name === name).tracks) if (track.path === "rotation" && held[track.bone]) {
    // A turn that changes with the time of the move (a blow) is a function of 0..1.
    const own = held[track.bone], last = Math.max(1, track.values.length / 4 - 1), at = typeof own === "function" ? Array.from({ length: last + 1 }, (_, i) => own(i / last)) : null;
    track.values = track.values.map((_, i) => (at ? at[Math.floor(i / 4)] : own)[i % 4]);
  }
  moves.push(...fightMoves(bones, { foot: frame.foot, joints: frame.joints }, hold?.idle));
  // All of it as one mesh, for whoever checks or draws it in one go.
  const joined = (key) => Float32Array.from(meshes.flatMap((m) => Array.from(m[key]))), mesh = { positions: joined("positions"), normals: joined("normals"), weights: meshes.flatMap((m) => m.weights) };
  return { meshes, mesh, bones, moves, report: { triangles: list.length, colours: new Set(Object.values(palette).map(String)).size, bones: bones.length, moves: [...Object.keys(MOVES), ...FIGHTS] } };
}

const ROUND = ["idle", "walk", "guard"];
export async function fileOf(made, name = "hero") {
  // Godot reads "-loop" at the end of a name as "goes round" and takes it off: without it a walk stops after two steps.
  const moves = made.moves.map((m) => (ROUND.includes(m.name) ? { ...m, name: `${m.name}-loop` } : m));
  return personGlb(made.meshes, name, { bones: made.bones, weights: (mesh) => mesh.weights, moves });
}
