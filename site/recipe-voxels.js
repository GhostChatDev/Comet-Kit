// Pure JS recipe -> voxels -> sprite strip (same format as recipe_shapes.py + carve.py).
const AXES = { x: 0, y: 1, z: 2 };
const EDGE = 1e-6;
const WORDS = {
  red: "#b5402f", orange: "#d9822b", yellow: "#e8c547", green: "#5c8f3e", blue: "#3f6fa8",
  purple: "#7d5ba6", pink: "#d98ba0", brown: "#7a5230", white: "#ede6d6", grey: "#8b8f94",
  gray: "#8b8f94", black: "#26262b",
};

export function colourHex(colour, palette = {}) {
  const raw = palette[colour] || colour || "#cccccc";
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : (WORDS[raw] || "#cccccc");
}

function inside(part, lx, ly, lz) {
  const s = part.size;
  const local = [lx, ly, lz];
  if (![0, 1, 2].every((i) => local[i] > -EDGE && local[i] < s[i] + EDGE)) return false;
  const fm = [0, 1, 2].map((i) => Math.abs(local[i] - s[i] / 2) / (s[i] / 2));
  const shape = part.shape;
  if (shape === "sphere") return fm[0] ** 2 + fm[1] ** 2 + fm[2] ** 2 <= 1 + EDGE;
  if (shape === "lattice") {
    const cell = local.map((v) => Math.floor(v + EDGE));
    const thin = s.indexOf(Math.min(...s));
    return [0, 1, 2].filter((i) => i !== thin).some((i) => cell[i] % 3 === 0 || cell[i] === s[i] - 1);
  }
  const gable = shape === "gable";
  const alongIdx = gable ? 2 : AXES[part.along || "z"];
  const acrossIdx = gable ? 1 - AXES[part.along || "y"] : null;
  const top = part.top ?? (shape === "cone" || gable ? 0 : 1);
  const steps = Math.max(s[alongIdx] - (top > 0 ? 1 : 0), 1);
  let wide = 1 - (1 - top) * Math.min(Math.floor(local[alongIdx] + EDGE) / steps, 1);
  if (gable) return fm[acrossIdx] <= wide + EDGE;
  const [a, b] = [0, 1, 2].filter((i) => i !== alongIdx);
  wide = Math.max(wide, Math.min(1, 1.42 / Math.min(s[a], s[b])));
  if (shape === "box") {
    const taperOk = Math.max(fm[a], fm[b]) <= wide + EDGE;
    if (!taperOk) return false;
    if (part.round > 0) {
      const r = Math.min(part.round, Math.min(...s) / 2);
      const q = [0, 1, 2].map((i) => Math.abs(local[i] - s[i] / 2) - (s[i] / 2 - r));
      const sdf = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - r;
      return sdf <= EDGE;
    }
    return true;
  }
  return fm[a] ** 2 + fm[b] ** 2 <= wide ** 2 + EDGE;
}

function spin(p, axis, pivot, deg) {
  if (deg % 360 === 0) return p;
  const [a, b] = [0, 1, 2].filter((i) => i !== AXES[axis || "z"]);
  const t = (deg * Math.PI) / 180, out = p.slice();
  const da = p[a] - (pivot[a] || 0), db = p[b] - (pivot[b] || 0);
  out[a] = (pivot[a] || 0) + da * Math.cos(t) - db * Math.sin(t);
  out[b] = (pivot[b] || 0) + da * Math.sin(t) + db * Math.cos(t);
  return out;
}

function speckle(x, y, z, seed) {
  let h = Math.imul(x + 1024, 73856093) ^ Math.imul(y + 1024, 19349663) ^ Math.imul(z + 1024, 83492791) ^ Math.imul(seed || 0, 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return [-1, 0, 0, 1][(h ^ (h >>> 13)) & 3] || 0;
}

// Python rounds a half to the even number; Math.round rounds it up. Colours must match exactly.
const roundHalfEven = (v) => {
  const r = Math.round(v);
  return Math.abs(v - Math.trunc(v)) === 0.5 && r % 2 !== 0 ? r - 1 : r;
};

/**
 * Build the voxel colours of one frame: { rgb: Int32Array (h*l*w), w, l, h, sticksOut } (0 = empty).
 * `state` picks a named state (default: the first), `angles` gives turning parts their angle by
 * part number (default: each part's "from"). `sticksOut` lists the parts that leave the grid.
 */
export function voxelizeRecipe(recipe, { state = recipe.states?.length ? recipe.states[0] : null, angles = {} } = {}) {
  const [w, l, h] = recipe.size;
  const rgb = new Int32Array(h * l * w);
  const sticksOut = new Set();
  const owner = new Int16Array(h * l * w).fill(-1); // which part each voxel belongs to
  for (const [number, part] of (recipe.parts || []).entries()) {
    if (state !== null && !(part.in || [state]).includes(state)) continue;
    const [atX, atY, atZ] = part.at, [sx, sy, sz] = part.size;
    const rep = part.repeat || {}, turn = part.turn || {}, mirror = part.mirror || "";
    const hex = colourHex(part.colour, recipe.palette).slice(1);
    const baseCol = parseInt(hex, 16) || 1;
    const corners = [];
    for (const dx of [0, sx]) for (const dy of [0, sy]) for (const dz of [0, sz]) corners.push([atX + dx, atY + dy, atZ + dz]);
    for (const flipX of mirror.includes("x") ? [false, true] : [false]) {
      for (const flipY of mirror.includes("y") ? [false, true] : [false]) {
        for (let n = 0; n < (rep.count || 1); n += 1) {
          const move = (rep.step || [0, 0, 0]).map((v) => v * n);
          const around = (rep.turn || 0) * n, deg = angles[number] ?? turn.from ?? 0;
          const flip = (p) => [flipX ? w - p[0] : p[0], flipY ? l - p[1] : p[1], p[2]];
          const xf = (p) => flip(spin(spin(p, rep.axis || "z", rep.pivot || [0, 0, 0], around), turn.axis || "z", turn.pivot || [0, 0, 0], deg));
          const pts = corners.map((c) => xf(c.map((v, i) => v + move[i])));
          // One voxel around the grid is looked at too, to see what sticks out.
          const low = [0, 1, 2].map((i) => Math.max(-1, Math.floor(Math.min(...pts.map((p) => p[i])) + EDGE)));
          const high = [0, 1, 2].map((i) => Math.min([w, l, h][i] + 1, Math.ceil(Math.max(...pts.map((p) => p[i])) - EDGE)));
          if (!part.cut && [0, 1, 2].some((i) => high[i] <= low[i])) sticksOut.add(number); // wholly outside
          for (let z = low[2]; z < high[2]; z += 1) {
            for (let y = low[1]; y < high[1]; y += 1) {
              for (let x = low[0]; x < high[0]; x += 1) {
                let p = flip([x + 0.5, y + 0.5, z + 0.5]);
                p = spin(p, turn.axis || "z", turn.pivot || [0, 0, 0], -deg);
                p = spin(p, rep.axis || "z", rep.pivot || [0, 0, 0], -around);
                const loc = [p[0] - move[0] - atX, p[1] - move[1] - atY, p[2] - move[2] - atZ];
                if (!inside(part, ...loc)) continue;
                if (x < 0 || y < 0 || z < 0 || x >= w || y >= l || z >= h) {
                  if (!part.cut) sticksOut.add(number);
                  continue;
                }
                const idx = z * l * w + y * w + x;
                if (part.cut) { rgb[idx] = 0; owner[idx] = -1; continue; } // a cut takes its own shape, not its box
                let col = baseCol;
                if (part.noise) {
                  const sp = speckle(Math.floor(loc[0] + EDGE) + move[0], Math.floor(loc[1] + EDGE) + move[1], Math.floor(loc[2] + EDGE) + move[2], part.seed || 0);
                  const k = 1 + part.noise * sp;
                  const ch = [16, 8, 0].map((s) => Math.min(255, Math.max(0, roundHalfEven(((baseCol >> s) & 255) * k))));
                  col = (ch[0] << 16) | (ch[1] << 8) | ch[2];
                }
                rgb[idx] = Math.max(col, 1);
                owner[idx] = number;
              }
            }
          }
        }
      }
    }
  }
  return { rgb, owner, w, l, h, sticksOut: [...sticksOut].sort((a, b) => a - b) };
}

/** Pack voxels into a kit strip canvas (count h slices of w x l, squash 0.62, spacing 0.86). */
export function makeStripCanvas(vox) {
  const { rgb, w, l, h } = vox;
  const canvas = document.createElement("canvas");
  canvas.width = h * w;
  canvas.height = l;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(canvas.width, l);
  for (let z = 0; z < h; z += 1) {
    for (let y = 0; y < l; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const v = rgb[z * l * w + y * w + x];
        const px = (y * canvas.width + z * w + x) * 4;
        if (!v) continue;
        img.data[px] = (v >> 16) & 255;
        img.data[px + 1] = (v >> 8) & 255;
        img.data[px + 2] = v & 255;
        img.data[px + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, meta: { count: h, slice_w: w, slice_h: l, squash: 0.62, spacing: 0.86, frames: 1 } };
}
