// Which tool the words mean, when there is no AI to ask: only to choose the guide that is copied. The person sees the guess and can tap another button.
const WORDS = {
  sound: /\b(sounds?|noise|click|beep|bang|whoosh|seconds? of)\b/, song: /\b(songs?|music|tune|melody|chiptune|soundtrack)\b/, background: /\b(background|backdrop|skyline|parallax)\b/, pack: /\b(game pack|starter pack|farm game|godot project)\b/,
  pixel: /\b(pixels?|sprites?|frames?|\d+ ?x ?\d+ tile|tile)\b/, crusher: /\b(crush|lighter|too heavy)\b/,
  part: /\b(mm|millimet\w+|brackets?|screws?|bolts?|nuts?|bearings?|gears?|hooks?|flange|hinge|clamp|mount|housing|spacer|adapter|knob|pulley|module|shaft)\b/,
  person: /\b(man|woman|girl|boy|child|kid|person|people|smith|knight|wizard|farmer|fisherman|hunter|baker|chef|king|queen|soldier|worker|doctor|pirate|explorer|old (?:man|lady))\b/,
  house: /\b(in the (?:toy|anime|clay|felt|paper|candy|crayon) look)\b/,
};
export const guess = (idea) => Object.keys(WORDS).find((id) => WORDS[id].test(String(idea).toLowerCase())) ?? "thing";
/** The tool a recipe belongs to, by what it says of itself. */
export const toolOfRecipe = (recipe) => (["part", "pixel", "person"].includes(recipe?.kind) ? recipe.kind : recipe?.kind === "music" ? "song" : typeof recipe?.kind === "string" ? "sound" : "thing");
