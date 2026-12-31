// Puts the parts together and writes assets/people/kit.glb: see tools/newbody.mjs.
import fs from "node:fs";
import { load, fit, open, OUT, RAW, BONES, PARENTS } from "./newbody.mjs";
import { normalsOf } from "../site/person-kit.js";

const { max, min, abs, exp, hypot } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const body = load("base_body", "base"), eyes = load("base_body", "Eyes", [0, 1]);
const cloth = Object.fromEntries(["jacket", "tshirt", "jeans", "boots", "hoodie"].map((n) => [n, load(`clothing_${n}`, `Cloth_${n}`)]));
// The young grown woman every person starts from.
const BASE = { gender_female: 1 };
const base = (p, v) => Object.entries(BASE).reduce((s, [k, w]) => s + (p.shapes[k]?.[v] || 0) * w, 0);

/** Where the eyes and the mouth are, on the starting person. */
const all = [...eyes.pos].map((x, i) => x + base(eyes, i));
const mean = (keep) => [0, 1, 2].map((k) => { let s = 0, n = 0; for (let i = 0; i < all.length; i += 3) if (keep(all[i])) { s += all[i + k]; n += 1; } return s / n; });
const eye = mean((x) => x > 0), mouth = [0, eye[1] - 0.068, eye[2] + 0.012];

const weightOf = (p, i, list) => list.reduce((s, n) => s + (p.weight[i][n] || 0), 0);
const ARM = (s) => BONES.filter((n) => n.endsWith(`_${s}`) && !/thigh|shin|foot|toe/.test(n));
const LEG = BONES.filter((n) => /thigh|shin|foot|toe/.test(n));
/** Sliders the free files have no shape for: a smooth push worked out from where a point is. */
const pushes = {
  shoulders: (p, i, [x, y]) => [0.025 * (weightOf(p, i, ARM("l")) - weightOf(p, i, ARM("r"))) + x * 0.14 * weightOf(p, i, ["chest"]) * smooth(1.15, 1.35, y), 0, 0],
  hips: (p, i, [x, y, z]) => { const k = smooth(0.62, 0.86, y) * (1 - smooth(0.96, 1.12, y)) * (1 - weightOf(p, i, [...ARM("l"), ...ARM("r")])); return [x * 0.11 * k, 0, z * 0.07 * k]; },
  legs: (p, i, [, y]) => [0, 0.075 * min(1, y / 0.9), 0],
  // The whole person, evenly: skin and cloth stay exactly as they lie on each other.
  height: (p, i, at) => at.map((v) => v * 0.07),
  head: (p, i, [x, y, z]) => { const k = weightOf(p, i, ["head"]) * exp(-(((y - eye[1] + 0.03) / 0.09) ** 2)); return [x * 0.11 * k, 0, max(0, z - mouth[2] + 0.06) * 0.04 * k]; },
};
const made = (...list) => (p) => (i) => [0, 1, 2].map((c) => list.reduce((s, [n, w]) => s + (p.shapes[n]?.[i * 3 + c] || 0) * w, 0));
// Each slider: the shapes at its low and its high end.
const SLIDE = {
  shape: [made(["breast_cup_max", 0.7], ["muscle_min", 0.25]), made(["gender_female", -0.3], ["gender_male", 0.3])],
  muscle: [made(["muscle_min", 0.9]), made(["muscle_max", 0.9])],
  weight: [made(["weight_min", 0.8]), made(["weight_max", 0.8])],
  jaw: [made(["face_jaw_width_decr", 1], ["face_chin_decr", 0.4]), made(["face_jaw_width_incr", 1], ["face_chin_incr", 0.4])],
  eyes: [made(["face_eye_size_decr", 1]), made(["face_eye_size_incr", 1])],
  nose: [made(["face_nose_width_decr", 0.8], ["face_nose_length_decr", 0.5]), made(["face_nose_width_incr", 0.8], ["face_nose_length_incr", 0.5])],
  mouth: [made(["face_lips_decr", 1]), made(["face_lips_incr", 1])],
};

/** Faces made by moving points round the eyes, the brows and the mouth. */
function mood(name, p, i, [x, y, z]) {
  const d = [0, 0, 0], side = x > 0 ? 1 : -1, front = smooth(eye[2] - 0.05, eye[2] - 0.02, z);
  const near = (cx, cy, rx, ry) => exp(-(((abs(x) - cx) / rx) ** 2) - ((y - cy) / ry) ** 2) * front;
  const corner = near(0.024, mouth[1], 0.012, 0.012), brow = near(eye[0], eye[1] + 0.022, 0.028, 0.012), inner = near(0.012, eye[1] + 0.022, 0.016, 0.014);
  const lip = near(0, mouth[1] - 0.012, 0.022, 0.012), blink = (share) => ["blink_left", "blink_right"].forEach((n) => [0, 1, 2].forEach((c) => { d[c] += (p.shapes[n]?.[i * 3 + c] || 0) * share; }));
  if (name === "glad") { d[1] += 0.0055 * corner + 0.002 * near(0.04, eye[1] - 0.035, 0.02, 0.016); d[0] += side * 0.003 * corner; blink(0.18); }
  if (name === "angry") { d[1] += -0.006 * inner + 0.001 * brow - 0.0025 * corner; blink(0.2); }
  if (name === "afraid") { d[1] += 0.005 * brow + 0.006 * inner - 0.004 * lip; }
  if (name === "tired") { d[1] += -0.002 * brow - 0.002 * corner; blink(0.45); }
  if (name === "blink") blink(1);
  return d;
}
const MOODS = ["calm", "glad", "angry", "afraid", "tired"];

/** A part as the starting person, with what every slider and mood does to it, per metre of slider. */
function shaped(p, face) {
  const count = p.pos.length / 3, pos = Float32Array.from(p.pos, (x, i) => x + base(p, i));
  // Their lips stand a little apart; the lower one comes up to close them.
  if (face) for (let i = 0; i < count; i += 1) pos[i * 3 + 1] += 0.0032 * exp(-((pos[i * 3] / 0.022) ** 2) - (((pos[i * 3 + 1] - mouth[1] + 0.009) / 0.008) ** 2)) * smooth(eye[2] - 0.04, eye[2] - 0.01, pos[i * 3 + 2]);
  const at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const shapes = {}, list = (name, f) => { const d = new Float32Array(count * 3); for (let i = 0; i < count; i += 1) d.set(f(i), i * 3); shapes[name] = d; };
  for (const [id, [low, high]] of Object.entries(SLIDE)) { list(`${id}-`, low(p)); list(`${id}+`, high(p)); }
  for (const [id, push] of Object.entries(pushes)) { list(`${id}+`, (i) => push(p, i, at(i))); list(`${id}-`, (i) => push(p, i, at(i)).map((v) => -v)); }
  if (face) for (const n of [...MOODS, "blink"]) list(n, (i) => mood(n, p, i, at(i)));
  // The free files leave the eyeballs alone when the eyes grow: they grow a little with the lids here.
  if (p.ball) for (const [end, much] of [["eyes-", -0.05], ["eyes+", 0.05]]) list(end, (i) => { const c = [at(i)[0] > 0 ? eye[0] : -eye[0], eye[1], eye[2] - 0.011]; return at(i).map((v, k) => (v - c[k]) * much); });
  return { ...p, pos, shapes };
}

/** Is skin at this corner under one of these cloths? A ray straight out finds them. */
function under(skin, i, cloths, inside = 0.006, slack = 0.01) {
  const o = [0, 1, 2].map((k) => skin.pos[i * 3 + k] - skin.nor[i * 3 + k] * inside), d = [skin.nor[i * 3], skin.nor[i * 3 + 1], skin.nor[i * 3 + 2]];
  return cloths.some(({ pos: P, tris: T }) => {
    for (let t = 0; t < T.length; t += 3) {
      const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
      if (abs(P[a] - o[0]) > 0.14 || abs(P[a + 1] - o[1]) > 0.14 || abs(P[a + 2] - o[2]) > 0.14) continue;
      const e = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], f = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
      if (abs(det) < 1e-12) continue;
      const q = [o[0] - P[a], o[1] - P[a + 1], o[2] - P[a + 2]], u = (q[0] * h[0] + q[1] * h[1] + q[2] * h[2]) / det;
      const r = [q[1] * e[2] - q[2] * e[1], q[2] * e[0] - q[0] * e[2], q[0] * e[1] - q[1] * e[0]], v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / det, far = (f[0] * r[0] + f[1] * r[1] + f[2] * r[2]) / det;
      if (u >= -slack && v >= -slack && u + v <= 1 + slack && far >= 0 && far < 0.07) return true;
    }
    return false;
  });
}

const OUTFITS = { ranger: ["jacket", "tshirt", "jeans", "boots"], courier: ["hoodie", "jeans", "boots"] };
const HAIR = { tail: "ponytail01", bob: "bob02", crop: "short02" };
const MOST = { jacket: 2800, tshirt: 700, jeans: 1300, boots: 1100, hoodie: 2800 };
const parts = {}, add = async (name, p, most, face, keep) => { parts[name] = shaped(await fit(p, most, keep), face); };
const worn = {};
for (const [name, p] of Object.entries(cloth)) { await add(name, p, MOST[name]); worn[name] = parts[name]; }
const start = { ...body, pos: Float32Array.from(body.pos, (x, i) => x + base(body, i)) };
const head = (i) => start.pos[i * 3 + 1] > mouth[1] - 0.11 && abs(start.pos[i * 3]) < 0.09; // the face and neck
for (const [outfit, list] of Object.entries(OUTFITS)) {
  const hidden = new Map(), bare = (i) => { if (!hidden.has(i)) hidden.set(i, !head(i) && under(start, i, list.map((n) => worn[n]))); return !hidden.get(i); };
  await add(`head-${outfit}`, body, 5600, true, (a, b, c) => [a, b, c].every((i) => weightOf(body, i, ["head", "neck", "chest"]) > 0.4) && [a, b, c].some(bare));
  await add(`hands-${outfit}`, body, 1800, false, (a, b, c) => [a, b, c].every((i) => weightOf(body, i, BONES.filter((n) => /hand|index|middle|ring|little|thumb|forearm/.test(n))) > 0.6) && [a, b, c].some(bare));
}
// The free collars stand well off the neck, which showed as holes. Their inner edge is drawn in.
for (const [name, outfit] of [["tshirt", "ranger"], ["hoodie", "courier"]]) {
  const cloth = parts[name], skin = parts[`head-${outfit}`], near = [];
  for (let i = 0; i < skin.pos.length / 3; i += 1) if (skin.pos[i * 3 + 1] > mouth[1] - 0.17 && skin.pos[i * 3 + 1] < mouth[1] - 0.04 && abs(skin.pos[i * 3]) < 0.09) near.push(i);
  for (let v = 0; v < cloth.pos.length / 3; v += 1) {
    let at = -1, best = 0.05;
    for (const i of near) { const d = hypot(cloth.pos[v * 3] - skin.pos[i * 3], cloth.pos[v * 3 + 1] - skin.pos[i * 3 + 1], cloth.pos[v * 3 + 2] - skin.pos[i * 3 + 2]); if (d < best) { best = d; at = i; } }
    if (at < 0) continue;
    const share = 0.9 * (1 - smooth(0.025, 0.05, best));
    for (let c = 0; c < 3; c += 1) cloth.pos[v * 3 + c] += (skin.pos[at * 3 + c] + skin.nor[at * 3 + c] * 0.004 - cloth.pos[v * 3 + c]) * share;
  }
}
// A collar lies round the neck: near it, the cloth changes with the sliders as the neck does, so
// no slider pulls the two apart or pushes one through the other.
{
  const neck = parts["head-ranger"], near = [];
  for (let i = 0; i < neck.pos.length / 3; i += 1) if (neck.pos[i * 3 + 1] > mouth[1] - 0.13 && neck.pos[i * 3 + 1] < mouth[1] - 0.02 && abs(neck.pos[i * 3]) < 0.09) near.push(i);
  for (const name of ["jacket", "tshirt", "hoodie"]) {
    const cloth = parts[name];
    for (let v = 0; v < cloth.pos.length / 3; v += 1) {
      let at = -1, best = 0.08;
      for (const i of near) { const d = hypot(cloth.pos[v * 3] - neck.pos[i * 3], cloth.pos[v * 3 + 1] - neck.pos[i * 3 + 1], cloth.pos[v * 3 + 2] - neck.pos[i * 3 + 2]); if (d < best) { best = d; at = i; } }
      if (at < 0) continue;
      const share = 1 - smooth(0.035, 0.08, best);
      for (const [k, d] of Object.entries(cloth.shapes)) if (!/^(height|legs)/.test(k)) for (let c = 0; c < 3; c += 1) d[v * 3 + c] += ((neck.shapes[k]?.[at * 3 + c] || 0) - d[v * 3 + c]) * share;
    }
  }
}
// Round every shape as the file will hold it, so what is checked below is what gets saved.
for (const p of Object.values(parts)) for (const d of Object.values(p.shapes)) for (let i = 0; i < d.length; i += 3) {
  const moves = hypot(d[i], d[i + 1], d[i + 2]) > 2e-4;
  for (let c = 0; c < 3; c += 1) d[i + c] = moves ? Math.round(d[i + c] * 20000) / 20000 : 0;
}
// Skin that is still drawn under a cloth is drawn a little deeper, so no slider brings it through.
for (const [outfit, list] of Object.entries(OUTFITS)) for (const name of [`head-${outfit}`, `hands-${outfit}`]) {
  const skin = parts[name], cloths = list.map((n) => worn[n]), covered = [];
  // The face and neck are seen: a ray from under the chin meets the collar, but nothing covers
  // them, so they are never sunk or snapped (that tore the neck).
  // Seen means above the collar's rim on that side of the neck (the rim dips in front).
  const around = (P, i) => Math.atan2(P[i * 3], P[i * 3 + 2] - 0.01), rim = [];
  for (const cloth of cloths) for (let v = 0; v < cloth.pos.length / 3; v += 1) if (hypot(cloth.pos[v * 3], cloth.pos[v * 3 + 2] - 0.01) < 0.11 && cloth.pos[v * 3 + 1] > mouth[1] - 0.2) rim.push([around(cloth.pos, v), cloth.pos[v * 3 + 1]]);
  const top = (a) => rim.reduce((m, [b, y]) => (abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.3 ? max(m, y) : m), -1);
  const shown = name.startsWith("head") ? new Set(Array.from({ length: skin.pos.length / 3 }, (_, i) => i).filter((i) => abs(skin.pos[i * 3]) < 0.09 && skin.pos[i * 3 + 1] > max(top(around(skin.pos, i)) - 0.012, mouth[1] - 0.11))) : new Set();
  for (let i = 0; i < skin.pos.length / 3; i += 1) if (!shown.has(i) && under(skin, i, cloths)) covered.push(i);
  for (const i of covered) for (let c = 0; c < 3; c += 1) {
    const sunk = skin.nor[i * 3 + c] * 0.012;
    skin.pos[i * 3 + c] -= sunk;
    // Height scales the whole person, so it scales the sunken place, not the old one.
    for (const [k, sign] of [["height+", -1], ["height-", 1]]) if (skin.shapes[k]) skin.shapes[k][i * 3 + c] += sign * sunk * 0.07;
  }
  // A corner right at a cloth's edge can slip out at the end of a slider. It is snapped onto the
  // nearest corner that stays covered at every end, tested with the same ray the tests cast.
  const count = skin.pos.length / 3, ends = Object.keys(skin.shapes).filter((k) => !MOODS.includes(k) && k !== "blink");
  const at = (p, k) => { const moved = { ...p, weld: undefined, pos: p.pos.map((v, i) => k.split(" ").reduce((s, one) => s + (p.shapes[one]?.[i] || 0), v)) }; return { ...moved, nor: normalsOf(moved, moved.pos) }; };
  // Also the hard mixes: several sliders at their ends together.
  ends.push("shape+ muscle+ weight+ shoulders+", "shape- muscle- weight- hips- shoulders-", "shape- weight+ hips+ legs-", "shape+ height+ legs+ muscle+");
  for (let round = 0; round < 6; round += 1) {
    const poses = ["", ...ends].map((k) => [at(skin, k), cloths.map((c) => at(c, k))]), good = [], bad = [];
    for (let i = 0; i < count; i += 1) {
      if (shown.has(i) || !under(poses[0][0], i, poses[0][1], -0.0003, 0.002)) continue;
      (poses.every(([b, c]) => under(b, i, c, -0.0003, 0.001)) ? good : bad).push(i);
    }
    if (!bad.length || !good.length) break;
    const far = (i, j) => hypot(...[0, 1, 2].map((c) => skin.pos[i * 3 + c] - skin.pos[j * 3 + c]));
    for (const i of bad) {
      const to = good.reduce((a, b) => (far(i, b) < far(i, a) ? b : a));
      for (const list of [skin.pos, ...Object.values(skin.shapes)]) list.copyWithin(i * 3, to * 3, to * 3 + 3);
    }
  }
  // Seen neck at the collar's rim is never snapped. A corner that would sit under the collar at
  // one setting and above it at another is nudged a few millimetres to be one or the other. The
  // surface's direction is worked out again after each nudge, as the drawn person does.
  const cloth = ["", ...ends].map((k) => cloths.map((c) => at(c, k))), base = skin.pos;
  const posed = () => ["", ...ends].map((k) => at(skin, k));
  const unsure = (b, i) => under(b[0], i, cloth[0], -0.0003, 0.002) && !b.every((one, n) => under(one, i, cloth[n], -0.0003, 0.001));
  for (let round = 0; round < 6; round += 1) {
    let now = posed();
    const open = [...shown].filter((i) => unsure(now, i));
    if (!open.length) break;
    if (round === 5) console.log(name, "still unsure", open.length);
    for (const i of open) {
      if (!unsure(now, i)) continue;
      // Up, down, forward, back or sideways: the first small step that settles it.
      const was = [0, 1, 2].map((c) => base[i * 3 + c]), put = (c, by) => { was.forEach((v, k) => { base[i * 3 + k] = v + (k === c ? by : 0); }); now = posed(); };
      const ok = [2, 4, 6, 9, 12, 16].some((mm) => [1, 2, 0].some((c) => [-1, 1].some((sign) => { put(c, (sign * mm) / 1000); return !unsure(now, i); })));
      if (!ok) put(0, 0);
    }
  }
}
await add("eyes", { ...load("base_body", "Eyes", [0]), ball: true }, 500);
await add("iris", { ...load("base_body", "Eyes", [1]), ball: true }, 500);
await add("brow", load("base_body", "Eyebrows"), 200, true);
await add("lash", load("base_body", "Eyelashes"), 380, true);
for (const [id, file] of Object.entries(HAIR)) await add(`hair-${id}`, load(`hair_${file}`, `Hair_${file}`), 4200);

// Where the bones start, and how each slider moves them.
const { doc } = open("base_body"), rest = load("base_body", "base"), joints = {};
{
  const world = {}, parent = new Map();
  doc.nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const at = (i) => { const n = doc.nodes[i], t = n.translation || [0, 0, 0]; if (!parent.has(i)) return { p: t, q: n.rotation || [0, 0, 0, 1], s: n.scale?.[0] || 1 };
    const up = at(parent.get(i)), q = up.q, v = t.map((x) => x * up.s), c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], u = c(q, v).map((x) => 2 * x), w = c(q, u);
    const r = n.rotation || [0, 0, 0, 1], m = [q[3] * r[0] + q[0] * r[3] + q[1] * r[2] - q[2] * r[1], q[3] * r[1] - q[0] * r[2] + q[1] * r[3] + q[2] * r[0], q[3] * r[2] + q[0] * r[1] - q[1] * r[0] + q[2] * r[3], q[3] * r[3] - q[0] * r[0] - q[1] * r[1] - q[2] * r[2]];
    return { p: up.p.map((x, k) => x + v[k] + q[3] * u[k] + w[k]), q: m, s: up.s * (n.scale?.[0] || 1) }; };
  const theirs = { hips: "pelvis", spine: "spine_01", chest: "spine_02", neck: "neck_01", head: "head", tail1: "head", tail2: "head" };
  for (const n of BONES) {
    const s = n.slice(-2), b = n.slice(0, -2);
    const name = theirs[n] || { upperarm: "upperarm", forearm: "lowerarm", hand: "hand", thigh: "thigh", shin: "calf", foot: "foot", toe: "ball" }[b] ? theirs[n] || `${{ upperarm: "upperarm", forearm: "lowerarm", hand: "hand", thigh: "thigh", shin: "calf", foot: "foot", toe: "ball" }[b]}${s}`
      : `${b.startsWith("little") ? "pinky" : b.replace("2", "")}_0${b.endsWith("2") ? 2 : 1}${s}`;
    world[n] = at(doc.nodes.findIndex((x) => x.name === name)).p;
  }
  // The bones in the file fit the neutral body; carry them, like everything else, to the starting person.
  const move = (p, shape) => { let w = 0; const s = [0, 0, 0]; for (let i = 0; i < p.length / 3; i += 1) { const d = hypot(rest.pos[i * 3] - p[0], rest.pos[i * 3 + 1] - p[1], rest.pos[i * 3 + 2] - p[2]); if (d > 0.14) continue; const k = exp(-((d / 0.05) ** 2)); w += k; for (let c = 0; c < 3; c += 1) s[c] += k * shape(i, c); } return s.map((x) => (w ? x / w : 0)); };
  const near = (p) => { let w = 0; const s = [0, 0, 0]; for (let i = 0; i < rest.pos.length / 3; i += 1) { const d = hypot(rest.pos[i * 3] - p[0], rest.pos[i * 3 + 1] - p[1], rest.pos[i * 3 + 2] - p[2]); if (d > 0.14) continue; const k = exp(-((d / 0.05) ** 2)); w += k; for (let c = 0; c < 3; c += 1) s[c] += k * base(rest, i * 3 + c); } return s.map((x) => (w ? x / w : 0)); };
  void move;
  for (const n of BONES) joints[n] = world[n].map((x, c) => x + near(world[n])[c]);
}
// The ponytail hangs on two bones of its own: what is behind the skull and under the eyes.
{
  const tail = parts["hair-tail"], head = parts["head-ranger"];
  let back = 9, low = 9;
  head.weight.forEach((w, i) => { if ((w.head || 0) > 0.9) back = min(back, head.pos[i * 3 + 2]); });
  const top = eye[1] + 0.03, hangs = (i) => tail.pos[i * 3 + 2] < back - 0.004 && tail.pos[i * 3 + 1] < top;
  for (let i = 0; i < tail.pos.length / 3; i += 1) if (hangs(i)) low = min(low, tail.pos[i * 3 + 1]);
  for (let i = 0; i < tail.pos.length / 3; i += 1) {
    if (!hangs(i)) continue;
    const down = (top - tail.pos[i * 3 + 1]) / (top - low), on = smooth(0, 0.2, down), far = smooth(0.35, 0.65, down);
    tail.weight[i] = { head: 1 - on, tail1: on * (1 - far), tail2: on * far };
  }
  joints.tail1 = [0, top, back - 0.01];
  joints.tail2 = [0, (top + low) / 2, back - 0.05];
}
const skinAt = (() => { const p = shaped(rest, false); return p; })();
const jointShapes = Object.fromEntries(Object.keys(skinAt.shapes).map((k) => [k, BONES.flatMap((n) => {
  let w = 0; const s = [0, 0, 0];
  for (let i = 0; i < skinAt.pos.length / 3; i += 1) {
    const d = hypot(...joints[n].map((x, c) => skinAt.pos[i * 3 + c] - x));
    if (d > 0.14) continue;
    const g = exp(-((d / 0.05) ** 2)); w += g;
    for (let c = 0; c < 3; c += 1) s[c] += g * skinAt.shapes[k][i * 3 + c];
  }
  return s.map((x) => +(w ? x / w : 0).toFixed(5));
})]));

// Write: a JSON header, then the numbers. Shapes keep only the corners they move.
const chunks = [];
let long = 0;
const put = (arr) => { const at = long, bytes = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (bytes.length % 4)) % 4; chunks.push(bytes, Buffer.alloc(pad)); long += bytes.length + pad; return [at, arr.length]; };
const header = { bones: BONES, parents: PARENTS, joints: BONES.map((n) => joints[n].map((x) => +x.toFixed(5))), jointShapes, outfits: OUTFITS, parts: {} };
for (const [name, p] of Object.entries(parts)) {
  const count = p.pos.length / 3, J = new Uint8Array(count * 4), W = new Uint8Array(count * 4);
  p.weight.forEach((sum, i) => {
    const top = Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 4), total = top.reduce((s, [, v]) => s + v, 0);
    let left = 255;
    top.forEach(([n, v], k) => { J[i * 4 + k] = BONES.indexOf(n); W[i * 4 + k] = k === top.length - 1 ? left : min(left, Math.round((v / total) * 255)); left -= W[i * 4 + k]; });
  });
  const shapes = {};
  for (const [k, d] of Object.entries(p.shapes)) {
    const ids = [];
    for (let i = 0; i < count; i += 1) if (d[i * 3] || d[i * 3 + 1] || d[i * 3 + 2]) ids.push(i); // already rounded to the file's steps
    if (ids.length) shapes[k] = [put(Uint16Array.from(ids)), put(Int16Array.from(ids.flatMap((i) => [0, 1, 2].map((c) => Math.round(d[i * 3 + c] * 20000)))))];
  }
  header.parts[name] = { pos: put(p.pos), nor: put(p.nor), uv: put(p.uv), tris: put(Uint16Array.from(p.tris)), joints: put(J), weights: put(W), shapes };
  console.log(name, p.tris.length / 3, count);
}
// A GLB box: the header as its JSON (extras.kit), the numbers as its binary part.
const words = Buffer.from(JSON.stringify({ asset: { version: "2.0" }, buffers: [{ byteLength: long }], extras: { kit: header } }));
const text = Buffer.concat([words, Buffer.alloc((4 - (words.length % 4)) % 4, 32)]), first = Buffer.alloc(20), second = Buffer.alloc(8);
[0x46546c67, 2, 28 + text.length + long, text.length, 0x4e4f534a].forEach((v, i) => first.writeUInt32LE(v, i * 4));
[long, 0x004e4942].forEach((v, i) => second.writeUInt32LE(v, i * 4));
fs.writeFileSync(`${OUT}kit.glb`, Buffer.concat([first, text, second, ...chunks]));
console.log("kit.glb", fs.statSync(`${OUT}kit.glb`).size);

// The pictures, as they are, for the Blender script to size. First the surface detail.
fs.mkdirSync(RAW, { recursive: true });
for (const [name, file, pick] of [["skin", "base_body", /skin/i], ...["jacket", "tshirt", "jeans"].map((n) => [n, `clothing_${n}`, /./])]) {
  const g = open(file), m = g.doc.materials.find((x) => pick.test(x.name)), image = g.doc.images[g.doc.textures[m.normalTexture.index].source], v = g.doc.bufferViews[image.bufferView];
  fs.writeFileSync(`${RAW}${name}-normal.${image.mimeType === "image/png" ? "png" : "jpg"}`, g.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
}
for (const [name, file, pick] of [["skin", "base_body", /skin/i], ["iris", "base_body", /iris/i], ["eye", "base_body", /^eye$/i], ["brow", "base_body", /brow/i], ["lash", "base_body", /lash/i], ...["jacket", "tshirt", "jeans", "boots", "hoodie"].map((n) => [n, `clothing_${n}`, /./]), ...Object.entries(HAIR).map(([id, f]) => [`hair-${id}`, `hair_${f}`, /./])]) {
  const g = open(file), m = g.doc.materials.find((x) => pick.test(x.name)), image = g.doc.images[g.doc.textures[m.pbrMetallicRoughness.baseColorTexture.index].source], v = g.doc.bufferViews[image.bufferView];
  fs.writeFileSync(`${RAW}${name}.${image.mimeType === "image/png" ? "png" : "jpg"}`, g.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
}
