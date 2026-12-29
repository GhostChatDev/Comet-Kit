// The Moves row of the workshop: stand still, idle, walk or strike. Block and voxel heroes only.
import { MOVES, rigOf, poseAt, transformsOf } from "./rig.js";

const byId = (id) => document.getElementById(id);

export function createMoves({ button, viewer }) {
  let rig = null, unit = 1, move = "", since = 0, frame = 0;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** The hero as it is at moment `t` (0 to 1) of a move; "" stands still. */
  function at(id, t) {
    if (rig) viewer.setPose(id ? transformsOf(rig, poseAt(rig, id, t)) : null, rig.of, unit);
  }
  const tick = (now) => {
    since ||= now;
    at(move, (now - since) / 1000 / MOVES.find((m) => m.id === move).seconds % 1);
    frame = requestAnimationFrame(tick);
  };

  function play(id) {
    cancelAnimationFrame(frame);
    [move, since] = [id, 0];
    for (const b of byId("moves").children) b.setAttribute("aria-pressed", String(b.dataset.move === id));
    at("", 0);
    if (!id || !rig) return;
    if (calm()) at(id, 0.55); // one telling moment, no motion
    else frame = requestAnimationFrame(tick);
  }

  /** A new or changed hero: the same move goes on with it. */
  function refresh(drawn) {
    rig = drawn.unit ? rigOf(drawn) : null;
    unit = drawn.unit || 1;
    byId("moves-row").hidden = !rig;
    play(rig ? move : "");
  }

  byId("moves").replaceChildren(...[{ id: "", label: "Still" }, ...MOVES].map(({ id, label }) => button(label, { "data-move": id }, () => {
    if (id) byId("together").click(); // a move is for a whole hero
    play(id);
  })));
  byId("apart").addEventListener("input", () => play(""));
  byId("fully-apart").addEventListener("click", () => play(""));
  return { refresh, play, at, rest: () => play("") };
}
