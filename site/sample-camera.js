// The view follows the two fighters and frames them. Sizes in body heights; no canvas here.

export const FIGHTER_TALL = 0.86; // how tall a fighter is drawn, in body heights
const SHARE = 0.53; // of the picture's height, when the two are close
const SIDE = 0.5; // room kept on each side of a fighter for its arms

/** The stretch of floor a fighter needs: [left, right]. A beaten one lies lengthwise. */
export function extent(x, down = false) {
  const side = down ? 0.75 : SIDE;
  return [x - side, x + side];
}

/** The view that fits: { mid, body }, body being pixels for one hero body height. */
export function frameOf(spans, wide, tall) {
  const low = Math.min(...spans.map((s) => s[0])), high = Math.max(...spans.map((s) => s[1]));
  return { mid: (low + high) / 2, body: Math.min((tall * SHARE) / FIGHTER_TALL, wide / (high - low)) };
}

/** One fixed step of the camera from `cam` (null: go there at once) toward the fitting view. */
export function follow(cam, spans, wide, tall) {
  const goal = frameOf(spans, wide, tall);
  if (!cam) return goal;
  const ease = (from, to) => from + (to - from) * 0.07;
  // Easing lags behind, so never let it cut into the two: keep most of each side room in view.
  const low = Math.min(...spans.map((s) => s[0])) + 0.08, high = Math.max(...spans.map((s) => s[1])) - 0.08;
  const body = Math.min(ease(cam.body, goal.body), wide / (high - low)), half = wide / body / 2;
  return { mid: Math.max(high - half, Math.min(low + half, ease(cam.mid, goal.mid))), body };
}
