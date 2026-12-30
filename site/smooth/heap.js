// A small queue that always gives the cheapest thing first.
export function heap() {
  const keys = [], items = [];
  const swap = (i, j) => {
    [keys[i], keys[j]] = [keys[j], keys[i]];
    [items[i], items[j]] = [items[j], items[i]];
  };
  return {
    size: () => keys.length,
    push(key, item) {
      keys.push(key);
      items.push(item);
      for (let i = keys.length - 1; i > 0;) {
        const up = (i - 1) >> 1;
        if (keys[up] <= keys[i]) break;
        swap(i, up);
        i = up;
      }
    },
    pop() {
      const top = items[0], key = keys.pop(), item = items.pop();
      if (keys.length) {
        keys[0] = key;
        items[0] = item;
        for (let i = 0; ;) {
          let low = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < keys.length && keys[c] < keys[low]) low = c;
          if (low === i) break;
          swap(i, low);
          i = low;
        }
      }
      return top;
    },
  };
}
