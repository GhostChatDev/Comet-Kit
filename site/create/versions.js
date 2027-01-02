// Everything made so far, on this device: recipes, plans and small pictures. Never a key.
import { deviceStore } from "../hero-store.js";

const KEY = "comet.create", MOST = 30, KEPT = ["id", "title", "idea", "recipe", "plan", "why", "cost", "opinion", "asked", "done", "thumb", "code", "changed", "n"];
export function versions(store = deviceStore()) {
  let all = [];
  try { const old = JSON.parse(store.getItem(KEY) || "[]"); if (Array.isArray(old)) all = old.filter((v) => v && typeof v === "object" && v.recipe && typeof v.id === "string").slice(0, MOST); } catch { /* unreadable: begin anew */ }
  const keep = () => { for (let most = all.length; most > 0; most = Math.floor(most / 2)) { try { store.setItem(KEY, JSON.stringify(all.slice(0, most))); return; } catch { /* no room: keep fewer */ } } };
  return {
    get all() { return all; },
    /** The same one with something changed, such as its plan. */
    mend(version) { const at = all.findIndex((v) => v.n === version.n); if (at >= 0) { all[at] = Object.fromEntries(KEPT.filter((k) => version[k] !== undefined).map((k) => [k, version[k]])); keep(); } },
    add(version) { const one = Object.fromEntries(KEPT.filter((k) => version[k] !== undefined).map((k) => [k, version[k]])); one.n = Math.max(0, ...all.map((v) => v.n || 0)) + 1; all = [one, ...all].slice(0, MOST); keep(); return one; },
  };
}
