// Tails. Each starts inside the back of the hips it is given and never goes under the floor.
import { frame, unit, plus } from "./builder.js";
import { spikes } from "./spikes.js";

const { max } = Math;

/** The line of a tail moved to `root`; `long` stretches it, and no ball goes under the floor. */
function laid(root, k, from, points, r, long) {
  const f = frame(root, k, from);
  return points.map((p, i) => {
    const q = f(from[0] + (p[0] - from[0]) * long, p[1], from[2] + (p[2] - from[2]) * long);
    return [q[0], max(q[1], r[i] * k + 0.012), q[2]];
  });
}

function segment(b, f, id, points, r, bone, blend, colour = "skin") {
  return b.curve(id, points, f(r), colour, { bone, blend });
}

/** A heavy lizard tail with a fin like an arrow head at its end. */
function heavy(b, root, k, long, { fin = true, ridge = false } = {}) {
  const src = [0, 0.5, -0.3], f = (v) => v.map((c) => c * k);
  const parts = [
    [[[0, 0.5, -0.3], [0.03, 0.4, -0.47], [0.1, 0.28, -0.68], [0.217, 0.223, -0.846], [0.36, 0.2, -0.98]], [0.3, 0.25, 0.2, 0.173, 0.145]],
    [[[0.36, 0.2, -0.98], [0.511, 0.213, -1.064], [0.66, 0.26, -1.1], [0.794, 0.35, -1.078]], [0.145, 0.128, 0.11, 0.098]],
    [[[0.794, 0.35, -1.078], [0.94, 0.375, -1.076], [1.07, 0.425, -1.045]], [0.098, 0.078, 0.056]],
  ].map(([points, r]) => [laid(root, k, src, points, r, long), r]);
  parts.forEach(([points, r], i) => {
    b.bone(`tail${i + 1}`, i ? `tail${i}` : "hips", points[0]);
    segment(b, f, "tail", points, r, `tail${i + 1}`, [0.18, 0.03, 0.02][i] * k);
  });
  const end = parts[2][0].at(-1);
  if (fin) {
    b.mesh("fin", { swept: true });
    const tip = frame(end, k, [1.07, 0.425, -1.045]);
    b.curve("tail fin", tip.all([[0.99, 0.385, -1.065], [1.1, 0.44, -1.04], [1.2, 0.52, -1.015], [1.32, 0.63, -0.985], [1.44, 0.75, -0.95]]),
      f([0.052, 0.17, 0.125, 0.055, 0.004]), "accent", { mesh: "fin", flat: 0.5, bone: "tail3" });
  }
  if (ridge) spikes(b, parts[0][0].slice(2, 4).map((p) => ({ middle: p, dir: [0, 1, -0.3], size: 0.7 * k, bone: "tail1" })));
  return end;
}

/** The hand made cat's tail: out, round and up. */
function thin(b, root, k, long, { r = 1, ring = false } = {}) {
  const src = [0, 0.52, -0.24], f = (v) => v.map((c) => c * k * r);
  const lines = [
    [[[0, 0.52, -0.24], [0.12, 0.42, -0.46], [0.34, 0.38, -0.6], [0.6, 0.42, -0.64]], [0.11, 0.085, 0.075, 0.07]],
    [[[0.6, 0.42, -0.64], [0.8, 0.53, -0.6], [0.9, 0.7, -0.54], [0.89, 0.86, -0.49]], [0.07, 0.066, 0.063, 0.062]],
    [[[0.89, 0.86, -0.49], [0.87, 0.98, -0.46], [0.91, 1.08, -0.44], [0.99, 1.12, -0.43]], [0.062, 0.064, 0.062, 0.05]],
  ].map(([points, radii]) => [laid(root, k, src, points, radii, long), radii]);
  lines.forEach(([points, radii], i) => {
    b.bone(`tail${i + 1}`, i ? `tail${i}` : "hips", points[0]);
    segment(b, f, "tail", points, radii, `tail${i + 1}`, [0.09, 0.02, 0.02][i] * k);
  });
  const end = lines[2][0].at(-1);
  b.dot("belly", end, 0.13 * k, { soft: 0.01 });
  if (ring) for (const p of [lines[0][0][3], lines[1][0][1], lines[1][0][2]]) b.dot("stripe", p, [0.1 * k, 0.04 * k, 0.1 * k], { soft: 0.006 });
  return end;
}

/** A big brush with a pale tip. */
function brush(b, root, k, long) {
  const src = [0, 0.5, -0.25], f = (v) => v.map((c) => c * k);
  // Two long pieces: each extra one is asked for every point of the skin.
  const radii = [[0.1, 0.18, 0.245, 0.25], [0.25, 0.19, 0.11, 0.035]];
  const lines = [[[0, 0.5, -0.25], [0.18, 0.4, -0.5], [0.46, 0.38, -0.66], [0.73, 0.53, -0.68]], [[0.73, 0.53, -0.68], [0.88, 0.8, -0.62], [0.92, 1, -0.57], [0.98, 1.2, -0.52]]]
    .map((points, i) => laid(root, k, src, points, radii[i], long));
  lines.forEach((points, i) => {
    b.bone(`tail${i + 1}`, i ? `tail${i}` : "hips", points[0]);
    segment(b, f, "tail", points, radii[i], `tail${i + 1}`, 0.06 * k);
  });
  const end = lines[1].at(-1);
  b.dot("white", end, [0.3 * k, 0.34 * k, 0.3 * k], { soft: 0.02 });
  return end;
}

/** A round puff, or a short stub. */
function puff(b, root, k, long, colour, r) {
  b.bone("tail1", "hips", root);
  const at = plus(root, unit([0, 0.25, -1]), r * k * 0.55 * long);
  b.ball("tail", at, r * k * Math.sqrt(long), colour, { bone: "tail1", blend: 0.03 * k });
  return at;
}

/** kind: heavy, spiked, cat, dog, brush, puff or stub. `length` is "long", "short" or nothing. */
export function tail(b, kind, root, k, length) {
  const long = length === "long" ? 1.28 : length === "short" ? 0.62 : 1;
  if (kind === "heavy") return heavy(b, root, k, long);
  if (kind === "spiked") return heavy(b, root, k, long, { fin: false, ridge: true });
  if (kind === "cat") return thin(b, root, k, long, { ring: true });
  if (kind === "dog") return thin(b, root, k, long * 0.62, { r: 1.25 });
  if (kind === "brush") return brush(b, root, k, long);
  if (kind === "puff") return puff(b, root, k, long, "belly", 0.19);
  return puff(b, root, k, long, "skin", 0.14);
}
