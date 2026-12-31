// Changes made into meshes: each kind takes its turn at some of them.
import test from "node:test";
import { mixOf } from "./smooth_kit_mixes.mjs";
import { makeRecipe } from "../site/smooth/wish.js";
import { assertSound } from "./smooth_kit_checks.mjs";

for (const [label, wish] of mixOf(1, 4)) test(label, () => assertSound(makeRecipe(wish), label));
