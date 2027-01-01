// Seen neck skin at the scarf's edge: a corner that would sit under the scarf at one slider setting
// and above it at another is nudged a few millimetres, to be one or the other at every setting.
export function settleEdge(skin, cloths, shown, ends, under, normalsOf) {
  const names = ["", ...ends], size = skin.pos.length;
  // What each setting adds to the corners, worked out once.
  const added = (part, k) => {
    const d = new Float32Array(part.pos.length);
    for (const one of k.split(" ")) part.shapes[one]?.forEach((v, i) => { d[i] += v; });
    return d;
  };
  const deltas = names.map((k) => added(skin, k));
  const cloth = names.map((k) => cloths.map((c) => { const d = added(c, k); return { ...c, pos: c.pos.map((v, i) => v + d[i]) }; }));
  const inside = (n, i) => {
    const pos = new Float32Array(size);
    for (let v = 0; v < size; v += 1) pos[v] = skin.pos[v] + deltas[n][v];
    const moved = { ...skin, weld: undefined, pos };
    return under({ ...moved, nor: normalsOf(moved, pos) }, i, cloth[n], -0.0003, n ? 0.001 : 0.002);
  };
  const unsure = (i) => inside(0, i) && !names.every((_, n) => !n || inside(n, i));
  // A nudge tilts its neighbours too, so go round again until nothing is unsure.
  for (let round = 0; round < 5; round += 1) {
    const open = [...shown].filter(unsure);
    if (!open.length) return 0;
    for (const i of open) {
      if (!unsure(i)) continue;
      const was = [skin.pos[i * 3], skin.pos[i * 3 + 1], skin.pos[i * 3 + 2]];
      const put = (c, by) => was.forEach((v, k) => { skin.pos[i * 3 + k] = v + (k === c ? by : 0); });
      if (![2, 4, 6, 9, 12, 16].some((mm) => [1, 2, 0].some((c) => [-1, 1].some((sign) => { put(c, (sign * mm) / 1000); return !unsure(i); })))) put(0, 0);
    }
  }
  return [...shown].filter(unsure).length;
}
