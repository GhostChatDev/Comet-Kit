// From words, or a person's numbers, to one GLB with pictures, bones and moves.
import { dressPerson } from "./skin-person.js";
import { personGlb } from "./skin-glb.js";
import { bonesOf, weightsOf } from "./person-bones.js";
import { movesOf } from "./person-moves.js";
import { personFromWords } from "./person-words.js";
import * as hairs from "./body-hair.js";

/** { file: GLB bytes, meshes, person, bones, moves }. `size` is the side of the skin's pictures. */
export async function personFile(who, { size = 1024, wearSize = size } = {}) {
  const { meshes, person } = dressPerson(who, { size, wearSize, hairs }), bones = bonesOf(person), moves = movesOf(bones, person);
  const file = await personGlb(meshes, who.name, { bones, weights: (mesh) => weightsOf(mesh, person), moves });
  return { file, meshes, person, bones, moves };
}

/** The same from a sentence, with what was and was not understood. */
export async function personFromText(text, options = {}) {
  const { person: who, understood, unknown } = personFromWords(text, options);
  return { ...(await personFile(who, options)), who, understood, unknown };
}
