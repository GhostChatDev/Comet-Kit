// Runs the person's own JavaScript in a closed room (closed.html) and takes out one thing: a recipe as plain JSON. After 20 seconds the room is gone.
export const SECONDS = 20;
const MOST = 400000;

/** { recipe } or { problem }. What comes out is only data; the maker checks it like any other recipe. */
export function runClosed(code, { seconds = SECONDS, room = new URL("./closed.html", import.meta.url).href } = {}) {
  return new Promise((finish) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    Object.assign(frame, { src: room, hidden: true, title: "Closed room for code" });
    let clock = 0;
    const end = (answer) => { clearTimeout(clock); removeEventListener("message", hear); frame.remove(); finish(answer); };
    function hear({ source, data }) {
      if (source !== frame.contentWindow) return;
      if (data?.ready) { frame.contentWindow.postMessage({ code }, "*"); return; }
      if (data?.problem) return end({ problem: `The code stopped: ${String(data.problem).slice(0, 300)}` });
      if (typeof data?.out !== "string") return end({ problem: 'The code gave nothing back. End it with "return" and a recipe.' });
      if (data.out.length > MOST) return end({ problem: "The code gave back too much." });
      let recipe;
      try { recipe = JSON.parse(data.out); } catch { recipe = null; }
      return end(recipe && typeof recipe === "object" && !Array.isArray(recipe) ? { recipe } : { problem: "The code must return one recipe: an object." });
    }
    addEventListener("message", hear);
    clock = setTimeout(() => end({ problem: `Stopped after ${seconds} seconds.` }), seconds * 1000);
    document.body.append(frame);
  });
}
/** A recipe is JSON and begins with a brace; anything else is code. */
export const isCode = (text) => !text.trim().startsWith("{");
