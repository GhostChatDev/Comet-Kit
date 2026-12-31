// The moves that play once: jump, strike, dash, hurt, win. Each is a row of drawn key poses
// [moment 0..1, pose, how to arrive, height off the ground, step forward]. Strike follows the weapon:
// a sword cuts, a staff or orbs cast, empty hands punch.
import { between } from "../rig.js";
import { stand } from "../moves-more.js";
import { arm, leg, out, carry, upright, TURN } from "./moves.mjs";

const EVEN = (thigh, knee, toe = 0, away = 0) => ({ ...leg("l", thigh, knee, toe, away), ...leg("r", thigh, knee, toe, away) });
const BOTH = (fwd, away, bend) => ({ ...arm("l", fwd, away, bend), ...arm("r", fwd, away, bend) });

/** The pose between the keys: the trunk leads and the head comes after, eased in so nothing jolts at the start. */
function lead(list, t) {
  const pose = between(list, t), ramp = Math.min(1, t / 0.08) * Math.min(1, (1 - t) / 0.08);
  for (const [joint, by] of [["chest", 0.025], ["head", -0.035]]) {
    const own = between(list, t + by * ramp)[joint];
    if (own) pose[joint] = own;
  }
  return pose;
}

/** A clip body from keys; `hold`: what a held thing does ("" = it goes with the hand). */
const keys = (drawn, hold = true) => (rig, t) => {
  // whoever carries a staff keeps that arm in front in a deep crouch, so the staff stays off the floor
  const w = rig.weapon, list = w?.type === "staff" ? drawn.map(([at, p, ...rest]) => [at, [CROUCH, LAND, COIL].includes(p) ? { ...p, ...arm(w.s, 44, 20, 74) } : p, ...rest]) : drawn;
  const track = (pick) => between(list.map((k) => [k[0], { root: { v: pick(k) || 0 } }, k[2]]), t).root.v;
  const pose = lead(list.map(([at, p, ease]) => [at, p, ease]), t);
  const made = stand(rig, pose, track((k) => k[3]), "");
  if (hold) carry(rig, made, undefined, hold);
  made.root.dz = track((k) => k[4]);
  return made;
};

const CROUCH = { chest: { fwd: -22 }, head: { fwd: 14 }, ...EVEN(42, 80), ...BOTH(-48, 14, 24) };
const LEAP = { chest: { fwd: 7 }, head: { fwd: 6 }, ...EVEN(6, 8, -32), ...BOTH(150, 16, 12) };
const APEX = { chest: { fwd: -5 }, head: { fwd: -4 }, ...leg("l", 66, 98, -18, 3), ...leg("r", 14, 76, -24, 2), ...BOTH(100, 46, 30) };
const FALL = { chest: { fwd: -3 }, ...leg("l", 26, 26, -10, 5), ...leg("r", 16, 30, -12, 5), ...BOTH(52, 62, 22) };
const LAND = { chest: { fwd: -32 }, head: { fwd: 22 }, ...EVEN(56, 104, 0, 4), ...BOTH(18, 40, 34) };
const RISE = { chest: { fwd: -8 }, head: { fwd: 4 }, ...EVEN(16, 28), ...BOTH(6, 16, 18) };
const JUMP = [[0, {}], [0.2, CROUCH, "soft"], [0.3, LEAP, "in", 4], [0.47, APEX, "out", 18], [0.62, FALL, "soft", 9], [0.72, LAND, "in"], [0.84, RISE, "soft"], [1, {}, "soft"]];

// The sword: s the hand that holds it, o the other; k turns the trunk the right way for that side.
function slash(s, o, k) {
  const wind = { chest: { ry: k * 30, fwd: 7 }, head: { ry: -k * 22 }, ...arm(s, 142, 26, 62), [`hand_${s}`]: { fwd: -48 }, ...arm(o, 52, 14, 44), ...leg(o, 6, 16), ...leg(s, -8, 20) };
  const top = { ...wind, chest: { ry: k * 42, fwd: 11 }, ...arm(s, 168, 22, 70) };
  const hit = { chest: { ry: -k * 34, fwd: -18 }, head: { ry: k * 24, fwd: 10 }, ...arm(s, 76, -8, 8), [`hand_${s}`]: { fwd: -6 }, ...arm(o, -34, 30, 30), ...leg(o, 40, 44), ...leg(s, -28, 12, -18) };
  const through = { ...hit, chest: { ry: -k * 48, fwd: -24 }, ...arm(s, 34, -20, 14), [`hand_${s}`]: { fwd: -10 }, ...arm(o, -52, 36, 34) };
  return keys([[0, {}], [0.2, wind, "soft"], [0.34, top, "out"], [0.44, hit, "in", 0, 3], [0.54, through, "out", 0, 4], [0.74, through, "soft", 0, 4], [1, {}, "soft"]], false);
}

// A spell with the staff (or the orbs): draw it in, raise it, throw it forward with the open hand.
function cast(s, o, k) {
  const gather = { chest: { ry: k * 18, fwd: 8 }, head: { fwd: -8 }, ...arm(s, 30, 20, 66), ...arm(o, 62, 10, 100), ...EVEN(16, 30, 0, 5) };
  const high = { chest: { ry: k * 8, fwd: 14 }, head: { fwd: 16 }, ...arm(s, 126, 24, 24), ...arm(o, 112, 26, 56), ...EVEN(4, 8, 0, 6) };
  const throw_ = { chest: { ry: -k * 16, fwd: -18 }, head: { ry: k * 8, fwd: 10 }, ...arm(s, 66, 16, 18), ...arm(o, 92, -8, 4), [`hand_${o}`]: { fwd: 42 }, ...leg(o, 36, 40, 0, 4), ...leg(s, -24, 10, -14, 4) };
  const held = { ...throw_, chest: { ry: -k * 19, fwd: -15 }, ...arm(o, 96, -6, 0) };
  return keys([[0, {}], [0.22, gather, "soft"], [0.42, high, "out"], [0.52, throw_, "in", 0, 2.5], [0.62, held, "out", 0, 2], [0.78, held, "soft", 0, 2], [1, {}, "soft"]]);
}

// Empty hands: guard, a jab with the left, a turning punch with the right.
function punch() {
  const guard = { chest: { ry: -12, fwd: -8 }, head: { fwd: 6, ry: 8 }, ...arm("l", 46, 10, 104), ...arm("r", 34, 12, 112), ...leg("l", 24, 30), ...leg("r", -14, 22) };
  const jab = { ...guard, chest: { ry: 22, fwd: -12 }, head: { fwd: 8, ry: -16 }, ...arm("l", 46, 10, 110), ...arm("r", 90, -6, 2) };
  const cross = { ...guard, chest: { ry: -38, fwd: -18 }, head: { fwd: 10, ry: 28 }, ...arm("l", 94, -8, 0), ...arm("r", -10, 20, 100), ...leg("l", 38, 42), ...leg("r", -30, 14, -22) };
  return keys([[0, {}], [0.16, guard, "soft"], [0.28, jab, "in", 0, 1.5], [0.4, guard, "out", 0, 1], [0.54, cross, "in", 0, 4], [0.7, cross, "soft", 0, 4], [1, {}, "soft"]]);
}

function strike(rig, t) {
  const w = rig.weapon;
  if (!w) return punch()(rig, t);
  const o = w.s === "l" ? "r" : "l", k = w.s === "r" ? 1 : -1;
  return (w.type === "sword" ? slash(w.s, o, k) : cast(w.s, o, k))(rig, t);
}

const COIL = { chest: { fwd: -20, ry: 14 }, head: { fwd: 14 }, ...leg("l", 30, 62), ...leg("r", 44, 82), ...BOTH(-30, 14, 60) };
const LUNGE = { chest: { fwd: -40, ry: -8 }, head: { fwd: 32 }, ...leg("l", 68, 66, 6), ...leg("r", -54, 10, -30), ...arm("l", -72, 24, 14), ...arm("r", -62, 26, 20) };
const SKID = { ...LUNGE, chest: { fwd: -26 }, head: { fwd: 20 }, ...leg("l", 58, 72), ...leg("r", -34, 30, -20), ...BOTH(-30, 34, 36) };
const DASH = [[0, {}], [0.22, COIL, "soft", 0, -2], [0.36, LUNGE, "in", 2, 6], [0.58, LUNGE, "soft", 0.6, 10], [0.74, SKID, "out", 0, 9], [1, {}, "soft"]];

const RECOIL = { chest: { fwd: 24, ry: 12 }, head: { fwd: 26, ry: -16, rz: 12 }, ...arm("l", 34, 48, 52), ...arm("r", 16, 40, 40), ...leg("l", 8, 16, -10), ...leg("r", -30, 38, -16) };
const BUCKLE = { chest: { fwd: -18, ry: -6 }, head: { fwd: -16, rz: -6 }, ...leg("l", 34, 58), ...leg("r", 4, 46), ...arm("l", 24, 14, 62), ...arm("r", 30, 10, 70) };
const HURT = [[0, {}], [0.14, RECOIL, "out", 1.2, -4], [0.34, RECOIL, "soft", 0, -6], [0.56, BUCKLE, "soft", 0, -5], [1, {}, "soft"]];

// The cheer: a dip, a hop with the weapon (or fist) thrown up, and a proud stance.
function cheer(rig) {
  const s = rig.weapon?.s ?? "r", o = s === "l" ? "r" : "l";
  const dip = { chest: { fwd: -14 }, head: { fwd: -6 }, ...EVEN(30, 58, 0, 4), ...BOTH(18, 14, 70) };
  const sword = rig.weapon?.type === "sword", aloft = sword ? { [`hand_${s}`]: { fwd: -12 } } : {};
  const up = { chest: { fwd: 11 }, head: { fwd: 17 }, ...aloft, ...arm(s, 162, 22, 8), ...arm(o, 28, 36, 112), ...leg(s, 4, 10, -20, 6), ...leg(o, 34, 74, -24, 4) };
  const proud = { chest: { fwd: 7, ry: out(o, -8) }, head: { fwd: 9, ry: out(o, 10) }, ...aloft, ...arm(s, 146, 24, 16), ...arm(o, 4, 30, 96), ...EVEN(0, 4, 0, 8) };
  const breathe = { ...proud, chest: { fwd: 10, ry: out(o, -8), dy: 0.5 }, ...arm(s, 154, 26, 10) };
  return keys([[0, {}], [0.14, dip, "soft"], [0.26, up, "in", 8], [0.34, up, "out", 6], [0.44, dip, "in"], [0.56, proud, "out"], [0.7, breathe, "soft"], [0.84, proud, "soft"], [1, {}, "soft"]], !sword);
}

const bump = (from, to) => (t) => (t <= from || t >= to ? 0 : Math.sin(((t - from) / (to - from)) * (TURN / 2)));

export const ONCE = [
  { id: "jump", label: "Jump", seconds: 1.2, frames: 32, wind: () => 0.05, body: keys(JUMP) },
  { id: "strike", label: "Strike", seconds: 1.15, frames: 34, wind: (t) => 0.45 * bump(0.36, 0.75)(t), body: strike },
  { id: "dash", label: "Dash", seconds: 0.8, frames: 24, wind: bump(0.2, 0.9), body: keys(DASH, false) },
  { id: "hurt", label: "Hurt", seconds: 0.8, frames: 22, wind: (t) => -0.3 * bump(0.05, 0.5)(t), body: keys(HURT) },
  { id: "win", label: "Win", seconds: 2.0, frames: 40, wind: () => 0.04, body: (rig, t) => cheer(rig)(rig, t) },
];

// Behind the shield: drop into the knees, bring it across the body, take the blow and push back.
function guard(rig, t) {
  const s = rig.shield ?? "l", o = s === "l" ? "r" : "l", k = s === "l" ? 1 : -1;
  const up = { chest: { fwd: -14, ry: k * 14 }, head: { fwd: 6, ry: -k * 12 }, ...arm(s, 62, 2, 64, k * 52), ...arm(o, -14, 24, 60), ...leg(s, 34, 46, 0, 5), ...leg(o, -20, 36, -10, 5) };
  const hit = { ...up, chest: { fwd: -2, ry: k * 20 }, head: { fwd: 10, ry: -k * 14 }, ...arm(s, 50, 2, 86, k * 52), ...leg(s, 40, 66, 0, 6), ...leg(o, -26, 48, -14, 6) };
  const push = { ...up, chest: { fwd: -22, ry: k * 4 }, ...arm(s, 82, 2, 34, k * 48) };
  const made = keys([[0, {}], [0.18, up, "out"], [0.42, up, "soft"], [0.5, hit, "in", 0, -2.5], [0.62, push, "out", 0, 1], [0.76, up, "soft"], [1, {}, "soft"]], "block")(rig, t);
  // the face of the shield turns to the front while it is up
  const ready = Math.min(1, t / 0.18, Math.max(0, (1 - t) / 0.24)), share = 0.85 + 0.15 * ready;
  const held = carry(rig, { ...made });
  for (const bone of [`arm_${s}`, `fore_${s}`]) made[bone] = Object.fromEntries(["fwd", "ry", "rz"].map((key) => [key, (held[bone][key] || 0) * (1 - ready) + (made[bone]?.[key] || 0) * ready]));
  made[`hand_${s}`] = Object.fromEntries(Object.entries(upright(rig, made, s, k * 14 * ready)).map(([key, v]) => [key, v * share]));
  return made;
}

export const BLOCK = { id: "block", label: "Block", seconds: 1.3, frames: 34, wind: () => 0.04, body: guard };
