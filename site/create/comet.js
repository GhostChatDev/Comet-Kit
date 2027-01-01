// The stage of create.html while nothing stands on it: our logo flying, and how far the making is, from 0 to 100.
// The number is an estimate by steps: each step has its place, the time inside a step only creeps towards its end, and 100 is said only when the thing is there.
export const STEPS = { pick: [1, 12, 3], write: [12, 50, 11], make: [50, 74, 4], measured: [74, 79, 2], look: [79, 96, 5], build: [5, 92, 3] }; // from, to, seconds
const TOP = 97;

/** Counts without a page: step(name) begins a step, after(seconds) gives the whole number now. It never goes back and never says 100 by itself. */
export function counter() {
  let value = 0, to = 0, pace = 1, low = 0, wide = 1; // the piece of the way that belongs to one of several things
  return {
    /** The steps from now on belong to thing `number` of `of`; without numbers they are the whole way again. */
    part(number, of) { [low, wide] = number ? [8 + ((number - 1) / of) * 82, 0.82 / of] : [0, 1]; },
    step(name) { const [from, end, seconds] = [low + STEPS[name][0] * wide, low + STEPS[name][1] * wide, STEPS[name][2]]; value = Math.max(value, from); to = end > value + 1 ? end : value + (TOP - value) * 0.35; pace = seconds; },
    after(seconds) { value += (to - value) * (1 - Math.exp(-seconds / pace)); return Math.floor(value); },
  };
}

const el = (tag, how = {}) => Object.assign(document.createElement(tag), how);
/** Puts the logo and the stars into `box`. start(words) shows the number, step(name) moves on, done() says 100 and leaves, stop() leaves without it. */
export function flyingComet(box, main) {
  const sky = el("div", { className: "sky" }), logo = el("div", { className: "logo" }), percent = el("strong", { className: "percent", textContent: "0%" }), words = el("span"), bar = el("div", { className: "bar" }), fill = el("i"), count = el("div", { className: "count" });
  for (let i = 0; i < 16; i += 1) { const star = el("i"); star.style.cssText = `--way:${((i * 37) % 100) - 50}; --long:${26 + ((i * 29) % 60)}px; --time:${(2.6 + ((i * 7) % 9) * 0.35).toFixed(2)}s; --late:${(-i * 0.61).toFixed(2)}s`; sky.append(star); }
  bar.append(fill); bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", "How far it is"); bar.setAttribute("aria-valuemin", 0); bar.setAttribute("aria-valuemax", 100);
  count.append(percent, words, bar); box.prepend(sky, logo); box.append(count);
  fetch(new URL("../assets/comet-kit.svg", import.meta.url)).then((a) => a.text()).then((text) => logo.append(document.importNode(new DOMParser().parseFromString(text, "image/svg+xml").documentElement, true))).catch(() => {});
  let clock = null, run = 0, last = 0, leaving = 0;
  const show = (n) => { percent.textContent = `${n}%`; fill.style.transform = `scaleX(${n / 100})`; bar.setAttribute("aria-valuenow", n); };
  const tick = (at) => { show(clock.after(Math.max(0, at - last) / 1000)); last = at; run = requestAnimationFrame(tick); };
  const end = () => { cancelAnimationFrame(run); clock = null; };
  return {
    start(text, step) { clearTimeout(leaving); end(); clock = counter(); words.textContent = text; show(0); main.classList.add("making"); clock.step(step); last = performance.now(); run = requestAnimationFrame(tick); },
    step(name) { clock?.step(name); }, part(number, of) { clock?.part(number, of); },
    done() { if (!clock) return; end(); show(100); leaving = setTimeout(() => main.classList.remove("making"), 600); },
    stop() { if (!clock) return; end(); main.classList.remove("making"); },
  };
}
