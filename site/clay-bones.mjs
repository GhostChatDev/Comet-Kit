// The puppet inside. Bones hang on each other like a family with the hips on top; each point of the skin listens
// to one bone, or near a joint to two, so an elbow bends softly; loose cloth is a chain of small bones that comes after.
import { transformsOf } from "./rig.js";
import { closeHands, closedAt, looseBones, looseShares, swingRobe } from "./clay-loose.mjs";
import { onto, times, turned } from "./turns.js";

export const RATE = 30; // poses a second
const LINKS = 4, STEPS = 4, PULL = 420, AIR = 4.5, FOLD = 0.06, SPREAD = 2; // bones in a cape, small steps in one pose, weight in cells/s2, how air holds cloth, how it resists a fold,
// and how far a leg lifts each link of it
const flip = (m) => [0, 1, 2].map((r) => m.map((row) => row[r]));

/** The bones: [{ name, parent, pivot }], those of the hero, a belly between hips and chest, and a chain for the cape. */
export function bonesOf({ rig, pieces }) {
  const at = Object.fromEntries(rig.joints.map((j) => [j.name, j.pivot]));
  const bones = rig.joints.map(({ name, parent, pivot }) => ({ name, parent: name === "chest" ? "belly" : parent, pivot }));
  bones.splice(2, 0, { name: "belly", parent: "hips", pivot: at.hips.map((v, i) => (v + at.chest[i]) / 2) });
  const chain = clothOf(pieces.find((p) => p.name === "cape")?.boxes || []);
  if (chain) chain.points.slice(0, LINKS).forEach((pivot, i) => bones.push({ name: `cape_${i + 1}`, parent: i ? `cape_${i}` : "chest", pivot }));
  const loose = looseBones({ rig, pieces });
  bones.push(...loose.bones);
  return { bones, chain, hem: loose.hem };
}

// What on the back is cloth: a cape is a wide thin sheet that hangs, a scarf has tails that leave its ring to one side.
// A pack or a quiver is neither and rides along with the chest. { points, dir, long, thick, sheet }
function clothOf(boxes) {
  const size = (b) => b.max.map((v, i) => v - b.min[i]), across = (list) => [0, 1].map((k) => [0, 1, 2].map((i) => (k ? Math.max(...list.map((b) => b.max[i])) : Math.min(...list.map((b) => b.min[i])))));
  const line = (from, to, more) => {
    const way = to.map((v, i) => v - from[i]), all = Math.hypot(...way), dir = way.map((v) => v / all);
    return { points: Array.from({ length: LINKS + 1 }, (_, i) => from.map((v, k) => v + (way[k] * i) / LINKS)), dir, long: all / LINKS, ...more };
  };
  if (boxes.some((b) => size(b)[0] >= 16 && size(b)[1] >= 10 && size(b)[2] <= 4)) {
    const [lo, hi] = across(boxes), x = (lo[0] + hi[0]) / 2, z = (lo[2] + hi[2]) / 2;
    return line([x, hi[1] - 1.5, z], [x, lo[1], z], { thick: (hi[2] - lo[2]) / 2, sheet: true });
  }
  const ring = boxes.find((b) => size(b)[0] >= 16 && size(b)[2] >= 12), tails = boxes.filter((b) => b !== ring);
  if (!ring || tails.length < 3) return null;
  const [lo, hi] = across(tails), right = hi[0] - ring.max[0] > ring.min[0] - lo[0], y = (lo[1] + hi[1]) / 2;
  const [near, far] = right ? [lo[0], hi[0]] : [hi[0], lo[0]];
  return line([near + (right ? 2 : -2), y + 2, hi[2] - 1.5], [far, y, lo[2] + 1.5], { thick: 1.5, sheet: false });
}

const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** For each point of a piece its bones and how much it listens to each: { joints: 4 a point, weights: 4 a point }. */
export function listen(piece, pos, { bones, chain }) {
  const place = Object.fromEntries(bones.map((b, i) => [b.name, i])), high = (name) => bones[place[name]].pivot[1], s = piece.name.at(-1), many = pos.length / 3;
  // From top to bottom: the bones of this piece, and the height and width of each joint between them.
  const row = piece.name.startsWith("arm") ? [[`arm_${s}`], [`fore_${s}`, high(`fore_${s}`), 3]]
    : piece.name.startsWith("leg") ? [[`leg_${s}`], [`shin_${s}`, high(`shin_${s}`), 2.4], [`boot_${s}`, high(`boot_${s}`), 1.4]]
      : piece.name === "trunk" ? [["chest"], ["belly", high("chest") + 1, 3], ["hips", high("belly") - 1, 2]]
        : piece.name === "cape" && chain ? [["chest"], ...[0, 1, 2, 3].map((n) => [`cape_${n + 1}`, -n * chain.long, n ? chain.long / 2 : 1])]
          : [[piece.name === "head" ? "head" : piece.name === "cape" ? "chest" : `hand_${s}`]];
  const joints = new Uint8Array(many * 4), weights = new Float32Array(many * 4);
  for (let i = 0; i < many; i += 1) {
    const shares = looseShares(piece, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], bones);
    if (shares) { shares.forEach(([bone, share], k) => { joints[i * 4 + k] = place[bone]; weights[i * 4 + k] = share; }); continue; }
    // How low the point is; in cloth, how far along its chain.
    const y = piece.name === "cape" && chain ? -chain.dir.reduce((s, v, k) => s + v * (pos[i * 3 + k] - chain.points[0][k]), 0) : pos[i * 3 + 1];
    let n = 0;
    while (n + 1 < row.length && y < row[n + 1][1] - row[n + 1][2]) n += 1; // below the soft part of the next joint
    const next = row[n + 1], share = next ? smooth((next[1] + next[2] - y) / (2 * next[2])) : 0;
    joints[i * 4] = place[row[n][0]]; weights[i * 4] = 1 - share;
    if (share > 0) { joints[i * 4 + 1] = place[next[0]]; weights[i * 4 + 1] = share; }
  }
  return { joints, weights };
}

// Half the turn between two, for the belly.
function halfway(a, b) {
  const sum = a.map((row, r) => row.map((v, c) => v + b[r][c])), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
  const [x, y] = [0, 1].map((r) => sum[r]), X = unit(x), d = X.reduce((s, v, i) => s + v * y[i], 0), Y = unit(y.map((v, i) => v - X[i] * d));
  return [X, Y, [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]];
}

/** Every bone in the world in this pose: { name: { m, p } }, without the chain. */
function bodyIn(rig, bones, pose) {
  const all = transformsOf(rig, pose), out = {};
  for (const { name, pivot } of bones) if (all[name]) { const { m, t } = all[name]; out[name] = { m, p: turned(m, pivot).map((v, i) => v + t[i]) }; }
  const belly = bones.find((b) => b.name === "belly"), hips = bones.find((b) => b.name === "hips"), m = halfway(out.hips.m, out.chest.m);
  out.belly = { m, p: turned(out.hips.m, belly.pivot.map((v, i) => v - hips.pivot[i])).map((v, i) => v + out.hips.p[i]) };
  return out;
}

/**
 * A move as poses 30 times a second: { times, poses: [{ bone: { m, p } }] }. `speed` = how fast the hero goes, in cells a
 * second: the wind in the cloth. Loops go round three times first, so the cloth has found its swing and the end meets the start.
 */
export function movedBones({ rig }, family, clip, speed = 0) {
  const { bones, chain } = family;
  const frames = Math.max(2, Math.round(clip.seconds * RATE)), pose = (f) => bodyIn(rig, bones, clip.pose(clip.loop ? (f % frames) / frames : Math.min(0.999999, f / frames)));
  const poses = Array.from({ length: frames + 1 }, (_, f) => pose(f)), chest = bones.find((b) => b.name === "chest").pivot;
  if (chain) {
    const rest = chain.points.map((p) => p.map((v, i) => v - chest[i])), sit = ({ chest: { m, p } }, r) => turned(m, r).map((v, i) => v + p[i]);
    let now = rest.map((r) => sit(poses[0], r)), old = now.map((p) => [...p]);
    const dt = 1 / RATE / STEPS, rounds = clip.loop ? 3 : 1;
    const wait = clip.loop ? 0 : RATE; // a second to hang still before a move that is played once
    for (let f = -wait; f <= frames * rounds; f += 1) {
      const to = poses[clip.loop ? f % frames : Math.max(0, f)], from = poses[clip.loop ? (f + frames - 1) % frames : Math.max(0, f - 1)];
      for (let k = 1; k <= STEPS; k += 1) {
        const share = k / STEPS, both = (r) => { const a = sit(from, r), b = sit(to, r); return a.map((v, i) => v + (b[i] - v) * share); };
        const next = now.map((p, n) => p.map((v, i) => { const go = (v - old[n][i]) / dt, air = AIR * ((i === 2 ? -speed * 0.35 : 0) - go); return v + (go + (air - (i === 1 ? PULL : 0)) * dt) * dt; }));
        [old, now] = [now, next];
        // Each link keeps its length, and both its ends share the way back: moving only the lower one would whip the cloth up.
        for (let round = 0; round < 16; round += 1) {
          now[0] = both(rest[0]);
          for (let n = 1; n < now.length; n += 1) {
            const a = now[n - 1], b = now[n], d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1, wrong = (l - chain.long) / l, up = n === 1 ? 0 : 0.5;
            for (let i = 0; i < 3; i += 1) { a[i] += d[i] * wrong * up; b[i] -= d[i] * wrong * (1 - up); }
            if (n > 1) now[n - 2].forEach((v, i) => { b[i] += FOLD * (2 * a[i] - v - b[i]); });
            const was = [...b];
            behind(b, to, rest[n], n, chain);
            b[1] = Math.min(b[1], a[1] - 0.25 * chain.long); // blown back it may be, but it does not stand up
            was.forEach((v, i) => { old[n][i] += b[i] - v; }); // the body pushes the cloth away, it does not throw it
          }
        }
      }
      if (f >= frames * (rounds - 1)) poses[f - frames * (rounds - 1)] = { ...to, ...linksOf(now, to.chest.m, chain) };
    }
    if (clip.loop) settle(poses, poses[0], frames, chain.dir);
    else settle(poses, poses[0], Math.min(frames, 8), chain.dir);
  }
  swingRobe(poses, family, { loop: clip.loop, rate: RATE, speed });
  poses.forEach((p, f) => closeHands(p, bones, rig.carries, closedAt(clip.id, f / frames, clip.loop)));
  return { times: poses.map((_, f) => (f / frames) * clip.seconds), poses };
}

// The cloth stays behind the back and behind both legs, and above the ground.
function behind(p, pose, rest, n, { thick, long, sheet }) {
  const { m, p: at } = pose.chest, own = turned(flip(m), p.map((v, i) => v - at[i]));
  const side = 0.22 * n * long; // a sheet is wide, so it bends little to the side
  if (sheet) own[0] = Math.max(rest[0] - side, Math.min(rest[0] + side, own[0]));
  own[2] = Math.min(own[2], rest[2]);
  turned(m, own).forEach((v, i) => { p[i] = v + at[i]; });
  for (const s of ["l", "r"]) for (const [a, b] of [["leg", "shin"], ["shin", "boot"]]) {
    const top = pose[`${a}_${s}`].p, low = pose[`${b}_${s}`].p;
    if (p[1] > top[1] || p[1] < low[1]) continue;
    const back = top[2] + ((low[2] - top[2]) * (top[1] - p[1])) / (top[1] - low[1] || 1) - 5 - thick;
    if (p[2] > back) p[2] = Math.max(back, at[2] + rest[2] - 1.4 * n * SPREAD);
  }
  if (p[1] < 1) p[1] = 1;
}

// Only the way each link points is taken from the cloth: a bone never gets longer.
function linksOf(points, chest, { dir, long }) {
  const back = flip(chest);
  let at = [...points[0]];
  return Object.fromEntries(points.slice(0, -1).map((p, i) => {
    const d = points[i + 1].map((v, k) => v - p[k]), l = Math.hypot(...d) || 1, link = { m: times(chest, onto(dir, turned(back, d).map((v) => v / l))), p: at };
    at = at.map((v, k) => v + (d[k] * long) / l);
    return [`cape_${i + 1}`, link];
  }));
}

// The last poses lead back to how the cloth hung at the start, against the chest of their own moment.
function settle(poses, first, over, dir) {
  const last = poses.length - 1, start = flip(first.chest.m);
  const drift = [1, 2, 3, 4].map((n) => ({ from: times(flip(poses[last].chest.m), poses[last][`cape_${n}`].m), to: times(start, first[`cape_${n}`].m) }));
  for (let f = last - over + 1; f <= last; f += 1) {
    const share = smooth((f - last + over) / over), pose = poses[f], moved = {};
    let at = pose.cape_1.p;
    drift.forEach(({ from, to }, i) => {
      const own = times(flip(pose.chest.m), pose[`cape_${i + 1}`].m), goal = times(own, times(flip(from), to));
      moved[`cape_${i + 1}`] = { m: times(pose.chest.m, share < 1 ? part(own, goal, share) : goal), p: at };
      const next = pose[`cape_${i + 2}`], long = next ? Math.hypot(...next.p.map((v, k) => v - pose[`cape_${i + 1}`].p[k])) : 0;
      at = turned(moved[`cape_${i + 1}`].m, dir.map((v) => v * long)).map((v, k) => v + at[k]);
    });
    poses[f] = { ...pose, ...moved };
  }
}
const part = (a, b, k) => { // small turns only: mix and make square again
  const m = a.map((row, r) => row.map((v, c) => v * (1 - k) + b[r][c] * k));
  return halfway(m, m);
};

