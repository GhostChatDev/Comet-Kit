// Where the joints of the walking hero are in each of the 8 frames (voxels; +y is forward, z is up).
// Numbers from normal walking: stance about 60% of the step, knee bends up to about 60 degrees,
// the body is lowest when both feet touch and highest when one foot passes the other.

export const HIP_Z = 14, BOOT_TALL = 3, SHOULDER_Z = 24, BONE = 5.75;
/** Voxels the hero moves forward from frame i to frame i + 1, so a planted foot stays put. */
export const TRAVEL = [2, 1, 1, 2, 2, 1, 1, 2];

const STRIDE = [0, 2, 3, 2, 0, -2, -3, -2]; // left foot; the right foot is half a loop later
const LIFT = [2, 1, 0, 0, 0, 0, 0, 1];      // left foot off the ground while it swings forward
const BOB = [1, 1, 0, 1, 1, 1, 0, 1];
const wrap = (i) => ((i % 8) + 8) % 8;
const degrees = (rad) => (rad * 180) / Math.PI;

/** Hip, knee and ankle of one leg. The knee is solved from the foot, and only bends forward. */
function leg(footY, lift, bob, hipY = 0) {
  const hip = [hipY, HIP_Z + bob], ankle = [footY, BOOT_TALL + lift];
  const dy = ankle[0] - hip[0], dz = ankle[1] - hip[1], far = Math.hypot(dy, dz);
  const out = Math.sqrt(Math.max(0, BONE * BONE - (far / 2) ** 2));
  const knee = [dy / 2 + (-dz / far) * out, hip[1] + dz / 2 + (dy / far) * out];
  return { hip, knee, ankle, bend: 2 * degrees(Math.acos(Math.min(1, far / (2 * BONE)))) };
}

/** Shoulder, elbow and wrist. The hand lifts one frame after the arm is furthest forward. */
function arm(handY, before, bob, shoulderY = 0) {
  const raise = before >= 3 ? 1 : 0;
  const turn = shoulderY || 0;
  const shoulder = [turn, SHOULDER_Z + bob];
  const elbow = [turn + (handY < 0 ? Math.max(handY, -2) : Math.round(handY * 0.3)), 19 + bob]; // never bends backwards
  const wrist = [turn + handY || 0, 15 + bob + raise];
  const lean = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);
  return { shoulder, elbow, wrist, raise, bend: degrees(lean(elbow, wrist) - lean(shoulder, elbow)) };
}

/** Every joint of frame i. */
export function walkPose(i) {
  const k = wrap(i), half = wrap(i + 4), before = wrap(i - 1);
  const bob = BOB[k];
  // One full twist unit is 1 voxel. This makes STRIDE / 3 land on integer
  // voxel coordinates while still passing through zero between stride reversals.
  const twist = Math.round(STRIDE[k] / 3); // integer voxel turn, including a smooth zero crossing
  // Hips follow the forward leg and shoulders turn the other way; the head does not turn.
  return {
    bob, twist,
    left: { leg: leg(STRIDE[k], LIFT[k], bob, twist), arm: arm(-STRIDE[k], -STRIDE[before], bob, twist), lift: LIFT[k] },
    right: { leg: leg(STRIDE[half], LIFT[half], bob, twist === 0 ? 0 : -twist), arm: arm(-STRIDE[half], -STRIDE[wrap(before + 4)], bob, twist === 0 ? 0 : -twist), lift: LIFT[half] },
  };
}
