// A pixel recipe -> one sprite sheet and the JSON a game reads: one row per view and clip,
// one column per frame.
import { drawFrame } from "./draw.mjs";
import { findPixelProblems } from "./rules.mjs";

/** The rows of the sheet: every view (and flipped view) times every clip. */
function rowsOf(recipe) {
  const views = recipe.views?.length ? [...recipe.views, ...Object.keys(recipe.flip ?? {})] : [null];
  const clips = Object.keys(recipe.clips ?? {});
  return views.flatMap((view) => (clips.length ? clips : [null]).map((clip) => ({ view, clip })));
}

/** { problems } or { rgba, width, height, meta, warnings }. */
export function makeSheet(recipe) {
  const problems = findPixelProblems(recipe);
  if (problems.length) return { problems };
  const [w, h] = recipe.size;
  const rows = rowsOf(recipe);
  const counts = rows.map(({ clip }) => (clip === null ? 1 : recipe.clips[clip].frames));
  const width = w * Math.max(...counts), height = h * rows.length;
  const rgba = new Uint8Array(width * height * 4);
  const warnings = [], empty = [];
  const meta = { kind: "pixel", name: recipe.name, cell: [w, h], pivot: [Math.floor(w / 2), h - 1], tile: Boolean(recipe.tile), rows: [] };
  rows.forEach(({ view, clip }, row) => {
    const source = view !== null && recipe.flip?.[view] ? recipe.flip[view] : view;
    let touches = false;
    for (let frame = 0; frame < counts[row]; frame += 1) {
      const pixels = drawFrame(recipe, { view: source, clip, frame });
      if (!pixels.some(Boolean)) empty.push(`nothing is drawn in ${[view, clip].filter(Boolean).join(" ") || "the picture"}, frame ${frame}`);
      // The outline needs a free pixel around the body: look at the body without it.
      if (recipe.outline !== undefined) {
        touches ||= drawFrame({ ...recipe, outline: undefined }, { view: source, clip, frame })
          .some((c, i) => c && (i % w === 0 || i % w === w - 1 || i < w));
      }
      pixels.forEach((c, i) => {
        if (!c) return;
        const x = source === view ? i % w : w - 1 - (i % w), y = Math.floor(i / w);
        rgba.set([...c, 255], ((row * h + y) * width + frame * w + x) * 4);
      });
    }
    if (touches) warnings.push(`${[view, clip].filter(Boolean).join(" ") || "the picture"} touches the edge: make the size bigger or move it in`);
    meta.rows.push({ view, clip, y: row * h, frames: counts[row], fps: clip === null ? 1 : recipe.clips[clip].fps ?? 8 });
  });
  if (empty.length) return { problems: empty.slice(0, 3) };
  return { problems: [], rgba, width, height, meta, warnings: [...new Set(warnings)].slice(0, 4) };
}
