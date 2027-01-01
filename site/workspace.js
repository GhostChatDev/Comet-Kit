// The workshop's tool bar: each tool brings its part of the one panel into view and is lit while
// that part is the one you see.
export function createWorkspace() {
  const panel = document.getElementById("panel");
  const tools = [...document.querySelectorAll("[data-go]")];
  const part = (id) => panel.querySelector(`[data-tool="${id}"]`);
  const at = (el) => el.getBoundingClientRect().top - panel.getBoundingClientRect().top;
  const light = () => {
    const seen = tools.filter((b) => at(part(b.dataset.go)) <= 80).at(-1) || tools[0];
    const end = panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 2;
    for (const b of tools) b.setAttribute("aria-pressed", String(b === (end && panel.scrollTop ? tools.at(-1) : seen)));
  };
  const space = document.querySelector(".workspace");
  for (const b of tools) b.addEventListener("click", () => {
    space.toggleAttribute("data-open", b.dataset.go !== "hero"); // on a phone the hero gives the tool more room
    panel.scrollTo({ top: panel.scrollTop + at(part(b.dataset.go)), behavior: "instant" }); // a slide would be stopped by the next quick tap
  });
  panel.addEventListener("scroll", light, { passive: true });
  light();
}
