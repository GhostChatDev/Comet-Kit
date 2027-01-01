// Where everything stands in a small game, and how the sky goes round it. The picture on the page and the Godot project both take their numbers from here.
import { SOLID, WORLD } from "./game-rules.js";

const GAP = 0.5, START = [0, 4], ROOM = 1.6, round = (v) => Number(v.toFixed(3)) + 0;
/** The sky: pictures on rings round the player, far to near, each `times` beside each other. `low`: how much of each lies below the floor, so that its hills stand on the horizon. */
export const RINGS = { times: 5, far: 80, step: 3, names: ["sky", "veryfar", "far"], low: [0.5, 0.34, 0.325] };
export const ringOf = (i, [w, h]) => { const radius = RINGS.far - i * RINGS.step, high = ((2 * Math.PI * radius) / RINGS.times) * (h / w); return { radius, high, low: -high * RINGS.low[i] }; };
/** The light of each mood: colour and strength of the sun, where it stands (degrees up and round), and the light from everywhere. */
const LIGHT = { day: ["#fff6e6", 0.55, 50, -35, "#dfe9ff", 0.33], sunset: ["#ffb37a", 1.0, 22, -60, "#e8b9c6", 0.42], night: ["#a9bfff", 0.42, 55, 30, "#5d6fae", 0.45], snow: ["#eef4ff", 0.5, 40, -30, "#e6eeff", 0.36], dream: ["#ffd0f0", 0.58, 45, -30, "#d9c0ff", 0.38] };
const linear = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** The light of a mood on this ground. Snow under a full sun would be one white field, so the light goes down until the ground keeps room above it. */
export function lightOf(mood, ground) {
  const [sunny, strong, up, round, around, soft] = LIGHT[mood] ?? LIGHT.day, [g, s, a] = [ground, sunny, around].map(linear), high = Math.sin((up * Math.PI) / 180);
  const most = Math.max(...g.map((v, k) => v * (Math.PI * strong * high * s[k] + soft * a[k]))), less = Math.min(1, 0.72 / most);
  return [sunny, Number((strong * less).toFixed(3)), up, round, around, Number((soft * less).toFixed(3))];
}
export const FROM = [0, 2.5, 6.2], LOOK_AT = 1.55; // where the camera stands, seen from the player, and how high it looks

/** The corners of what a thing takes up on the floor, `gap` wider all round. */
function corners({ at, turn, half }, gap = 0) {
  const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, k]) => { const x = i * (half[0] + gap), z = k * (half[1] + gap); return [at[0] + c * x + s * z, at[1] - s * x + c * z]; });
}
/** Do two of them stand in each other? Two turned boxes are apart when a line fits between them. */
export function touching(a, b, gap = 0) {
  const p = corners(a, gap / 2), q = corners(b, gap / 2);
  for (const own of [p, q]) for (let i = 0; i < 2; i += 1) {
    const x = own[i + 1][0] - own[i][0], z = own[i + 1][1] - own[i][1], on = (list) => list.map(([u, v]) => u * x + v * z), m = on(p), n = on(q);
    if (Math.max(...m) <= Math.min(...n) || Math.max(...n) <= Math.min(...m)) return false;
  }
  return true;
}
// Where the next one would like to stand when nobody said: the big ones behind, the small ones in front of them on both sides.
const sides = (n) => (n % 2 ? 1 : -1) * Math.ceil(n / 2);
function wish(one, nth) { const big = Math.max(...one.half) > 1.3; if (big) return [sides(nth) * 7.5, -9]; return one.role === "animal" ? [3.6 + nth * 1.5, -1.5 - nth] : [sides(nth + 1) * 3.2, -2.5 - Math.floor(nth / 2) * 1.5]; }

/**
 * solids: [{ name, role, size: { low, high }, scale, at?, turn? }]. Gives { placed, moved }: each with at, turn, half (of its floor, in metres) and middle (of the model, before scaling).
 * Whoever has a spot keeps it when it is free; the others stand as near to their wish as there is room. The player's first steps stay free.
 */
export function layOut(solids) {
  const placed = [], moved = [], count = {};
  const ready = solids.map((s) => { const { low, high } = s.size, k = s.scale, own = s.role === "player" || s.role === "person"; return { ...s, turn: s.turn ?? 0, half: [0, 2].map((i) => round(Math.max(0.1, ((high[i] - low[i]) / 2) * k))), middle: own ? [0, low[1], 0] : [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2] }; });
  const player = ready.find((s) => s.role === "player"); if (player) { player.at ??= START; player.half = [0.35, 0.35]; placed.push(player); }
  const start = { at: player?.at ?? START, turn: 0, half: [ROOM / 2, ROOM / 2] };
  const free = (one, at) => Math.hypot(...at) <= WORLD && !touching({ ...one, at }, start) && placed.every((p) => p.role === "player" || !touching({ ...one, at }, p, GAP));
  const rest = ready.filter((s) => s !== player), order = [...rest.filter((s) => s.at), ...rest.filter((s) => !s.at).sort((a, b) => Math.max(...b.half) - Math.max(...a.half))];
  for (const one of order) {
    const kind = Math.max(...one.half) > 1.3 ? "big" : one.role === "animal" ? "animal" : "small", want = one.at ?? wish(one, (count[kind] = (count[kind] ?? -1) + 1)); let best = null;
    for (let r = 0; r <= 30 && !best; r += 0.5) for (let n = 0, all = Math.max(1, Math.round(r * 8)); n < all; n += 1) { const a = (n / all) * 2 * Math.PI, at = [round(want[0] + Math.sin(a) * r), round(want[1] - Math.cos(a) * r)]; if (free(one, at)) { best = at; break; } }
    if (one.at && best && Math.hypot(best[0] - want[0], best[1] - want[1]) > 0.01) moved.push(one.name);
    placed.push({ ...one, at: best ?? want });
  }
  return { placed, moved };
}
/** How many pairs stand in each other. */
export const clashes = (placed) => placed.reduce((n, a, i) => n + placed.slice(i + 1).filter((b) => touching(a, b)).length, 0);
export const isSolid = (role) => SOLID.includes(role);
