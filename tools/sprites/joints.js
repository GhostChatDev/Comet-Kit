// How the body bends: round knees and elbows with their caps, shoulders that rise with the arm, wrists that turn along
// the whole forearm, toes that stay down when the heel lifts, and hands drawn a little large, as in hand-drawn sprites.
import * as THREE from "/vendor/three/three.bundle.min.js";
import { giveWay, ride } from "./cloth.js";

const { sin, cos, min, max, abs, hypot, acos, asin, exp } = Math;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); }, mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
const HAND = /^(hand|index|middle|ring|little|thumb)2?_/, LARGE = 1.16;
// Parent, child, what the child leads to, half the length of the bend, how far its cap comes out.
const BENDS = ["l", "r"].flatMap((s) => [[`upperarm_${s}`, `forearm_${s}`, `hand_${s}`, 0.06, 0.024], [`thigh_${s}`, `shin_${s}`, `foot_${s}`, 0.085, 0.026]]);

/** corners: [{ p, n, what, hang, grain, bones: [[name, share]], piece }], three to a plane. Gives them soft shares round each joint and enough planes to bend. */
export function prepare(corners, bones, kinds) {
  const at = Object.fromEntries(bones.map((b) => [b.name, b.at])), names = new Map();
  for (const c of corners) { if (!names.has(c.piece)) names.set(c.piece, new Set()); for (const [b] of c.bones) names.get(c.piece).add(b); }
  const joints = BENDS.map(([a, b, next, half, cap]) => ({ a, b, half, cap, at: at[b], d: unit(less(at[next], at[a])) }));
  const own = new Map([...names].map(([piece, set]) => [piece, kinds[piece] ? [] : joints.filter((j) => set.has(j.a) && set.has(j.b))]));
  const along = (j, p) => dot(less(p, j.at), j.d);
  const share = (c) => {
    for (const j of own.get(c.piece)) if (c.bones.every(([b]) => b === j.a || b === j.b)) {
      const q = min(1, max(0, (along(j, c.p) + j.half) / (2 * j.half))), k = q * q * (3 - 2 * q);
      c.bones = k < 0.01 ? [[j.a, 1]] : k > 0.99 ? [[j.b, 1]] : [[j.a, 1 - k], [j.b, k]]; c.bend = j;
    }
    return c;
  };
  const half = (a, b) => {
    const all = new Map(); for (const c of [a, b]) for (const [n, s] of c.bones) all.set(n, (all.get(n) || 0) + s / 2);
    const four = [...all].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = four.reduce((s, [, v]) => s + v, 0);
    return share({ p: mid(a.p, b.p), n: unit(mid(a.n, b.n)), what: mid(a.what, b.what), hang: mid(a.hang, b.hang), grain: mid(a.grain, b.grain), piece: a.piece, bones: four.map(([n, s]) => [n, s / sum]) });
  };
  // An edge is cut by what its two ends say, so both planes beside it cut it alike and no gap opens.
  const long = (a, b) => {
    const l = hypot(...less(a.p, b.p)); if (kinds[a.piece] === "skirt") return l > 0.07 ? l : 0; // fine enough to lie over a knee
    if (l < 0.03 || kinds[a.piece]) return 0;
    for (const j of own.get(a.piece)) { const x = along(j, a.p), y = along(j, b.p); if (min(x, y) < j.half && max(x, y) > -j.half && hypot(...less(mid(a.p, b.p), j.at)) < 0.3 && abs(x - y) > 0.02) return l; }
    const p = new Map(a.bones), q = new Map(b.bones), apart = [...new Set([...p.keys(), ...q.keys()])].reduce((s, n) => s + abs((p.get(n) || 0) - (q.get(n) || 0)), 0); // the same from either end
    return l > 0.05 && apart > 0.5 ? l : 0;
  };
  const out = [], cut = (a, b, c, deep) => {
    const e = [long(a, b), long(b, c), long(c, a)], most = max(...e);
    if (!most || deep > 7) { out.push(a, b, c); return; }
    const [x, y, z] = [[a, b, c], [b, c, a], [c, a, b]][e.indexOf(most)], m = half(x, y);
    cut(x, m, z, deep + 1); cut(m, y, z, deep + 1);
  };
  corners.forEach(share);
  for (let i = 0; i < corners.length; i += 3) cut(corners[i], corners[i + 1], corners[i + 2], 0);
  ride(out, kinds, at.hips[1]);
  return out;
}

/** Which pieces are the hand itself, and which of them are fingers; `side` tells how far across the finger a corner lies. */
export function handsOf(person, bones) {
  const at = Object.fromEntries(bones.map((b) => [b.name, b.at])), out = new Map();
  person.pieces.forEach((piece, i) => {
    const all = piece.bones.flat().map(([b]) => b), s = all[0].slice(-1); if (!all.some((b) => HAND.test(b)) || !all.every((b) => HAND.test(b) || b === `forearm_${s}`)) return;
    const d = unit(less(at[`hand_${s}`], at[`forearm_${s}`])), grip = at[`hand_${s}`].map((v, k) => v + d[k] * 0.078);
    if (!piece.points.every((p) => hypot(...less(p, grip)) < 0.15)) return;
    const across = unit(less(at[`index_${s}`], at[`little_${s}`])), far = piece.points.map((p) => dot(less(p, grip), across)), low = min(...far), wide = max(...far) - low;
    out.set(i, { grip, finger: wide < 0.034, side: (p) => 1 - (dot(less(p, grip), across) - low) / (wide || 1) });
  });
  return out;
}

/** A closed hand is filled, or one looks through it. */
export function fill(person, bones) {
  const at = Object.fromEntries(bones.map((b) => [b.name, b.at])), hands = handsOf(person, bones);
  for (const s of ["l", "r"]) {
    const own = person.pieces.filter((p) => p.bones.every((b) => b.length === 1 && b[0][0] === `hand_${s}`)), fist = person.pieces.filter((p, i) => hands.get(i)?.finger && own.includes(p));
    if (fist.length < 4) continue;
    const { grip } = hands.get(person.pieces.indexOf(fist[0])), middle = [0, 1, 2].map((k) => fist.flatMap((p) => p.points).reduce((t, p, _, a) => t + p[k] / a.length, 0)), e = 0.034, points = [], d = unit(less(at[`index_${s}`], at[`little_${s}`])), u = unit(less(at[`hand_${s}`], at[`forearm_${s}`]));
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) points.push(middle.map((v, k) => (v * 2 + grip[k]) / 3 + d[k] * x * 0.043 + u[k] * y * 0.02 + w[k] * z * e * 0.7));
    const c = fist[0].faces[0].c, faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].flatMap((v) => [{ v, c }, { v: [...v].reverse(), c }]);
    person.pieces.push({ points, faces, bones: points.map(() => [[`hand_${s}`, 1]]) });
  }
}

const turnOf = (q, v) => { const x = q[1] * v[2] - q[2] * v[1], y = q[2] * v[0] - q[0] * v[2], z = q[0] * v[1] - q[1] * v[0]; return [v[0] + 2 * (q[3] * x + q[1] * z - q[2] * y), v[1] + 2 * (q[3] * y + q[2] * x - q[0] * z), v[2] + 2 * (q[3] * z + q[0] * y - q[1] * x)]; };
const spin = (p, from, d, a) => { const r = less(p, from), h = sin(a / 2); return turnOf([d[0] * h, d[1] * h, d[2] * h, cos(a / 2)], r).map((v, k) => v + from[k]); };

/** Sets every corner for the pose the bones stand in: rig(list, bones, hands, kinds, foot) -> { pose(), low(all) }. */
export function rig(list, tree, group, rest, { hands, kinds, foot }, where, faced) {
  const at = Object.fromEntries(rest.map((b) => [b.name, b.at])), index = new Map(rest.map((b, i) => [b.name, i])), bone = (n) => tree[index.get(n)];
  const home = tree.map((b) => b.position.clone()), inverse = new THREE.Matrix4(), m = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  const ball = { l: [at.foot_l[1] * 0.25, at.foot_l[2] + foot * 0.46], r: [at.foot_r[1] * 0.25, at.foot_r[2] + foot * 0.46] };
  const headAt = at.head, solid = list.map((c) => !c.bones.some(([b]) => HAND.test(b) || /forearm/.test(b)) && kinds[c.piece] !== "cape");
  // What never changes of a corner is worked out once.
  const still = list.map((c) => {
    const hand = hands.get(c.piece), p = hand ? hand.grip.map((g, k) => g + (c.p[k] - g) * LARGE) : c.p, side = c.bones[0][0].slice(-1), arm = c.bones.find(([b]) => b.startsWith("forearm"));
    const d = arm && unit(less(at[`hand_${side}`], at[`forearm_${side}`])), long = arm && hypot(...less(at[`hand_${side}`], at[`forearm_${side}`]));
    const head = (c.bones.find(([b]) => b === "head") || [0, 0])[1], big = p.map((v, k) => v + (v - headAt[k]) * 0.24 * head);
    // The cap grows straight out from the bone, not along the painted normal: that one differs on two sides of a crease and would tear it open.
    const j = c.bend, x = j && dot(less(c.p, j.at), j.d), out = j ? unit(less(c.p, j.at).map((v, k) => v - j.d[k] * x)) : c.n, cap = j ? exp(-((x / (j.half * 0.75)) ** 2)) * j.cap : 0;
    return { p: big, n: c.n, bones: c.bones.map(([b, s]) => [index.get(b), s]), soft: !kinds[c.piece], side, twist: arm ? { d, from: at[`forearm_${side}`], k: arm[1] * min(1, max(0, dot(less(c.p, at[`forearm_${side}`]), d) / long)) } : null, cap, out, joint: j, foot: c.bones.some(([b]) => b.startsWith("foot")) };
  });
  const lift = () => { // the shoulder blade goes along when the arm is raised
    tree.forEach((b, i) => { if (index.get("hips") !== i) b.position.copy(home[i]); });
    for (const [s, k] of [["l", 1], ["r", -1]]) {
      const u = bone(`upperarm_${s}`), d = turnOf(u.quaternion.toArray(), unit(less(at[`forearm_${s}`], at[`upperarm_${s}`]))), high = max(0, acos(max(-1, min(1, -d[1]))) * 57.3 - 50) / 130;
      u.position.y += 0.05 * high; u.position.x -= k * 0.022 * high; u.position.z += 0.02 * max(0, d[2]);
    }
  };
  const push = giveWay(list, kinds, at);
  const pose = () => {
    lift(); group.updateMatrixWorld(true); inverse.copy(group.matrixWorld).invert();
    const world = tree.map((b, i) => { m.multiplyMatrices(inverse, b.matrixWorld).decompose(P, Q, S); const q = Q.toArray(), a = rest[i].at, r = turnOf(q, a), t = [P.x - r[0], P.y - r[1], P.z - r[2]];
      return { q, t, dual: [0.5 * (t[0] * q[3] + t[1] * q[2] - t[2] * q[1]), 0.5 * (-t[0] * q[2] + t[1] * q[3] + t[2] * q[0]), 0.5 * (t[0] * q[1] - t[1] * q[0] + t[2] * q[3]), -0.5 * (t[0] * q[0] + t[1] * q[1] + t[2] * q[2])] }; });
    const bent = new Map(), folds = new Map(), twist = {}, toes = {};
    for (const [, b, next] of BENDS) { const d = unit(less(at[next], at[b])), e = turnOf(bone(b).quaternion.toArray(), d), c = dot(d, e); bent.set(b, acos(max(-1, min(1, c)))); folds.set(b, unit(e.map((v, k) => v - d[k] * c))); }
    for (const s of ["l", "r"]) {
      const d = unit(less(at[`hand_${s}`], at[`forearm_${s}`])), q = bone(`hand_${s}`).quaternion.toArray(), t = 2 * Math.atan2(dot(q, d), q[3]); twist[s] = Math.atan2(sin(t), cos(t));
      const down = asin(max(-1, min(1, -turnOf(world[index.get(`foot_${s}`)].q, [0, 0, 1])[1]))) * 57.3; toes[s] = max(0, min(38, down * 0.9)) * max(0, min(1, (80 - down) / 25)) / 57.3;
    }
    still.forEach((c, i) => {
      let { p, n } = c;
      if (c.twist && abs(twist[c.side]) > 0.02) { p = spin(p, c.twist.from, c.twist.d, twist[c.side] * c.twist.k); n = spin(n, [0, 0, 0], c.twist.d, twist[c.side] * c.twist.k); }
      if (c.cap) { const k = c.cap * sin(min(Math.PI, bent.get(c.joint.b)) / 2) * max(0, -dot(c.out, folds.get(c.joint.b))) ** 1.5; p = p.map((v, a) => v + c.out[a] * k); } // where the bend is tightest
      if (c.foot && toes[c.side]) { const [y, z] = ball[c.side], k = min(1, max(0, (p[2] - z + 0.015) / 0.03)); if (k) { p = spin(p, [0, y, z], [1, 0, 0], -toes[c.side] * k); n = spin(n, [0, 0, 0], [1, 0, 0], -toes[c.side] * k); } }
      let x, y;
      if (c.bones.length === 1 || !c.soft) { x = [0, 0, 0]; y = [0, 0, 0]; for (const [b, s] of c.bones) { const w = world[b], a = turnOf(w.q, p), e = turnOf(w.q, n); for (let k = 0; k < 3; k += 1) { x[k] += (a[k] + w.t[k]) * s; y[k] += e[k] * s; } } }
      else { // turned as a whole, not squeezed: a bent limb keeps its thickness
        const q = [0, 0, 0, 0], e = [0, 0, 0, 0], first = world[c.bones[0][0]].q;
        for (const [b, s] of c.bones) { const w = world[b], f = w.q[0] * first[0] + w.q[1] * first[1] + w.q[2] * first[2] + w.q[3] * first[3] < 0 ? -s : s; for (let k = 0; k < 4; k += 1) { q[k] += w.q[k] * f; e[k] += w.dual[k] * f; } }
        const l = hypot(...q); for (let k = 0; k < 4; k += 1) { q[k] /= l; e[k] /= l; }
        const a = turnOf(q, p); y = turnOf(q, n);
        x = [a[0] + 2 * (q[3] * e[0] - e[3] * q[0] + q[1] * e[2] - q[2] * e[1]), a[1] + 2 * (q[3] * e[1] - e[3] * q[1] + q[2] * e[0] - q[0] * e[2]), a[2] + 2 * (q[3] * e[2] - e[3] * q[2] + q[0] * e[1] - q[1] * e[0])];
      }
      where.set(x, i * 3); faced.set(y, i * 3);
    });
    push(where, (n, p) => { const w = world[index.get(n)]; return turnOf(w.q, p).map((v, k) => v + w.t[k]); }, (d) => turnOf(world[index.get("hips")].q, d));
  };
  /** The lowest point of the feet, or of the whole body when somebody lies down. */
  const low = (all) => { let y = Infinity; still.forEach((c, i) => { if (all ? solid[i] : c.foot) y = min(y, where[i * 3 + 1]); }); return y; };
  return { pose, low };
}
