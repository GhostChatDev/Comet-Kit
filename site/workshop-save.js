// The workshop's save on this device. Pure: the storage comes in (localStorage on the page).
import { findProblems } from "./recipe-rules.js";
import { isHero } from "./part-groups.js";
import { LOOKS } from "./looks.js";

export const KEY = "comet.workshop"; // the Make page keeps its own under comet.hero
const VERSION = 1;
const FRESH = "Your saved hero could not be read, so we started fresh.";

const good = (recipe) => { try { return findProblems(recipe).length === 0 && isHero(recipe); } catch { return false; } };

/** { saved: { recipe, start, look } | null, problem: "" | a sentence to show }. */
export function readSave(store) {
  try {
    const text = store.getItem(KEY);
    if (text === null) return { saved: null, problem: "" };
    const { v, recipe, start, look } = JSON.parse(text);
    if (v !== VERSION || !good(recipe) || !good(start)) return { saved: null, problem: FRESH };
    // A save from before there were looks has none: the page opens it as it was, classic.
    return { saved: { recipe, start, ...(LOOKS.some((l) => l.id === look) ? { look } : {}) }, problem: "" };
  } catch {
    return { saved: null, problem: FRESH };
  }
}

/** False when the device will not keep it (full, or blocked). */
export function writeSave(store, { recipe, start, look }) {
  try {
    store.setItem(KEY, JSON.stringify({ v: VERSION, recipe, start, look }));
    return true;
  } catch {
    return false;
  }
}
