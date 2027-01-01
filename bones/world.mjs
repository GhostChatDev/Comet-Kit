// Where every bone stands in one picture of a move: Map name -> { at, q }, and whether a foot carries him.
import { mul, spin } from "../site/smooth/sculpt/person-moves.js";

const known = new WeakMap(), tableOf = (tracks) => { if (!known.has(tracks)) known.set(tracks, new Map(tracks.map((t) => [`${t.bone} ${t.path}`, t.values]))); return known.get(tracks); };
export function worldAt(bones, move, i) {
  const world = new Map(), at = new Map(bones.map((b) => [b.name, b.at])), turns = tableOf(move.tracks);
  for (const b of bones) {
    const up = world.get(b.parent), r = turns.get(`${b.name} rotation`), t = turns.get(`${b.name} translation`), q = r ? Array.from(r.slice(i * 4, i * 4 + 4)) : [0, 0, 0, 1];
    const own = t ? Array.from(t.slice(i * 3, i * 3 + 3)) : up ? b.at.map((v, k) => v - at.get(b.parent)[k]) : [...b.at];
    world.set(b.name, up ? { at: spin(up.q, own).map((v, k) => v + up.at[k]), q: mul(up.q, q) } : { at: own, q });
  }
  return world;
}

/** True when a foot stands on the ground: its whole sole is down, and no point of it hangs over the ground. */
export function carries(world, side, { foot, joints: J }) {
  const f = world.get(`foot_${side}`), high = [[0, -J.ankle[1], -foot.long * 0.22], [0, -J.ankle[1], foot.long * 0.74]].map((p) => f.at[1] + spin(f.q, p)[1]);
  return Math.min(...high) < 0.004 && Math.max(...high) < foot.long * 0.058; // about three degrees
}
