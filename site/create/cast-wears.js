// What each of our 32 pixel people wears and holds, seen with each colour of each person painted pink;
// in brackets the names of the colours that paint it. Some tones of the sheets belong to two things: then it says "also". So that nobody
// promises a hood to somebody who has none: clothes can be coloured here, never added.
export const CAST_WEARS = {
  knight: "helmet, armour and sword (steel, iron), plume and cape (red), tabard and shield (blue), edges (gold), beard (hair), belt (leather)",
  viking: "bare head, long beard (skinDeep, hair), fur on the shoulders and fur trousers (fur), cape (moss), leather armour and boots (leather, dark), tunic and sword (linen), round shield (steel, bronze)",
  wizard: "pointed hat and long robe (robe), stars and hems (gold), long white beard (hair), staff and belt (leather), crystal (crystal)",
  monk: "long habit with a hood (shade, brown), rope belt (rope), beard (hair), book (red)",
  bard: "cap (indigo) with a feather, tunic and tights in two halves (coral, indigo), short cape and boot tops (gold), boots (leather), lute (wood)",
  smith: "bald, beard (brow), shirt with short sleeves (shirt), long apron (leather.skirt) with straps and a pocket (shade.body), belt (shade.belt), gloves without fingers (leather.arms), boots (leather.feet, shade.feet), trousers (trousers), hammer (iron.held, steel.held), its handle (wood)",
  farmer: "straw hat (straw), beard and also the shadows of the trousers (hair), tunic (tunic), belt and socks (linen), trousers (trousers), boots (leather), fork (wood, iron)",
  firefighter: "helmet and axe (red), coat and trousers (coat), stripes (stripe), gloves and boots (dark, silver)",
  doctor: "glasses, white coat and shoes (white), its inside (shade), shirt (teal), trousers (navy), stethoscope (dark), clipboard (board)",
  chef: "tall hat and jacket (white), scarf (red), striped apron (apron), its pale stripes and also the trousers (shade), edges of the trousers (grey), beard (hair), pan with an egg",
  king: "crown, chain, sceptre and the middle of the robe (gold), robe (red), cape and collar (white), long beard (hair), belt and shoes (dark)",
  queen: "crown, hems and cape (gold), long dress (plum), white panel in the dress and collar (white), orb (gold, teal)",
  guard: "round helmet (steel, iron), quilted coat (quilt), tabard (red), trousers (hose), gloves, boots and the shaft of the spear (leather), spear point (steel), long plait (hair)",
  villager: "long plait and also the left part of the skirt (hair), headscarf and bodice (green), blouse and apron (linen), long skirt (rust), its hem, shoes and basket (leather)",
  herbalist: "headscarf and shawl (ochre), blouse (linen), bodice and hem (clay), long skirt (moss), herbs (moss2), bowl",
  merchant: "turban and long coat (teal), robe (saffron), hem, belt and bag (plum), edges and scales (gold)",
  rogue: "hood (cloak.head, trim.head, cloak.body), cape (cloak.cape, shadow.cape), jacket (shadow.head, shadow.arms, cloak.skirt), trousers (shadow.legs), armour on the chest (leather.body), gloves and shoulders (leather.arms), boots (leather.legs, leather.feet, trim.legs), belt (leather.belt), hair (hair), two daggers (steel)",
  hunter: "bare head without a hood or hat, beard (hair), tunic (moss), leather vest, gloves, boots and long bow (leather), fur collar and boot tops (fur), trousers (hose), belt (dark), arrow feathers (red)",
  nurse: "cap and edges (navy), shirt and trousers (blue), shoes (white), first aid bag (red, dark)",
  builder: "hard hat or helmet and stripes (yellow), safety vest (orange), shirt (blue), jeans (denim, silver), tool belt (leather), boots and also the beard (hair, leather)",
  mechanic: "cap and toolbox (red), overalls (slate, navy), shirt (white), belt, gloves and boots (leather), wrench (silver)",
  officer: "peaked cap, shirt and trousers (navy), badge (gold), tie, belt and boots (dark), torch",
  clerk: "glasses, suit (suit, lapel), shirt (white), tie (red), shoes (dark), briefcase (dark, skinDeep), cup",
  rider: "bicycle helmet and shoes (orange), rain jacket and backpack (green), its shoulders, trousers and gloves (grey), moustache, parcel (card)",
  student: "hoodie (mustard), jeans (jeans), shoes (white), phone and cuffs (plum), backpack (dark)",
  runner: "headband and top (coral), shorts (teal), running shoes (lime), bottle and socks (white)",
  teacher: "glasses, coat (forest), skirt (plum, red), blouse and also the tights (white), edges of the tights (dark), shoes (leather), books, apple (red)",
  elf: "long hair (hair), pointed ears, off-shoulder blouse (cream), bodice (corset), skirt and boot tops (grey), sash (teal), gloves and boots share the colour of the skin (skin), bow and arrows",
  fighter: "bare chest, wide trousers (cloth), sash (sash), belt and bandages (dark), beard (hair)",
  swordsman: "long coat in two colours (shirt, coat), fur collar (fur), edges (gold), lining (lining), vest and boots (vest), tie, gloves, sword, flame in the hand (fire)",
  robot: "white shell (shell), joints (graphite), shoulders, knees and feet (accent), visor (glow), two antennas (steel)",
  farmhand: "straw hat (straw), shirt (red), dungarees (denim), rubber boots (green), beard (hair), small fork (steel)",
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
