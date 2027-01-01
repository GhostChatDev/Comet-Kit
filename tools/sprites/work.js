// What a blow lands on: the smith's anvil with a glowing bar, the builder's post with a nail. It stands there while he works and is gone otherwise.
import { stand } from "/smooth/sculpt/person-moves.js";
import { bonesOf } from "/facet/hero.js";
import { aim, fingers, reach, roll, settle, shaftOf, turned } from "./moves.js";

const { min, max, hypot } = Math, less = (a, b) => a.map((v, i) => v - b[i]), soft = (x) => { const k = min(1, max(0, x)); return k * k * (3 - 2 * k); };
const SIDES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], TIE = [["hand_l", 1]];
/** A block: its middle, its size, how much narrower it is at the top, its colour, turned about the upright. */
const block = ([x, y, z], [w, h, l], c, top = 1, way = 0) => {
  const points = []; for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) for (const d of [-0.5, 0.5]) { const k = b > 0 ? top : 1, p = a * w * k, q = d * l * k; points.push([x + p * Math.cos(way) + q * Math.sin(way), y + b * h, z - p * Math.sin(way) + q * Math.cos(way)]); }
  return { points, faces: SIDES.map((v) => ({ v, c })), bones: points.map(() => TIE) };
};
// spot: where the head of the hammer lands; left: where the other hand holds; tap: a second, lighter blow.
const PLACE = {
  smith: { spot: [-0.1, 0.76, 0.92], left: [0.16, 0.79, 0.64], tap: 0.78, colours: { hot: [255, 150, 48] },
    things: () => [block([-0.08, 0.17, 0.92], [0.34, 0.34, 0.34], "wood", 0.92), block([-0.08, 0.38, 0.92], [0.25, 0.08, 0.3], "iron", 0.7), block([-0.08, 0.49, 0.92], [0.12, 0.14, 0.18], "iron"), block([-0.08, 0.64, 0.94], [0.17, 0.16, 0.46], "iron"), block([-0.08, 0.725, 0.94], [0.18, 0.02, 0.47], "steel"), block([0.01, 0.75, 0.81], [0.045, 0.035, 0.4], "hot", 1, 2.42)] },
  builder: { spot: [-0.08, 0.99, 0.72], left: [0.1, 0.78, 0.68], tap: 0.8, colours: { board: [196, 146, 92] },
    things: () => [block([-0.08, 0.47, 0.72], [0.13, 0.94, 0.13], "board"), block([-0.08, 0.965, 0.72], [0.014, 0.05, 0.014], "silver")] },
};

/** Adds the things to the person. Returns place(where, faced, still, normals, pieceOf, here, shown); null: nobody works on anything. */
export function workOf(id, person) {
  const one = PLACE[id]; if (!one) return null;
  const first = person.pieces.length; Object.assign(person.palette, one.colours); person.pieces.push(...one.things()); let list;
  const lay = (where, faced, still, normals, pieceOf, here, shown) => {
    list ||= Array.from({ length: still.length / 3 }, (_, i) => i).filter((i) => pieceOf(i) >= first);
    for (const i of list) for (let k = 0; k < 3; k += 1) { where[i * 3 + k] = shown ? still[i * 3 + k] : here[k]; faced[i * 3 + k] = normals[i * 3 + k]; }
  };
  lay.spot = one.spot; return lay;
}

/** Brings the head of the hammer down exactly on its spot at `when`, and the left hand to the work. */
export function landing(id, person, pose, when) {
  const one = PLACE[id]; if (!one) return pose;
  const bones = bonesOf(person.frame), at = (n) => bones.find((b) => b.name === n).at, shaft = shaftOf(person, bones), hand = at("hand_r"), turnedRound = (ps) => { const a = ps.map((p) => p.reduce((s, v, i) => s + v * shaft.way[i], 0)); return -min(...a) > max(...a); };
  const points = person.pieces.filter((p) => p.bones.every((b) => b.length === 1 && b[0][0] === "hand_r")).flatMap((p) => p.points).map((p) => less(less(p, hand), shaft.at)); if (turnedRound(points)) shaft.way = shaft.way.map((v) => -v); // the head is the far end
  const along = points.map((p) => p.reduce((s, v, i) => s + v * shaft.way[i], 0)), far = max(...along);
  const head = points.filter((p, i) => along[i] > far * 0.72).map((p) => { const a = p.reduce((s, v, i) => s + v * shaft.way[i], 0); return p.map((v, i) => v - shaft.way[i] * a); }), edge = head.reduce((a, b) => (hypot(...b) > hypot(...a) ? b : a)), half = hypot(...edge) * 0.9;
  // The pose knows nothing of the ground: he sinks into his knees and his back foot stays on its spot.
  const sole = (p, s) => { const f = stand(bones, p).get(`foot_${s}`); return f.at.map((v, i) => v + turned(f.q, [0, -at(`foot_${s}`)[1], 0.1])[i]); }, start = sole(pose(0), "r");
  return (t) => {
    const p = pose(t), r = sole(p, "r"), l = sole(p, "l"), put = ([x, y, z]) => [x + r[0] - start[0], y + min(r[1], l[1]), z + r[2] - start[2]];
    const back = t > when && t < one.tap ? Math.sin(Math.PI * (t - when) / (one.tap - when)) : 0, away = t > one.tap ? Math.sin(Math.PI * min(1, (t - one.tap) / 0.2)) : 0, high = 0.22 * back + 0.2 * away; // it springs straight up between the blows, and goes home over the anvil
    const hit = (a, b) => (t < a ? soft(1 - (a - t) / 0.22) : soft(1 - (t - a) / b)), k = t > when && t < one.tap ? 1 : max(hit(when, 0.07), hit(one.tap, 0.2)), busy = soft(t / 0.24) * soft((1 - t) / 0.14);
    if (k) { const [x, y, z] = one.spot; reach(bones, p, "r", put([x, y + half + high * 0.6, z - far * (0.86 - 0.5 * high)]), k, [-1, 0.5, -0.5]); aim(bones, p, "r", shaft.way, [0, 0.04 + high * 3.2, 1], k); roll(bones, p, "r", shaft.way, edge, [0, -1, 0], k); settle(bones, p, "r", 50); fingers(p, "r", 1); }
    if (busy) { reach(bones, p, "l", put(one.left), busy); fingers(p, "l", 0.9 * busy); }
    return p;
  };
}
