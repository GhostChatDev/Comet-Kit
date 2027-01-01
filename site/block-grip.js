// The block look's closed hands: a hand that holds something wraps round its handle.
import { shade } from "./block-hero.js";

const THICK = 5, LONG = 6; // a handle is a rod: at most so thick, at least so long
const HELD = /^(sword|staff|tool)$/;

/** The handle beside hand `palm`: a rod, upright or to the front, that passes at the height of the fingers; of several the thickest, then the nearest. */
function handleBeside(boxes, palm, out) {
  const [x, , z] = palm.at, [wide, , high] = palm.size, edge = out > 0 ? x + wide : x;
  const far = ({ at, size }) => (out > 0 ? at[0] - edge : edge - at[0] - size[0]);
  const rod = ({ size: [w, d, h] }) => w <= THICK && ((d <= THICK && h >= LONG) || (h <= THICK && d >= LONG && d <= 12));
  return boxes.filter((b) => HELD.test(b.name) && rod(b) && b.at[2] < z + high - 1 && b.at[2] + b.size[2] > z + 1 && far(b) >= -2 && far(b) <= 8)
    .sort((a, b) => b.size[0] * Math.min(b.size[1], b.size[2]) - a.size[0] * Math.min(a.size[1], a.size[2]) || far(a) - far(b))[0];
}

/** Closes each hand that has a handle beside it: a fist all round the handle, with the lines between its fingers. */
export function grip({ boxes, box }) {
  for (const [s, out] of [["l", -1], ["r", 1]]) {
    const palm = boxes.find((b) => b.name === `hand_${s}`), rod = palm && handleBeside(boxes, palm, out);
    if (!rod) continue;
    const [x, , z] = palm.at, [wide, , high] = palm.size, hex = palm.colour, upright = rod.size[2] >= LONG;
    const near = out > 0 ? x + wide - 3 : x + 3, far = out > 0 ? rod.at[0] + rod.size[0] + 2 : rod.at[0] - 2;
    const long = Math.min(Math.abs(far - near), rod.size[0] + 5), from = out > 0 ? far - long : far;
    const back = rod.at[1] - 2, deep = upright ? rod.size[1] + 3 : 6;
    if (Math.abs(far - near) > long) box(`hand_${s}`, [Math.min(near, far + 1), back + 1, z + 1], [Math.abs(far - near) - 1, deep - 2, high - 2], hex); // the wrist reaches out
    box(`hand_${s}`, [from, back, z], [long, deep, high], hex, 1);
    for (let up = 1; up < high - 1; up += 2) box(`hand_${s}`, [from, back, z + up], [long, deep, 1], shade(hex, 0.78), 1, ["+z", "-z"]); // between the fingers
  }
}
