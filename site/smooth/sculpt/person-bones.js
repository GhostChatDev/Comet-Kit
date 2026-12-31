// The skeleton of a sculpted person, and how much each point of each mesh follows each bone.
import { placeOn } from "./wear-form.js";

const PARENT = { spine: "hips", chest: "spine", neck: "chest", head: "neck", upperarm: "chest", forearm: "upperarm", hand: "forearm", thigh: "hips", shin: "thigh", foot: "shin" };
const FINGERS = ["index", "middle", "ring", "little"];

/** [{ name, parent, at }], parents first; places in metres in the standing rest pose. */
export function bonesOf(person) {
  const { measure: m, field: F } = person, { joints: J, y } = m, P = F.parts.hand, list = [];
  const mid = (name, h, z = 0) => list.push({ name, parent: PARENT[name], at: [0, h, z] });
  mid("hips", y.hip); mid("spine", y.waist); mid("chest", y.chest - 0.03); mid("neck", y.neck - 0.02, -0.01); mid("head", y.chin + 0.02 * m.H, -0.01);
  for (const side of ["l", "r"]) {
    const s = side === "l" ? 1 : -1, put = (name, parent, p) => list.push({ name: `${name}_${side}`, parent: parent === "chest" || parent === "hips" ? parent : `${parent}_${side}`, at: [s * p[0], p[1], p[2]] });
    for (const [name, at] of [["upperarm", J.shoulder], ["forearm", J.elbow], ["hand", J.wrist]]) put(name, PARENT[name], at);
    FINGERS.forEach((name, k) => put(name, "hand", P.fingers[k].joints[0]));
    put("thumb", "hand", P.thumb.joints[0]);
    // Every finger bends in the middle too, or no hand can close.
    [...FINGERS, "thumb"].forEach((name, k) => put(`${name}2`, name, (P.fingers[k] || P.thumb).joints[1]));
    for (const [name, at] of [["thigh", J.hip], ["shin", J.knee], ["foot", J.ankle]]) put(name, PARENT[name], at);
  }
  return list;
}

/** A finger's points past its middle joint follow the second bone, softly round the joint. */
function split(list, x, y, z, hand) {
  return list.flatMap(([bone, share]) => {
    const [, name, side] = /^(index|middle|ring|little|thumb)_([lr])$/.exec(bone) || [];
    if (!name) return [[bone, share]];
    const { t } = placeOn(hand.fingers[FINGERS.indexOf(name)] || hand.thumb, Math.abs(x), y, z), k = Math.min(1, Math.max(0, (t - 0.86) / 0.28)), past = k * k * (3 - 2 * k);
    return [[bone, share * (1 - past)], [`${name}2_${side}`, share * past]].filter(([, s]) => s > 0.001);
  }).sort((a, b) => b[1] - a[1]).slice(0, 4);
}

/** Up to four [bone, share] for each point of a mesh. */
export function weightsOf(mesh, person) {
  if (mesh.weights) return mesh.weights; // a piece worn on top brings its own
  const count = mesh.positions.length / 3, one = (bone) => Array.from({ length: count }, () => [[bone, 1]]);
  if (mesh.name === "boot_l" || mesh.name === "boot_r") {
    // The boot's shaft goes up into the trousers and stays with the shin; it bends at the ankle.
    const side = mesh.name.slice(-1), ankle = person.measure.y.ankle, s = person.measure.s;
    return Array.from({ length: count }, (_, i) => {
      const k = Math.min(1, Math.max(0, (mesh.positions[i * 3 + 1] - ankle + 0.012 * s) / (0.045 * s))), up = k * k * (3 - 2 * k);
      return up <= 0 ? [[`foot_${side}`, 1]] : up >= 1 ? [[`shin_${side}`, 1]] : [[`foot_${side}`, 1 - up], [`shin_${side}`, up]];
    });
  }
  // Cloth inside the boot stays with the shin: only the boot turns with the foot.
  if (mesh.name === "hands") return Array.from(mesh.from, (v, i) => split(person.weights[v], mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2], person.field.parts.hand));
  if (mesh.from) return Array.from(mesh.from, (v) => (mesh.name === "body" ? person.weights[v].map(([bone, share]) => [bone.replace("foot", "shin"), share]) : person.weights[v]));
  if (mesh.kind !== "cloth") return one("head"); // hair, brows, lashes, eyes and beard sit on the head
  // The collar lies on the jacket: each point follows the nearest point of the body under it.
  const P = person.positions, low = person.measure.y.chest, near = [];
  for (let i = 0; i < P.length / 3; i += 1) if (P[i * 3 + 1] > low && P[i * 3 + 1] < person.measure.y.chin) near.push(i);
  return Array.from({ length: count }, (_, i) => {
    let best = 1e9, at = near[0];
    for (const j of near) { const d = (P[j * 3] - mesh.positions[i * 3]) ** 2 + (P[j * 3 + 1] - mesh.positions[i * 3 + 1]) ** 2 + (P[j * 3 + 2] - mesh.positions[i * 3 + 2]) ** 2; if (d < best) { best = d; at = j; } }
    return person.weights[at];
  });
}
