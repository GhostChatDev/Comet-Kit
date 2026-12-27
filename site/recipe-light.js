// The light strip beside a recipe strip: light.py in JavaScript, pixel for pixel
// (tests/same_answers.test.mjs). No DOM in here except makeLightCanvas at the end.
// Red and green say which way a voxel is open, blue how much sky it sees (0 = glows).

const SMOOTH = 2, WIDE_TOP = 1.3, OVERHANG = 4, MAX_GLOW_HEIGHT = 24;

// numpy rounds a half to the even number.
export const halfEven = (v) => {
  const r = Math.round(v);
  return Math.abs(v - Math.trunc(v)) === 0.5 && r % 2 !== 0 ? r - 1 : r;
};
// Python's round(v, 1): a tie that is exact in binary goes to the even digit.
const round1 = (v) => (Number.isInteger(v * 4) && !Number.isInteger(v * 2) ? halfEven(v * 10) / 10 : Number(v.toFixed(1)));

/** Which parts throw no shadow or glow, by their number in recipe.parts. */
export function partFlags(recipe) {
  const parts = recipe.parts || [];
  return {
    still: parts.map((p) => p.shadow ?? (p.turn?.steps ?? 1) === 1), // turning blades cast none
    glows: parts.map((p) => Boolean(p.glow)),
  };
}

function openSides(rgb, w, l, h) {
  const n = w * l * h;
  const has = (x, y, z) => x >= 0 && x < w && y >= 0 && y < l && rgb[(z * l + y) * w + x] !== 0;
  const side = new Float64Array(n * 2), planks = new Uint8Array(n);
  for (let z = 0, i = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1, i += 1) {
        if (!rgb[i]) continue;
        const east = !has(x + 1, y, z), west = !has(x - 1, y, z), south = !has(x, y + 1, z), north = !has(x, y - 1, z);
        side[2 * i] = east - west;
        side[2 * i + 1] = south - north;
        if (east && west && !(north || south)) planks[i] = 1;
        if (north && south && !(east || west)) planks[i] = 2;
      }
    }
  }
  const out = new Float64Array(n * 2);
  for (let z = 0, i = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1, i += 1) {
        if (planks[i]) { out[2 * i] = planks[i] === 1 ? 0.5 : 0; out[2 * i + 1] = planks[i] === 2 ? 0.5 : 0; continue; }
        let tx = 0, ty = 0;
        for (let dy = -SMOOTH; dy <= SMOOTH; dy += 1) {
          for (let dx = -SMOOTH; dx <= SMOOTH; dx += 1) {
            const u = x - dx, v = y - dy;
            if (u < 0 || v < 0 || u >= w || v >= l) continue;
            const j = (z * l + v) * w + u;
            // Only sides that look the same way count.
            if (side[2 * j] * side[2 * i] + side[2 * j + 1] * side[2 * i + 1] > 0) {
              const near = 1 / (1 + dy * dy + dx * dx);
              tx += near * side[2 * j];
              ty += near * side[2 * j + 1];
            }
          }
        }
        const length = Math.sqrt(tx * tx + ty * ty);
        if (length > 0) { out[2 * i] = tx / length; out[2 * i + 1] = ty / length; }
      }
    }
  }
  return out;
}

function sky(rgb, w, l, h) {
  const n = w * l * h;
  const has = (x, y, z) => x >= 0 && x < w && y >= 0 && y < l && z < h && rgb[(z * l + y) * w + x] !== 0;
  const value = new Float64Array(n);
  for (let z = 0, i = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1, i += 1) {
        if (!rgb[i] || has(x, y, z + 1)) continue;
        let flat = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) flat += has(x + dx, y + dy, z) && !has(x + dx, y + dy, z + 1) ? 1 : 0;
        }
        value[i] = Math.min((flat / 9) * WIDE_TOP, 1);
      }
    }
  }
  for (let reach = OVERHANG; reach >= 1; reach -= 1) {
    for (let z = 0; z + reach < h; z += 1) {
      for (let y = 0; y < l; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (!has(x, y, z) || !has(x, y, z + 1)) continue;
          const eave = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (
            x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < l && has(x + dx, y + dy, z + reach) && !has(x + dx, y + dy, z)));
          if (eave) value[(z * l + y) * w + x] = -(OVERHANG + 1 - reach) / OVERHANG;
        }
      }
    }
  }
  return value;
}

/**
 * The light picture of all frames: { rgba, width: (h + 1) * w, height: frames * l }.
 * `volumes` are voxelizeRecipe() results, `flags` comes from partFlags(recipe).
 */
export function lightStrip(volumes, flags) {
  const { w, l, h } = volumes[0];
  const width = (h + 1) * w;
  const rgba = new Uint8Array(width * l * volumes.length * 4);
  for (let p = 3; p < rgba.length; p += 4) rgba[p] = 255; // full alpha, so no viewer loses the colours
  volumes.forEach(({ rgb, owner }, f) => {
    const sides = openSides(rgb, w, l, h), seen = sky(rgb, w, l, h);
    for (let y = 0; y < l; y += 1) {
      const row = (f * l + y) * width;
      for (let x = 0; x < w; x += 1) {
        let foot = false;
        for (let z = 0; z < h; z += 1) {
          const i = (z * l + y) * w + x;
          if (!rgb[i]) continue;
          if (flags.still[owner[i]]) foot = true;
          const glow = flags.glows[owner[i]];
          const p = (row + z * w + x) * 4;
          const byte = (v) => halfEven(glow ? v : Math.max(v, 1));
          rgba[p] = byte(128 + 127 * sides[2 * i]);
          rgba[p + 1] = byte(128 + 127 * sides[2 * i + 1]);
          rgba[p + 2] = glow ? 0 : byte(128 + 127 * seen[i]);
        }
        if (foot) rgba.fill(255, (row + h * w + x) * 4, (row + h * w + x) * 4 + 3);
      }
    }
  });
  return { rgba, width, height: l * volumes.length };
}

/** Where light falls on the ground at night: at most one spot per side of the object. */
export function glowSpots({ rgb, owner, w, l, h }, flags) {
  const sides = openSides(rgb, w, l, h);
  const spots = [];
  for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const found = [];
    for (let z = 0, i = 0; z < h; z += 1) {
      for (let y = 0; y < l; y += 1) {
        for (let x = 0; x < w; x += 1, i += 1) {
          if (rgb[i] && flags.glows[owner[i]] && sides[2 * i + axis] * sign > 0.4) found.push([x, y, z, rgb[i]]);
        }
      }
    }
    if (!found.length || found[0][2] > MAX_GLOW_HEIGHT) continue;
    const mean = (pick) => found.reduce((sum, v) => sum + pick(v), 0) / found.length;
    const along = found.map((v) => v[axis ? 0 : 1]);
    const place = [mean((v) => v[0]) + 0.5 - w / 2, mean((v) => v[1]) + 0.5 - l / 2];
    place[axis] += 5 * sign;
    spots.push({ // x and y are never -0, as in light.py
      x: round1(place[0]) || 0, y: round1(place[1]) || 0, r: round1(9 + (Math.max(...along) - Math.min(...along)) / 2),
      colour: [16, 8, 0].map((shift) => Math.trunc(mean((v) => (v[3] >> shift) & 255))),
    });
  }
  return spots;
}

/** The light strip of one voxel volume as a canvas, for a page. */
export function makeLightCanvas(vox, recipe) {
  const { rgba, width, height } = lightStrip([vox], partFlags(recipe));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), width, height), 0, 0);
  return { canvas };
}
