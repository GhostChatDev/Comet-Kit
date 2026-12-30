// A sheet's JSON (pixel/sheet.mjs, site/turn-sheet.js) -> a Godot 4 SpriteFrames (.tres):
// one animation for each view and clip, named as sheet_sprite.gd names them.
const LOOPS = new Set(["idle", "walk", "run"]);
const float = (n) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

export const rowName = ({ view, clip }) => [view, clip].filter((word) => word !== null).join(" ") || "default";

/** `texture` is the res:// path of the sheet PNG. */
export function spriteFrames(meta, texture) {
  const [w, h] = meta.cell;
  const atlases = [], animations = [];
  for (const row of meta.rows) {
    const frames = [];
    for (let i = 0; i < row.frames; i += 1) {
      const id = `a${atlases.length}`;
      atlases.push(`[sub_resource type="AtlasTexture" id="${id}"]\natlas = ExtResource("1")\nregion = Rect2(${i * w}, ${row.y}, ${w}, ${h})\n`);
      frames.push(`{"duration": 1.0, "texture": SubResource("${id}")}`);
    }
    animations.push(`{\n"frames": [${frames.join(", ")}],\n"loop": ${LOOPS.has(row.clip)},\n"name": &${JSON.stringify(rowName(row))},\n"speed": ${float(row.fps)}\n}`);
  }
  return `[gd_resource type="SpriteFrames" load_steps=${atlases.length + 2} format=3]\n\n[ext_resource type="Texture2D" path=${JSON.stringify(texture)} id="1"]\n\n${atlases.join("\n")}\n[resource]\nanimations = [${animations.join(", ")}]\n`;
}

/** Writes NAME.tres for a sheet and gives what the answer says about it. */
export function writeFrames(meta, name, texture, write) {
  return {
    tresPath: write(`${name}.tres`, new TextEncoder().encode(spriteFrames(meta, texture))).path,
    animations: meta.rows.map(rowName),
    loops: meta.rows.filter((row) => LOOPS.has(row.clip)).map(rowName), // the others play once
    filter: "pixel art: set texture_filter to Nearest on the AnimatedSprite2D",
  };
}
