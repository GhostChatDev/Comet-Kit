// The person's own OpenRouter key. It lives in one variable of this tab: it is never stored, never logged, and goes only to openrouter.ai.
const HOME = "https://openrouter.ai/api/v1";
export const MODELS = [["anthropic/claude-sonnet-5.6", "Claude Sonnet 5.6, good"], ["anthropic/claude-haiku-5.5", "Claude Haiku 5.5, cheapest"], ["anthropic/claude-opus-5.6", "Claude Opus 5.6, best"]];
const SAYS = { 401: "OpenRouter does not know this key.", 402: "This OpenRouter account has no money left.", 403: "OpenRouter refused this request.", 408: "OpenRouter took too long.", 429: "Too many requests at once. Wait a moment." };
// A picture counts as about this many tokens; a letter as a third of one. Both on the high side, because they guard the limit.
const PICTURE = 1600, LETTERS = 3;

export function openRouter({ fetcher = (...a) => fetch(...a) } = {}) {
  let key = "", model = MODELS[0][0], limit = 0.5, spent = 0, prices = null;
  const priceOf = async () => {
    if (!prices) {
      const answer = await fetcher(`${HOME}/models`);
      if (!answer.ok) throw new Error("The prices of OpenRouter did not load, so nothing was sent.");
      prices = new Map((await answer.json()).data.map((m) => [m.id, [Number(m.pricing?.prompt), Number(m.pricing?.completion)]]));
    }
    const own = prices.get(model);
    if (!own?.every((p) => Number.isFinite(p) && p >= 0)) throw new Error(`OpenRouter names no price for ${model}, so nothing was sent.`);
    return own;
  };
  return {
    setKey(text) { key = String(text ?? "").trim(); return key !== ""; }, hasKey: () => key !== "", forget() { key = ""; },
    setModel(id) { model = id; }, setLimit(dollars) { if (Number.isFinite(dollars) && dollars >= 0) limit = dollars; },
    get spent() { return spent; }, get limit() { return limit; },
    /** Asks once. It is refused before anything is sent when the dearest answer could go over the limit. */
    async ask({ system, text, pictures = [], most = 4000 }) {
      if (!key) throw new Error("There is no key. Type your OpenRouter key, or use Copy for my AI.");
      const [into, out] = await priceOf(), dearest = ((system.length + text.length) / LETTERS + pictures.length * PICTURE) * into + most * out;
      if (spent + dearest > limit) throw new Error(`Stopped by your limit: the next step could cost up to $${dearest.toFixed(3)}, and $${Math.max(0, limit - spent).toFixed(3)} of your $${limit.toFixed(2)} is left.`);
      const content = pictures.length ? [{ type: "text", text }, ...pictures.map((url) => ({ type: "image_url", image_url: { url } }))] : text;
      let answer;
      try {
        answer = await fetcher(`${HOME}/chat/completions`, { method: "POST", credentials: "omit", referrerPolicy: "no-referrer", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model, max_tokens: most, usage: { include: true }, messages: [{ role: "system", content: system }, { role: "user", content }] }) });
      } catch { throw new Error("OpenRouter could not be reached. Is this device online?"); }
      if (!answer.ok) throw new Error(SAYS[answer.status] ?? `OpenRouter answered with error ${answer.status}.`);
      const got = await answer.json(), use = got.usage ?? {}, counted = (use.prompt_tokens ?? 0) * into + (use.completion_tokens ?? 0) * out;
      // No bill in the answer: then the dearest case is counted, never nothing.
      const cost = Number.isFinite(use.cost) ? use.cost : counted || dearest;
      spent += cost;
      if (got.error) throw new Error("The AI behind OpenRouter did not answer. Try again, or take another one.");
      return { text: got.choices?.[0]?.message?.content ?? "", cost };
    },
  };
}
