// "Design with your AI" on the three hero pages: Make, Moves and Workshop share one hero, so they share one box.
import { aiBox, notes } from "./ai-box.js";
import { heroGuide, readHeroAnswer } from "./ai-guides.js";

/** now(): the words of the hero on the stage, or "". wear({ hero, words, look, text }): show this one; look is null to keep the look. */
export const heroAI = (place, { now, wear }) => aiBox(place, {
  example: "a friendly ice wizard", guide: () => heroGuide(now()),
  take(answer) {
    const got = readHeroAnswer(answer);
    if (got.problem) return got;
    wear(got);
    return { text: `${got.text}${notes(got.warnings)}` };
  },
});
