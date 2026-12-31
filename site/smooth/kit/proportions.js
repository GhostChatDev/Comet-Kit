// How big the head is, how wide the body and how long the legs: what is asked, over what the
// kind has, kept in the ranges that look good. A big one has less head and more leg than a small
// one, for in a picture only the shape can say it.
const within = (v, low, high) => Math.max(low, Math.min(high, v));

export function proportions(w, spec, jitter) {
  const baby = w.age === "baby", size = w.size ?? 1;
  const big = size > 1, small = size < 1 && !baby, tall = (w.legs ?? 1) > 1.15, fat = (w.chub ?? 1) > 1.1;
  const head = (w.head ?? 1) * (spec.head ?? 1) * (baby ? 1.14 : 1) * (w.mood === "cute" ? 1.04 : 1)
    * (big ? 0.88 : small ? 1.11 : 1) * (tall ? 0.91 : 1);
  const chub = (w.chub ?? 1) * (spec.chub ?? 1) * (baby ? 1.06 : 1) * (big ? 1.08 : 1);
  const legs = (w.legs ?? 1) * (spec.legs ?? 1) * (baby ? 0.78 : 1) * (big ? 1.16 : small ? 0.88 : 1) * (tall ? 1.07 : 1);
  return {
    headK: within(jitter(head), 0.85, 1.22), chub: within(jitter(chub), 0.75, 1.32), legK: within(jitter(legs), 0.68, 1.42),
    // A fat one has a pot belly besides being wide.
    fat: fat ? 1.2 : 1,
  };
}
