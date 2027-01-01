// What each of our 32 pixel people wears and holds, looked at by eye; in brackets the name of the colour that paints it. So that nobody
// promises a hood to somebody who has none: clothes can be coloured here, never added.
export const CAST_WEARS = {
  knight: "helmet, armour and sword (steel), plume and cape (red), tabard and shield (blue), edges (gold), beard (hair)", viking: "bare head, long beard (hair), fur on the shoulders and fur trousers (fur), cape (moss), leather armour, belt and boots (leather), sword, round shield (bronze)",
  wizard: "pointed hat and long robe (robe), stars and hems (gold), long white beard (hair), staff with a crystal (crystal), belt (leather)", monk: "long habit with a hood (brown, shade), rope belt (rope), beard (hair), book (red)",
  bard: "cap (indigo) with a feather, tunic and tights in two halves (coral, indigo), short cape and boot tops (gold), boots (leather), lute (wood)", smith: "bald, beard (brow), shirt (shirt), long apron, gloves and boots (leather), trousers (trousers), hammer (iron)",
  farmer: "straw hat (straw), beard (hair), tunic (tunic), belt and socks (linen), trousers (trousers), boots (leather), fork (wood, iron)", firefighter: "helmet (red), coat and trousers (coat), stripes (stripe), gloves and boots (dark), axe (red)",
  doctor: "glasses, white coat (white), shirt (teal), trousers (navy), shoes (white), stethoscope, clipboard (board)", chef: "tall hat and jacket (white), scarf (red), striped apron (apron), trousers (grey), beard (hair), pan with an egg",
  king: "crown, chain and sceptre (gold), robe (red), cape (white, navy), long beard (hair)", queen: "crown and hems (gold), long dress (plum), white panel in the dress (white), cape (gold), orb (gold, teal)",
  guard: "round helmet and spear point (steel), quilted coat (quilt), tabard (red), trousers (hose), gloves and boots (leather), spear", villager: "long plait (hair), headscarf and bodice (green), blouse and apron (linen), long skirt (rust), shoes, basket with apples (leather)",
  herbalist: "headscarf and shawl (ochre), blouse (linen), bodice and hem (clay), long skirt (moss), herbs (moss2), bowl", merchant: "turban and long coat (teal), robe (saffron), hem and belt (plum), edges and scales (gold), bag (leather)",
  rogue: "hood with a red rim (trim), cloak (cloak), jacket and trousers (shadow), leather armour, gloves and boots (leather), two daggers (steel)", hunter: "bare head without a hood or hat, beard (hair), tunic (moss), leather vest, gloves and boots (leather), fur collar (fur), trousers (hose), arrow feathers (red), long bow (wood)",
  nurse: "cap and trousers and shirt (blue), shoes (white), first aid bag (red)", builder: "hard hat and stripes (yellow), safety vest (orange), shirt (blue), jeans (denim), tool belt and boots (leather), plan (board)",
  mechanic: "cap and toolbox (red), overalls (slate), shirt (white), boots, wrench (silver)", officer: "peaked cap, shirt and trousers (navy), badge (gold), tie, belt and boots (dark), torch",
  clerk: "glasses, suit (suit), shirt (white), tie (red), shoes, briefcase (leather), cup", rider: "bicycle helmet and shoes (orange), rain jacket and backpack (green), sleeves and trousers (grey), gloves (dark), moustache, parcel (card)",
  student: "hoodie (mustard), jeans (jeans), white shoes (white), phone (plum), backpack", runner: "headband and top (coral), shorts (teal), running shoes (lime), bottle (white)",
  teacher: "glasses, coat (forest), skirt and hem (plum, red), tights (dark), shoes (leather), books, apple (red)", elf: "long hair (hair), pointed ears, off-shoulder blouse (cream), bodice (corset), skirt (grey), sash (teal), gloves and boots (leather), bow and arrows",
  fighter: "bare chest, wide trousers (cloth), belt and sash (sash), bandages (dark), beard (hair)", swordsman: "long coat (coat) with a fur collar (fur) and edges (gold), lining (lining), shirt (shirt), tie, gloves, boots, sword, flame in the hand (fire)",
  robot: "white shell (shell), joints (graphite), shoulders, knees and feet (accent), visor and lamp (glow), two antennas", farmhand: "straw hat (straw), checked shirt (red), dungarees (denim), rubber boots (green), beard (hair), small fork (steel)",
};
// What people ask for as if it could be put on; singular, as it stands above.
const THINGS = ["hood", "hat", "cap", "helmet", "crown", "turban", "headscarf", "headband", "cape", "cloak", "coat", "jacket", "robe", "dress", "skirt", "apron", "vest", "tunic", "shirt", "trousers", "jeans", "shorts", "boots", "shoes", "gloves", "scarf", "belt", "tie", "glasses", "beard", "moustache", "mask", "wings", "armour", "shield", "sword", "axe", "bow", "staff", "spear", "hammer", "lantern", "basket", "book", "bag", "backpack", "lute"];
const SAME = { jeans: "trousers", cap: "hat", cloak: "cape", armor: "armour", pants: "trousers", books: "book", helmets: "helmet", shoe: "shoes", boot: "boots", glove: "gloves", shawl: "scarf" };
const wordsOf = (text) => String(text).toLowerCase().match(/[a-z]+/g) ?? [], same = (w) => SAME[w] ?? w;

/** true or false for a thing of the list, undefined for any other word. */
export function castWears(who, thing) {
  const one = same(String(thing).trim().toLowerCase()), all = new Set(wordsOf(CAST_WEARS[who].replace(/without a hood or hat/, "")).map(same));
  if (all.has(one)) return true;
  return THINGS.map(same).includes(one) ? false : undefined;
}
/** The first thing a sentence promises that this person does not wear or hold, or "". */
export const notWorn = (who, sentence) => (/\b(no|not|without)\b/i.test(sentence) ? "" : wordsOf(sentence).find((w) => castWears(who, w) === false) ?? "");
