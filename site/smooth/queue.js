// A smallest-first queue of numbered things with a cost. Ties go to the smaller number,
// so the order (and every mesh made with it) is the same each time.
export function makeHeap() {
  const cost = [], id = [];
  const before = (i, j) => cost[i] < cost[j] || (cost[i] === cost[j] && id[i] < id[j]);
  const swap = (i, j) => {
    const c = cost[i], d = id[i];
    cost[i] = cost[j]; id[i] = id[j]; cost[j] = c; id[j] = d;
  };
  return {
    get size() { return cost.length; },
    push(c, what) {
      let i = cost.length;
      cost.push(c); id.push(what);
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (!before(i, up)) break;
        swap(i, up); i = up;
      }
    },
    pop() {
      const best = id[0], c = cost.pop(), d = id.pop(), n = cost.length;
      if (n) {
        cost[0] = c; id[0] = d;
        let i = 0;
        for (;;) {
          let k = 2 * i + 1;
          if (k >= n) break;
          if (k + 1 < n && before(k + 1, k)) k++;
          if (!before(k, i)) break;
          swap(i, k); i = k;
        }
      }
      return best;
    },
  };
}
