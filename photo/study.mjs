// What the picture shows, worked out once: the thing, its paints, its grain and the wall behind it.
import { cropped, smaller } from "./read.mjs";
import { findThing, fineEdge, LINEAR, rimDistance, spread } from "./find.mjs";
import { findZones } from "./zones.mjs";
import { hexOf, rgbOf } from "./look.mjs";
import { labOf, lit } from "./match.mjs";
import { frameOf, grow } from "./shape.mjs";

const SIDE = 240; // the longest side of the picture we measure on
const NAMES = { black: "#1c1c20", grey: "#8b8f94", white: "#f2f0ea", red: "#c23a2c", orange: "#e08a3c", yellow: "#e8c547", green: "#5c9a3e", teal: "#1f8f8f", blue: "#3f76b8",
  purple: "#7d5ba6", pink: "#e59bb0", brown: "#7a5230", cream: "#f0dcb0", dark_brown: "#40281a", dark_green: "#28491f", dark_blue: "#1f2f55" };

const apart = (a, b) => { const p = labOf(a), q = labOf(b); return Math.hypot(...p.map((v, i) => v - q[i])); };
function nameOf(rgb, taken) {
  const [near] = Object.entries(NAMES).map(([n, hex]) => [n, apart(rgb, rgbOf(hex))]).sort((a, b) => a[1] - b[1])[0];
  let name = near;
  for (let k = 2; taken[name]; k += 1) name = `${near}_${k}`;
  return name;
}

/** What the picture shows, worked out once. */
export function studyPicture(full, { holes } = {}) {
  // Look once for the place of the thing, then again closer, so that it fills the dots we measure on.
  const far = smaller(full, SIDE), spot = findThing(far, holes), box = frameOf(spot.mask, far.width, far.height), k = full.width / far.width;
  const room = Math.max(box.low - box.top, box.right - box.left) * 0.1 + 3;
  let cut = [box.left - room, box.top - room, box.right + room, box.low + room].map((v, i) => Math.round(Math.max(0, Math.min(i % 2 ? full.height : full.width, v * k))));
  let picture = smaller(cropped(full, cut), SIDE), thing;
  try { thing = findThing(picture, holes); } catch { picture = far; thing = spot; cut = [0, 0, full.width, full.height]; } // no wall left round it: stay with the first look
  if (Math.abs(thing.area / (picture.width * picture.height) / (spot.area / ((cut[2] - cut[0]) * (cut[3] - cut[1]) / k / k)) - 1) > 0.15) { picture = far; thing = spot; cut = [0, 0, full.width, full.height]; }
  // A dot counts as the thing when more than half of it is, and that much is known from its colour.
  const soft = fineEdge(picture, (i) => thing.mask[i], () => 1), mask = Uint8Array.from(soft, (v) => (v > 0.5 ? 1 : 0));
  thing = { ...thing, mask, area: mask.reduce((a, b) => a + b, 0) };
  const zones = findZones(picture, thing), frame = frameOf(thing.mask, picture.width, picture.height);
  const { width: w, height: h, rgba } = picture;
  // One paint can lie in many places (two eyes): zones with nearly the same colour share it. The brighter half counts, that is the lit side.
  const lights = zones.list.map(() => []);
  for (let i = 0; i < w * h; i += 1) if (zones.of[i] >= 0) lights[zones.of[i]].push(i);
  const main = [0, 1, 2].map((c) => lights[0].reduce((s, i) => s + rgba[i * 4 + c], 0) / lights[0].length);
  const tiny = new Set(); // in a small patch the brighter half is only glint and edge, not its lit side
  lights.forEach((list, k) => { const own = list.filter((i) => zones.sure[i]); if (own.length > list.length * 0.25 && list.length > thing.area * 0.01) { lights[k] = own; return; }
    // A small one is mostly edge, and dots of the paint round it slip in: the half of its dots least like the main paint is the paint itself.
    const far = (i) => Math.hypot(...[0, 1, 2].map((c) => rgba[i * 4 + c] - main[c]));
    tiny.add(k);
    lights[k] = list.slice().sort((a, b) => far(b) - far(a)).slice(0, Math.ceil(list.length / 2));
  });
  const mean = lights.map((list, z) => {
    const rgb = (i) => rgbOf(`#${[0, 1, 2].map((k) => rgba[i * 4 + k].toString(16).padStart(2, "0")).join("")}`);
    const bright = list.map((i) => [rgba[i * 4] + rgba[i * 4 + 1] * 2 + rgba[i * 4 + 2], i]).sort((a, b) => b[0] - a[0]).slice(0, tiny.has(z) ? list.length : Math.ceil(list.length / 2));
    return [0, 1, 2].map((k) => bright.reduce((s, [, i]) => s + rgb(i)[k], 0) / bright.length);
  });
  const paints = [], paintOfZone = mean.map((rgb) => {
    const tint = (c) => { const s = c[0] + c[1] + c[2] + 0.06; return [(c[0] + 0.02) / s, (c[1] + 0.02) / s, Math.log(s), s]; }, a = tint(rgb);
    const [best, k] = paints.map((p, i) => { const b = tint(p), wide = 0.05 * (1 + 0.12 / Math.max(a[3], b[3])); /* the darker, the less its tint can be trusted */ return [Math.hypot((a[0] - b[0]) / wide, (a[1] - b[1]) / wide, (a[2] - b[2]) / 0.7), i]; }).sort((p, q) => p[0] - q[0])[0] || [9];
    return best < 1 ? k : paints.push(rgb) - 1;
  });
  const palette = {}, names = paints.map((rgb) => { const n = nameOf(rgb, palette); palette[n] = hexOf(rgb); return n; });
  const paintAt = dropInk(Int32Array.from(zones.of, (z) => (z < 0 ? -1 : paintOfZone[z])), paints, mask, w, h);
  // On white paper and without any shade it is a drawing: its light says nothing about its form.
  const drawn = thing.paper && shadeOf(picture, paintAt, mask) < 2.5;
  // What is behind the thing, also under its rim: each dot of it takes the nearest sure dot of the wall.
  const behind = spread(Int32Array.from(soft, (v, i) => (v === 0 && !mask[i] ? i : -1)), w, h), wall = Float32Array.from({ length: w * h * 3 }, (_, i) => LINEAR[rgba[behind[Math.floor(i / 3)] * 4 + (i % 3)]]);
  return { wideMask: grow(mask, w, h, 2), cut, wall, drawn, size: [full.width, full.height], grain: grainOf(picture, thing, frame.unit), picture, thing, soft, frame, paints, palette, names, paintAt, wide: spread(Int32Array.from(paintAt), w, h) };
}

// How much the light changes inside one paint, in steps of lightness (the middle half of the dots).
function shadeOf({ rgba }, paintAt, mask) {
  const lists = [];
  for (let i = 0; i < mask.length; i += 1) if (mask[i]) (lists[paintAt[i]] ||= []).push(labOf([0, 1, 2].map((k) => LINEAR[rgba[i * 4 + k]]))[0]);
  const main = lists.filter(Boolean).sort((a, b) => b.length - a.length)[0].sort((a, b) => a - b);
  return main[Math.floor(main.length * 0.75)] - main[Math.floor(main.length * 0.25)];
}

// A drawing has an ink line round it. The line is not paint of the thing: its dots take the paint next to them.
function dropInk(paintAt, paints, mask, w, h) {
  const deep = rimDistance(mask.map((v) => 1 - v), w, h), rim = paintAt.map((p, i) => (mask[i] && deep[i] === 2 ? p : -1)).filter((p) => p >= 0).length;
  paints.forEach((rgb, p) => {
    let near = 0, all = 0, own = 0;
    paintAt.forEach((q, i) => { if (q !== p) return; all += 1; near += deep[i] <= 6; own += deep[i] === 2; });
    if (labOf(rgb)[0] > 32 || near < all * 0.75 || own < rim * 0.25) return;
    paintAt.forEach((q, i) => { if (q === p && deep[i] <= 6) paintAt[i] = -1; });
  });
  return spread(paintAt, w, h, mask);
}

// Rough or smooth? The small ups and downs of light on the thing, less those of the plain wall (the grain of the camera).
function grainOf({ width: w, height: h, rgba }, { mask, clear }, unit) {
  const sum = [[], []], lum = (i) => labOf([0, 1, 2].map((k) => LINEAR[rgba[i * 4 + k]]))[0];
  for (let y = 4; y < h - 4; y += 2) for (let x = 4; x < w - 4; x += 2) {
    const i = y * w + x, near = [2, -2, 2 * w, -2 * w];
    if ([4, -4, 4 * w, -4 * w].some((d) => mask[i + d] !== mask[i])) continue;
    sum[mask[i]].push(Math.abs(lum(i) - near.reduce((s, d) => s + lum(i + d), 0) / 4));
  }
  const [wall, own] = sum.map((l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : 0)), rough = Math.sqrt(Math.max(0, own ** 2 - (clear ? 0 : wall ** 2)));
  return rough > 1.2 ? { grain: { size: +(4 * unit).toFixed(2), depth: +Math.min(1.2, rough * 0.12).toFixed(2) } } : {};
}
