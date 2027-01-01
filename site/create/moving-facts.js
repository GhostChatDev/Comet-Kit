// What can be measured on a finished GLB with moves: height, the floor, hands, whether each move moves, and whether the steps hold the ground.
import { piecesOf, placed, pointsAt, readMoving } from "./moving-file.js";

const MOMENTS = 12, SAMPLES = 60, MOST = 1500, SURE = 60; // below SURE percent the feet slide, and a speed read from them would be a guess
export const GOING = ["walk", "run", "stroll", "jog", "sprint", "sneak"]; // moves that go over the ground
const round = (v, n = 2) => Number(v.toFixed(n));

/** Every so many points of a piece, so that a fine model takes no longer than a plain one. */
const some = (piece) => { const n = piece.positions.length / 3, step = Math.max(1, Math.floor(n / MOST)), out = []; for (let i = 0; i < n; i += step) out.push(i); return out; };
const heights = (lists) => { let low = Infinity, high = -Infinity; for (const l of lists) for (let i = 1; i < l.length; i += 3) { low = Math.min(low, l[i]); high = Math.max(high, l[i]); } return [low, high]; };

const SOLE = 0.05, NEAR = 0.006, GROUND = 0.02; // metres: points this near to the lowest one of a foot carry it; a foot lower than GROUND is down
/**
 * How well the steps hold the ground: { holds: percent of the time, pace: metres a second over the ground }.
 * At every moment one foot that is down should go with the ground; the other may swing by. Without a foot down (a leap) nothing is asked.
 * `soles`: for each piece the points under its feet.
 */
export function stepsOf(file, move, soles, pieces) {
  const step = move.seconds / SAMPLES, at = Array.from({ length: SAMPLES + 1 }, (_, i) => pointsAt(file, pieces, placed(file, move, i * step), (p) => soles.get(p)).reduce((all, l) => { all.push(...l); return all; }, []));
  const rest = at[0], sides = [false, true].map((left) => { const own = []; for (let v = 0; v < rest.length / 3; v += 1) if (rest[v * 3] > 0 === left) own.push(v); return own; });
  const low = (list, own) => own.reduce((m, v) => Math.min(m, list[v * 3 + 1]), Infinity), moments = [];
  for (let i = 1; i <= SAMPLES; i += 1) {
    const a = at[i - 1], b = at[i];
    moments.push(sides.flatMap((own) => {
      const from = low(a, own), to = low(b, own), down = Math.max(from, to) < GROUND ? own.filter((v) => a[v * 3 + 1] < from + NEAR && b[v * 3 + 1] < to + NEAR) : [];
      return down.length ? [[0, 2].map((k) => down.reduce((m, v) => m + b[v * 3 + k] - a[v * 3 + k], 0) / down.length)] : [];
    }));
  }
  const off = ([x, z]) => moments.reduce((sum, feet) => sum + (feet.length ? Math.min(...feet.map((f) => Math.hypot(f[0] - x, f[1] - z))) : 0), 0);
  const pace = GOING.includes(move.name) ? moments.flat().map((way) => [off(way), way]).sort((x, y) => x[0] - y[0])[0]?.[1] ?? [0, 0] : [0, 0];
  const long = Math.hypot(...pace), free = Math.max(0.001, long * 0.35), down = moments.filter((feet) => feet.length), held = down.filter((feet) => feet.some((f) => Math.hypot(f[0] - pace[0], f[1] - pace[1]) <= free));
  return { holds: down.length ? Math.round((100 * held.length) / down.length) : 100, pace: long / step };
}

/** { file, facts }: height in metres, what is under the floor in centimetres. */
export function factsOf(glb) {
  const file = readMoving(glb), pieces = piecesOf(file), names = file.json.nodes.map((n) => n.name ?? ""), idle = file.moves.find((m) => m.name === "idle") ?? file.moves[0], every = (p) => Array.from({ length: p.positions.length / 3 }, (_, i) => i);
  const rest = pointsAt(file, pieces, placed(file, idle, 0), every), [low, high] = heights(rest);
  // A hand counts when something that is drawn hangs on it.
  const held = new Set();
  for (const p of pieces) { if (p.skin === undefined) { held.add(names[p.node]); held.add(names[file.parents[p.node]] ?? ""); } else { const own = file.json.skins[p.skin].joints; p.weights.forEach((w, i) => { if (w > 0.5) held.add(names[own[p.joints[i]]]); }); } }
  const hands = ["l", "r"].filter((s) => [...held].some((n) => new RegExp(`^hand_${s}( joint)?$`).test(n))).length;
  // Only the points of boots and feet are soles: the end of a fork on the floor is not. A file without such names is taken whole.
  const FOOT = /boot|foot|toe/i, ofFoot = (p) => { if (p.skin === undefined) { const yes = FOOT.test(`${names[p.node]} ${names[file.parents[p.node]] ?? ""}`); return () => yes; } const own = file.json.skins[p.skin].joints, wide = p.joints.length / (p.positions.length / 3); return (v) => { let most = 0; for (let k = 1; k < wide; k += 1) if (p.weights[v * wide + k] > p.weights[v * wide + most]) most = k; return FOOT.test(names[own[p.joints[v * wide + most]]]); }; };
  const feetOf = (only) => new Map(pieces.map((p, i) => { const is = only ? ofFoot(p) : () => true; return [p, every(p).filter((v) => rest[i][v * 3 + 1] < low + SOLE && is(v)).filter((_, k, all) => k % Math.max(1, Math.floor(all.length / 60)) === 0)]; }));
  const named = feetOf(true), soles = [...named.values()].some((l) => l.length) ? named : feetOf(false);
  let under = 0, lowest = "";
  const still = [], holds = {}, paces = {};
  for (const move of file.moves) {
    if (!move.channels.some((c) => { const wide = c.values.length / c.times.length; return c.path !== "weights" && c.values.some((v, i) => Math.abs(v - c.values[i % wide]) > 0.01); })) still.push(move.name);
    for (let i = 0; i < MOMENTS; i += 1) { const at = heights(pointsAt(file, pieces, placed(file, move, (i / MOMENTS) * move.seconds), some))[0]; if (at < under) { under = at; lowest = move.name; } }
    if (GOING.includes(move.name) || move.name === "idle") { const { holds: much, pace } = stepsOf(file, move, soles, pieces); holds[move.name] = much; if (pace && much >= SURE) paces[move.name] = round(pace); }
  }
  const moves = file.moves.map((m) => m.name);
  const feet = [0, 2].map((k) => { let [least, most] = [Infinity, -Infinity]; pieces.forEach((p, i) => soles.get(p).forEach((v) => { least = Math.min(least, rest[i][v * 3 + k]); most = Math.max(most, rest[i][v * 3 + k]); })); return (least + most) / 2; }), beside = Math.hypot(...feet) / (high - low);
  let wide = 0;
  for (const l of rest) for (let i = 0; i < l.length; i += 3) wide = Math.max(wide, Math.hypot(l[i], l[i + 2]));
  return { file, holds, paces, lowest, exact: high - low, wide, facts: { height: round(high - low), "stands on the floor": Math.abs(low) < 0.02, "turns on the spot": beside < 0.1, "deepest under the floor": round(-under * 100, 1), hands, moves, "how many moves": moves.length, "moves that stand still": still.length,
    ...Object.fromEntries(Object.entries(holds).map(([k, v]) => [`${k} holds the ground`, v])), ...Object.fromEntries(Object.entries(paces).map(([k, v]) => [`speed of ${k}`, v])), ...Object.fromEntries(file.moves.map((m) => [`seconds of ${m.name}`, round(m.seconds)])) } };
}
