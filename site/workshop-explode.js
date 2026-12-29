// The slider of the Hero Workshop: pull the pieces apart, name them, save the picture.
import { piecesOf, explodeOffsets } from "./explode.js";
import { placeLabels } from "./explode-labels.js";
import { groupParts } from "./workshop-export.js";

const byId = (id) => document.getElementById(id);
const LINE = 20, GLIDE_MS = 400;

export function createExplode({ cad, M, viewer, save }) {
  const slider = byId("apart"), overlay = byId("names"), stage = byId("stage");
  let recipe, groups, together, pieces = [], apart = [], shown = null, amount = 0, gliding = 0, placed = [];

  // Together the hero is drawn as ever; apart, every piece has its full shape.
  function show() {
    const mode = amount > 0 ? "apart" : "together";
    if (mode === "apart" && !apart.length) apart = pieces.flatMap((piece) => groupParts(cad, M, recipe, piece));
    if (mode !== shown) {
      const colour = new Map(recipe.parts.filter((p) => !p.cut).map((p) => [p.name, p.colour]));
      const list = (mode === "apart" ? apart : together).map((p) => ({ name: p.name, solid: p.solid, colour: colour.get(p.name) }));
      viewer.setModel(list, recipe, { keepView: true });
      shown = mode;
    }
    const moves = {};
    explodeOffsets(pieces, amount).forEach((move, i) => pieces[i].names.forEach((n) => { moves[n] = move; }));
    viewer.setOffsets(moves);
  }

  function refresh(nextRecipe, nextGroups, nextTogether) {
    apart.forEach((p) => p.solid.delete());
    apart = [];
    [recipe, groups, together, shown] = [nextRecipe, nextGroups, nextTogether, null];
    pieces = piecesOf(recipe, groups);
    show();
  }

  function set(value) {
    const before = shown;
    amount = Math.min(1, Math.max(0, value));
    const percent = Math.round(amount * 100);
    slider.value = String(percent);
    slider.setAttribute("aria-valuetext", percent === 0 ? "Together" : percent === 100 ? "Fully apart" : `${percent}% apart`);
    show();
    // New shapes are drawn: the picked part must stay lit.
    if (shown !== before) slider.dispatchEvent(new CustomEvent("shapes", { bubbles: true }));
  }

  function glide(to) {
    cancelAnimationFrame(gliding);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return set(to);
    const from = amount, start = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / GLIDE_MS));
      set(from + (to - from) * t * t * (3 - 2 * t));
      if (t < 1) gliding = requestAnimationFrame(step);
    };
    gliding = requestAnimationFrame(step);
  }

  /** The names beside their groups, on the layer above the model. */
  function drawNames() {
    const W = stage.clientWidth, H = stage.clientHeight, dpr = stage.width / W;
    if (overlay.width !== stage.width || overlay.height !== stage.height) [overlay.width, overlay.height] = [stage.width, stage.height];
    const ctx = overlay.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    placed = [];
    if (!byId("show-names").checked || !groups) return;
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    const boxes = viewer.boxes();
    const items = groups.flatMap((g) => {
      const own = g.names.map((n) => boxes[n]).filter(Boolean);
      if (!own.length) return [];
      const box = {
        x0: Math.min(...own.map((b) => b.x0)), y0: Math.min(...own.map((b) => b.y0)),
        x1: Math.max(...own.map((b) => b.x1)), y1: Math.max(...own.map((b) => b.y1)),
      };
      return [{ text: g.label, box, width: Math.ceil(ctx.measureText(g.label).width) + 12 }];
    });
    placed = placeLabels(items, W, H, LINE);
    for (const { text, box, x, y, width } of placed) {
      const from = { x: x + width / 2 < (box.x0 + box.x1) / 2 ? x + width : x, y: y + LINE / 2 };
      ctx.strokeStyle = "rgb(14 34 36 / 45%)";
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2);
      ctx.stroke();
      ctx.fillStyle = "#0e2224";
      ctx.fillRect(x, y + 1, width, LINE - 2);
      ctx.fillStyle = "#f5f2e8";
      ctx.fillText(text, x + 6, y + LINE / 2);
    }
  }

  function picture() {
    viewer.frame();
    drawNames();
    const out = Object.assign(document.createElement("canvas"), { width: stage.width, height: stage.height });
    const ctx = out.getContext("2d");
    ctx.drawImage(stage, 0, 0);
    ctx.drawImage(overlay, 0, 0);
    out.toBlob((blob) => save(blob, `${recipe.name}-parts.png`, "image/png"), "image/png");
  }

  slider.addEventListener("input", () => { cancelAnimationFrame(gliding); set(Number(slider.value) / 100); });
  byId("together").addEventListener("click", () => glide(0));
  byId("fully-apart").addEventListener("click", () => glide(1));
  byId("show-names").addEventListener("change", drawNames);
  byId("save-picture").addEventListener("click", picture);
  return { refresh, drawNames, placed: () => placed };
}
