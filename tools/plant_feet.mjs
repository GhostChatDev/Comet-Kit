// Puts the feet of our short legs where the feet of the borrowed move were, sized to our leg: a foot that
// stood still stands still, and the foot that carried the body carries it. Angles alone do not do that.
import { transformsOf } from "../site/rig.js";
import { anglesOf, matrixIn, times, turned } from "../site/turns.js";

const flip = (m) => [0, 1, 2].map((r) => m.map((row) => row[r]));
const named = ([fwd, ry, rz]) => ({ fwd, ry, rz });
const HOLD = 0.02; // what a degree away from the borrowed angle costs, in cells

/**
 * `world` = { leg, shin, boot } turns in the world of one borrowed leg; `goal` = [x, y, z] in cells: where the ankle is
 * beside and before the hip, and how far the lowest edge of the sole is below it. Gives the three joints' angles.
 */
export function plantedLeg(rig, s, world, goal) {
  const [leg, boot] = ["leg", "boot"].map((n) => rig.joints.find((j) => j.name === `${n}_${s}`).pivot);
  const knee = anglesOf(times(flip(world.leg), world.shin));
  const poseOf = ([swing, side, bend]) => {
    const upper = times(matrixIn([swing, 0, side]), world.leg), bent = matrixIn([Math.min(0, knee[0] + bend), knee[1], knee[2]]);
    return { [`leg_${s}`]: named(anglesOf(upper)), [`shin_${s}`]: named(anglesOf(bent)), [`boot_${s}`]: named(anglesOf(times(flip(times(upper, bent)), world.boot))) };
  };
  const missed = (v) => {
    const { m, t } = transformsOf(rig, poseOf(v))[`boot_${s}`], ankle = turned(m, boot).map((n, i) => n + t[i]);
    const low = Math.min(...rig.soles[s].map((p) => turned(m, p)[1] + t[1]));
    return [ankle[0] - boot[0] - goal[0], low - leg[1] - goal[1], ankle[2] - boot[2] - goal[2], ...v.map((n) => n * HOLD)];
  };
  // Damped least squares: three turns against three distances; what is out of reach is met as near as can be.
  let v = [0, 0, 0], miss = missed(v), damp = 0.01;
  const size = (r) => r.reduce((sum, n) => sum + n * n, 0);
  for (let round = 0; round < 30; round += 1) {
    const slope = v.map((_, k) => missed(v.map((n, i) => (i === k ? n + 0.5 : n))).map((n, r) => (n - miss[r]) / 0.5));
    const rows = slope.map((a, i) => [...slope.map((b, j) => a.reduce((sum, n, r) => sum + n * b[r], 0) + (i === j ? damp : 0)), -a.reduce((sum, n, r) => sum + n * miss[r], 0)]);
    for (let c = 0; c < 3; c += 1) for (let r = 0; r < 3; r += 1) if (r !== c) {
      const share = rows[r][c] / rows[c][c];
      rows[r] = rows[r].map((n, i) => n - share * rows[c][i]);
    }
    const next = v.map((n, i) => n + Math.max(-15, Math.min(15, rows[i][3] / rows[i][i]))), then = missed(next);
    if (size(then) < size(miss)) [v, miss, damp] = [next, then, damp / 3];
    else damp *= 8;
  }
  return poseOf(v);
}
