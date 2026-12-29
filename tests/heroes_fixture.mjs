// Both kinds of hero, frozen: today's with one "torso", and the one with chest and hips
// halves and a mouth (pull request 50). So both are proven whichever maker is here.
import fs from "node:fs";

const FILE = new URL("./heroes_fixture.json", import.meta.url);

/** A fresh copy: fixture("chest", "wizard"). */
export const fixture = (kind, words) => JSON.parse(fs.readFileSync(FILE, "utf8"))[kind][words];
export const KINDS = ["torso", "chest"];
export const PRESET_WORDS = ["knight", "wizard", "robot", "small hero"];
export const TRUNK = ["torso", "chest_l", "chest_r", "hips_l", "hips_r"];
export const isBody = (name) => TRUNK.includes(name) || name === "belt";
