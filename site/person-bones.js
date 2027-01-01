// The bones of a studio person, parents before children. Moves and the saved file name them.
const side = (s) => [`upperarm_${s}`, `forearm_${s}`, `hand_${s}`, ...["index", "middle", "ring", "little", "thumb"].flatMap((f) => [`${f}_${s}`, `${f}2_${s}`]), `thigh_${s}`, `shin_${s}`, `foot_${s}`, `toe_${s}`];
export const BONES = ["hips", "spine", "chest", "neck", "head", ...side("l"), ...side("r"), "tail1", "tail2"];
const above = (n) => {
  const s = n.slice(-2), base = n.slice(0, -2);
  if (["_l", "_r"].includes(s)) {
    if (base === "upperarm") return "chest";
    if (base === "thigh") return "hips";
    if (base.endsWith("2")) return `${base.slice(0, -1)}${s}`;
    const chain = { forearm: "upperarm", hand: "forearm", shin: "thigh", foot: "shin", toe: "foot" };
    return `${chain[base] || "hand"}${s}`;
  }
  return { hips: null, spine: "hips", chest: "spine", neck: "chest", head: "neck", tail1: "head", tail2: "tail1" }[n];
};
export const PARENTS = BONES.map((n) => (above(n) ? BONES.indexOf(above(n)) : -1));
