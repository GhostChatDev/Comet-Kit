// Hands with fingers and robes that give way to the legs, for a clay hero: what they are made of, their bones, their life.
import { matrixIn, times, turned } from "./turns.js";

const flip = (m) => [0, 1, 2].map((r) => m.map((row) => row[r]));
const box = (from, min, size, soft) => ({ ...from, min, max: min.map((v, i) => v + size[i]), soft, flat: false });

export const FINGERS = ["little", "ring", "middle", "index"]; // from back to front, the thumb comes before them
const LONG = [0.62, 0.92, 1.1, 0.95]; // how far each reaches

/** A hand already closed round a handle (block-grip.js): its palm, four fingers one above the other all round the handle, the thumb
 *  over them, and what is under the fingers. The little finger is the lowest. */
function closedHand(boxes, s) {
  const [palm] = boxes, size = (b) => b.max.reduce((all, v, i) => all * (v - b.min[i]), 1), rest = boxes.slice(2);
  const fist = rest.reduce((a, b) => (size(b) > size(a) ? b : a)), wrist = rest.filter((b) => b.colour === palm.colour && b !== fist);
  const [x, y, z] = fist.min, [wide, high, deep] = fist.max.map((v, i) => v - fist.min[i]), each = (high + 1) / 4, over = Math.min(3.4, wide * 0.5);
  return [
    box(palm, palm.min, palm.max.map((v, i) => v - palm.min[i]), 0.9),
    ...FINGERS.map((_, n) => box(fist, [x - 0.2, y - 0.5 + n * each + 0.14, z - 0.2], [wide + 0.4, each - 0.28, deep + 0.4], 0.36)),
    box(fist, [s === "l" ? x + wide - over : x, y + high * 0.42, z + deep - 0.5], [over, high * 0.42, 1.7], 0.5),
    box(fist, [x + 0.5, y - 0.1, z + 0.5], [wide - 1, high + 0.2, deep - 1], 0.5), ...wrist,
  ];
}

/** The boxes of one hand made anew: a palm, four fingers side by side from front to back, and a thumb in front. */
export function handBoxes(boxes, s) {
  if (boxes.length > 2) return closedHand(boxes, s);
  const palm = boxes[0], small = boxes[1] || palm, [x, y, z] = palm.min, [wide, high, deep] = palm.max.map((v, i) => v - palm.min[i]), inner = s === "l" ? 1 : -1;
  const each = deep / 4, thick = wide * 0.5, middle = x + wide / 2, down = high * 0.7;
  return [
    box(palm, [x, y + high * 0.35, z], [wide, high * 0.65, deep], 0.9),
    ...LONG.map((far, n) => box(palm, [middle - thick / 2, y - down * far, z + n * each + 0.28], [thick, high * 0.6 + down * far, each - 0.56], 0.5)),
    box({ ...small, colour: palm.colour }, [middle + inner * wide * 0.12 - 1.6, y - 0.2, z + deep + 0.3], [3.2, high * 0.8, 2.5], 0.55),
  ];
}

/** A robe is a wide box of the hips that hangs over the legs. */
export const isRobe = (b, hip) => b.joint === "hips" && b.min[1] < hip - 2 && b.max[0] - b.min[0] >= 8;

/** The extra bones: two for each finger and one for each thumb, and four for a robe, one for each quarter of its hem. */
export function looseBones({ rig, pieces }) {
  const bones = [], pivot = (name) => rig.joints.find((j) => j.name === name).pivot, robe = pieces.find((p) => p.name === "robe");
  for (const s of ["l", "r"]) {
    const hand = pieces.find((p) => p.name === `hand_${s}`);
    if (!hand) continue;
    const [palm] = hand.boxes, x = (palm.min[0] + palm.max[0]) / 2, thumb = hand.boxes[5], still = hand.boxes.length > 6; // a closed hand stays as it was made
    // Each finger bends where it leaves the palm and once more in its middle.
    hand.boxes.slice(1, 5).forEach((f, n) => {
      const z = (f.min[2] + f.max[2]) / 2, root = palm.min[1] + 0.5;
      bones.push({ name: `${FINGERS[n]}_${s}`, parent: `hand_${s}`, pivot: [x, root, z], still }, { name: `${FINGERS[n]}_tip_${s}`, parent: `${FINGERS[n]}_${s}`, pivot: [x, (root + f.min[1]) / 2, z], still });
    });
    bones.push({ name: `thumb_${s}`, parent: `hand_${s}`, pivot: [(thumb.min[0] + thumb.max[0]) / 2, thumb.max[1] - 0.6, thumb.min[2] + 0.4], still });
  }
  if (robe) {
    const lo = [0, 1, 2].map((i) => Math.min(...robe.boxes.map((b) => b.min[i]))), hi = [0, 1, 2].map((i) => Math.max(...robe.boxes.map((b) => b.max[i]))), hip = pivot("leg_l")[1];
    for (const f of ["front", "back"]) for (const s of ["l", "r"]) bones.push({ name: `robe_${f}_${s}`, parent: "hips", pivot: [pivot(`leg_${s}`)[0], hip, f === "front" ? hi[2] : lo[2]] });
    return { bones, hem: hip - lo[1] };
  }
  return { bones, hem: 0 };
}

const soft = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
// Only what counts, and together exactly one.
const whole = (list) => { const some = list.filter(([, share]) => share > 1e-3), sum = some.reduce((s, [, share]) => s + share, 0); return some.map(([bone, share]) => [bone, share / sum]); };
/** What a point of a hand or a robe listens to: [[bone, share], ...]; null for any other piece. */
export function looseShares(piece, [x, y, z], bones) {
  const at = (name) => bones.find((b) => b.name === name).pivot, s = piece.name.at(-1);
  if (piece.name.startsWith("hand_")) {
    const thumb = soft((z - at(`thumb_${s}`)[2] + 0.9) / 1.4), own = FINGERS.reduce((best, f) => (Math.abs(at(`${f}_${s}`)[2] - z) < Math.abs(at(`${best}_${s}`)[2] - z) ? f : best));
    const root = at(`${own}_${s}`)[1], knuckle = at(`${own}_tip_${s}`)[1], low = soft((root + 1.3 - y) / 2.4) * (1 - thumb), tip = soft((knuckle + 0.9 - y) / 1.8);
    return whole([[`hand_${s}`, 1 - thumb - low], [`${own}_${s}`, low * (1 - tip)], [`${own}_tip_${s}`, low * tip], [`thumb_${s}`, thumb]]);
  }
  if (piece.name !== "robe") return null;
  const l = at("robe_front_l"), r = at("robe_front_r"), back = at("robe_back_l"), right = soft((x - l[0]) / (r[0] - l[0])), front = soft((z - back[2]) / (l[2] - back[2]));
  return whole([["robe_front_l", front * (1 - right)], ["robe_front_r", front * right], ["robe_back_l", (1 - front) * (1 - right)], ["robe_back_r", (1 - front) * right]]);
}

// How far a free hand is closed, 0 open to 1 a fist: moments of a move, and in between them a soft change.
const CLOSED = { run: 0.8, jog: 0.75, sprint: 0.9, punch: 1, strike: 0.7, dash: 0.8, kick: 0.9, heavy: 0.7, slash: 0.6, slash_back: 0.6, block: 0.8, cheer: 0.9, win: 0.9, hurt: 0.1, hit: 0.2, wave: 0.02, jump: 0.15, calm: 0.35, dance: 0.3,
  pick_up: [[0, 0.25], [0.3, 0], [0.5, 1], [0.85, 1], [1, 0.25]], throw: [[0, 0.25], [0.15, 1], [0.38, 1], [0.5, 0], [0.8, 0], [1, 0.25]] };
const RELAXED = 0.25;
function closedAt(id, t, loop) {
  const own = CLOSED[id] ?? RELAXED;
  if (loop) return own;
  const keys = Array.isArray(own) ? own : [[0, RELAXED], [0.2, own], [0.8, own], [1, RELAXED]], n = Math.max(1, keys.findIndex(([at]) => at >= t));
  const [a, b] = [keys[n - 1], keys[n]];
  return a[1] + (b[1] - a[1]) * soft((t - a[0]) / (b[0] - a[0]));
}

const clip01 = (v) => Math.min(1, Math.max(0, v));
/** Adds the fingers and thumbs to a pose in the world, `t` 0 to 1 in the move. What is held is gripped all round. A free
 *  hand closes finger by finger, the little one first; it is never quite still, and in a wave the fingers ripple. */
export function closeHands(pose, bones, carries, { id, loop }, t) {
  const ends = Math.sin(Math.PI * Math.min(1, t)); // nothing extra where a single move begins and ends
  for (const { name, parent, pivot, still } of bones) {
    const s = name.at(-1), n = FINGERS.findIndex((f) => name.startsWith(f)), tip = name.includes("_tip_"), thumb = name.startsWith("thumb");
    if (n < 0 && !thumb) continue;
    const holds = carries.includes(s), way = (s === "l" ? 1 : -1) * (holds ? -1 : 1), up = pose[parent], from = bones.find((b) => b.name === parent).pivot;
    const late = loop ? 0 : 0.035 * Math.max(0, n) * ends, life = loop ? 0.05 * Math.sin(2 * Math.PI * (t - n * 0.12)) : (id === "wave" ? 0.16 * Math.sin(2 * Math.PI * (6 * t - n * 0.14)) + 0.1 : 0) * ends;
    const closed = holds ? 0.85 - 0.04 * n : clip01(closedAt(id, Math.max(0, t - late), loop) + life + (thumb ? 0 : 0.05 * (1.5 - n)));
    const turn = still ? [0, 0, 0] : thumb ? [-28 * closed, 0, way * 55 * closed] : [0, 0, way * (tip ? 8 + 92 * closed : 4 + 76 * closed)];
    pose[name] = { m: times(up.m, matrixIn(turn)), p: turned(up.m, pivot.map((v, i) => v - from[i])).map((v, i) => v + up.p[i]) };
  }
}

const SPRING = 150, CALM = 13, STEPS = 4; // how hard the robe swings back, how soon it is calm
/** The robe in every pose of a move: its quarters hang, a leg pushes them out, and they come back a moment later. */
export function swingRobe(poses, { bones, hem }, { loop, rate, speed }) {
  if (!hem) return;
  const hips = bones.find((b) => b.name === "hips").pivot, frames = poses.length - 1, quarters = bones.filter((b) => b.name.startsWith("robe_"));
  for (const bone of quarters) {
    const s = bone.name.at(-1), out = bone.name.includes("front") ? 1 : -1, local = (pose, p) => turned(flip(pose.hips.m), p.map((v, i) => v - pose.hips.p[i])).map((v, i) => v + hips[i] - bone.pivot[i]);
    // How far out this quarter must be so that knee and shin stay behind it, and where it would hang by itself.
    const least = (pose) => {
      const top = local(pose, pose[`leg_${s}`].p), knee = local(pose, pose[`shin_${s}`].p), foot = local(pose, pose[`boot_${s}`].p);
      const angle = (q) => (Math.atan2(out * q[2] + 5.3, Math.max(1.5, -q[1])) * 180) / Math.PI;
      const line = [knee, foot, [0, 1, 2].map((i) => (top[i] + knee[i]) / 2)].filter((q) => -q[1] < hem + 2);
      return Math.min(78, Math.max(0, ...line.map(angle)));
    };
    const hang = (pose) => { const down = turned(flip(pose.hips.m), [0, -1, -speed * 0.0022]); return Math.max(0, (out * Math.atan2(down[2], -down[1]) * 180) / Math.PI); };
    const need = poses.map(least), rest = poses.map(hang), angles = [];
    let now = Math.max(need[0], rest[0]), go = 0;
    for (let f = loop ? -3 * frames : -rate; f <= frames; f += 1) {
      const n = loop ? ((f % frames) + frames) % frames : Math.max(0, f);
      for (let k = 0; k < STEPS; k += 1) { go += ((rest[n] - now) * SPRING - go * CALM) / rate / STEPS; now += go / rate / STEPS; }
      if (now < need[n]) { go = Math.max(0, go); now = need[n]; }
      if (f >= 0) angles[f] = now;
    }
    const drift = angles[0] - angles[frames], over = loop ? frames : Math.min(8, frames);
    poses.forEach((pose, f) => {
      const angle = Math.max(need[f], angles[f] + drift * soft((f - frames + over) / over));
      pose[bone.name] = { m: times(pose.hips.m, matrixIn([out * angle, 0, 0])), p: turned(pose.hips.m, bone.pivot.map((v, i) => v - hips[i])).map((v, i) => v + pose.hips.p[i]) };
    });
  }
}
