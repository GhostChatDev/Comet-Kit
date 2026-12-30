// The hard stops while working. The guess in cost.js refuses a big recipe before the start; these
// hold where the guess was wrong. Counted in work done, never in seconds, so the same recipe
// gets the same answer on any machine.
export const MOST_CELLS = 600000; // of one net
export const MOST_WORK = 60e6; // distances asked, each counted by the parts it looked at
export const CELL_WORK = 50; // and each cell of a net, for what is done with its triangles later

export const TOO_MUCH = "This model is too much work: use fewer parts, make big ones smaller, thin ones thicker, or 'fine' lower.";

/** How dear one distance to this part is, beside a ball. */
export function weightOf(part) {
  if (part.shape === "curve") return 1 + part.points.length;
  if (part.shape === "sheet") return 1 + (part.points.length * (part.dents ? 8 : 1)) / 8;
  return 1;
}

export function makeMeter(most = MOST_WORK) {
  const meter = {
    used: 0,
    spend(work) {
      meter.used += work;
      if (meter.used > most) throw new Error(TOO_MUCH);
    },
  };
  return meter;
}

export const noMeter = () => makeMeter(Infinity);
