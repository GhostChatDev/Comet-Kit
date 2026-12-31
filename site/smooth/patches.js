// For each of the 256 ways the 8 corners of a cell can be inside or outside: which of its
// 12 edges belong to the same piece of surface. One point per piece keeps the mesh closed.
// Corner number: 1 = x, 2 = y, 4 = z.
export const EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7], // along x
  [0, 2], [1, 3], [4, 6], [5, 7], // along y
  [0, 4], [1, 5], [2, 6], [3, 7], // along z
];
const FACES = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]];
const edgeOf = (a, b) => EDGES.findIndex(([c, d]) => (c === a && d === b) || (c === b && d === a));

function piecesOf(mask) {
  const inside = (c) => (mask >> c) & 1;
  const link = [...Array(12).keys()];
  const find = (i) => (link[i] === i ? i : find(link[i]));
  const tie = (a, b) => { link[find(a)] = find(b); };
  for (const face of FACES) {
    const sides = face.map((c, i) => [c, face[(i + 1) % 4]]).filter(([a, b]) => inside(a) !== inside(b));
    if (sides.length === 2) tie(edgeOf(...sides[0]), edgeOf(...sides[1]));
    if (sides.length === 4) { // two inside corners across: each keeps its own piece of surface
      face.forEach((c, i) => {
        if (inside(c)) tie(edgeOf(c, face[(i + 1) % 4]), edgeOf(c, face[(i + 3) % 4]));
      });
    }
  }
  const groups = new Map();
  EDGES.forEach(([a, b], e) => {
    if (inside(a) === inside(b)) return;
    const root = find(e);
    groups.set(root, [...(groups.get(root) || []), e]);
  });
  return [...groups.values()];
}

export const PATCHES = [...Array(256).keys()].map(piecesOf);
