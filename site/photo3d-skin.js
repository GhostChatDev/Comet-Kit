// Photo to 3D, the skin: the picture itself as one texture round the model. Every dot of the texture
// knows its place on the model. It takes the picture that saw this place, and a calm colour from
// nearby where no picture did; so neighbours agree and no seam shows.
import { fill, level, surface } from "./photo3d-build.js";
import { TOUCH, WAYS, pack, raster, sheetsOf } from "./photo3d-sheets.js";
import { notesOf } from "./photo3d-thin.js";

const { min, max, abs, round, ceil, sqrt } = Math;
const MOST = 2048; // dots high at most, one view

/** For every dot of a view: which dot gives its colour. By the edge (and beyond it) that is one a little further inside. */
export function inner(cut, box) {
  const pad = 2, w = box.x1 - box.x0 + pad * 2, h = box.y1 - box.y0 + pad * 2, deep = new Uint16Array(w * h), from = new Int32Array(w * h).fill(-1), edge = max(2, round(h * 0.009));
  const inside = (x, y) => { const u = x - pad + box.x0, v = y - pad + box.y0; return u >= box.x0 && u < box.x1 && v >= box.y0 && v < box.y1 && !cut.back_mask[v * cut.width + u]; };
  const round4 = (i) => { const x = i % w; return [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w < w * h ? i + w : -1]; };
  let wave = [];
  for (let i = 0; i < w * h; i += 1) if (inside(i % w, (i / w) | 0)) deep[i] = 65535; else wave.push(i);
  for (let d = 1; wave.length; d += 1) { const next = []; for (const i of wave) for (const j of round4(i)) if (j >= 0 && deep[j] === 65535) { deep[j] = d; next.push(j); } wave = next; }
  const spread = (list, most) => { for (let n = 0; list.length && n < most; n += 1) { const next = []; for (const i of list) for (const j of round4(i)) if (j >= 0 && from[j] < 0) { from[j] = from[i]; next.push(j); } list = next; } };
  const seeds = [];
  for (let i = 0; i < w * h; i += 1) if (deep[i] >= edge) { from[i] = i; seeds.push(i); }
  spread(seeds, edge * 3);
  // What is thinner than that (a finger, a pole) gives the colour along its own middle.
  for (let least = edge - 1; least > 0; least -= 1) {
    const thin = [];
    for (let i = 0; i < w * h; i += 1) if (from[i] < 0 && deep[i] === least) thin.push(i);
    for (const i of thin) from[i] = i;
    spread(thin, edge * 2);
  }
  spread(from.reduce((l, v, i) => { if (v >= 0) l.push(i); return l; }, []), Infinity);
  return { from, w, h, pad, box, deep, edge };
}

/** A view to ask for colours: sharp(u, v) at a share of its box, and the same averaged to a small W x H grid. */
function viewOf(cut, box, W, H) {
  const near = inner(cut, box), full = cut.full || cut, k = full.width / cut.width, bw = box.x1 - box.x0, bh = box.y1 - box.y0, { from, w, h, pad, deep, edge } = near;
  // The background's own glow on thin parts: its strongest colour (the green of a green screen) is held down there.
  const key = cut.key || [0, 0, 0], order = [0, 1, 2].sort((a, b) => key[b] - key[a]), glow = key[order[0]] - key[order[1]] > 70 ? order : null;
  const sharp = (u, v, out) => {
    const x = u * bw + pad, y = v * bh + pad, i = min(h - 1, max(0, y | 0)) * w + min(w - 1, max(0, x | 0)), s = from[i], own = s === i;
    const fx = ((s % w) + (own ? x - (x | 0) : 0.5) - pad + box.x0) * k, fy = (((s / w) | 0) + (own ? y - (y | 0) : 0.5) - pad + box.y0) * k;
    const at = (min(full.height - 1, fy | 0) * full.width + min(full.width - 1, fx | 0)) * 4;
    out[0] = full.data[at]; out[1] = full.data[at + 1]; out[2] = full.data[at + 2];
    if (glow && deep[s] < edge * 2.5) out[glow[0]] = min(out[glow[0]], max(out[glow[1]], out[glow[2]]));
  };
  const small = new Float32Array(W * H * 3), mask = new Uint8Array(W * H), c = [0, 0, 0];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = y * W + x;
    for (let a = 0; a < 9; a += 1) { sharp((x + ((a % 3) + 0.5) / 3) / W, (y + (((a / 3) | 0) + 0.5) / 3) / H, c); for (let q = 0; q < 3; q += 1) small[i * 3 + q] += c[q] / 9; }
    mask[i] = near.deep[min(h - 1, (((y + 0.5) / H) * bh + pad) | 0) * w + min(w - 1, (((x + 0.5) / W) * bw + pad) | 0)] ? 1 : 0;
  }
  return { sharp, small, mask, W, H, high: bh * k, wide: bw * k };
}

/** The small picture filled in from its outline alone: what a back may look like when nobody saw it. */
function fromOutline({ small, mask, W, H }) {
  let now = small.slice();
  const held = new Uint8Array(W * H), on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) held[y * W + x] = !on(x, y) || !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) ? 1 : 0;
  // Row by row between the two ends first, then a long rest: both together are quick and even.
  for (let y = 0; y < H; y += 1) for (let x = 0, a = 0; x < W; x += 1) {
    if (held[y * W + x]) { a = x; continue; }
    let b = x;
    while (!held[y * W + b]) b += 1;
    for (let q = x; q < b; q += 1) for (let c = 0; c < 3; c += 1) { const t = (q - a) / (b - a); now[(y * W + q) * 3 + c] = small[(y * W + a) * 3 + c] * (1 - t) + small[(y * W + b) * 3 + c] * t; }
    x = b - 1;
  }
  for (let n = 0; n < 10; n += 1) {
    const next = now.slice();
    for (let y = 1; y < H - 1; y += 1) for (let x = 1; x < W - 1; x += 1) { const i = y * W + x; if (!held[i]) for (let c = 0; c < 3; c += 1) next[i * 3 + c] = (now[i * 3 - 3 + c] + now[i * 3 + 3 + c] + now[(i - W) * 3 + c] + now[(i + W) * 3 + c]) / 4; }
    now = next;
  }
  return now;
}

/** One calm colour for every point of the model: from the small pictures, then evened out with its neighbours. */
function calmColours({ points, normals, index }, { front, side, back }, { W, H, D }, sight) {
  const n = points.length, rim = back ? null : fromOutline(front), out = new Float32Array(n * 3);
  const cell = (v, x, y) => (min(v.H - 1, max(0, y | 0)) * v.W + min(v.W - 1, max(0, x | 0))) * 3;
  points.forEach((p, i) => {
    const x = p[0] - 1.5, y = H - (p[1] - 1.5), z = p[2] - 1.5, nx = normals[i * 3], nz = normals[i * 3 + 2], wf = max(0, nz) ** 2 + 0.01, wb = max(0, -nz) ** 2 + 0.01, ws = side ? nx * nx * sight(x, p[1] - 1.5, z)[nx > 0 ? 2 : 3] : 0;
    for (let c = 0; c < 3; c += 1) {
      const f = (rim || front.small)[cell(front, x, y) + c], b = back ? back.small[cell(back, W - x, y) + c] : f, s = side ? side.small[cell(side, D - z, y) + c] : 0;
      out[i * 3 + c] = (wf * f + wb * b + ws * s) / (wf + wb + ws);
    }
  });
  let now = out;
  for (let round = 0; round < 4; round += 1) {
    const sum = now.slice(), many = new Float32Array(n).fill(1);
    for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e += 1) { const a = index[t + e], b = index[t + ((e + 1) % 3)]; for (let c = 0; c < 3; c += 1) sum[a * 3 + c] += now[b * 3 + c]; many[a] += 1; }
    now = sum.map((v, i) => v / many[(i / 3) | 0]);
  }
  return now;
}

/** How free the sight is from each way to a place: 1 seen, 0 hidden behind something. */
function sightOf({ W, H, D, solid }) {
  const hi = [new Float32Array(W * H).fill(-9), new Float32Array(D * H).fill(-9)], lo = [new Float32Array(W * H).fill(1e6), new Float32Array(D * H).fill(1e6)];
  for (let y = 0; y < H; y += 1) for (let z = 0; z < D; z += 1) for (let x = 0; x < W; x += 1) if (solid[(y * D + z) * W + x]) {
    const a = y * W + x, b = y * D + z;
    hi[0][a] = max(hi[0][a], z + 1); lo[0][a] = min(lo[0][a], z); hi[1][b] = max(hi[1][b], x + 1); lo[1][b] = min(lo[1][b], x);
  }
  const free = (gap) => max(0, min(1, 2 - gap / 2.5)), least = (v, most) => min(most, max(0, v));
  // Evenly from block to block: a sight that jumps would show as little steps.
  const seen = (far, sign, u, v, deep, wide) => {
    const x = u - 0.5, y = v - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const one = (i, j) => { const top = far[least(y0 + j, H - 1) * wide + least(x0 + i, wide - 1)]; return abs(top) > 5e5 || top === -9 ? 1 : free(sign * (top - deep)); };
    return (one(0, 0) * (1 - fx) + one(1, 0) * fx) * (1 - fy) + (one(0, 1) * (1 - fx) + one(1, 1) * fx) * fy;
  };
  // An arm or a leg that hangs free of the body: in the side picture it may be wider than it was built, or hang a little further in front, so it hides a little more beside and below it.
  // under[0][z, y]: the inner face of what hangs out on his left, under[1] on his right; no such thing: nothing is hidden.
  const r = max(2, round(H * 0.06)), under = [new Float32Array(D * H).fill(-1e6), new Float32Array(D * H).fill(1e6)];
  for (let y = 0; y < H; y += 1) for (let z = 0; z < D; z += 1) for (const k of [0, 1]) {
    const row = (y * D + z) * W, step = k ? 1 : -1; let x = k ? 0 : W - 1; const on = () => x >= 0 && x < W;
    while (on() && !solid[row + x]) x += step; while (on() && solid[row + x]) x += step;
    const face = k ? x : x + 1; while (on() && !solid[row + x]) x += step;
    if (!on()) continue; // nothing behind it: that was the body itself
    for (let v = max(0, y - r); v <= min(H - 1, y + 1); v += 1) for (let u = max(0, z - r); u <= min(D - 1, z + r); u += 1) if ((u - z) ** 2 + (v - y) ** 2 <= r * r) under[k][v * D + u] = k ? min(under[k][v * D + u], face) : max(under[k][v * D + u], face);
  }
  const behind = (k, x, y, z) => { const f = under[k][least(Math.floor(y), H - 1) * D + least(Math.floor(z), D - 1)]; return max(0, min(1, abs(f) > 5e5 ? 1 : 1 - (k ? x - f : f - x) / 1.5)); };
  return (x, y, z) => [seen(hi[0], 1, x, y, z, W), seen(lo[0], -1, x, y, z, W), min(behind(0, x, y, z), seen(hi[1], 1, z, y, x, D)), min(behind(1, x, y, z), seen(lo[1], -1, z, y, x, D))];
}

/** The model with its texture: { positions, normals, uvs, index, texture, colors, triangles }; `colors` are the calm ones. */
function paint(cut, grid, mesh) {
  const { W, H, D } = grid, { points, normals, index } = mesh;
  const views = { front: viewOf(cut, cut.front, W, H), side: cut.side && viewOf(cut, cut.side, D, H), back: cut.back && viewOf(cut, cut.back, W, H) };
  const sight = sightOf(grid), calm = calmColours(mesh, views, grid, sight), sheets = sheetsOf(mesh, grid), rim = 6;
  for (const s of sheets) {
    const view = views[s.way.view], big = view && !s.layer ? max(3, min(view.high, MOST) / H) : 3, wide = view && !s.layer ? max(3, (view.wide / (s.way.view === "side" ? D : W)) * min(1, MOST / view.high)) : 3;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const t of s.list) for (let e = 0; e < 3; e += 1) { const p = points[index[t + e]], x = s.way.right(p, grid) * wide, y = (H - (p[1] - 1.5)) * big; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    // Whole dots only, so a dot of the texture is a dot of the picture.
    const left = Math.floor(x0) - rim, top = Math.floor(y0) - rim;
    Object.assign(s, { w: ceil(x1) + rim - left, h: ceil(y1) + rim - top, at: (p) => [s.way.right(p, grid) * wide - left, (H - (p[1] - 1.5)) * big - top] });
  }
  const { width, height } = pack(sheets), data = new Uint8Array(width * height * 4), pos = [], nor = [], uv = [], col = [], ids = new Uint32Array(index.length), c = [0, 0, 0];
  let to = 0;
  for (const s of sheets) {
    const known = new Map(), done = new Uint8Array(s.w * s.h), ink = new Uint8Array(s.w * s.h * 3), look = [["side", 2], ["side", 3], ["front", 0], ["back", 1]].map(([v, k]) => [views[v], k]);
    const dot = (v, i, a, b, e) => {
      const mix = (list, k) => a * list[v[0] * 3 + k] + b * list[v[1] * 3 + k] + e * list[v[2] * 3 + k], P = [0, 1, 2].map((k) => a * points[v[0]][k] + b * points[v[1]][k] + e * points[v[2]][k] - 1.5);
      const nx = mix(normals, 0), ny = mix(normals, 1), nz = mix(normals, 2), l = sqrt(nx * nx + ny * ny + nz * nz) || 1, free = sight(...P), down = 1 - P[1] / H;
      // Calm first; over it the side picture, and over that the front or back one: so a face seen from the side never shows in front.
      let r = mix(calm, 0), g = mix(calm, 1), u = mix(calm, 2);
      for (const [view, k] of look) {
        const face = (nx * WAYS[k].dir[0] + nz * WAYS[k].dir[1]) / l, t = view ? min(1, max(0, face - (k < 2 ? 0.28 : 0.35)) / 0.3) * free[k] : 0;
        if (!t) continue;
        const own = t * t * (3 - 2 * t);
        view.sharp(k === 0 ? P[0] / W : k === 1 ? 1 - P[0] / W : 1 - P[2] / D, down, c);
        r += (c[0] - r) * own; g += (c[1] - g) * own; u += (c[2] - u) * own;
      }
      ink[i * 3] = round(r); ink[i * 3 + 1] = round(g); ink[i * 3 + 2] = round(u);
      done[i] = 1;
    };
    const flats = s.list.map((t) => [0, 1, 2].map((k) => s.at(points[index[t + k]]))), corners = (t) => [index[t], index[t + 1], index[t + 2]];
    s.list.forEach((t, n) => { const v = corners(t); raster(...flats[n], s.w, s.h, 0, (i, a, b, e) => dot(v, i, a, b, e)); });
    // A triangle too narrow to hold the middle of a dot still gets the dots it touches.
    s.list.forEach((t, n) => {
      const v = corners(t), [A, B, C] = flats[n];
      for (const [a, b, e] of TOUCH) { const i = ((a * A[1] + b * B[1] + e * C[1]) | 0) * s.w + ((a * A[0] + b * B[0] + e * C[0]) | 0); if (!done[i]) dot(v, i, a, b, e); }
    });
    s.list.forEach((t, n) => {
      const v = corners(t), flat = flats[n];
      for (let e = 0; e < 3; e += 1) {
        const i = v[e];
        if (!known.has(i)) { known.set(i, pos.length / 3); for (let k = 0; k < 3; k += 1) { pos.push(mesh.positions[i * 3 + k]); nor.push(normals[i * 3 + k]); col.push(calm[i * 3 + k]); } uv.push((flat[e][0] + s.x) / width, (flat[e][1] + s.y) / height); }
        ids[to] = known.get(i); to += 1;
      }
    });
    // The ground between takes the colour next to it, so a small or far picture of it never pulls in black.
    let wave = [];
    for (let i = 0; i < done.length; i += 1) if (done[i]) wave.push(i);
    while (wave.length) {
      const next = [];
      for (const i of wave) { const x = i % s.w; for (const j of [x ? i - 1 : -1, x < s.w - 1 ? i + 1 : -1, i - s.w, i + s.w]) if (j >= 0 && j < done.length && !done[j]) { done[j] = 1; ink.copyWithin(j * 3, i * 3, i * 3 + 3); next.push(j); } }
      wave = next;
    }
    for (let y = 0; y < s.h; y += 1) for (let x = 0; x < s.w; x += 1) { const o = ((s.y + y) * width + s.x + x) * 4, i = (y * s.w + x) * 3; data[o] = ink[i]; data[o + 1] = ink[i + 1]; data[o + 2] = ink[i + 2]; }
  }
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  const linear = (v) => { const k = v / 255; return k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4; };
  return { positions: Float32Array.from(pos), normals: Float32Array.from(nor), uvs: Float32Array.from(uv), colors: Float32Array.from(col, linear), index: ids, triangles: ids.length / 3, texture: { width, height, data } };
}

/** Cut-out views (photo3d-cut.js) -> the finished model. `cut.full` may hold the same picture with more dots. */
export function buildModel(picture) {
  const cut = level(picture), grid = fill(cut);
  return { ...paint(cut, grid, surface(grid)), notes: notesOf(grid.thin) };
}
