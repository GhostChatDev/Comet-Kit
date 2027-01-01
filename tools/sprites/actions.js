// What each job does: a few drawn key poses, slow into the wind-up and quick into the blow.
// A pose: r and l are arms [swing (minus is forward and up), elbow, out from the side, forearm turned in], aim (where the heavy end of the thing in the right hand points), lean, twist of the chest, crouch, step.
import { MOVES, stand } from "/smooth/sculpt/person-moves.js";
import { bonesOf } from "/facet/hero.js";
import { landing } from "./work.js";
import { aim, back, fingers, placeOf, reach, ring, roll, settle, shaftOf, softly, turned } from "./moves.js";

const RAD = Math.PI / 180, { sin, cos, min, max } = Math;
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (k, d) => { const q = [0, 0, 0, cos((d * RAD) / 2)]; q[k] = sin((d * RAD) / 2); return q; };
const turn = (x = 0, y = 0, z = 0) => mul(about(0, x), mul(about(1, y), about(2, z)));
const STILL = { aim: [0, 1, 0.2], lean: 0, twist: 0, crouch: 0, step: 0, nod: 0 };
// [when, pose, quick]: `quick` marks the blow itself.
const KEYS = {
  knight: [[0, { r: [-5, 14, 6], l: [-10, 40, 6] }], [0.36, { r: [-158, 42, 4], l: [-38, 74, 2], lean: -8, twist: -20, step: -0.4 }], [0.56, { r: [-34, 8, 8], l: [20, 46, -8], lean: 20, twist: 20, crouch: 0.55, step: 1, nod: -10 }, 1], [0.74, { r: [-24, 10, 8], l: [16, 44, -8], lean: 18, twist: 18, crouch: 0.5, step: 1, nod: -10 }]],
  viking: [[0, { r: [-5, 14, 6], l: [-8, 34, 4] }], [0.24, { r: [34, 60, -14], l: [4, 88, 2], lean: -4, twist: 22, step: 0.2 }], [0.42, { r: [30, 50, -12], l: [-74, 30, 8], lean: 14, twist: -26, crouch: 0.35, step: 0.8 }, 1], [0.7, { r: [-78, 12, -10], l: [10, 60, -8], lean: 15, twist: 28, crouch: 0.4, step: 1, nod: -8 }, 1]],
  smith: [[0, { r: [-6, 16, 4], l: [-22, 44, 8] }], [0.35, { r: [-168, 74, 26], l: [-58, 40, 20], lean: -13, twist: -24, crouch: 0.35, step: 0.35, nod: 8 }], [0.57, { r: [-44, 16, 10], l: [-30, 62, 22], lean: 36, twist: 16, crouch: 1.05, step: 0.9, nod: -10 }, 1], [0.67, { r: [-84, 58, 12], l: [-34, 58, 20], lean: 25, twist: 8, crouch: 0.8, step: 0.9, nod: -6 }], [0.78, { r: [-48, 26, 10], l: [-32, 58, 20], lean: 30, twist: 11, crouch: 0.85, step: 0.85, nod: -8 }]],
  farmer: [[0, { r: [0, 76, 12], l: [-18, 78, -14] }], [0.34, { r: [16, 96, 0, 46], aim: [0.2, 0.2, 1], l: [-24, 84, -16], lean: -4, twist: -34, step: 0.1 }], [0.56, { r: [-24, 56, -24, 46], aim: [0.15, -0.3, 1], l: [-54, 40, -14], lean: 22, twist: -14, crouch: 0.6, step: 1, nod: -8 }, 1], [0.78, { r: [-26, 82, -18, 46], aim: [0.15, 0.45, 1], l: [-58, 62, -14], lean: 4, twist: -24, crouch: 0.25, step: 0.8 }]],
  firefighter: [[0, { r: [-4, 16, 6], l: [-4, 14, 6], aim: [0, 0.5, 1] }], [0.38, { r: [-140, 62, -14, 34], aim: [0.1, 0.5, -1], l: [-138, 52, -16], lean: -10, twist: -8, step: -0.2 }], [0.58, { r: [-42, 34, -22, 40], aim: [0.1, -0.1, 1], l: [-50, 26, -16], lean: 26, twist: -8, crouch: 0.6, step: 0.9, nod: -12 }, 1], [0.76, { r: [-37, 36, -22, 40], aim: [0.1, -0.05, 1], l: [-44, 28, -16], lean: 24, twist: -8, crouch: 0.55, step: 0.9, nod: -12 }]],
  wizard: [[0, { r: [0, 80, 11], l: [-6, 20, 6] }], [0.4, { r: [-96, 48, 0], l: [-30, 80, -12], lean: -9, twist: -10, nod: -10 }], [0.6, { r: [-58, 40, 6], l: [-98, 8, -10], lean: 10, twist: 14, crouch: 0.25, step: 0.7 }, 1], [0.8, { r: [-54, 42, 6], l: [-94, 12, -10], lean: 8, twist: 12, crouch: 0.2, step: 0.7 }]],
  monk: [[0, { l: [-2, 66, 5], r: [-2, 12, 4] }], [0.4, { l: [-18, 80, 5], r: [-96, 74, 0], lean: 3, nod: 12 }], [0.62, { l: [-14, 76, 5], r: [-112, 44, -8], lean: -3, nod: -9 }], [0.8, { l: [-14, 76, 5], r: [-108, 50, -8], lean: -2, nod: -6 }]],
  chef: [[0, { r: [-4, 72, 12], l: [2, 58, 12] }], [0.3, { r: [6, 48, 12], l: [-12, 76, 14], lean: 9, crouch: 0.75, nod: 10 }], [0.48, { r: [-22, 86, 12], l: [-16, 62, 16], lean: -8, nod: -24 }, 1], [0.74, { r: [-14, 66, 12], l: [-12, 78, 10], lean: 5, crouch: 0.45, nod: 6 }]],
  doctor: [[0, { r: [-4, 14, 4] }], [0.3, { r: [-22, 74, -20], nod: 13, lean: 2 }], [0.48, { r: [-26, 68, -26], nod: 14, lean: 2 }], [0.62, { r: [-20, 78, -18], nod: 14, lean: 2 }], [0.78, { r: [-27, 67, -24], nod: 10, lean: 2 }]],
  guard: [[0, { r: [0, 80, 12], l: [-4, 14, 4] }], [0.34, { r: [22, 92, 0, 46], aim: [0.12, 0.05, 1], l: [-24, 84, -16], lean: -4, twist: -36, step: 0.2 }], [0.52, { r: [-34, 44, -22, 42], aim: [0.08, -0.04, 1], l: [-54, 40, -14], lean: 20, twist: -10, crouch: 0.6, step: 1, nod: -8 }, 1], [0.7, { r: [-32, 48, -22, 42], aim: [0.08, 0, 1], l: [-54, 40, -14], lean: 17, twist: -12, crouch: 0.5, step: 1, nod: -8 }]],
  rogue: [[0, { r: [-12, 40, 4], l: [-12, 40, 4] }], [0.24, { r: [30, 92, -16], l: [-30, 90, 14], lean: 6, twist: 26, crouch: 0.4, step: 0.2 }], [0.4, { r: [-86, 8, 14], l: [22, 86, -14], lean: 16, twist: -28, crouch: 0.5, step: 0.8 }, 1], [0.6, { r: [16, 80, -12], l: [-90, 6, 14], lean: 20, twist: 30, crouch: 0.6, step: 1 }, 1], [0.76, { r: [10, 76, -10], l: [-80, 14, 12], lean: 16, twist: 24, crouch: 0.5, step: 0.9 }]],
  hunter: [[0, { l: [-8, 30, 2], r: [-4, 14, 4] }], [0.26, { l: [-97, 6, 2], r: [-80, 40, 10], twist: -34, step: 0.5, nod: -2 }], [0.62, { l: [-101, 3, 2], r: [-70, 120, -20], twist: -46, lean: -2, step: 0.6, nod: -2 }], [0.7, { l: [-100, 4, 2], r: [-34, 118, -62], twist: -60, lean: -7, step: 0.6, nod: -2 }, 1], [0.82, { l: [-84, 6, 2], r: [-26, 112, -56], twist: -54, lean: -5, step: 0.6 }]],
  swordsman: [[0, { r: [-5, 14, 6], l: [-10, 70, 6] }], [0.34, { r: [-150, 48, 0], l: [-46, 84, 4], lean: -8, twist: -22, step: -0.3 }], [0.5, { r: [-36, 8, 10], l: [-30, 80, -8], lean: 18, twist: 20, crouch: 0.5, step: 1, nod: -9 }, 1], [0.72, { r: [18, 30, -4], l: [-92, 8, 4], lean: 10, twist: 30, crouch: 0.35, step: 1, nod: -4 }, 1]],
  fighter: [[0, { r: [-26, 98, 12], l: [-34, 96, 12], crouch: 0.2, step: 0.3 }], [0.2, { r: [10, 116, 2], l: [-40, 104, 12], twist: -26, crouch: 0.35, step: 0.4, lean: 4 }], [0.36, { r: [-92, 3, 14], l: [-20, 118, 8], twist: 34, lean: 12, crouch: 0.35, step: 0.8 }, 1], [0.54, { r: [-26, 110, 8], l: [6, 114, 2], twist: 28, lean: 8, crouch: 0.35, step: 0.8 }], [0.68, { r: [-24, 116, 10], l: [-94, 3, 12], twist: -34, lean: 14, crouch: 0.35, step: 1 }, 1]],
  builder: [[0, { r: [-6, 40, 4], l: [-10, 24, 6] }], [0.4, { r: [-128, 78, 2], l: [-48, 40, 14], lean: 2, twist: -12 }], [0.56, { r: [-58, 34, 14], l: [-50, 38, 16], lean: 27, twist: 12, crouch: 0.7, step: 0.5, nod: 4 }, 1], [0.68, { r: [-76, 48, 14], l: [-50, 38, 16], lean: 22, twist: 8, crouch: 0.6, step: 0.5, nod: 4 }]],
  mechanic: [[0, { r: [-8, 50, 6], l: [-2, 12, 11] }], [0.3, { r: [-88, 36, -6], l: [-10, 14, 17], lean: 10, twist: -14, crouch: 0.2, step: 0.4 }], [0.5, { r: [-44, 40, 26], l: [-10, 14, 17], lean: 18, twist: 16, crouch: 0.4, step: 0.5, nod: 6 }, 1], [0.72, { r: [-80, 38, -2], l: [-10, 14, 17], lean: 11, twist: -10, crouch: 0.25, step: 0.5 }]],
  officer: [[0, { r: [-6, 40, 6], l: [-4, 14, 4] }], [0.28, { r: [-70, 24, 0], l: [-24, 50, 8], twist: -20, lean: 3, step: 0.4 }], [0.62, { r: [-72, 22, 12], twist: 26, lean: 5, step: 0.4, l: [-60, 60, 8] }], [0.84, { r: [-66, 28, 6], l: [-30, 40, 6], twist: 4, lean: 3, step: 0.3 }]],
  king: [[0, { r: [0, 74, 9], l: [-4, 14, 4] }], [0.36, { r: [-96, 40, -8], l: [-26, 30, -20], lean: -7, nod: -8 }], [0.6, { r: [-104, 26, -4], l: [-38, 22, -30], lean: -4, nod: -6 }], [0.8, { r: [-100, 32, -6], l: [-34, 26, -26], lean: -4, nod: -5 }]],
  queen: [[0, { l: [6, 78, 9], r: [-3, 12, 4] }], [0.38, { l: [-62, 50, 4], r: [-30, 24, -30], lean: -4, nod: -6 }], [0.62, { l: [-68, 40, 2], r: [-54, 18, -36], lean: -2, nod: -3 }], [0.8, { l: [-64, 46, 2], r: [-44, 22, -34], lean: -3, nod: -4 }]],
  merchant: [[0, { l: [4, 74, 8], r: [-3, 12, 4] }], [0.34, { l: [-58, 44, 0], r: [-36, 70, 0], lean: 3, twist: -10, step: 0.3 }], [0.62, { l: [-64, 38, 0], r: [-52, 36, -22], lean: 6, twist: 10, step: 0.4, nod: 5 }], [0.8, { l: [-60, 42, 0], r: [-46, 46, -16], lean: 4, twist: 4, step: 0.4 }]],
  rider: [[0, { l: [0, 74, 8], r: [-4, 72, 8] }], [0.4, { l: [-64, 30, 6], r: [-14, 84, 8], lean: 12, twist: -14, crouch: 0.2, step: 0.8, nod: 4 }], [0.72, { l: [-68, 22, 6], r: [-12, 86, 8], lean: 14, twist: -16, crouch: 0.2, step: 0.8, nod: 2 }]],
  teacher: [[0, { l: [0, 76, 8], r: [-4, 70, 8] }], [0.32, { l: [0, 78, 8], r: [-104, 52, -6], twist: -8, nod: -5 }], [0.58, { l: [0, 78, 8], r: [-92, 18, -10], twist: 10, lean: 4, step: 0.3 }], [0.8, { l: [0, 78, 8], r: [-98, 36, -8], twist: 0, nod: -4 }]],
  robot: [[0, { r: [-4, 14, 4], l: [-4, 14, 4] }], [0.25, { r: [-90, 90, 0], l: [0, 90, 0], twist: -14 }], [0.5, { r: [-90, 0, 0], l: [0, 90, 0], twist: 14 }, 1], [0.75, { r: [0, 90, 0], l: [-90, 0, 0], twist: -14 }, 1]],
  clerk: [[0, { r: [0, 80, 8], l: [0, 8, 2] }], [0.4, { r: [-40, 110, 0], l: [0, 8, 2], nod: -8, lean: -3 }], [0.8, { r: [-40, 110, 0], l: [0, 8, 2], nod: -11, lean: -4 }]],
  runner: [[0, { r: [-8, 50, 6], l: [-4, 14, 4] }], [0.4, { r: [-40, 110, 0], l: [16, 74, 16], nod: -14, lean: -5 }], [0.8, { r: [-40, 110, 0], l: [16, 74, 16], nod: -18, lean: -7 }]],
  herbalist: [[0, { r: [2, 74, 10], l: [2, 68, 7] }], [0.4, { r: [-20, 80, -10], l: [-10, 78, 7], nod: 12, lean: 4 }], [0.8, { r: [-20, 80, -10], l: [-10, 78, 7], nod: 10, lean: 4 }]],
};
const ease = (q, quick) => (quick ? q ** 1.6 : q * q * (3 - 2 * q));
const blend = (a, b, k) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((n) => { const x = a[n] ?? b[n], y = b[n] ?? a[n]; return [n, Array.isArray(x) ? Array.from({ length: max(x.length, y.length) }, (_, i) => (x[i] || 0) + ((y[i] || 0) - (x[i] || 0)) * k) : x + (y - x) * k]; }));

// The second hand on a long handle: how far from the first, towards the heavy end.
const SECOND = { farmer: 0.22, firefighter: -0.2, guard: 0.22 }, SIP = ["clerk", "runner"];
// Nobody drinks, writes or blesses as fast as he strikes.
const SLOW = { bard: 1.6, clerk: 2.2, runner: 2.2, doctor: 1.8, monk: 1.8, king: 1.8, queen: 1.8, herbalist: 1.8, teacher: 1.7, merchant: 1.7, rider: 1.7, officer: 1.7, hunter: 1.6, wizard: 1.3, chef: 1.2, mechanic: 1.3, robot: 1.4 };
// Two quick blows straight ahead: [side, when, how high].
const BLOWS = { fighter: [["r", 0.37, 1.36], ["l", 0.68, 1.4]], rogue: [["r", 0.4, 1.18], ["l", 0.62, 1.24]] };

/** Puts `action` into the shared table for one person. `held`: the bones that stay as they are carried. */
export function actionOf(id, held, person) {
  const bones = bonesOf(person.frame), shaft = SECOND[id] && shaftOf(person, bones), hand = bones.find((b) => b.name === "hand_l").at;
  const bow = id === "hunter" && shaftOf(person, bones, "l"); if (bow) {
    bow.way = bow.way.map((v) => -v);
    const cord = person.pieces.filter((x) => x.faces.every((f) => f.c === "cord") && x.bones.flat().every(([b]) => b === "hand_l")).flatMap((x) => x.points);
    bow.cord = [0, 1, 2].map((k) => cord.reduce((s, q) => s + q[k], 0) / cord.length - hand[k] - bow.at[k]);
  }
  const page = id === "doctor" ? person.pieces.filter((x) => x.bones[0][0][0] === "hand_l" && x.faces.some((f) => /page|paper|white/.test(f.c))).flatMap((x) => x.points) : [];
  const middle = page.length && [0, 1, 2].map((k) => page.reduce((s, q) => s + q[k], 0) / page.length - hand[k]);
  const keys = KEYS[id];
  const still = MOVES.idle.held || MOVES.idle.pose;
  MOVES.action = { seconds: SLOW[id] || (keys ? 0.95 : 1.4), frames: 32, pose(t) {
    const p = { ...still(0), ...held };
    if (id === "bard") { // she plays: the right hand runs over the strings, the body rocks, a foot taps
      const w = sin(t * 8 * Math.PI), s = sin(t * 2 * Math.PI);
      if (held.forearm_r) p.forearm_r = mul(held.forearm_r, turn(17 * w, 0, 9 * w));
      return Object.assign(p, { chest: turn(3 + 3 * s, 9 * s, 5 * s), spine: turn(1, 3 * s, 2 * s), neck: turn(4, 0, -3 * s), head: turn(6 + 4 * w, -7 * s, 9 * s), foot_r: mul(p.foot_r, turn(-16 * max(0, w))) });
    }
    let q = { ...STILL };
    if (keys) {
      const all = [...keys, [1, keys[0][1]]], when = (u) => { let i = 0; while (i < all.length - 2 && all[i + 1][0] <= u) i += 1; const [a, from] = all[i], [b, to, quick] = all[i + 1]; return blend({ ...STILL, ...from }, { ...STILL, ...to }, ease(min(1, max(0, (u - a) / (b - a))), quick)); };
      const feet = when(min(1, t + 0.04)), body = when(min(1, t + 0.025)); // the body throws the arm: feet first, then the trunk
      q = { ...when(t), step: feet.step, crouch: feet.crouch, twist: body.twist, lean: body.lean - (keys.some((k) => k[2]) ? 6 * ring(t, keys[keys.length - 1][0]) : 0) };
    } else { const up = min(1, 4 * min(t, 1 - t)), k = up * up * (3 - 2 * up); q = { ...STILL, [held.upperarm_l ? "r" : "l"]: [-128 * k, 30 + 22 * k * sin(t * 6 * Math.PI), 31 - 14 * k], nod: -4 * k }; } // everybody else waves
    for (const [side, s] of [["l", 1], ["r", -1]]) if (q[side]) { const [swing, elbow, out, inward = 0] = q[side]; p[`upperarm_${side}`] = turn(swing, 0, -s * (31 - out)); p[`forearm_${side}`] = mul(turn(0, -s * inward), mul(turn(-elbow), turn(0, 0, s * 5))); }
    // Left foot forward into it, right foot stays; both soles flat.
    const step = q.step, low = q.crouch;
    for (const [side, thigh, shin] of [["l", 1.5 - 26 * step - 22 * low, 14 * max(0, step) + 34 * low], ["r", -11 + 24 * step - 12 * low, 17 - 6 * step + 34 * low]]) { p[`thigh_${side}`] = turn(thigh, 0, side === "l" ? -1.4 : -7.6); p[`shin_${side}`] = turn(shin); p[`foot_${side}`] = turn(-thigh - shin, 0, side === "l" ? -1.2 : 5); }
    Object.assign(p, { hips: turn(0, q.twist * 0.25, 2.6), spine: turn(q.lean * 0.5, q.twist * 0.3, -3), chest: turn(q.lean * 0.5, q.twist * 0.5, -1), neck: turn(-q.lean * 0.4 + q.nod * 0.4, -q.twist * 0.5, 1), head: turn(-q.lean * 0.5 + q.nod * 0.6, -q.twist * 0.5, 2) });
    // Now that the body stands, the free hand goes to its place.
    const soft = (a, b) => { const x = min(1, max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, k = soft(0.02, 0.26) * (1 - soft(0.84, 1));
    if (shaft && k) { aim(bones, p, "r", shaft.way, q.aim, k); settle(bones, p, "r"); reach(bones, p, "l", placeOf(bones, p, "r", shaft.at.map((v, i) => v + shaft.way[i] * SECOND[id])), k); fingers(p, "l", k); }
    if (middle && k) { const at = placeOf(bones, p, "l", middle), w = t * 6 * Math.PI; reach(bones, p, "r", [at[0] - 0.02 + 0.03 * sin(w), at[1] + 0.03 - 0.05 * t, at[2] + 0.05], k); fingers(p, "r", 0.7 * k); }
    if (SIP.includes(id) && k) { // the drink goes to the mouth and tips
      const head = stand(bones, p).get("head"), mouth = head.at.map((v, i) => v + turned(head.q, [0, 0.1, 0.17])[i]), up = turned(back(stand(bones, { ...still(0), ...held }).get("hand_r").q), [0, 1, 0]);
      reach(bones, p, "r", [mouth[0] - 0.02, mouth[1] - 0.1, mouth[2] + 0.05], k, [-0.75, -1, 0.15]); aim(bones, p, "r", up, [0.1, 1 - 0.5 * soft(0.35, 0.6), -0.9 * soft(0.3, 0.6)], k);
    }
    if (id === "herbalist" && k) { const at = placeOf(bones, p, "l", [0, 0, 0]), w = t * 8 * Math.PI; reach(bones, p, "r", [at[0] - 0.1 + 0.02 * cos(w), at[1] + 0.13 + 0.04 * sin(w), at[2] + 0.1], k); }
    for (const [side, when, high] of BLOWS[id] || []) { const x = min(1, max(0, 1 - Math.abs(t - when) / 0.13)), hit = min(1, 1.6 * x * x * (3 - 2 * x)); if (hit) reach(bones, p, side, [side === "l" ? 0.05 : -0.05, high, 0.95], hit); }
    if (id === "fighter") for (const side of ["l", "r"]) fingers(p, side, 1);
    if (bow && k) { // the bow stands upright, the right hand takes the string back to the cheek and lets it go
      const kick = soft(0.63, 0.7) * (1 - soft(0.78, 0.95)); aim(bones, p, "l", bow.way, [0.1, 1, 0.62 * kick], k); // let go, the bow rolls forward in the hand
      roll(bones, p, "l", bow.way, bow.cord, [-0.35, 0, -1], k);
      const grip = placeOf(bones, p, "l", bow.at), head = stand(bones, p).get("head").at, pull = soft(0.3, 0.58), away = soft(0.62, 0.7), cheek = [head[0] - 0.12, head[1] + 0.03, head[2] + 0.1];
      reach(bones, p, "r", grip.map((v, i) => v * (1 - pull) + cheek[i] * pull + [-0.03, 0, -0.1][i] * (1 - pull) + [-0.24, 0.03, -0.3][i] * away), k * (1 - away * 0.4), [-0.7, -0.2, -0.6]); fingers(p, "r", 1 - away * 0.8);
    }
    if (keys) for (const side of ["l", "r"]) settle(bones, p, side, SIP.includes(id) ? 12 : 70);
    return p;
  } };
  MOVES.action.pose = landing(id, person, softly(MOVES.action.pose, id === "bard" ? 0.01 : 0.03), keys?.find((k) => k[2])?.[0]);
}

// How heavy the thing is that a person strikes with: a heavy one is wound up longer and stands longer where it hit.
const HEAVY = { knight: 1.35, viking: 1.35, farmer: 1.2, firefighter: 1.4, smith: 1.35, builder: 1.2, guard: 1.15, robot: 1.3, king: 1.2 }, QUICK = { rogue: 0.75, fighter: 0.8, queen: 0.85, runner: 0.85, swordsman: 0.9 };
/** The pictures of a blow: when in the move each one is, how many steps of 1/60 s it stands, and which one hits.
 *  Slowly back, a held wind-up, two steps of snap, the hit that stands a moment, and home. */
export function beatsOf(id, clip) {
  const weigh = HEAVY[id] || QUICK[id] || 1, steps = (n) => Math.max(2, Math.round(n * weigh));
  if (clip === "strike") return { at: [0, 0.14, 0.27, 0.375, 0.43, 0.53, 0.72, 0.87], ticks: [2, 3, steps(6), 2, steps(4), steps(7), steps(6), 6], hit: 4 };
  const keys = KEYS[id], blows = (keys || []).filter((k) => k[2]);
  if (!blows.length && keys) { // there quickly, busy for a while, and back again
    const at = [0, 0.1, 0.2, 0.33, 0.5, 0.67, 0.84, 0.93]; return { at, ticks: at.map((a, i) => Math.round(60 * SLOW[id] * ((at[i + 1] ?? 1) - a))) };
  }
  if (!blows.length) return { at: Array.from({ length: 8 }, (_, i) => i / 8), ticks: Array(8).fill(Math.round(7.5 * (SLOW[id] || 1.4))) };
  const slow = SLOW[id] || 1, at = keys.map(([when]) => when), kind = new Map(keys.map(([when, , quick], i) => [when, quick ? steps(4) : keys[i + 1]?.[2] ? steps(7) : keys[i - 1]?.[2] ? steps(6) : 3]));
  for (const [when] of blows) { const from = at.filter((a) => a < when).pop(), snap = when - (id === "firefighter" ? 0.32 : 0.46) * (when - from); at.push(snap); kind.set(snap, 2); at.sort((a, b) => a - b); }
  const home = (1 + at[at.length - 1]) / 2; at.push(home); kind.set(home, 4); // on the way back to his stand
  while (at.length < 8) { // the widest gap gets one more picture
    const gaps = at.map((a, i) => (kind.get(at[i + 1]) === 2 && at.length < 7 ? 0.6 : 1) * ((at[i + 1] ?? 1) - a)), i = gaps.indexOf(Math.max(...gaps)), one = (at[i] + (at[i + 1] ?? 1)) / 2; at.splice(i + 1, 0, one); kind.set(one, 4);
  }
  return { at, ticks: at.map((a) => (kind.get(a) === 2 ? 2 : Math.round(kind.get(a) * Math.sqrt(slow)))), hit: at.indexOf(blows[0][0]) };
}
