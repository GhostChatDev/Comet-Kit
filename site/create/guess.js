// Which tool the words mean, when there is no AI to ask: only to choose the guide that is copied. The person sees the guess and can tap another button.
const WHO = "man|woman|girl|boy|child|person|people|hero|smith|knight|wizard|farmer|hunter|archer|ninja|pirate|robot|viking|princess|astronaut|baker|king|queen|explorer|adventurer";
const MOVE = "waves?|waving|danc(?:es?|ing)|kicks?|punch(?:es)?|sneaks?|jumps?|runs?|running|throws?|cheers?";
const WORDS = {
  pack: /\b(game pack|starter pack|godot project)\b|^(?!.*\bfor (?:my|a|an|the|our)\b[^,:;]*\bgame\b).*\b(farm|small|little|whole|tiny|3d) (?:\w+ )?game\b/,
  sprites: new RegExp(`^(?=.*\\b(pixel|sprites?)\\b)(?=.*\\b(${WHO}|chef|bard|monk|guard|merchant|nurse|doctor|teacher|runner|elf|rogue|villager|swordsman)\\b)(?=.*\\b(sheet|directions?|sides|moves|sprites?)\\b)`),
  sheet: /\b(4|8|four|eight)[- ](sides|directions?|views)\b|\b(as a|sprite) strip\b|\bdirection sheet\b/,
  house: /\b(in the (?:toy|anime|clay|felt|paper|candy|crayon|low poly) look)\b|^(?!.*\b(pixels?|sprites?|sounds?|strip|sides|mm|cm|background|print)\b).*\b(cottages?|chairs?|lamps?|shel(?:f|ves)|pine|palm|bush|campfire|snowman|low poly (?:tree|rock|house|boat|tent|shop)|(?:farm|beach|camp|village|market|small) place|small (?:farm|village|beach|camp)\b(?! game)|snow village|night market)\b/,
  sound: /\b(sounds?|noise|click|beep|bang|whoosh|seconds? of)\b/, song: /\b(songs?|music|tune|melody|chiptune|soundtrack)\b/, background: /\b(background|backdrop|skyline|parallax)\b/,
  pixel: /\b(pixels?|sprites?|frames?|\d+ ?x ?\d+ tile|tile)\b/, crusher: /\b(crush|too heavy|lighter version|light version|\w+\.glb (?:light|smaller))\b/,
  part: /\b(mm|millimet\w+|brackets?|screws?|bolts?|nuts?|bearings?|gears?|hooks?|flange|hinge|clamp|mount|housing|spacer|adapter|knob|pulley|module|shaft)\b/,
  painted: /\bpainted\b|\bpicture book\b/, people: new RegExp(`^(?!.*\\b(man|boy|king|child|girl|old)\\b).*(?:\\b(realistic|detailed|fine|lifelike)\\b.*\\b(${WHO})\\b|\\b(${WHO})\\b.*\\b(realistic|lifelike|soft skin)\\b)`),
  hero: new RegExp(`\\b(voxels?|clay|blocks?|blocky|bricks)\\b.*\\b(${WHO})\\b|\\b(${WHO})\\b.*\\b(voxels?|clay|blocks?|blocky|bricks)\\b|^(?!.*\\b(${MOVE})\\b).*\\b(hero|ninja|viking|robot|astronaut)\\b`),
  moves: new RegExp(`\\b(${WHO})\\b.*\\b(${MOVE})\\b`),
  person: /\b(man|woman|girl|boy|child|kid|person|people|smith|knight|wizard|farmer|fisherman|hunter|baker|chef|king|queen|soldier|worker|doctor|pirate|explorer|old (?:man|lady))\b/,
};
export const guess = (idea) => Object.keys(WORDS).find((id) => WORDS[id].test(String(idea).toLowerCase())) ?? "thing";
/** The tool a recipe belongs to, by what it says of itself. */
export const toolOfRecipe = (recipe) => (["part", "pixel", "person", "hero", "people", "painted", "sheet", "background", "house", "crusher"].includes(recipe?.kind) ? recipe.kind : recipe?.kind === "game" ? "pack" : recipe?.kind === "place" ? "house" : recipe?.kind === "music" ? "song" : recipe?.kind === "sprite" ? "sprites" :  typeof recipe?.kind === "string" ? "sound" : "thing");
