// The person's own OpenRouter key. It lives in one variable of this tab: it is never stored, never logged, and goes only to openrouter.ai.
const HOME = "https://openrouter.ai/api/v1";
export const MODELS = [["anthropic/claude-sonnet-5.6", "Claude Sonnet 5.6, good"], ["anthropic/claude-haiku-5.5", "Claude Haiku 5.5, cheapest"], ["anthropic/claude-opus-5.6", "Claude Opus 5.6, best"]];
const SAYS = { 401: "OpenRouter does not know this key.", 402: "This OpenRouter account has no money left.", 403: "OpenRouter refused this request.", 408: "OpenRouter took too long.", 429: "Too many requests at once. Wait a moment." };
// A picture counts as about this many tokens; a letter as a third of one. Both on the high side, because they guard the limit.
const PICTURE = 1600, LETTERS = 3, PATIENCE = 180000; // milliseconds for one answer

/** `work`, or an error as soon as `signal` says stop. */
const until = (work, signal) => new Promise((done, no) => { const stop = () => no(signal.reason); if (signal.aborted) stop(); signal.addEventListener("abort", stop, { once: true }); Promise.resolve(work).then(done, no).finally(() => signal.removeEventListener("abort", stop)); });

export function openRouter({ fetcher = (...a) => fetch(...a), patience = PATIENCE } = {}) {
  let key = "", model = MODELS[0][0], limit = 0.5, spent = 0, prices = null;
  const priceOf = async (signal) => {
    if (!prices) {
      const answer = await until(fetcher(`${HOME}/models`), signal);
      if (!answer.ok) throw new Error("The prices of OpenRouter did not load, so nothing was sent.");
      prices = new Map((await until(answer.json(), signal)).data.map((m) => [m.id, [Number(m.pricing?.prompt), Number(m.pricing?.completion)]]));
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
    async ask({ system, text, pictures = [], most = 4000, signal: stop }) {
      if (!key) throw new Error("There is no key. Type your OpenRouter key, or use Copy for my AI.");
      const late = new AbortController(), clock = setTimeout(() => late.abort(new Error("OpenRouter took too long, so this was stopped.")), patience), signal = stop ? AbortSignal.any([stop, late.signal]) : late.signal;
      try { return await this.send({ system, text, pictures, most, signal }); } finally { clearTimeout(clock); }
    },
    async send({ system, text, pictures, most, signal }) {
      const [into, out] = await priceOf(signal), dearest = ((system.length + text.length) / LETTERS + pictures.length * PICTURE) * into + most * out;
      if (spent + dearest > limit) throw new Error(`Stopped by your limit: the next step could cost up to $${dearest.toFixed(3)}, and $${Math.max(0, limit - spent).toFixed(3)} of your $${limit.toFixed(2)} is left.`);
      const content = pictures.length ? [{ type: "text", text }, ...pictures.map((url) => ({ type: "image_url", image_url: { url } }))] : text;
      let answer;
      try {
        answer = await until(fetcher(`${HOME}/chat/completions`, { signal, method: "POST", credentials: "omit", referrerPolicy: "no-referrer", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model, max_tokens: most, usage: { include: true }, messages: [{ role: "system", content: system }, { role: "user", content }] }) }), signal);
      } catch { if (signal.aborted) { spent += dearest; throw signal.reason; } throw new Error("OpenRouter could not be reached. Is this device online?"); }
      if (!answer.ok) throw new Error(SAYS[answer.status] ?? `OpenRouter answered with error ${answer.status}.`);
      // An answer that breaks off was paid for all the same: the dearest case is counted.
      let got;
      try { got = await until(answer.json(), signal); } catch { /* said below */ }
      if (!got || typeof got !== "object") { spent += dearest; throw signal.aborted ? signal.reason : new Error("The answer of OpenRouter broke off. Try again."); }
      const use = got.usage ?? {}, counted = (use.prompt_tokens ?? 0) * into + (use.completion_tokens ?? 0) * out;
      // No bill in the answer: then the dearest case is counted, never nothing.
      const cost = Number.isFinite(use.cost) && use.cost >= 0 ? use.cost : counted > 0 ? counted : dearest;
      spent += cost;
      if (got.error) throw new Error("The AI behind OpenRouter did not answer. Try again, or take another one.");
      return { text: got.choices?.[0]?.message?.content ?? "", cost };
    },
  };
}
