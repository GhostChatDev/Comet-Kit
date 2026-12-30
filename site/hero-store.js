// The one hero of Make, Moves and Workshop, kept on this device (the workshop's save).
import { readSave, writeSave, KEY } from "./workshop-save.js";
import { heroOf } from "./cast.js";

const OLD = "comet.hero"; // what the Make page kept before: { words, recipe }

/** The page may be refused its storage altogether (a privacy setting). */
export const deviceStore = () => {
  try { if (window.localStorage) return window.localStorage; } catch { /* refused */ }
  return { getItem: () => null, setItem: () => { throw new Error("no storage"); } };
};

/** { recipe, start, look, words?, problem }: the saved hero, an old Make save, or the knight. */
export function readHero(store) {
  const { saved, problem } = readSave(store);
  if (saved) return { ...saved, look: saved.look || "classic", problem };
  let words = "";
  try { if (store.getItem(KEY) === null) words = String(JSON.parse(store.getItem(OLD) || "{}").words || "").trim(); } catch { /* unreadable */ }
  const recipe = heroOf(words || "knight");
  return { recipe, start: recipe, look: "blocks", ...(words ? { words } : {}), problem };
}

/** False when the device will not keep it. */
export const writeHero = (store, hero) => writeSave(store, hero);
