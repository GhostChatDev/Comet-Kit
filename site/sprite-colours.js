// New clothes for a sprite sheet: every colour of a person is a ladder of tones, so a new colour is a new ladder.
// Light, shade and lines stay where they were drawn.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hexOf = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** sRGB 0..255 -> OKLab and back. */
export function lab(rgb) {
  const [r, g, b] = rgb.map((v) => lin(v / 255)), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function back([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => Math.round(255 * Math.min(1, Math.max(0, gam(Math.max(0, v))))));
}

/** One tone of a colour -> the same tone of the new colour: [r, g, b]. */
function retoned(tone, from, to) {
  const [L, a, b] = tone, k = L / from[0], up = Math.max(0, L - from[0]);
  // The lit side of a white jacket is hardly lighter than the jacket; in dark blue it may not jump to white either.
  const light = k <= 1 ? to[0] * k : to[0] + Math.min((1 - to[0]) * Math.min(1, up / Math.max(0.05, 1 - from[0])), up * 1.6);
  return back([light, to[1] * Math.min(1, 0.55 + 0.45 * k) + (a - from[1]) * 0.5, to[2] * Math.min(1, 0.55 + 0.45 * k) + (b - from[2]) * 0.5]);
}
/** parts: [{ name, colour, tones: [hex] }] and { name: new hex } -> Map from an old dot colour (a number) to its new one. For sheets that do not say whose a dot is. */
export function exchange(parts, wanted) {
  const map = new Map(), owner = new Map();
  for (const part of parts) for (const tone of part.tones) if (!owner.has(tone)) owner.set(tone, part.name);
  for (const { name, colour, tones } of parts) {
    if (!wanted[name] || wanted[name] === colour) continue;
    const from = lab(rgbOf(colour)), to = lab(rgbOf(wanted[name]));
    for (const tone of tones) {
      if (owner.get(tone) !== name) continue; // a tone two colours share stays with the first
      const [x, y, z] = rgbOf(tone); map.set((x << 16) | (y << 8) | z, retoned(lab([x, y, z]), from, to));
    }
  }
  return map;
}
/** Every name a colour can be given by: "leather" is all of it, "leather.feet" only the boots -> Map of name -> colour now. */
export const namesOf = (parts) => new Map(parts.flatMap((p) => [[p.name, p.colour], ...(Object.keys(p.places || {}).length > 1 ? Object.keys(p.places).map((at) => [`${p.name}.${at}`, p.colour]) : [])]));
/** The colour list of a sheet in new colours. Its dots know whose they are (`places`), so nothing spills over; what is said of one place goes before what is said of all. */
export function dressedTable(parts, wanted, table) {
  const next = new Uint8Array(table);
  if (!parts.some((p) => p.places)) { const map = exchange(parts, wanted); for (let i = 0; i < next.length; i += 3) next.set(map.get((table[i] << 16) | (table[i + 1] << 8) | table[i + 2]) || [], i); return next; }
  for (const { name, colour, places } of parts) for (const [at, own] of Object.entries(places)) {
    const to = wanted[`${name}.${at}`] || wanted[name]; if (!to || to === colour) continue;
    const [a, b] = [lab(rgbOf(colour)), lab(rgbOf(to))]; for (const n of own) next.set(retoned(lab([...table.subarray(n * 3, n * 3 + 3)]), a, b), n * 3);
  }
  return next;
}
/** Changes RGBA dots in place. */
export function dress(data, map) {
  if (map.size) for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { const now = map.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]); if (now) [data[i], data[i + 1], data[i + 2]] = now; }
  return data;
}
