// Keeps a pose clean: no hand or held thing in the head or the trunk, nothing through the floor.
// The numbers that made the pose are nudged until it is so.
import { poseOf } from "./pose.js";
import { place, carried } from "./skeleton.js";
import { depth } from "./body.js";

const { min, max } = Math;

/** The sample points that ride on these bones, or on bones under them. */
function riding(body, names) {
  const set = new Set(names);
  return body.some.filter((s) => set.has(s.bone));
}

function groupsOf(body) {
  if (body.groups) return body.groups;
  const rest = place(body.made.bones);
  const groups = [];
  const add = (points, fix, inside) => {
    if (!points.length) return;
    const floor = min(0, ...points.map((s) => s.p[1])) - 0.004;
    const was = points.map((s) => (inside ? max(depth(body.head, rest.get("head"), s.p), depth(body.trunk, rest.get("chest"), s.p)) : 0));
    groups.push({ points, fix, inside, floor, was });
  };
  for (const arm of body.arms) {
    const k = `a${arm.S}`, parts = [...new Set([arm.lower, arm.hand])].filter((n) => n !== "head");
    add(riding(body, parts), (c, deep, low) => {
      if (deep) c[`${k}o`] = (c[`${k}o`] ?? 0) + 7;
      if (low) { c[`${k}w`] = (c[`${k}w`] ?? 0) + 12; c[`${k}o`] = (c[`${k}o`] ?? 0) + 4; c[k] = (c[k] ?? 0) * 0.93 + 3; }
    }, true);
  }
  add(riding(body, body.tail), (c, deep, low) => { if (low) c.tail = (c.tail ?? 0) + 8; }, false);
  add(riding(body, body.wings.flatMap((w) => w.bones)), (c, deep, low) => { if (low) c.wing = (c.wing ?? 0) + 8; }, false);
  add(riding(body, body.capes), (c, deep, low) => { if (low) c.cape = (c.cape ?? 0) + 10; }, false);
  body.groups = groups;
  return groups;
}

/** The lowest a point of the whole character is in a pose. */
export function lowest(body, pose) {
  const placed = place(body.made.bones, pose);
  let low = 9;
  for (const s of body.some) low = min(low, carried(placed.get(s.bone), s.p)[1]);
  return low;
}

/** The pose of the numbers `c`, kept clean. `lie`: the lowest point is laid on the floor. */
export function cleanPose(body, c, { lie = false } = {}) {
  const numbers = { ...c };
  let pose = poseOf(body, numbers);
  for (let round = 0; round < 14; round += 1) {
    const placed = place(body.made.bones, pose);
    let wrong = false;
    for (const g of groupsOf(body)) {
      let deep = false, low = false;
      g.points.forEach((s, i) => {
        const q = carried(placed.get(s.bone), s.p);
        if (!lie && q[1] < g.floor) low = true;
        if (g.inside && max(depth(body.head, placed.get("head"), q), depth(body.trunk, placed.get("chest"), q)) > g.was[i] + 0.12) deep = true;
      });
      if (deep || low) { g.fix(numbers, deep, low); wrong = true; }
    }
    if (!wrong) break;
    pose = poseOf(body, numbers);
  }
  // The last word: whatever is still under the floor lifts the whole body.
  const low = lowest(body, pose);
  if (lie || low < -0.012) pose.shift.hips = [pose.shift.hips[0], pose.shift.hips[1] - low - (lie ? 0 : 0.004), pose.shift.hips[2]];
  return pose;
}
