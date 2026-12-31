// The hero on the stage in any move: standing it in one moment, and drawing a sheet of pictures
// (PNG and JSON) in the look you see, that sheet_sprite.gd plays at the right feet line.
import { rigOf, transformsOf } from "./rig.js";
import { ALL_MOVES, LOOPS, movePose, travelOf } from "./moves-more.js";
import { FACINGS } from "./turn-sheet.js";

export const CELL = 128;
const BLADES = ["sword", "staff", "orb", "tool"];

/** The hero's joints for this look. `scale`: heights in the move table are block cells. */
export function rigFor(drawn) {
  return { ...rigOf(drawn), scale: (drawn.unit || 1) / 2, unit: drawn.unit || 1 };
}

const move3 = ({ m, t }, p) => [0, 1, 2].map((r) => m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2] + t[r]);

// A bow has no string or arrow of its own: while it is drawn they are two thin ribbons, joined by
// a part with no width.
function arrowOf(rig, drawn, t) {
  if (t < 0.2 || t > 0.66) return [];
  const all = transformsOf(rig, movePose(rig, "strike", t));
  const at = (name) => move3(all[name], rig.joints.find((j) => j.name === name).pivot);
  const corners = drawn.parts.filter((p) => p.name === rig.bow).flatMap((p) =>
    [0, 1].map((n) => [p.at[0] + p.size[0] / 2, p.at[2] + n * p.size[2], p.at[1] + p.size[1] / 2]));
  const ends = [1, -1].map((way) => move3(all.hand_l, corners.reduce((a, b) => (way * b[1] > way * a[1] ? b : a))));
  const pull = at("hand_r"), aim = at("hand_l").map((v, i) => v - pull[i]), long = Math.hypot(...aim);
  const thick = (p, by) => [p, [p[0], p[1] + by * (drawn.unit || 1), p[2]]];
  const head = pull.map((v, i) => v + (aim[i] / long) * (long + 5 * (drawn.unit || 1)));
  return [thick(ends[0], 0.4), thick(pull, 0.4), thick(ends[1], 0.4), thick(ends[1], 0), thick(pull, 0), thick(pull, 0.9), thick(head, 0.9)];
}

/** The shape a blow leaves: [[inner, outer], ...] along the path of what is held, or []. */
export function trailOf(rig, drawn, move, t) {
  if (move === "strike" && rig.bow) return arrowOf(rig, drawn, t);
  if (move !== "strike" || t <= 0.47 || t >= 0.66) return [];
  const name = BLADES.find((n) => rig.of[n]);
  if (!name) return [];
  const hand = rig.joints.find((j) => j.name === rig.of[name]).pivot;
  const corners = drawn.parts.filter((p) => p.name === name).flatMap((p) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [p.at[0] + (n & 1) * p.size[0], p.at[2] + ((n >> 1) & 1) * p.size[2], p.at[1] + (n >> 2) * p.size[1]]));
  const reach = (p) => Math.hypot(...p.map((v, i) => v - hand[i]));
  const tip = corners.reduce((a, b) => (reach(b) > reach(a) ? b : a));
  const mid = tip.map((v, i) => (v + hand[i]) / 2);
  const from = Math.max(0.45, t - 0.1), to = Math.min(t, 0.55);
  return Array.from({ length: 7 }, (_, i) => {
    const moved = transformsOf(rig, movePose(rig, move, from + ((to - from) * i) / 6))[rig.of[name]];
    return [move3(moved, mid), move3(moved, tip)];
  });
}

/** Stand the hero in moment `t` of a move; no move stands still. */
export function poseHero(viewer, rig, drawn, move, t) {
  viewer.setPose(move ? transformsOf(rig, movePose(rig, move, t)) : null, rig.of, rig.unit);
  viewer.setTrail(move ? trailOf(rig, drawn, move, t) : [], rig.unit);
}

/** The JSON beside a sheet: one row for each way of facing. */
export function sheetMeta(name, move, views, pivot, travel) {
  return {
    kind: "pixel", name, cell: [CELL, CELL], pivot, tile: false,
    rows: views.map((view, v) => ({ view, clip: move.id, y: v * CELL, frames: move.frames, fps: Math.round((move.frames / move.seconds) * 10) / 10 })),
    travel, // px to move after each picture, so walking feet do not slide
  };
}

/** { canvas, meta } for one move seen 4 or 8 ways. The hero must be on the stage. */
export function heroSheet(viewer, drawn, move, directions = 4) {
  const rig = rigFor(drawn), views = FACINGS[directions];
  const canvas = Object.assign(document.createElement("canvas"), { width: CELL * move.frames, height: CELL * views.length });
  const ctx = canvas.getContext("2d");
  let foot, scale;
  for (let f = 0; f < move.frames; f += 1) {
    poseHero(viewer, rig, drawn, move.id, f / move.frames);
    views.forEach((_, v) => {
      const shot = viewer.capture(CELL, (v * 2 * Math.PI) / directions);
      [foot, scale] = [shot.foot, shot.scale];
      ctx.drawImage(shot.canvas, f * CELL, v * CELL);
    });
  }
  poseHero(viewer, rig, drawn, "", 0);
  const travel = travelOf(rig, move.id, move.frames).map((cells) => Math.round((cells / rig.unit) * scale));
  return { canvas, meta: sheetMeta(drawn.name, move, views, foot, travel) };
}

/** { canvas, meta } with every move, one row for each move and way of facing, for a game that plays them all. */
export function allMovesSheet(viewer, drawn, directions = 4) {
  const sheets = ALL_MOVES.map((move) => ({ move, ...heroSheet(viewer, drawn, move, directions) }));
  const canvas = Object.assign(document.createElement("canvas"), {
    width: Math.max(...sheets.map((s) => s.canvas.width)),
    height: sheets.reduce((n, s) => n + s.canvas.height, 0),
  });
  const ctx = canvas.getContext("2d"), rows = [];
  let y = 0;
  for (const { move, canvas: part, meta } of sheets) {
    ctx.drawImage(part, 0, y);
    const travel = meta.travel.some(Boolean) ? { travel: meta.travel } : {};
    rows.push(...meta.rows.map((row) => ({ ...row, y: row.y + y, loop: LOOPS.includes(move.id), ...travel })));
    y += part.height;
  }
  // The walk's steps stay at the top too, where sheet_sprite.gd reads them.
  return { canvas, meta: { ...sheets.find((s) => s.move.id === "walk").meta, rows } };
}
