// "Design with your AI": the same three steps in every studio. Say what you want, give the instruction to your own AI, paste
// its answer. Nothing is sent anywhere by this page: the person carries the words, so it needs no key and costs nothing here.
import { parseAIAnswer } from "./ai-handoff.js";

const make = (tag, how = {}, ...inside) => { const e = Object.assign(document.createElement(tag), how); e.append(...inside); return e; };

/**
 * place: where the box goes. example: a wish as a hint. guide(): the instruction for the AI, its last words are added here.
 * take(recipe): builds it and gives back { text } or { problem }.
 */
export function aiBox(place, { example, guide, take, title = "Design with your AI" }) {
  const wish = make("input", { type: "text", maxLength: 400, placeholder: example, autocomplete: "off", id: "ai-wish" }), answer = make("textarea", { rows: 3, placeholder: "Paste the answer here", id: "ai-answer" });
  const copy = make("button", { type: "button", className: "btn", id: "ai-copy", textContent: "Copy for my AI" }), build = make("button", { type: "button", className: "btn primary", id: "ai-build", textContent: "Build it" }), said = make("p", { id: "ai-said", className: "ai-said" });
  said.setAttribute("role", "status"); said.setAttribute("aria-live", "polite");
  const say = (text, bad = false) => { said.textContent = text; said.classList.toggle("error", bad); };
  const box = make("details", { className: "ai-box", id: "ai-box" }, make("summary", { textContent: title }),
    make("label", { htmlFor: "ai-wish", textContent: "1. What do you want?" }), wish, copy,
    make("p", { textContent: "2. Paste it into your AI (Claude, ChatGPT, Ghost Chat...) and copy its answer." }),
    make("label", { htmlFor: "ai-answer", textContent: "3. Paste the answer" }), answer, build, said);

  copy.addEventListener("click", async () => {
    if (!wish.value.trim()) { say("First say what you want.", true); wish.focus(); return; }
    const text = `${guide()}\n\nMake: ${wish.value.trim().replace(/\s+/g, " ")}`;
    try { await navigator.clipboard.writeText(text); say("Copied. Paste it into your AI, then bring its answer back here."); } catch {
      // No right to copy: the words stand in the box, chosen, so that a finger can take them.
      answer.value = text; answer.focus(); answer.select(); say("Copy the words in the box, paste them into your AI, then put its answer in the same box.");
    }
  });
  build.addEventListener("click", async () => {
    const got = parseAIAnswer(answer.value);
    if (!got.ok) { say(got.reason === "instruction" ? got.message : "I could not read that. Paste the whole answer of your AI.", true); return; }
    try { const done = await take(got.recipe); say(done.problem || done.text, Boolean(done.problem)); } catch (e) { say(`This did not work: ${e.message}`, true); }
  });
  place.append(box);
  return { say };
}
/** Warnings of a recipe as one short line. */
export const notes = (warnings) => (warnings.length ? ` ${warnings.slice(0, 4).join(". ")}.${warnings.length > 4 ? ` And ${warnings.length - 4} more.` : ""}` : "");
