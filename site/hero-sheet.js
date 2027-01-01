// The hero on the stage in any move: standing it in one moment, and drawing a sheet of pictures
// (PNG and JSON) in the look you see, that sheet_sprite.gd plays at the right feet line.
import { rigOf, transformsOf } from "./rig.js";
import { ALL_MOVES, LOOPS, movePose, travelOf } from "./moves-more.js";
import { FACINGS } from "./turn-sheet.js";

export const CELL = 128;
const BLADES = ["sword", "staff", "orb", "tool"];

/** The hero's joints for this look. `scale`: heights in the move table are block cells. */
export function rigFor(drawn) {
  return { ...rigOf(drawn), scale: (drawn.unit || 1) / 2, unit: drawn.unit || 1, ...(drawn.hem ? { hem: drawn.hem } : {}) };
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

/** Stand the hero in moment `t` of a move; no move stands still. `pose` may stand in for the move's own. */
export function poseHero(viewer, rig, drawn, move, t, pose) {
  viewer.setPose(move ? transformsOf(rig, pose ? pose(t) : movePose(rig, move, t)) : null, rig.of, rig.unit, move ? [move, t] : null);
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

const yawsOf = (directions) => FACINGS[directions].map((_, v) => (v * 2 * Math.PI) / directions);
// The move's poses, with what a hand holds kept above the floor when `held(clip)` is given.
const posesOf = (rig, move, held) => {
  const clip = { id: move.id, frames: move.frames, pose: (t) => (move.play || movePose)(rig, move.id, t) };
  return held ? held(rig, clip).pose : clip.pose;
};

// How far back the camera stands so that no picture of this move is cut: `reach` or further.
function reachOfMove(viewer, rig, drawn, move, pose, directions, reach) {
  if (!viewer.reachFor) return reach;
  for (let f = 0; f < move.frames; f += 1) {
    poseHero(viewer, rig, drawn, move.id, f / move.frames, pose);
    reach = viewer.reachFor(yawsOf(directions), reach);
  }
  return reach;
}

/**
 * { canvas, meta } for one move seen 4 or 8 ways. The hero must be on the stage.
 * `held(rig, clip)` may turn a hand (as site/held-up.mjs does). The camera stands far enough for every
 * move of this hero, so its size is the same on all its sheets; `reach` may set that distance.
 */
export function heroSheet(viewer, drawn, move, directions = 4, { held, reach } = {}) {
  const rig = rigFor(drawn), views = FACINGS[directions], pose = posesOf(rig, move, held);
  const far = reach ?? [...ALL_MOVES, ...(move.play ? [move] : [])].reduce((sofar, other) => reachOfMove(viewer, rig, drawn, other, posesOf(rig, other, held), directions, sofar), 2.8);
  const canvas = Object.assign(document.createElement("canvas"), { width: CELL * move.frames, height: CELL * views.length });
  const ctx = canvas.getContext("2d");
  let foot, scale;
  for (let f = 0; f < move.frames; f += 1) {
    poseHero(viewer, rig, drawn, move.id, f / move.frames, pose);
    yawsOf(directions).forEach((yaw, v) => {
      const shot = viewer.capture(CELL, yaw, 0.5, far);
      [foot, scale] = [shot.foot, shot.scale];
      ctx.drawImage(shot.canvas, f * CELL, v * CELL);
      shot.canvas.width = 0; // a phone keeps the memory of every canvas until it is emptied
    });
  }
  poseHero(viewer, rig, drawn, "", 0);
  const steps = move.speed ? Array(move.frames).fill((move.speed(rig, move.id) * move.seconds) / move.frames) : travelOf(rig, move.id, move.frames);
  const travel = steps.map((cells) => Math.round((cells / rig.unit) * scale));
  return { canvas, meta: sheetMeta(drawn.name, move, views, foot, travel) };
}

const breathe = () => new Promise((done) => setTimeout(done)); // lets the page show and answer

/** { canvas, meta } with every move, one row for each move and way of facing, for a game that plays them all. */
export async function allMovesSheet(viewer, drawn, directions = 4, { held } = {}) {
  const rig = rigFor(drawn);
  let reach = 2.8; // one framing for every move, so the hero keeps its size and its feet line
  for (const move of ALL_MOVES) {
    reach = reachOfMove(viewer, rig, drawn, move, posesOf(rig, move, held), directions, reach);
    await breathe();
  }
  const sheets = [];
  for (const move of ALL_MOVES) {
    sheets.push({ move, ...heroSheet(viewer, drawn, move, directions, { held, reach }) });
    await breathe();
  }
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
    part.width = 0;
  }
  // The walk's steps stay at the top too, where sheet_sprite.gd reads them.
  return { canvas, meta: { ...sheets.find((s) => s.move.id === "walk").meta, rows } };
}
