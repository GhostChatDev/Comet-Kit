// What a person can wear, one small row for each thing. folds: which real cloth of folds.js lies on it.
// thick, hang, fold: against the jacket's own. hem: band, plain, belt or none. sleeve: where it ends
// along the arm (1 the elbow, 2 the wrist). lines: who draws the sewn lines. cloth: of wear-paint.js.
export const TOPS = {
  jacket: { label: "Jacket", thick: 1.5, hang: 1, fold: 0.9, folds: "coat", hem: "band", sleeve: 1.915, cuff: 1, lines: "jacket", cloth: "felt", collar: true },
  shirt: { label: "Shirt", thick: 1, hang: 1, fold: 1, folds: "shirt", hem: "belt", sleeve: 1.915, cuff: 0.8, lines: "shirt", cloth: "linen", collar: true },
  tee: { label: "T-shirt", thick: 1, hang: 1.02, fold: 1, folds: "tee", hem: "plain", sleeve: 0.62, lines: "tee", cloth: "jersey" },
  sweater: { label: "Sweater", thick: 2, hang: 1.06, fold: 1, folds: "sweater", hem: "band", sleeve: 1.915, cuff: 1.5, lines: "knit", cloth: "wool" },
  coat: { label: "Long coat", thick: 1.7, hang: 1, fold: 1, folds: "coat", hem: "none", sleeve: 1.915, cuff: 1.35, lines: "coat", cloth: "felt", collar: true, tail: "coat" },
  dress: { label: "Dress", thick: 0.6, hang: 0.88, fold: 0.55, folds: "shirt", hem: "none", sleeve: 1.915, cuff: 0.7, lines: "dress", cloth: "linen", tail: "dress" },
  sundress: { label: "Summer dress", thick: 0.6, hang: 0.88, fold: 0.55, folds: "shirt", hem: "none", sleeve: 0.42, lines: "dress", cloth: "linen", tail: "sundress" },
  armour: { label: "Armour", thick: 0.75, hang: 0.94, fold: 0.6, folds: "sweater", hem: "belt", sleeve: 1.915, cuff: 0.9, lines: "quilt", cloth: "linen", plates: true },
};
/** wide: of the leg; end: where the cloth stops (1 the knee, 2 the ankle). */
export const BOTTOMS = {
  trousers: { label: "Trousers", wide: 1.06, fold: 1, folds: "trousers" },
  jeans: { label: "Jeans", wide: 0.96, fold: 1, folds: "jeans", cloth: "denim" },
  shorts: { label: "Shorts", wide: 1.08, fold: 0.5, end: 0.8 },
  leggings: { label: "Leggings", wide: 0.82, fold: 0.12, plain: true, cloth: "jersey" },
  skirt: { label: "Skirt", wide: 0.82, fold: 0.12, plain: true, cloth: "jersey", tail: "skirt" },
  longskirt: { label: "Long skirt", wide: 0.82, fold: 0.12, plain: true, cloth: "jersey", tail: "longskirt" },
};
export const HATS = { none: "No hat", beanie: "Woolly hat", cap: "Cap", widehat: "Wide hat", tophat: "Top hat", witchhat: "Witch hat", helmet: "Helmet", crown: "Crown" };
export const BACKS = { none: "No cape", cape: "Cape", shortcape: "Short cape" };

const own = (table, key, first) => (Object.hasOwn(table, key ?? "") ? key : first);

/** The cut of a look: names that are always known, and the rows of the body's own pieces. */
export function cutOf(look = {}) {
  const top = own(TOPS, look.top, "jacket"), tail = TOPS[top].tail;
  let bottom = own(BOTTOMS, look.bottom, "trousers");
  // Under a dress there are leggings; a skirt under a skirt or a coat would only fight it.
  if (tail && (BOTTOMS[bottom].tail || tail !== "coat")) bottom = "leggings";
  return {
    top, bottom, hat: own(HATS, look.hat, "none"), back: own(BACKS, look.back, "none"), tail: tail || BOTTOMS[bottom].tail || null,
    torso: TOPS[top], leg: BOTTOMS[bottom], collar: !!TOPS[top].collar,
  };
}
