/** How far (squared) a point is from a box [x0, y0, z0, x1, y1, z1]; 0 inside. */
export function boxSquared(box, x, y, z) {
  const u = x < box[0] ? box[0] - x : x > box[3] ? x - box[3] : 0;
  const v = y < box[1] ? box[1] - y : y > box[4] ? y - box[4] : 0;
  const w = z < box[2] ? box[2] - z : z > box[5] ? z - box[5] : 0;
  return u * u + v * v + w * w;
}
