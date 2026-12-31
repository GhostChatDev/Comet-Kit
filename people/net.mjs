// The one net all people share, with what the clothes, the hair and the page need to know of it.
import { personNet, numbers } from "./form/person-net.js";
import { neighbours, calmNormals, kindOf } from "./wear-pieces.mjs";

const FINGERS = ["index", "middle", "ring", "little", "thumb"];

export function baseNet(options) {
  const net = personNet(numbers(), options), { verts, faces } = net;
  net.near = neighbours(faces, verts.length);
  net.calm = calmNormals(net.normals, net.near);
  net.used = new Set(faces.flatMap((f) => f.v));
  // Which limb each corner is on; where two meet the outer one wins.
  net.limb = verts.map(() => "body");
  const rank = { body: 0, leg: 1, arm: 1, foot: 2, hand: 2, head: 3 };
  for (const f of faces) {
    let kind = kindOf(f);
    if (FINGERS.includes(kind)) kind = "hand";
    if (["ear", "mouth", "crown"].includes(kind) || (kind === "body" && !f.r)) kind = "head";
    for (const v of f.v) if (rank[kind] > rank[net.limb[v]]) net.limb[v] = kind;
  }
  return net;
}
