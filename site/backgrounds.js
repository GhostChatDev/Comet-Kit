// Moves the layers of a background: each at its own speed behind a walking camera, the particles by themselves.
const big = document.getElementById("big"), save = document.getElementById("save"), picks = document.getElementById("picks");
const pen = big.getContext("2d"), W = big.width, H = big.height;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const list = await (await fetch("./backgrounds/list.json")).json();
let layers = [], camera = 0, seconds = 0, held = null, before = 0, chosen = 0;

const wrap = (v, size) => ((v % size) + size) % size;

function draw() {
  pen.clearRect(0, 0, W, H);
  for (const { picture, scroll, drift } of layers) {
    // The pictures are half the size of the game's, so the particles drift half as far.
    const x = Math.round(wrap(-camera * scroll + drift[0] * seconds / 2, W)), y = Math.round(wrap(drift[1] * seconds / 2, H));
    for (const left of [x - W, x]) for (const top of y ? [y - H, y] : [0]) pen.drawImage(picture, left, top);
  }
}

function tick(now) {
  const step = Math.min(0.05, (now - (before || now)) / 1000);
  before = now;
  if (!still) {
    seconds += step;
    if (held === null) camera += step * 60;
  }
  draw();
  requestAnimationFrame(tick);
}

async function show(item, button) {
  const turn = ++chosen;
  for (const other of picks.children) other.setAttribute("aria-pressed", String(other === button));
  save.href = `./backgrounds/${item.scene}.zip`;
  const loaded = await Promise.all(item.layers.map(async (layer) => {
    const picture = new Image();
    picture.src = `./backgrounds/${layer.file}`;
    await picture.decode();
    return { ...layer, picture };
  }));
  if (turn !== chosen) return;                       // another scene was picked while this one loaded
  layers = loaded;
  big.setAttribute("aria-label", still ? item.name : `${item.name}, moving`);
  big.dataset.scene = item.scene;
  draw();
}

big.addEventListener("pointerdown", (event) => { held = event.clientX; big.setPointerCapture(event.pointerId); });
big.addEventListener("pointermove", (event) => {
  if (held === null) return;
  camera -= (event.clientX - held) * W / big.clientWidth;
  held = event.clientX;
});
for (const end of ["pointerup", "pointercancel"]) big.addEventListener(end, () => { held = null; });

for (const item of list) {
  const button = document.createElement("button"), picture = new Image(320, 180);
  picture.src = `./backgrounds/${item.scene}-small.webp`;
  picture.alt = "";
  button.type = "button";
  button.append(picture, item.name);
  button.addEventListener("click", () => show(item, button));
  picks.append(button);
}
show(list[0], picks.firstElementChild);
requestAnimationFrame(tick);
