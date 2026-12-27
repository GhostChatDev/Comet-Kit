// Pure placement helpers: rotate about an axis+pivot, mirror in the grid, repeat copies.
export const AXES = { x: 0, y: 1, z: 2 };

export function axisVector(axis, degrees) {
  const v = [0, 0, 0];
  v[AXES[axis]] = degrees;
  return v;
}

// Forward order matches recipe_shapes.place: move -> repeat-turn -> mirror -> part-turn.
export function spinAbout(m, axis, pivot, degrees) {
  if (!degrees || degrees % 360 === 0) return m;
  const neg = pivot.map((p) => -p);
  return m.translate(neg).rotate(axisVector(axis, degrees)).translate(pivot);
}

export function mirrorInGrid(m, grid, flipX, flipY) {
  if (flipX) m = m.mirror([1, 0, 0]).translate([grid[0], 0, 0]);
  if (flipY) m = m.mirror([0, 1, 0]).translate([0, grid[1], 0]);
  return m;
}

// Yield { flipX, flipY, n } exactly like recipe_shapes._copies.
export function* copies(part) {
  const mirror = part.mirror || "";
  const count = part.repeat?.count || 1;
  for (const flipX of mirror.includes("x") ? [false, true] : [false]) {
    for (const flipY of mirror.includes("y") ? [false, true] : [false]) {
      for (let n = 0; n < count; n += 1) yield { flipX, flipY, n };
    }
  }
}

export function placeCopy(m, part, grid, { flipX, flipY, n }, degrees = 0) {
  const rep = part.repeat || {};
  const turn = part.turn || {};
  const move = (rep.step || [0, 0, 0]).map((s) => s * n);
  m = m.translate(move);
  m = spinAbout(m, rep.axis || "z", rep.pivot || [0, 0, 0], (rep.turn || 0) * n);
  m = mirrorInGrid(m, grid, flipX, flipY);
  m = spinAbout(m, turn.axis || "z", turn.pivot || [0, 0, 0], degrees);
  return m;
}
