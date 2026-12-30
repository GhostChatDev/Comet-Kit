// What Save gives: the game model, a picture, the moving sheet and a Godot project.
import { heroSheet } from "./hero-sheet.js";
import { ALL_MOVES } from "./moves-more.js";
import { zipBytes } from "./zip.js";
import { groupsOf } from "./part-groups.js";

const text = (s) => new TextEncoder().encode(s);
const json = (v) => text(`${JSON.stringify(v, null, 1)}\n`);
const MAIN = `extends Node2D
## Walks the hero across the screen. Copy sheet_sprite.gd, hero.png and hero.json into your own game.

func _ready() -> void:
\tvar hero = preload("res://sheet_sprite.gd").new()
\thero.load_sheet("res://hero.png", "res://hero.json")
\tvar screen := get_viewport_rect().size
\thero.position = screen / 2
\thero.scale = Vector2(3, 3)
\tadd_child(hero)
\thero.play_row("left", "walk")
\t# Move by what the sheet says after each picture, so the feet do not slide.
\thero.frame_changed.connect(func() -> void:
\t\tvar step: float = hero.travel[posmod(hero.frame - 1, hero.travel.size())] * hero.scale.x
\t\thero.position.x = fposmod(hero.position.x - step, screen.x))
`;

/** The files of a small Godot project that plays this sheet. */
export function godotProject({ png, meta, player }) {
  return [
    ["project.godot", text('config_version=5\n\n[application]\n\nconfig/name="My hero"\nrun/main_scene="res://main.tscn"\n\n[rendering]\n\nrenderer/rendering_method="gl_compatibility"\n')],
    ["main.tscn", text('[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://main.gd" id="1"]\n\n[node name="Main" type="Node2D"]\nscript = ExtResource("1")\n')],
    ["main.gd", text(MAIN)], ["sheet_sprite.gd", text(player)], ["hero.png", png], ["hero.json", json(meta)],
  ].map(([name, bytes]) => ({ name, bytes }));
}

// The published site keeps the Godot files under godot/; the repository keeps them one folder up.
async function player() {
  for (const url of ["./godot/sheet_sprite.gd", "../sheet_sprite.gd"]) {
    const res = await fetch(url);
    if (res.ok) return res.text();
  }
  throw new Error("the Godot player file is missing");
}

/** { kind: () => [bytes, file name, type] } for the hero on this stage. */
export function savers(stage, recipe, drawn) {
  const name = recipe.name, walk = ALL_MOVES.find((m) => m.id === "walk");
  const sheet = () => heroSheet(stage.viewer, drawn, walk); // in the look you see
  const png = async ({ canvas }) => new Uint8Array(await (await new Promise((done) => canvas.toBlob(done, "image/png"))).arrayBuffer());
  return {
    glb: () => [stage.cad.toGlb(stage.parts(), { palette: drawn.palette, heightCm: 160, groups: groupsOf(drawn, "balanced") }), `${name}.glb`, "model/gltf-binary"],
    picture: async () => {
      stage.viewer.frame();
      const blob = await new Promise((done) => document.getElementById("stage").toBlob(done, "image/png"));
      return [blob, `${name}.png`, "image/png"];
    },
    sheet: async () => [await png(sheet()), `${name}_walk.png`, "image/png"],
    json: () => [json(sheet().meta), `${name}_walk.json`, "application/json"],
    godot: async () => {
      const made = sheet();
      const files = godotProject({ png: await png(made), meta: made.meta, player: await player() });
      return [zipBytes(files), `${name}-godot.zip`, "application/zip"];
    },
    recipe: () => [json(recipe), `${name}.json`, "application/json"],
  };
}

export function download(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
