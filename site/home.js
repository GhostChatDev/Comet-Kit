import { kitUrl } from "./kit-paths.js";

// Load the home page's own GIFs only when they approach the screen, and upgrade
// turning things to live 60 Hz canvases when Web/device motion is allowed.
const pictures = document.querySelectorAll("img.lazy-gif[data-src]");
const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const liveTurns = [];

const show = (image) => {
  const src = image.dataset.src;
  image.src = src;
  delete image.dataset.src;
  const match = !reducedMotion && src?.match(/\/assets\/gifs\/([a-z_]+)\.gif$/);
  if (match) upgradeTurn(image, match[1] === "barn_small" ? "barn" : match[1]);
};

let enginePromise = null;
const loadEngines = () => (enginePromise ??= Promise.all([
  import("./recipe-export.js"),
  import("./lit.js"),
]).then(([exp, lit]) => ({ exportRecipe: exp.exportRecipe, drawLit: lit.drawLit, newScreen: lit.newScreen })));

const canvasOf = ({ rgba, width, height }) => {
  const c = Object.assign(document.createElement("canvas"), { width, height });
  c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length), width, height), 0, 0);
  return c;
};

let rafId = 0;
let lastTime = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (liveTurns.length && !document.hidden) {
    liveTurns[0].newScreen(8);
    for (const item of liveTurns) {
      if (!item.visible) continue;
      item.turn += dt * item.speed;
      const { canvas, img, light, meta, scale, y, drawLit } = item;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#86ab5c";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawLit(ctx, img, light, meta, canvas.width / 2, y, item.turn, scale, { steps: 128 });
    }
  }
  rafId = requestAnimationFrame(tick);
}

const visObserver = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const item = liveTurns.find((x) => x.canvas === entry.target);
    if (item) item.visible = entry.isIntersecting;
  }
}) : null;

async function upgradeTurn(image, name) {
  try {
    const [{ exportRecipe, drawLit, newScreen }, reply] = await Promise.all([
      loadEngines(),
      fetch(await kitUrl(`templates/${name}/recipe.json`)),
    ]);
    if (!reply.ok) return;
    const made = exportRecipe(await reply.json());
    const isHero = name === "barn" && (Number(image.getAttribute("width")) || 0) >= 400;
    const size = isHero ? 240 : Math.min(180, Math.max(120, Number(image.getAttribute("width")) || 120));
    const canvas = Object.assign(document.createElement("canvas"), {
      width: size, height: size, className: "live-turn",
    });
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", image.alt || `${name} turning`);
    canvas.style.cssText = "display:block;width:100%;height:auto;aspect-ratio:1;border-radius:8px;background:#86ab5c;image-rendering:pixelated;";
    if (isHero) {
      canvas.style.height = image.clientHeight ? `${image.clientHeight}px` : "480px";
      canvas.style.objectFit = "contain";
    }
    const across = Math.hypot(made.meta.slice_w, made.meta.slice_h);
    const tall = across * made.meta.squash + made.meta.count * made.meta.spacing;
    const scale = Math.max(1, Math.floor(Math.min(size / across, size / tall) * 0.9));
    const y = Math.round(size / 2 + (made.meta.count * made.meta.spacing * scale) / 2);
    const item = {
      canvas, img: canvasOf(made.strip), light: canvasOf(made.light), meta: made.meta,
      scale, y, drawLit, newScreen, turn: 0.4, speed: 0.95, visible: true,
    };
    image.replaceWith(canvas);
    liveTurns.push(item);
    visObserver?.observe(canvas);
    if (!rafId) rafId = requestAnimationFrame(tick);
  } catch { /* keep the fallback GIF */ }
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      show(entry.target);
    }
  }, { rootMargin: "200px" });
  pictures.forEach((image) => observer.observe(image));
} else {
  pictures.forEach(show);
}
