// The martial artists: a city with an old school in it.
import { disciple, brawler, bodyguard, kicker } from "./martial-street.js";
import { master, boss, staffer, swordswoman } from "./martial-school.js";

export const CAST = [
  { id: "disciple", name: "Kung fu student", make: disciple },
  { id: "master", name: "Old master", make: master },
  { id: "kicker", name: "Kick fighter", make: kicker },
  { id: "staffer", name: "Staff fighter", make: staffer },
  { id: "swordswoman", name: "Swordswoman", make: swordswoman },
  { id: "brawler", name: "Street brawler", make: brawler },
  { id: "bodyguard", name: "Bodyguard", make: bodyguard },
  { id: "boss", name: "The boss", make: boss },
];
