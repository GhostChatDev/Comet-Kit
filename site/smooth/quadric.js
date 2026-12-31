// Error quadrics: for each vertex, the summed squared distance to the planes it came from.
// Ten numbers for a vertex: xx xy xz xw yy yz yw zz zw ww.
export function makeQuadrics(count) {
  const q = new Float64Array(count * 10);
  return {
    // Adds the plane n·p + d = 0 (n of length 1) with a weight to vertex v.
    addPlane(v, nx, ny, nz, d, w) {
      const o = v * 10;
      q[o] += w * nx * nx; q[o + 1] += w * nx * ny; q[o + 2] += w * nx * nz; q[o + 3] += w * nx * d;
      q[o + 4] += w * ny * ny; q[o + 5] += w * ny * nz; q[o + 6] += w * ny * d;
      q[o + 7] += w * nz * nz; q[o + 8] += w * nz * d; q[o + 9] += w * d * d;
    },
    merge(into, from) {
      for (let k = 0; k < 10; k++) q[into * 10 + k] += q[from * 10 + k];
    },
    error(a, b, x, y, z) {
      const i = a * 10, j = b * 10;
      return Math.max(0,
        x * x * (q[i] + q[j]) + y * y * (q[i + 4] + q[j + 4]) + z * z * (q[i + 7] + q[j + 7])
        + 2 * (x * y * (q[i + 1] + q[j + 1]) + x * z * (q[i + 2] + q[j + 2]) + y * z * (q[i + 5] + q[j + 5])
          + x * (q[i + 3] + q[j + 3]) + y * (q[i + 6] + q[j + 6]) + z * (q[i + 8] + q[j + 8]))
        + q[i + 9] + q[j + 9]);
    },
    // The point of least error for the two vertices together, into out. False if flat (no one point).
    best(a, b, out) {
      const i = a * 10, j = b * 10;
      const xx = q[i] + q[j], xy = q[i + 1] + q[j + 1], xz = q[i + 2] + q[j + 2];
      const yy = q[i + 4] + q[j + 4], yz = q[i + 5] + q[j + 5], zz = q[i + 7] + q[j + 7];
      const xw = q[i + 3] + q[j + 3], yw = q[i + 6] + q[j + 6], zw = q[i + 8] + q[j + 8];
      const c0 = yy * zz - yz * yz, c1 = xz * yz - xy * zz, c2 = xy * yz - xz * yy;
      const det = xx * c0 + xy * c1 + xz * c2, size = xx + yy + zz;
      if (!(Math.abs(det) > 1e-4 * size * size * size)) return false;
      out[0] = -(c0 * xw + c1 * yw + c2 * zw) / det;
      out[1] = -(c1 * xw + (xx * zz - xz * xz) * yw + (xy * xz - xx * yz) * zw) / det;
      out[2] = -(c2 * xw + (xy * xz - xx * yz) * yw + (xx * yy - xy * xy) * zw) / det;
      return true;
    },
  };
}
