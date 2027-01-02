// The one hero of Make, Moves and Workshop, kept on this device (the workshop's save).
import { good, readSave, writeSave, KEY } from "./workshop-save.js";
import { heroOf } from "./cast.js";

const OLD = "comet.hero"; // what the Make page kept before: { words, recipe }

/** The page may be refused its storage altogether (a privacy setting). */
export const deviceStore = () => {
  try { if (window.localStorage) return window.localStorage; } catch { /* refused */ }
  return { getItem: () => null, setItem: () => { throw new Error("no storage"); } };
};

/** { recipe, start, look, words?, older?, problem }: the saved hero, an old Make save, or the knight.
 *  The live pages kept two saves with no look and no date: the workshop's hero wins, and the words
 *  last typed on Make come back with it (`older`, so a page can say so). */
export function readHero(store) {
  const { saved, problem } = readSave(store);
  if (saved?.look) return { ...saved, problem };
  let words = "";
  try { words = String(JSON.parse(store.getItem(OLD) || "{}").words || "").trim(); } catch { /* unreadable */ }
  if (saved) return { ...saved, look: "blocks", ...(words && !saved.words ? { words, older: true } : {}), problem };
  if (store.getItem(KEY) !== null) words = "";
  const recipe = heroOf(words || "knight");
  return { recipe, start: recipe, look: "blocks", ...(words ? { words } : {}), problem };
}

/** False when the device will not keep it. */
export const writeHero = (store, hero) => writeSave(store, hero);
/** The line for the person then. */
export const NOT_KEPT = "This browser will not save it: after a reload it is gone.";
/** Can an entry of Undo be shown on a hero page? */
export const goodHero = (hero) => Boolean(hero) && good(hero.recipe);

/** Another tab made another hero: show that one, as soon as this page is looked at. */
export function followHero(store) {
  let changed = false;
  const go = () => { if (changed && !document.hidden) location.reload(); };
  addEventListener("storage", (e) => { if (e.key === KEY && e.newValue !== null) { changed = true; go(); } });
  document.addEventListener("visibilitychange", go);
}
