// A block recipe as small cubes. Pure: boxes in, cells, faces and merged boxes out.

/** [{ x, y, z, name, colour }]: whole cells, one for each place; a later box wins it. */
export function cellsOf(recipe) {
  const cells = new Map();
  for (const { name, colour, at, size, round = 0, flat = [] } of recipe.parts) {
    const r = Math.min(round, Math.min(...size) / 2);
    const lo = [0, 1, 2].map((i) => at[i] + (flat.includes(`-${"xyz"[i]}`) ? 0 : r));
    const hi = [0, 1, 2].map((i) => at[i] + size[i] - (flat.includes(`+${"xyz"[i]}`) ? 0 : r));
    for (let x = at[0]; x < at[0] + size[0]; x += 1) {
      for (let y = at[1]; y < at[1] + size[1]; y += 1) {
        for (let z = at[2]; z < at[2] + size[2]; z += 1) {
          const far = [x, y, z].map((v, i) => Math.max(lo[i] - (v + 0.5), v + 0.5 - hi[i], 0));
          if (!r || Math.hypot(...far) <= r) cells.set(`${x},${y},${z}`, { x, y, z, name, colour });
        }
      }
    }
  }
  return [...cells.values()];
}

/** A small step of light or dark for the cube at this place: the same every time. */
export function shadeAt(x, y, z) {
  const hash = Math.imul((x * 73856093) ^ (y * 19349663) ^ (z * 83492791), 2654435761) >>> 0;
  return [0.93, 0.97, 1, 1, 1.04][hash % 5];
}

// Each side of a cube: where its neighbour is, and its four corners going round, seen from outside.
const SIDES = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
  [[-1, 0, 0], [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]]],
  [[0, 1, 0], [[1, 1, 0], [0, 1, 0], [0, 1, 1], [1, 1, 1]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]]],
];
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * The outside faces of these cells for the page (x, up, front), with a colour at each corner.
 * A face against another of the same cells is never seen, so it is left out.
 */
export function facesOf(cells) {
  const filled = new Set(cells.map((c) => `${c.x},${c.y},${c.z}`));
  const position = [], normal = [], color = [], base = []; // base: the colour before the cube's shade, for game files
  for (const { x, y, z, colour } of cells) {
    const light = shadeAt(x, y, z);
    const own = [1, 3, 5].map((i) => linear(parseInt(colour.slice(i, i + 2), 16) / 255));
    const rgb = [1, 3, 5].map((i) => Math.min(1, linear((parseInt(colour.slice(i, i + 2), 16) / 255) * light)));
    for (const [[dx, dy, dz], corners] of SIDES) {
      if (filled.has(`${x + dx},${y + dy},${z + dz}`)) continue;
      // Swapping y and z turns the winding over, so the corners are taken the other way round.
      for (const i of [0, 2, 1, 0, 3, 2]) {
        const [cx, cy, cz] = corners[i];
        position.push(x + cx, z + cz, y + cy);
        normal.push(dx, dz, dy);
        color.push(...rgb);
        base.push(...own);
      }
    }
  }
  return { position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), base: new Float32Array(base) };
}

/** The same cells as few big boxes { at, size }: rows, joined into slabs, joined upward. */
export function boxesOf(cells) {
  let boxes = cells.map((c) => ({ at: [c.x, c.y, c.z], size: [1, 1, 1] }));
  for (const axis of [0, 1, 2]) {
    const [a, b] = [0, 1, 2].filter((i) => i !== axis);
    const key = (box) => `${box.at[a]},${box.size[a]},${box.at[b]},${box.size[b]}`;
    const rows = new Map();
    for (const box of boxes) rows.set(key(box), [...(rows.get(key(box)) || []), box]);
    boxes = [...rows.values()].flatMap((row) => row.sort((p, q) => p.at[axis] - q.at[axis]).reduce((out, box) => {
      const last = out.at(-1);
      if (last && last.at[axis] + last.size[axis] === box.at[axis]) last.size[axis] += box.size[axis];
      else out.push(box);
      return out;
    }, []));
  }
  return boxes;
}
