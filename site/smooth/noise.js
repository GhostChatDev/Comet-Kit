// Numbers that look random and are the same each time: from whole places, between them
// (value noise), and as scattered points (cells).
export function random(x, y, z, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177) ^ Math.imul(seed | 0, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export function noise(x, y, z, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = ease(x - i), v = ease(y - j), w = ease(z - k);
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const a = c & 1, b = (c >> 1) & 1, d = c >> 2;
    sum += random(i + a, j + b, k + d, seed) * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
  }
  return sum * 2 - 1;
}

// Calls see(distance, number) for every point of the 27 cubes round (x, y, z). Taking the
// largest of something over all of them has no jumps, unlike asking only the nearest.
export function scatter(x, y, z, seed, see) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) {
    see(Math.hypot(a + random(a, b, c, seed) - x, b + random(a, b, c, seed + 1) - y, c + random(a, b, c, seed + 2) - z), random(a, b, c, seed + 3));
  }
}

// One point in each unit cube: the distances to the nearest two, and a number of the nearest.
export function cells(x, y, z, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let near = 9, next = 9, id = 0;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) {
    const d = Math.hypot(a + random(a, b, c, seed) - x, b + random(a, b, c, seed + 1) - y, c + random(a, b, c, seed + 2) - z);
    if (d < near) { next = near; near = d; id = random(a, b, c, seed + 3); } else if (d < next) next = d;
  }
  return { near, next, id };
}
