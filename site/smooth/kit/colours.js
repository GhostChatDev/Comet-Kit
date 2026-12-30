// The colour names of a recipe, filled from the wish's colours or from ones that go with them.
import { mix, shift, partner, belly, deep, irisFor, light } from "./palette.js";

/** `given` are the colours the wish names; `spec` the kind's; `rand` the seed's numbers. */
export function coloursOf(kind, spec, given, person, rand, seeded) {
  // Another seed: the same colour, a little to one side.
  const nudge = (c) => (seeded ? shift(c, (rand() - 0.5) * 16, 0, (rand() - 0.5) * 0.08) : c);
  const main = given.main ?? nudge(spec.main);
  const second = given.second ?? (given.main && !person ? partner(main) : nudge(spec.second));
  const pale = given.belly ?? (!given.main && spec.belly ? spec.belly : belly(main));
  const own = {
    skin: main, belly: pale, accent: second, plate: deep(pale, 0.15), stripe: given.second ?? shift(main, -8, 0.05, -0.17),
    dark: spec.dark && !given.main ? spec.dark : deep(main, 0.45), nose: kind === "dog" || kind === "fox" || kind === "bear" ? "#35201c" : "#f58a9a",
    brow: deep(main, 0.6), lash: deep(main, 0.7), nostril: deep(main, 0.5), blush: mix("#ff6f6a", main, 0.22), pink: "#f58a9a",
    white: "#fdf8ee", mouth: "#5c101c", tongue: "#f4808c", iris: given.eyes ?? irisFor(main, kind), horn: given.horns ?? "#f7e8c4", claw: "#f7e8c4",
  };
  if (person) {
    const tone = ["#f6c29b", "#eab184", "#c98a5e", "#8d5a3b"][seeded ? Math.floor(rand() * 4) : 0];
    const hairs = ["#8a4a22", "#3a2418", "#e6b24c", "#b04a22", "#1f1a1a"];
    const hair = given.hair ?? hairs[seeded ? Math.floor(rand() * hairs.length) : { princess: 2, ninja: 4, pirate: 1, farmer: 3 }[kind] ?? 0];
    Object.assign(own, {
      skin: given.skin ?? tone, hair, brow: deep(hair, 0.3), beard: given.beard ?? "#eeeae2", lips: "#a94a40", tongue: "#e2736f",
      iris: given.eyes ?? "#2f78d0", lash: "#4a2214", blush: "#f67a72",
      shirt: main, "shirt deep": deep(main, 0.22), accent: second, legs: "#2b3350", shoes: given.shoes ?? "#7a4a2b", vest: "#7c2630", gloves: "#8d98ac", dark: "#2a1712", crease: "#4a2c18",
    });
    // The second colour of a farmer is the overalls, of a pirate the stripes and hat.
    if (kind === "farmer") Object.assign(own, { legs: second, accent: second });
    if (kind === "kid") own.legs = deep(second, 0.35);
    if (kind === "astronaut") own.legs = main;
    if (kind === "pirate") Object.assign(own, { legs: "#3a3050", vest: given.second ? deep(second, 0.3) : "#7c2630" });
    if (kind === "wizard") own.legs = deep(main, 0.4);
    if (kind === "ninja") own.legs = main;
    // "A red knight" is red all over: cape, plume and shield too.
    if (kind === "knight" && given.main && !given.second) own.accent = main;
    if (kind === "wizard" && !given.hair) Object.assign(own, { hair: "#e6e2da", brow: "#c9c4ba" });
    if (kind === "astronaut") own.shoes = given.shoes ?? "#8d98ac";
    // A pirate's coat is what is seen over the striped shirt.
    if (kind === "pirate" && given.main) Object.assign(own, { vest: main, shirt: "#f2ead8" });
    if (given.legs) own.legs = given.legs;
  }
  const wing = given.wings ?? (kind === "bird" ? shift(main, 14, 0.05, -0.13) : person ? second : own.accent);
  const hat = given.hat ?? { wizard: main, pirate: "#2f2a3a", farmer: "#e9bf63" }[kind] ?? second;
  Object.assign(own, {
    wing, "wing light": mix(wing, "#ffffff", 0.25), "wing bone": given.wings ? deep(wing, 0.3) : own.skin, "wing deep": deep(wing, 0.25),
    "bee light": mix(given.wings ?? "#bfe4ff", "#ffffff", 0.45),
    hat, "hat band": given.second ?? (kind === "farmer" ? main : "#d8433a"), cape: given.cape ?? (kind === "knight" ? own.accent : second),
    scarf: given.scarf ?? second, "scarf deep": deep(given.scarf ?? second, 0.2), pack: given.pack ?? (kind === "astronaut" ? "#c8cfdc" : deep(second, 0.15)),
    gold: "#ffc93c", star: given.wand ?? "#ffc93c", crown: given.crown ?? "#ffc93c", steel: "#c6d0dd", blade: given.sword ?? "#b4c4d8", frames: given.glasses ?? "#3a2c30",
    leather: "#7a4a2b", "leather light": "#a8713f", wood: "#8a5a30", staff: given.staff ?? "#8a5a30", orb: given.second ?? "#7fe8ff", jewel: "#e8355c",
    "pack light": given.pack ? mix(given.pack, "#ffffff", 0.3) : light(second) > 0.6 ? deep(second, 0.2) : mix(second, "#ffffff", 0.3), "pack deep": deep(given.pack ?? second, 0.4),
    beak: "#f7a828", "beak deep": "#d9801c", crease: "#3a2418", fleck: deep(pale, 0.3), panel: "#3a4458", "pack strap": deep(given.pack ?? second, 0.4),
    "iris light": mix(own.iris, "#fff7a0", 0.55), "iris edge": deep(own.iris, 0.6),
  });
  if (kind === "astronaut") own["pack strap"] = "#8d98ac";
  own.shield = given.shield ?? own.accent;
  return own;
}

/** Only the colours the recipe uses stay in it: a recipe holds at most 40. */
export function pruned(recipe, all) {
  const used = new Set();
  const see = (v) => { if (typeof v === "string" && Object.hasOwn(all, v)) used.add(v); };
  for (const thing of [...recipe.parts, ...recipe.paint, ...recipe.eyes, ...recipe.mouths]) {
    for (const key of ["colour", "inner", "iris", "lash", "lip", "tongue", "inside"]) see(thing[key]);
    see(thing.rim?.colour);
  }
  return Object.fromEntries([...used].sort().map((name) => [name, all[name]]));
}
