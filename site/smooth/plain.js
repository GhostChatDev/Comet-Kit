// A stranger's value copied into plain data: objects, lists, words, numbers, true and false.
// Past this copy nothing can throw, lie on a second reading or be too big to walk through.
const MOST = 200000, DEEP = 8, KEYS = 200;
// A thing with one of these words as a key cannot be turned into text safely.
const BARRED = ["__proto__", "toString", "valueOf"];

export function plain(value) {
  let count = 0;
  const no = (why) => { throw new Error(why); };
  const copy = (v, depth) => {
    count += 1;
    if (count > MOST) no("the recipe is far too long");
    if (v === null || v === undefined || typeof v === "number" || typeof v === "boolean") return v;
    if (typeof v === "string") return v.length <= 200 ? v : no("a word in the recipe is longer than 200 letters");
    if (typeof v !== "object") return no("a recipe holds only words, numbers, true, false, lists and sets of words");
    if (depth >= DEEP) return no("the recipe goes more than 8 lists deep");
    if (Array.isArray(v)) {
      const long = v.length;
      if (long > 2000) return no("a list in the recipe is longer than 2000");
      const out = [];
      for (let i = 0; i < long; i += 1) out.push(copy(v[i], depth + 1));
      return out;
    }
    const keys = Object.keys(v);
    if (keys.length > KEYS) return no(`a set of words in the recipe has more than ${KEYS} keys`);
    const out = {};
    for (const key of keys) {
      if (BARRED.includes(key) || key.length > 200) return no(`a recipe may not use the word '${key.slice(0, 30)}' as a key`);
      out[key] = copy(v[key], depth + 1);
    }
    return out;
  };
  return copy(value, 0);
}

/** { data } or { fault }, whatever `value` is. */
export function readPlain(value) {
  try {
    return { data: plain(value) };
  } catch (error) {
    let words = "";
    try { words = String(error.message).slice(0, 120); } catch { /* a thrown thing that has no words */ }
    return { fault: `this recipe cannot be read: ${words || "it is not plain data"}` };
  }
}
