// What the paintbrush has put on a hero. Pure: no page, no 3D window.
// Dots are cells of the block hero, so what is painted in Blocks shows in Voxels, Clay and Bricks too. A look with another
// body keeps its own dots ("thin" for Classic, then one for each style), and Low poly is painted a whole plane at a time
// ("planes"). A fill gives a piece a new colour, in every look where that piece has the same one.
const HEX = /^#[0-9a-f]{6}$/, BODIES = ["anime", "real", "round", "pixel"], SHELVES = ["dots", "thin", ...BODIES], MOST = 60000, WIDE = 96, FINE = 192;

export const cellNumber = (x, y, z, room = WIDE) => x + 16 + room * (y + 16 + room * (z + 8));
export const cellAt = (n, room = WIDE) => [(n % room) - 16, (Math.floor(n / room) % room) - 16, Math.floor(n / (room * room)) - 8];
/** Which shelf the dots of a drawn recipe are on, how many dots to one of its cells, how wide it is in dots, and the room for them. */
export const shelfOf = (drawn) => (BODIES.includes(drawn.figure) ? { shelf: drawn.figure, scale: 2, wide: 112, room: FINE } : drawn.unit ? { shelf: "dots", scale: 1, wide: 56, room: WIDE } : { shelf: "thin", scale: 2, wide: 64, room: WIDE });

export const emptyBrush = () => Object.fromEntries(["fills", ...SHELVES, "planes"].map((name) => [name, new Map()]));
export const isEmpty = (b) => !b || Object.values(b).every((m) => !m.size);

/** For the hero's save: { fills: {}, dots: { "#hex": [n, ...] }, ... }, or null when nothing is painted. */
export function packBrush(b) {
  if (isEmpty(b)) return null;
  const byHex = (map) => { const out = {}; for (const [n, hex] of map) (out[hex] ||= []).push(n); return out; };
  return { fills: Object.fromEntries(b.fills), ...Object.fromEntries([...SHELVES, "planes"].map((name) => [name, byHex(b[name])])) };
}

/** The other way. Whatever is not a colour or a place is left out, so an odd save cannot break the page. */
export function openBrush(kept) {
  const b = emptyBrush();
  if (!kept || typeof kept !== "object") return b;
  for (const [key, hex] of Object.entries(kept.fills || {})) if (HEX.test(hex) && key.length < 60) b.fills.set(key, hex);
  for (const shelf of [...SHELVES, "planes"]) for (const [hex, list] of Object.entries(kept[shelf] || {})) {
    if (!HEX.test(hex) || !Array.isArray(list)) continue;
    for (const n of list) if (b[shelf].size < MOST && (shelf === "planes" ? typeof n === "string" && n.length < 80 : Number.isInteger(n) && n >= 0 && n < (BODIES.includes(shelf) ? FINE : WIDE) ** 3)) b[shelf].set(n, hex);
  }
  return b;
}

export const other = (name) => name.replace(/_([lr])$/, (_, s) => (s === "l" ? "_r" : "_l"));
const plain = (colour, palette = {}) => String(palette[colour] ?? colour).toLowerCase();
const key = (name, hex) => `${name}|${hex}`;

/** The drawn recipe in the colours of the fills, with the brush on it for the 3D window and the game files. */
export function withBrush(drawn, b) {
  return { ...drawn, brush: b, parts: b.fills.size ? drawn.parts.map((p) => { const hex = b.fills.get(key(p.name, plain(p.colour, drawn.palette))); return hex ? { ...p, colour: hex } : p; }) : drawn.parts };
}

/** Fill the piece of `raw` (the drawn recipe with no brush) that shows `shown`; `hex` null gives it its own colour back. */
export function fillPiece(b, raw, name, shown, hex, both) {
  const names = new Set([name, ...(both || /^(chest|hips)_/.test(name) ? [other(name)] : [])]);
  let changed = false;
  for (const p of raw.parts) {
    if (!names.has(p.name)) continue;
    const own = plain(p.colour, raw.palette), id = key(p.name, own);
    if ((b.fills.get(id) || own) !== shown) continue;
    if (hex) b.fills.set(id, hex); else if (!b.fills.delete(id)) continue;
    changed = true;
  }
  return changed;
}

/** One dab: the cells of the skin round `at` (in dots; `normal` points out) in this colour, or cleaned when `hex` is null. */
export function dab(b, { shelf, wide, room = WIDE }, at, normal, size, hex, both) {
  const fine = BODIES.includes(shelf); // smaller dots on a round skin: more of them, and some way round the bend
  const middle = at.map((v, i) => v - normal[i] * 0.5), cell = middle.map(Math.floor), reach = fine ? [0, 1.1, 2.6, 5][size] : size === 1 ? 0 : size === 2 ? 1.6 : 3.1, deep = fine ? 0.9 + reach * 0.5 : 0.85, r = Math.ceil(reach);
  let changed = false;
  const put = (x, y, z) => {
    const n = cellNumber(x, y, z, room);
    if (x < -16 || y < -16 || z < -8 || x >= room - 16 || y >= room - 16 || z >= room - 8) return;
    if (hex ? b[shelf].get(n) === hex : !b[shelf].has(n)) return;
    if (hex) { if (b[shelf].size < MOST) b[shelf].set(n, hex); } else b[shelf].delete(n);
    changed = true;
  };
  for (let i = -r; i <= r; i += 1) for (let j = -r; j <= r; j += 1) for (let k = -r; k <= r; k += 1) {
    const c = [cell[0] + i, cell[1] + j, cell[2] + k];
    if (r) {
      const away = c.map((v, n) => v + 0.5 - middle[n]);
      if (Math.hypot(...away) > reach || Math.abs(away.reduce((sum, v, n) => sum + v * normal[n], 0)) > deep) continue;
    }
    put(...c);
    if (both) put(wide - 1 - c[0], c[1], c[2]);
  }
  return changed;
}
