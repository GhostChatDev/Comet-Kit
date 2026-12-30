// "eyes" in a recipe, turned into what the engine builds: a socket cut into the head, lids that
// are the head's own skin (a shell round the ball, cut by a tilted plane for the mood), a dark
// lash line painted on their edge, and the two balls that both look at one point.

/** { recipe, balls }: the recipe with sockets, lids and lashes added, and what to draw as eyes. */
export function expandEyes(recipe) {
  if (!recipe.eyes?.length) return { recipe, balls: [] };
  const parts = [...recipe.parts], paint = [...(recipe.paint || [])], balls = [];
  const gaze = recipe.gaze || [0, recipe.eyes[0].at[1], 6];
  for (const eye of recipe.eyes) {
    const { id, mesh, at, r, mirror, bone, colour, open = 32, low = -62, tilt = 0, thick = 0.18, yaw = 0 } = eye;
    const lid = { at, r, open, low, tilt, thick, yaw };
    const common = { mesh, bone, mirror: !!mirror };
    if (bone === undefined) delete common.bone;
    parts.push({ id: `${id} socket`, shape: "ball", at, size: [r * 0.84, r * 0.84, r * 0.84], cut: true, blend: r * 0.04, colour, ...common });
    parts.push({ id: `${id} lid`, shape: "eyelid", ...lid, blend: r * 0.16, colour, ...common });
    if (eye.lash !== undefined) {
      paint.push({ mesh, colour: eye.lash, shape: "lash", ...lid, width: r * 0.065, soft: 0.003, mirror: !!mirror });
    }
    const style = { iris: eye.iris, pupil: eye.pupil, size: eye.size };
    for (const side of mirror ? [1, -1] : [1]) {
      const mirrored = side > 0 ? at : [-at[0], at[1], at[2]];
      balls.push({ at: mirrored, r, gaze, style, bone: bone === undefined ? undefined : { bone, mirrored: side < 0 } });
    }
  }
  return { recipe: { ...recipe, parts, paint }, balls };
}
