// What a face adds to the form, and it is only soft dents: a shallow socket round each eye and a
// shallow hollow under each drawn mouth. Nothing is cut through: an eye ball is its own solid that
// passes through the skin, and where the two cross, the line is clean.
import { lidFrame, sidesOf } from "./lid.js";
import { mouthDents } from "./mouth.js";

const { max, min, hypot } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The soft shade a lid throws on its ball, by the direction from the ball's middle. */
function shadowOf(eye, side, at, gaze) {
  const forward = unit(gaze.map((v, i) => v - at[i]));
  const right = unit(cross([0, 1, 0], forward)), up = cross(forward, right);
  const { margin } = lidFrame(eye, side);
  return (x, y, z) => {
    const p = at.map((c, i) => c + (right[i] * x + up[i] * y + forward[i] * z) * eye.r);
    return smooth(-0.42, 0.04, margin(...p));
  };
}

/** { recipe, balls }: the recipe with its soft dents added, and what to draw as eyes. */
export function expandFace(recipe) {
  if (!recipe.eyes?.length && !recipe.mouths?.length) return { recipe, balls: [] };
  const parts = [...recipe.parts], balls = [];
  const gaze = recipe.gaze || [0, recipe.eyes?.[0].at[1] ?? 0, 6];
  for (const eye of recipe.eyes || []) {
    const { id, mesh, at, r, mirror, bone } = eye;
    const socket = { id: `${id} socket`, mesh, shape: "ball", at, size: [r * 0.8, r * 0.8, r * 0.8], cut: true, blend: r * 0.7, mirror: !!mirror };
    if (bone !== undefined) socket.bone = bone;
    parts.push(socket);
  }
  for (const { eye, side, at } of sidesOf(recipe)) {
    const style = { iris: eye.iris, pupil: eye.pupil, size: eye.size ?? 0.84, shadow: shadowOf(eye, side, at, gaze) };
    balls.push({ at, r: eye.r, gaze, style, bone: eye.bone === undefined ? undefined : { bone: eye.bone, mirrored: at[0] < 0 } });
  }
  parts.push(...mouthDents(recipe));
  return { recipe: { ...recipe, parts }, balls };
}
