// The "Swap parts" card: pick a place, then whose part goes there.
import { PLACES, swapPart, surprise, wornChoice } from "./part-swap.js";
import { castLibrary } from "./cast.js";

const byId = (id) => document.getElementById(id);
const LABELS = { head: "Head", headwear: "Headwear", body: "Body", arms: "Arms", legs: "Legs", back: "Back", held: "Held item" };
const MAX_SEED = 999999;

/** `recipe()` gives the hero on the page; `change(next, text)` shows the new one (and keeps Undo). */
export function createSwap({ button, recipe, change, replace, picture }) {
  const library = castLibrary();
  let place = "head";
  const match = () => byId("match").checked;

  function show() {
    for (const b of byId("places").children) b.setAttribute("aria-pressed", String(b.dataset.place === place));
    const on = wornChoice(recipe(), place, library, match()); // one choice lights up, never two
    byId("choices").replaceChildren(...library[place].map((choice, i) => {
      const worn = swapPart(recipe(), place, choice.id, { match: match(), library });
      const b = button(choice.label, { "data-choice": choice.id, "aria-pressed": String(choice.id === on) }, () => {
        change(swapPart(recipe(), place, choice.id, { match: match(), library }), `${LABELS[place]}: ${choice.label}.`);
        byId("choices").querySelector(`[data-choice="${choice.id}"]`).focus();
      });
      picture(b, worn, i === 0, place);
      return b;
    }));
  }

  function choose(next) {
    if (!next) return;
    place = next;
    show();
  }

  function make(seed) {
    byId("seed").value = String(seed);
    replace(surprise(seed, { library }), `Surprise hero number ${seed}. Type the number again to get the same hero.`);
  }

  byId("places").replaceChildren(...PLACES.map((p) => button(LABELS[p], { "data-place": p }, () => choose(p))));
  byId("match").addEventListener("change", show);
  byId("surprise").addEventListener("click", () => make(1 + (crypto.getRandomValues(new Uint32Array(1))[0] % MAX_SEED)));
  byId("seed-form").addEventListener("submit", (e) => {
    e.preventDefault();
    make(Math.min(MAX_SEED, Math.max(1, Math.floor(Number(byId("seed").value)) || 1)));
  });
  return { show, choose };
}
