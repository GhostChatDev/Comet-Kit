// site/models.html: the saved ready-made heroes as pictures, by style, to open or download.

// models/ sits beside the page in dist/site, and one level above it in the repository.
const MODELS = /\/site\/[^/]*$/.test(location.pathname) ? "../models/" : "./models/";
const STYLES = { blocks: "Blocks", voxels: "Voxels" };

const make = (tag, attrs = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), attrs);
  element.append(...children);
  return element;
};

function card({ name, hero, style, file, picture, triangles, bytes }) {
  const open = make("a", { className: "btn", href: `./workshop.html?hero=${hero}&look=${style}`, textContent: "Open" });
  const get = make("a", { className: "btn primary", href: MODELS + file, download: `${hero}-${style}.glb`, textContent: "Download" });
  open.setAttribute("aria-label", `Open ${name}, ${STYLES[style]}`);
  get.setAttribute("aria-label", `Download ${name}, ${STYLES[style]}`);
  return make("article", { className: "card" },
    make("img", { src: MODELS + picture, alt: `${name}, ${STYLES[style]}`, width: 256, height: 256, loading: "lazy" }),
    make("h3", { textContent: name }),
    make("p", { className: "muted", textContent: `${triangles.toLocaleString("en")} triangles · ${Math.round(bytes / 1024)} KB` }),
    make("div", { className: "row" }, open, get));
}

async function begin() {
  const response = await fetch(`${MODELS}list.json`);
  if (!response.ok) throw new Error(`the list is missing (${response.status})`);
  const { models } = await response.json();
  document.getElementById("styles").replaceChildren(...Object.entries(STYLES).map(([style, label]) =>
    make("section", {}, make("h2", { textContent: label }), make("div", { className: "cards" }, ...models.filter((m) => m.style === style).map(card)))));
  document.getElementById("status").textContent = `${models.length} models.`;
  window.__modelsReady = true;
}

begin().catch((err) => {
  document.getElementById("status").textContent = `The models did not load: ${err.message}`;
  console.error(err);
});
