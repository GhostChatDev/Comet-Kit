// Small changes to a head before it is drawn from the side: a hood that leaves the face to be seen, and long hair without gaps.
const HOODS = ["rogue", "monk"], LONG = ["king", "wizard"], RIM = 0.05;

/** Changes the pieces of the person in place. */
export function openFace(person, id) {
  const onHead = (p) => p.points.length && p.bones.every((b) => b.some(([n]) => n === "head" || n === "neck"));
  if (HOODS.includes(id)) { // the largest thing on the head is the hood; its rim goes back behind the eyes
    const hood = person.pieces.filter((p) => onHead(p) && p.points.length > 100 && !p.faces.some((f) => f.c === "skin")).at(-1);
    hood.points = hood.points.map(([x, y, z]) => [x, y, z > RIM ? RIM + (z - RIM) * 0.38 : z]);
  }
  if (id === "mechanic") for (const p of person.pieces) if (p.faces.every((f) => f.c === "red") && p.bones.flat().some(([b]) => b === "thigh_r")) p.points = p.points.map(([x, y, z]) => [x - 0.03, 0.91 - (0.91 - y) * 0.55, z + 0.08]); // her rag hangs at the side, or it is a tail
  if (LONG.includes(id)) for (const p of person.pieces.filter(onHead)) for (const f of p.faces) { // behind the cheek there is hair, not skin
    const z = f.v.reduce((s, i) => s + p.points[i][2], 0) / f.v.length;
    if (/^(skin|skinDeep|earIn)$/.test(f.c) && z < 0.062) f.c = "hair";
  }
}
