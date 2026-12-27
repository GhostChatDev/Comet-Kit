// Light strip beside a recipe sprite strip (same idea as light.py: open sides + sky above).
// Layout expected by site/lit-pixels.js: row y, column z*w + x for (x, y, z), plus a footprint band at x = n*w.

const SMOOTH = 2, WIDE_TOP = 1.3, OVERHANG = 4;

function shifted(fn, w, l, h, dx, dy) {
  const out = new Float32Array(w * l * h);
  for (let z = 0; z < h; z += 1) {
    for (let y = Math.max(0, -dy); y < l - Math.max(0, dy); y += 1) {
      for (let x = Math.max(0, -dx); x < w - Math.max(0, dx); x += 1) {
        out[(z * l + y + dy) * w + (x + dx)] = fn((z * l + y) * w + x);
      }
    }
  }
  return out;
}

/** Build { light: HTMLCanvasElement } for a voxel volume { rgb: Int32Array, w, l, h }. */
export function makeLightCanvas(vox) {
  const { rgb, w, l, h } = vox;
  const n = w * l * h;
  const occ = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) occ[i] = rgb[i] ? 1 : 0;
  const at = (x, y, z) => (x >= 0 && x < w && y >= 0 && y < l && z >= 0 && z < h ? occ[(z * l + y) * w + x] : 0);

  const east = new Float32Array(n), west = new Float32Array(n);
  const south = new Float32Array(n), north = new Float32Array(n);
  const sideX = new Float32Array(n), sideY = new Float32Array(n);
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (z * l + y) * w + x;
        if (!occ[i]) continue;
        east[i] = occ[i] && !at(x - 1, y, z) ? 1 : 0;
        west[i] = occ[i] && !at(x + 1, y, z) ? 1 : 0;
        south[i] = occ[i] && !at(x, y - 1, z) ? 1 : 0;
        north[i] = occ[i] && !at(x, y + 1, z) ? 1 : 0;
        sideX[i] = east[i] - west[i];
        sideY[i] = south[i] - north[i];
      }
    }
  }

  const totalX = new Float32Array(n), totalY = new Float32Array(n);
  for (let dy = -SMOOTH; dy <= SMOOTH; dy += 1) {
    for (let dx = -SMOOTH; dx <= SMOOTH; dx += 1) {
      const near = 1 / (1 + dy * dy + dx * dx);
      const mx = shifted((i) => sideX[i], w, l, h, dx, dy);
      const my = shifted((i) => sideY[i], w, l, h, dx, dy);
      for (let i = 0; i < n; i += 1) {
        if (mx[i] * sideX[i] + my[i] * sideY[i] > 0) { totalX[i] += near * mx[i]; totalY[i] += near * my[i]; }
      }
    }
  }

  const sky = new Float32Array(n), tops = new Float32Array(n);
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (z * l + y) * w + x;
        if (occ[i] && !at(x, y, z + 1)) tops[i] = 1;
      }
    }
  }
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (z * l + y) * w + x;
        if (!tops[i]) continue;
        let sum = 0;
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          sum += (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < l) ? tops[i + dy * w + dx] : 0;
        }
        sky[i] = Math.min((sum / 9) * WIDE_TOP, 1);
      }
    }
  }
  for (let reach = OVERHANG; reach >= 1; reach -= 1) {
    for (let z = 0; z + reach < h; z += 1) {
      for (let y = 0; y < l; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const i = (z * l + y) * w + x;
          if (!occ[i] || !at(x, y, z + 1) || sky[i] < 0) continue;
          let eave = false;
          for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (at(x + ex, y + ey, z + reach) && !at(x + ex, y + ey, z)) { eave = true; break; }
          }
          if (eave) sky[i] = -(OVERHANG + 1 - reach) / OVERHANG;
        }
      }
    }
  }

  const wide = h * w;
  const canvas = document.createElement("canvas");
  canvas.width = (h + 1) * w;
  canvas.height = l;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(canvas.width, l);
  for (let y = 0; y < l; y += 1) {
    for (let x = 0; x < w; x += 1) {
      for (let z = 0; z < h; z += 1) {
        const i = (z * l + y) * w + x;
        if (!occ[i]) continue;
        const tx = totalX[i], ty = totalY[i], len = Math.hypot(tx, ty);
        let nx = len > 0 ? tx / len : 0, ny = len > 0 ? ty / len : 0;
        if (east[i] && west[i] && !north[i] && !south[i]) { nx = 0.5; ny = 0; }
        else if (north[i] && south[i] && !east[i] && !west[i]) { nx = 0; ny = 0.5; }
        const col = (y * (h + 1) * w + z * w + x) * 4;
        const r = Math.round(128 + 127 * nx), g = Math.round(128 + 127 * ny);
        const b = Math.round(128 + 127 * sky[i]);
        img.data[col] = Math.max(1, Math.min(255, r));
        img.data[col + 1] = Math.max(1, Math.min(255, g));
        img.data[col + 2] = Math.max(1, Math.min(255, b));
        img.data[col + 3] = 255;
      }
      // Footprint band (alpha 255, red 255 where standing voxel) for ground shadow.
      let foot = false;
      for (let z = 0; z < h; z += 1) if (at(x, y, z)) { foot = true; break; }
      const fp = (y * (h + 1) * w + wide + x) * 4;
      img.data[fp] = img.data[fp + 1] = img.data[fp + 2] = foot ? 255 : 0;
      img.data[fp + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas };
}
