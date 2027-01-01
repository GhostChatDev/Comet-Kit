// What each of our 32 pixel people wears and holds, seen with each colour of each person painted pink;
// in brackets the names of the colours that paint it. "leather.feet" is the leather on the feet only, "leather" all of it. So that nobody
// promises a hood to somebody who has none: clothes can be coloured here, never added.
export const CAST_WEARS = {
  knight: "helmet (steel.head, iron.head), plume (red.head), armour (steel.body, steel.arms, steel.legs, steel.feet, steel.skirt, iron.body, iron.arms, iron.legs, iron.feet), cape (red.cape), its hem (gold.cape), tabard (blue.skirt), shield (blue.held, blue.arms), sword and the rim of the shield (steel.held), edges (gold), beard (hair), belt (leather.belt)",
  viking: "bare head, long beard (hair), fur on the shoulders (fur.body, fur.arms), fur trousers (fur.legs, fur.skirt), cape (moss.cape), its hem (bronze.cape), leather armour (leather.body, leather.arms, leather.legs), boots (leather.feet, dark.feet), belt (dark.belt), tunic (linen), round shield (moss.held, leather.held), sword and the rim of the shield (steel.held)",
  wizard: "pointed hat (robe.head), long robe (robe.body, robe.arms, robe.skirt, deep), sleeves (robe.arms), stars and edges (gold), hem (gold.skirt), long white beard (hair), staff (leather.held), belt (leather.belt), shoes (leather.feet, dark), crystal (crystal.held)",
  monk: "long habit or robe (brown.body, brown.arms, brown.skirt, shade.body, shade.arms, shade.skirt), its hem (shade.skirt), hood (brown.head, shade.head), rope belt (rope), beard (hair), book (red), sandals (wood.feet, dark)",
  bard: "cap (indigo.head), its band (coral.head), feather (gold.head), tunic in two halves (coral.body, indigo.body, indigo.skirt), sleeves (coral.arms, indigo.arms), tights in two halves (coral.legs, indigo.legs), cape (coral.cape), its lining and hem (gold.cape), boot tops (gold.feet), boots (leather.feet, dark.feet), lute (wood)",
  smith: "bald, beard (brow), shirt with short sleeves (shirt), long apron (leather.skirt) with straps and a pocket (shade.body), belt (shade.belt), gloves without fingers (leather.arms), boots (leather.feet, shade.feet), trousers (trousers), hammer (iron.held, steel.held), its handle (wood)",
  farmer: "straw hat (straw), its band and the patches (patch), beard (hair), tunic (tunic), sleeves (tunic.arms), cuffs (linen.arms), belt (linen.belt), hem (linen.skirt), socks and the loose end of the belt (linen.legs), trousers (trousers.legs), pouch (trousers.body), boots (leather.feet, dark), fork (wood, iron)",
  firefighter: "helmet (red.head), axe (red.held, silver.held), its handle (wood), coat (coat.body, coat.arms, coat.skirt), sleeves (coat.arms), trousers (coat.legs, coat.feet), stripes (stripe), gloves (dark.arms), boots (dark.feet), straps (dark.body), air bottle on the back and thin stripes (silver.body)",
  doctor: "glasses, white coat (white.body, white.arms, white.legs, white.skirt, shade.body, shade.arms, shade.legs, shade.skirt), sleeves (white.arms, shade.arms), shirt (teal.body), trousers (navy), shoes (white.feet, shade.feet), stethoscope (dark.body, silver.body), clipboard (board)",
  chef: "tall hat (white.head), jacket (white.body, white.arms, shade.body, shade.arms), sleeves (white.arms, shade.arms), scarf (red), striped apron (apron), its pale stripes (shade.skirt), belt (white.belt), trousers (grey), shoes (dark.feet, shade.feet), beard (hair), pan (dark.held) with an egg",
  king: "crown (gold.head), chain and edges (gold), sceptre (gold.held, navy.held), robe (red), sleeves (red.arms), middle of the robe and its hem (gold.skirt), cape (navy.cape), its lining and edge (white.cape), fur collar (white.body), long beard (hair), belt (dark.belt), shoes (dark.feet)",
  queen: "crown (gold.head), long dress (plum), sleeves (plum.arms), white panel in the dress (white.skirt), collar (white.body, gold.body), cape (teal.cape), its edge (gold.cape), hem (gold.skirt), belt (gold.belt), orb (gold.held, teal.held), shoes (gold.feet, dark)",
  guard: "round helmet (steel.head, iron.head), quilted coat (quilt), its edge (leather.skirt), tabard (red.skirt, red.cape), its hem (white.skirt, white.cape), round shield on the back (red.body, iron.body), gloves and shoulders (leather.arms), boots (leather.feet, dark), belt (leather.belt), trousers (hose.legs), pouch (hose.body), spear shaft (leather.held), spear point (steel.held), its ribbon (red.held), long plait (hair)",
  villager: "long plait (hair), headscarf (green.head), bodice (green.body), blouse (linen.body, linen.arms), sleeves (linen.arms), apron (linen.skirt), edge of the apron (green.skirt), long skirt (rust), its hem (leather.skirt), belt (leather.belt), shoes (leather.feet, dark), basket (straw, leather.arms), apples (apple)",
  herbalist: "headscarf (ochre.head), shawl (ochre.body), blouse (linen.body, linen.arms), sleeves (linen.arms), bodice (clay.body), long skirt (moss), its hem (clay.skirt), belt (leather.belt), shoes (leather.feet, dark), herbs (moss2), bowl (clay.held)",
  merchant: "turban (teal.head), its band (saffron.head), long coat (teal.body, teal.arms, teal.skirt), sleeves (teal.arms), edges of the coat (gold.skirt), robe (saffron.body, saffron.skirt), hem of the robe (plum.skirt), belt (plum.belt), bag (plum.body, leather.body), scales (gold.arms, gold.held), shoes (leather.feet, dark), hair (hair)",
  rogue: "hood (cloak.head, cloak.body, trim.head, shadow.head), cape (cloak.cape, shadow.cape), jacket (shadow.body, shadow.arms, cloak.skirt), sleeves (shadow.arms), trousers (shadow.legs), armour on the chest (leather.body), gloves and shoulders (leather.arms), boots (leather.legs, leather.feet, trim.legs), belt (leather.belt), edges (trim.body, trim.arms), hair (hair), two daggers (steel.held)",
  hunter: "bare head without a hood or hat, beard (hair), tunic (moss), sleeves (moss.arms), leather vest (leather.body), gloves (leather.arms, dark.arms), fur collar (fur.body), boot tops of fur (fur.feet), boots (leather.feet, dark.feet), trousers (hose.legs), belt (dark.belt), strap (dark.body), long bow (wood), arrow feathers (red)",
  nurse: "cap (navy.head), edges (navy.body, navy.arms, navy.legs), shirt (blue.body, blue.arms, blue.skirt), sleeves (blue.arms), trousers (blue.legs), shoes (white.feet, silver.feet), first aid bag (red.held, dark.held)",
  builder: "hard hat or helmet (yellow.head), safety vest (orange), its stripes (yellow.body, silver.body), shirt (blue), sleeves (blue.arms), jeans (denim), knee pads (dark.feet, silver.feet), tool belt (leather.belt, leather.body), boots (leather.feet), beard (hair), tool (silver.held)",
  mechanic: "cap (red.head), toolbox (red.held), overalls (slate), sleeves (slate.arms), collar (navy.head), cuffs (navy.arms, navy.legs), shirt (white.head), belt (leather.belt), gloves (leather.arms), boots (leather.feet, dark.feet), wrench (silver.held)",
  officer: "peaked cap (navy.head), its band (blue.head), its peak (dark.head), shirt (navy.body, navy.arms), sleeves (navy.arms), trousers (navy.legs), badge (gold.body, gold.head), tie and pouches (dark.body), belt (dark.belt), boots (dark.feet), torch (silver.held, gold.held)",
  clerk: "glasses, suit (suit, lapel), jacket (suit.body, suit.arms, suit.skirt, lapel.head, lapel.body, lapel.skirt), trousers (suit.legs), shirt (white.head, white.body), tie (red), shoes (dark.feet), briefcase (leather, dark.held), cup (white.arms, card)",
  rider: "bicycle helmet (orange.head), rain jacket and backpack (green), stripes on the backpack (orange.body), shoulders and gloves (grey.head, grey.arms), trousers (grey.legs), shoes (orange.feet, white.feet), moustache (hair), parcel (card, tape)",
  student: "hoodie (mustard), its hem (plum.skirt), jeans (jeans), shoes (white.feet, coral.feet), backpack (plum.body, coral.body), its straps (dark), phone (plum.arms)",
  runner: "headband (coral.head), top (coral.body), shorts (teal.legs), edges of the shorts (lime.legs), belt (coral.belt, white.body), running shoes (lime.feet, white.feet), socks (white.legs), bottle (white.arms, teal.arms)",
  teacher: "glasses, coat (forest.head, forest.body, forest.arms, forest.legs, forest.skirt), sleeves (forest.arms), skirt (plum, red.skirt), blouse (white.head, white.body), tights (dark.legs), shoes (leather.feet), books (red.held, blue, forest.held), apple (red.arms)",
  elf: "long hair (hair), pointed ears, off-shoulder blouse (cream.body, cream.arms), sleeves (cream.arms), bodice (corset.body), skirt (grey.skirt), boot tops (grey.legs), sash (teal.legs, teal.skirt), belt (leather.skirt, leather.belt, corset.belt), gloves (leather.arms, corset.arms), boots (leather.feet, corset.feet), bow and quiver (leather.body), arrow feathers (teal.body)",
  fighter: "bare chest, wide trousers (cloth.legs), sash (sash), its edge (gold.body), belt (dark.belt, cloth.body), bandages (cloth.arms, cloth.feet), straps (dark.arms, dark.feet), beard (hair)",
  swordsman: "long coat (coat.skirt, coat.arms), sleeves (coat.arms), cuffs (lining.arms), fur collar (fur), edges (gold), lining (lining.skirt), vest (vest.body), shirt (shirt), tie (coat.body), belt (coat.belt), trousers (coat.legs), boots (vest.feet, vest.legs), sword (coat.held), flame in the hand (fire, lining.held)",
  robot: "white shell (shell, shade), joints (graphite), shoulders (accent.arms), feet and knees (accent.feet), visor (glow.head), light on the chest (glow.body), two antennas (steel.head)",
  farmhand: "straw hat (straw.head), its band and the collar (red.head), shirt (red.body, red.arms), sleeves (red.arms), dungarees (denim), rubber boots (green), beard (hair), small fork (steel, wood)",
};
// What people ask for as if it could be put on; singular, as it stands above.
const THINGS = ["hood", "hat", "cap", "helmet", "crown", "turban", "headscarf", "headband", "cape", "cloak", "coat", "jacket", "robe", "dress", "skirt", "apron", "vest", "tunic", "shirt", "trousers", "jeans", "shorts", "boots", "shoes", "gloves", "scarf", "belt", "tie", "glasses", "beard", "moustache", "mask", "wings", "armour", "shield", "sword", "axe", "bow", "staff", "spear", "hammer", "lantern", "basket", "book", "bag", "backpack", "lute"];
// Other things with a colour that somebody may name.
const ROLES = ["hair", "plume", "sleeves", "collar", "fur", "sash", "bodice", "blouse", "hem", "stripes", "overalls", "dungarees", "hoodie", "suit", "turban", "habit", "crystal", "feather", "visor", "shell", "socks", "tights", "toolbox", "parcel", "tabard", "flame", "pouch", "straps", "bandages", "lining", "edges", "top"];
const SAME = { jeans: "trousers", cap: "hat", cloak: "cape", armor: "armour", pants: "trousers", books: "book", helmets: "helmet", shoe: "shoes", boot: "boots", glove: "gloves", shawl: "scarf" };
const wordsOf = (text) => String(text).toLowerCase().match(/[a-z]+/g) ?? [], same = (w) => SAME[w] ?? w;

/** Each thing of one person that has a colour name: a Map of "apron" -> ["leather.skirt"], read from the list above. */
export function thingsOf(who) {
  const out = new Map();
  for (const [, words, names] of (CAST_WEARS[who] || "").matchAll(/(?:^|,)([^,()]+)\(([^)]*)\)/g)) for (const w of wordsOf(words)) if (THINGS.includes(w) || ROLES.includes(w)) for (const one of new Set([w, same(w)])) if (!out.has(one)) out.set(one, names.split(", "));
  return out;
}
/** The list as an AI reads it, short: the brackets stay only where no plain word of it ("boots", "hood") finds the same colours. */
export const wearsInWords = () => Object.fromEntries(Object.entries(CAST_WEARS).map(([who, text]) => {
  const things = thingsOf(who); return [who, text.replace(/([^,()]+)\(([^)]*)\)/g, (all, words, names) => (wordsOf(words).some((w) => things.get(w)?.join(", ") === names) ? words.trimEnd() : all))];
}));
/** New colours for things become new colours for what paints them: { apron: c } -> { "leather.skirt": c }. Other names stay as they are. */
export function spread(who, colours) {
  const things = thingsOf(who), out = {};
  for (const [name, c] of Object.entries(colours)) if (!things.has(name) && !things.has(same(name))) out[name] = c;
  for (const [name, c] of Object.entries(colours)) for (const n of things.get(name) ?? things.get(same(name)) ?? []) out[n] = c;
  return out;
}
/** true or false for a thing of the list, undefined for any other word. */
export function castWears(who, thing) {
  const one = same(String(thing).trim().toLowerCase()), all = new Set(wordsOf(CAST_WEARS[who].replace(/without a hood or hat/, "")).map(same));
  if (all.has(one)) return true;
  return THINGS.map(same).includes(one) ? false : undefined;
}
/** The first thing a sentence promises that this person does not wear or hold, or "". */
export const notWorn = (who, sentence) => (/\b(no|not|without)\b/i.test(sentence) ? "" : wordsOf(sentence).find((w) => castWears(who, w) === false) ?? "");
