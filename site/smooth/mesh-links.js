// Which triangle corners touch each vertex, kept as linked lists so that two vertices
// can be made into one without new memory.
export function makeLinks(indices, vertexCount) {
  const corners = indices.length;
  const head = new Int32Array(vertexCount).fill(-1), tail = new Int32Array(vertexCount).fill(-1);
  const next = new Int32Array(corners).fill(-1), dead = new Uint8Array(corners / 3);
  for (let c = 0; c < corners; c++) {
    const v = indices[c];
    if (head[v] < 0) head[v] = c; else next[tail[v]] = c;
    tail[v] = c;
  }
  return {
    dead,
    // Fills list with the living triangles at v and returns how many.
    faces(v, list) {
      let n = 0, last = -1;
      for (let c = head[v]; c >= 0; c = next[c]) {
        const f = (c / 3) | 0;
        if (dead[f]) {
          if (last < 0) head[v] = next[c]; else next[last] = next[c];
          continue;
        }
        list[n++] = f; last = c;
      }
      tail[v] = last;
      return n;
    },
    // All corners of `from` now belong to `into`.
    join(into, from) {
      for (let c = head[from]; c >= 0; c = next[c]) indices[c] = into;
      if (head[from] >= 0) {
        if (head[into] < 0) head[into] = head[from]; else next[tail[into]] = head[from];
        tail[into] = tail[from];
      }
      head[from] = tail[from] = -1;
    },
  };
}
