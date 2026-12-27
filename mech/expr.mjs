// Named sizes: a number in a part recipe may be a text such as "width/2 - 4".
// A small reader of its own: numbers, names, + - * /, ( ), min() and max(). No eval.

const FUNCTIONS = { min: Math.min, max: Math.max };

/** The value of a number or an expression. Throws an Error with a plain sentence. */
export function evaluate(value, names = {}) {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || value.length > 120) throw new Error(`${JSON.stringify(value)} is not a number or a short sum`);
  const tokens = value.match(/\s*(\d+(?:\.\d+)?|[A-Za-z_]\w*|\S)/g)?.map((t) => t.trim()) ?? [];
  let i = 0;
  const fail = (why) => { throw new Error(`can not work out "${value}": ${why}`); };
  const take = (wanted) => (tokens[i] === wanted ? (i += 1, true) : false);
  function sum() {
    let v = product();
    for (;;) {
      if (take("+")) v += product();
      else if (take("-")) v -= product();
      else return v;
    }
  }
  function product() {
    let v = single();
    for (;;) {
      if (take("*")) v *= single();
      else if (take("/")) v /= single();
      else return v;
    }
  }
  function single() {
    if (take("-")) return -single();
    if (take("(")) {
      const v = sum();
      if (!take(")")) fail("a ) is missing");
      return v;
    }
    const t = tokens[i];
    if (t === undefined) fail("it ends too soon");
    i += 1;
    if (/^\d/.test(t)) return Number(t);
    if (Object.hasOwn(FUNCTIONS, t) && take("(")) {
      const args = [sum()];
      while (take(",")) args.push(sum());
      if (!take(")")) fail("a ) is missing");
      return FUNCTIONS[t](...args);
    }
    if (Object.hasOwn(names, t)) return names[t];
    return fail(`there is no size called "${t}"`);
  }
  const result = sum();
  if (i < tokens.length) fail(`"${tokens[i]}" is one thing too many`);
  if (!Number.isFinite(result)) fail("the result is not a number");
  return result;
}
