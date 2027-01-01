// The medieval people of the library.
import { knight } from "./medieval-knight.js";
import { king, queen } from "./medieval-royal.js";
import { wizard, monk } from "./medieval-folk.js";
import { smith, farmer } from "./medieval-craft.js";
import { villager } from "./medieval-village.js";
import { herbalist } from "./medieval-healer.js";
import { guard, rogue } from "./medieval-watch.js";
import { merchant, hunter, bard } from "./medieval-road.js";

export const CAST = [
  { id: "knight", name: "Knight", make: knight },
  { id: "villager", name: "Village woman", make: villager },
  { id: "king", name: "King", make: king },
  { id: "queen", name: "Queen", make: queen },
  { id: "wizard", name: "Wizard", make: wizard },
  { id: "herbalist", name: "Herbalist", make: herbalist },
  { id: "smith", name: "Blacksmith", make: smith },
  { id: "guard", name: "Town guard", make: guard },
  { id: "farmer", name: "Farmer", make: farmer },
  { id: "merchant", name: "Merchant", make: merchant },
  { id: "monk", name: "Monk", make: monk },
  { id: "rogue", name: "Rogue", make: rogue },
  { id: "hunter", name: "Hunter", make: hunter },
  { id: "bard", name: "Bard", make: bard },
];
