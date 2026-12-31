// What Save gives: the game model, a picture, the moving sheet and a Godot project.
import { heroSheet, allMovesSheet } from "./hero-sheet.js";
import { ALL_MOVES } from "./moves-more.js";
import { heroGlb, meshesOf, PERSON } from "./hero-model.mjs";
import { heldUp } from "./held-up.mjs";
import { GAME } from "./hero-game-gd.js";
import { sceneScript } from "./hero-scene-gd.js";
import { zipBytes } from "./zip.js";

const text = (s) => new TextEncoder().encode(s);
const json = (v) => text(`${JSON.stringify(v, null, 1)}\n`);
/** The files of a small Godot project that plays this sheet. */
export function godotProject({ png, meta, player }) {
  return [
    ["project.godot", text('config_version=5\n\n[application]\n\nconfig/name="My hero"\nrun/main_scene="res://main.tscn"\n\n[rendering]\n\nrenderer/rendering_method="gl_compatibility"\n')],
    ["main.tscn", text('[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://main.gd" id="1"]\n\n[node name="Main" type="Node2D"]\nscript = ExtResource("1")\n')],
    ["main.gd", text(GAME)], ["sheet_sprite.gd", text(player)], ["hero.png", png], ["hero.json", json(meta)],
  ].map(([name, bytes]) => ({ name, bytes }));
}

/** The files of a small Godot project where the model walks in 3D. */
export function godotScene({ glb, speed }) {
  return [
    ["project.godot", text('config_version=5\n\n[application]\n\nconfig/name="My hero in 3D"\nrun/main_scene="res://main.tscn"\n\n[rendering]\n\nrenderer/rendering_method="gl_compatibility"\n')],
    ["main.tscn", text('[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://main.gd" id="1"]\n\n[node name="Main" type="Node3D"]\nscript = ExtResource("1")\n')],
    ["main.gd", text(sceneScript(speed))], ["hero.glb", glb],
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
export function savers(stage, recipe, drawn, clay = false) {
  const name = recipe.name, walk = ALL_MOVES.find((m) => m.id === "walk");
  const sheet = () => heroSheet(stage.viewer, drawn, walk); // in the look you see
  const png = async ({ canvas }) => new Uint8Array(await (await new Promise((done) => canvas.toBlob(done, "image/png"))).arrayBuffer());
  const usual = {
    glb: () => [heroGlb(stage.parts(), drawn, { name }).glb, `${name}.glb`, "model/gltf-binary"], // every move inside
    picture: async () => {
      stage.viewer.frame();
      const blob = await new Promise((done) => document.getElementById("stage").toBlob(done, "image/png"));
      return [blob, `${name}.png`, "image/png"];
    },
    sheet: async () => [await png(sheet()), `${name}_walk.png`, "image/png"],
    json: () => [json(sheet().meta), `${name}_walk.json`, "application/json"],
    godot: async () => {
      const meshes = meshesOf(stage.parts(), drawn.palette); // held things stay above the floor, as in the model
      const made = await allMovesSheet(stage.viewer, drawn, 4, { held: (rig, clip) => heldUp(rig, meshes, clip) });
      const files = godotProject({ png: await png(made), meta: made.meta, player: await player() });
      return [zipBytes(files), `${name}-godot.zip`, "application/zip"];
    },
    scene: () => [zipBytes(godotScene(heroGlb(stage.parts(), drawn, { name }))), `${name}-godot-3d.zip`, "application/zip"],
    recipe: () => [json(recipe), `${name}.json`, "application/json"],
  };
  if (!clay) return usual;
  // A clay hero is one skin on bones, from its worker; the rest is the usual, once the clay is ready.
  const model = async () => { const { glb, speeds } = await stage.clay.file(PERSON); return { glb, speed: { walk: speeds.walk, run: speeds.run } }; };
  const later = (kind) => async () => { if (!(await stage.clay.whole())) throw new Error("the clay hero is not ready"); return usual[kind](); };
  return {
    ...usual, picture: later("picture"), sheet: later("sheet"), json: later("json"), godot: later("godot"),
    glb: async () => [(await model()).glb, `${name}.glb`, "model/gltf-binary"],
    scene: async () => [zipBytes(godotScene(await model())), `${name}-godot-3d.zip`, "application/zip"],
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
