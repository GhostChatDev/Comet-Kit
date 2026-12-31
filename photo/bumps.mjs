// Sculpts bumps and hollows from the shade in the picture. Where a dot is brighter than ours, the surface there should
// look more to the lamp. All those wishes together give the best heights of soft round lumps, by least squares.
import { LINEAR, solve } from "./find.mjs";

const NEAR = 0.02; // one unit too far away counts as much as a slope that is wrong by about an eighth

/** The height of a part's bumps at (x, v) and its slope there: [height, across, up]. A bump is [x, v, radius, height]. */
export function bumpAt(bumps, x, v) {
  let h = 0, a = 0, b = 0;
  for (const [bx, bv, r, high] of bumps) {
    const p = (x - bx) / r, q = (v - bv) / r, d = p * p + q * q;
    if (d >= 1) continue;
    const e = (1 - d) ** 2 * high, g = (-4 * (1 - d) * high) / r;
    h += e; a += g * p; b += g * q;
  }
  return [h, a, b];
}

/**
 * Better bumps for the first part (a puff) from one look at the picture. `got` = what measure() gave, `gap` = the
 * distance between lumps and `stiff` = how much a lump has to be worth. Returns the whole new list.
 */
export function sculpt(study, recipe, got, { gap, stiff, smooth = 0, share = 1, depth = null }) {
  const { picture, thing, frame } = study, { seen, light, paints } = got, { w, nrm, zone } = seen, { d, strength: f, power, over } = light.lamp;
  const part = recipe.parts[0], half = [d[0], d[1], d[2] + 1], hl = Math.hypot(...half), old = part.bumps || [];
  const spots = [], radius = gap * 1.55, left = -study.axis.ax * frame.unit, across = Math.ceil((w * frame.unit) / gap) + 1;
  const slot = new Map(), lumps = [];
  // How bright a dot is for slopes (a, b) of the surface toward the camera.
  const shine = (i, s, a, b, shade) => {
    const l = Math.hypot(a, b, 1), n = [-a / l, -b / l, 1 / l], sun = Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]);
    return s * over * (Math.max(0.02, f[0] + f[1] * n[1] + f[4] * (seen.open[i] - 1)) + f[2] * shade * sun) + f[3] * shade * Math.max(0, (n[0] * half[0] + n[1] * half[1] + n[2] * half[2]) / hl) ** power;
  };
  const stride = Math.max(1, Math.round(Math.sqrt(thing.area / 9000)));
  for (let i = 0; i < seen.net.length; i += 1) {
    const x0 = i % w, y0 = Math.floor(i / w);
    if (x0 % stride || y0 % stride || seen.net[i] !== 0 || !thing.mask[i] || nrm[i * 3 + 2] < 0.16) continue;
    const n = nrm.subarray(i * 3, i * 3 + 3), a = -n[0] / n[2], b = -n[1] / n[2], mid = paints[zone[i]], s1 = Math.max(...mid), e = 0.04;
    const base = shine(i, s1, a, b, 0), sunny = shine(i, s1, a, b, 1), shade = sunny - base > 1e-4 ? Math.max(0, Math.min(1, (light.bright(i) * s1 + light.glint(i) - base) / (sunny - base))) : 1;
    // Each colour has its own wish for the slope here: { miss, da, db }.
    const wishes = mid.map((s, k) => {
      const say = 1 / (s + 0.05), miss = (LINEAR[picture.rgba[i * 4 + k]] - shine(i, s, a, b, shade)) * say;
      return [miss, ((shine(i, s, a + e, b, shade) - shine(i, s, a - e, b, shade)) / (2 * e)) * say, ((shine(i, s, a, b + e, shade) - shine(i, s, a, b - e, shade)) / (2 * e)) * say, 1 / (1 + (miss / 0.35) ** 2) / 3];
    });
    const x = left + (x0 + 0.5) * frame.unit, v = (frame.low - y0 - 0.5) * frame.unit, own = [];
    const c0 = Math.floor((x - left - radius) / gap), r0 = Math.floor((v - radius) / gap);
    for (let r = r0; r * gap < v + radius; r += 1) for (let c = c0; left + c * gap < x + radius; c += 1) {
      const bx = left + (c + (r & 1) / 2) * gap, bv = r * gap, p = (x - bx) / radius, q = (v - bv) / radius, m = 1 - p * p - q * q;
      if (m <= 0) continue;
      const key = r * across * 4 + c;
      if (!slot.has(key)) { slot.set(key, lumps.length); lumps.push([bx, bv]); }
      own.push([slot.get(key), ((-4 * m) / radius) * p, ((-4 * m) / radius) * q, m * m]);
    }
    // A depth picture has a wish of its own: how near this dot should be.
    const deep = depth?.sure[i] ? depth.scale * depth.near[i] + depth.shift - seen.deep[i] : null;
    spots.push({ own, wishes, deep });
  }
  // The sum of all wishes, and a pull to zero: a lump without a reason stays flat.
  const k = lumps.length, m = Array.from({ length: k }, () => new Float64Array(k + 1));
  for (const { own, wishes, deep } of spots) {
    let xx = 0, xv = 0, vv = 0, x = 0, v = 0;
    for (const [miss, da, db, trust] of wishes) { xx += trust * da * da; xv += trust * da * db; vv += trust * db * db; x += trust * da * miss; v += trust * db * miss; }
    for (const [a, p, q] of own) { const row = m[a], up = xx * p + xv * q, vp = xv * p + vv * q; for (const [b, r, t] of own) row[b] += up * r + vp * t; row[k] += x * p + v * q; }
    if (deep === null) continue;
    const say = NEAR / (1 + (deep / 8) ** 2);
    for (const [a, , , t] of own) { const row = m[a]; for (const [b, , , u] of own) row[b] += say * t * u; row[k] += say * t * deep; }
  }
  const pull = (stiff * spots.length) / (k || 1) / radius ** 2;
  m.forEach((row, a) => { row[a] += pull; });
  // Neighbours want the same height: clay has no folds that the shade does not clearly ask for.
  if (smooth) for (let a = 0; a < k; a += 1) for (let b = a + 1; b < k; b += 1) {
    if (Math.hypot(lumps[a][0] - lumps[b][0], lumps[a][1] - lumps[b][1]) > gap * 1.2) continue;
    m[a][a] += pull * smooth; m[b][b] += pull * smooth; m[a][b] -= pull * smooth; m[b][a] -= pull * smooth;
  }
  const high = k ? solveBig(m) : [];
  const fresh = lumps.map(([x, v], a) => [+x.toFixed(1), +v.toFixed(1), +radius.toFixed(1), +Math.max(-radius * 0.5, Math.min(radius * 0.5, high[a] * share)).toFixed(2)]);
  // The same place and size twice is one lump.
  const all = new Map(old.map((b) => [b.slice(0, 3).join(), b]));
  for (const b of fresh) { const key = b.slice(0, 3).join(), was = all.get(key); all.set(key, was ? [...b.slice(0, 3), +(was[3] + b[3]).toFixed(2)] : b); }
  return [...all.values()].filter((b) => Math.abs(b[3]) > 0.06);
}

// Cholesky: the same as solve(), three times as fast for the big even sets here.
function solveBig(m) {
  const n = m.length;
  if (n < 6) return solve(m.map((r) => [...r]));
  for (let i = 0; i < n; i += 1) for (let j = 0; j <= i; j += 1) {
    let s = m[i][j];
    for (let k = 0; k < j; k += 1) s -= m[i][k] * m[j][k];
    m[i][j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / m[j][j];
  }
  const y = new Float64Array(n);
  for (let i = 0; i < n; i += 1) { let s = m[i][n]; for (let k = 0; k < i; k += 1) s -= m[i][k] * y[k]; y[i] = s / m[i][i]; }
  for (let i = n - 1; i >= 0; i -= 1) { let s = y[i]; for (let k = i + 1; k < n; k += 1) s -= m[k][i] * y[k]; y[i] = s / m[i][i]; }
  return y;
}
