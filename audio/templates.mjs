// Ready templates: recipes only (no stored WAVs). The browser renders on tap.
import { buildPrompt } from "./prompt.mjs";

const S = (id, name, promptText, recipe) => ({ id, kindGroup: "sound", name, prompt: promptText, recipe });
const M = (id, name, promptText, recipe) => ({ id, kindGroup: "music", name, prompt: promptText, recipe });

export const TEMPLATES = [
  S("rusty-heavy-sword", "Rusty heavy sword", "A heavy rusty sword swing with a gritty metallic ring.", { kind: "sword", weight: "heavy", material: "rusty", swing: 0.55, ring: 0.35, length: 1.3, seed: 7 }),
  S("laser-gun", "Laser gun", "A bright sci-fi laser zap dropping fast from high pitch to low.", { kind: "laser", start: 2200, end: 110, zap: 0.8, length: 0.5, seed: 11 }),
  S("old-pistol", "Old pistol", "A punchy revolver shot with a short dry crack and little echo.", { kind: "gun", power: 0.45, punch: 0.9, decay: 0.32, echo: 0.15, length: 0.65, seed: 12 }),
  S("magic-heal", "Magic heal", "A warm healing spell with rising soft bell tones and shimmer.", { kind: "heal", base: 392, shimmer: 0.8, warmth: 0.7, length: 2.2, seed: 13 }),
  S("coin", "Coin", "A classic bright two-tone gold coin ding with sparkle.", { kind: "coin", pitch: 1, sparkle: 0.7, ring: 0.7, length: 0.7, seed: 14 }),
  S("treasure-chest", "Treasure chest", "An old wooden chest lid creaking open followed by treasure chimes.", { kind: "chest", creak: 0.7, treasure: 0.9, size: 0.5, length: 1.8, seed: 15 }),
  S("steps-grass", "Steps on grass", "Crunchy grass footsteps with lots of leaf and blade grit.", { kind: "footstep", surface: "grass", weight: 0.5, grit: 0.85, length: 0.24, seed: 16 }),
  S("steps-stone", "Steps on stone", "Crisp stony boot steps with hard rock resonance.", { kind: "footstep", surface: "stone", weight: 0.7, grit: 0.35, length: 0.22, seed: 17 }),
  S("steps-wood", "Steps on wood", "Hollow wooden floorboard footsteps with a low knock.", { kind: "footstep", surface: "wood", weight: 0.65, grit: 0.2, length: 0.26, seed: 18 }),
  S("small-explosion", "Small explosion", "A compact punchy blast with short debris rumble.", { kind: "explosion", size: 0.3, rumble: 0.35, length: 0.9, seed: 19 }),
  S("big-explosion", "Big explosion", "A huge deep cinematic explosion with long rolling bass rumble.", { kind: "explosion", size: 1, rumble: 0.95, length: 3.4, seed: 20 }),
  S("storm", "Storm thunder", "A loud lightning crack with heavy rolling storm rumble.", { kind: "thunder", crack: 0.95, rumble: 0.85, length: 4, seed: 21 }),
  S("light-rain", "Light rain", "Gentle rain on a window with soft water drops and hiss.", { kind: "rain", intensity: 0.25, drop: 0.3, length: 2.5, seed: 22 }),
  S("wooden-door", "Wooden door", "A light wooden door creaking open and thudding shut.", { kind: "door", creak: 0.75, weight: "light", close: 0.6, length: 1.6, seed: 23 }),
  S("menu-click", "Menu click", "A clean high UI button click for game menus.", { kind: "click", pitch: 2400, body: 0.3, length: 0.05, seed: 24 }),
  S("error", "Error buzz", "A harsh low game-over error buzz dropping in pitch.", { kind: "error", pitch: 145, buzz: 0.85, drop: 0.72, length: 0.55, seed: 25 }),
  S("win", "Win fanfare", "A bright victory fanfare rising to a triumphant chord.", { kind: "win", base: 523.25, fanfare: 0.85, length: 1.8, seed: 26 }),
  S("jump", "Platform jump", "A bouncy upward pitch sweep with a playful spring wobble.", { kind: "jump", pitch: 340, slide: 2.4, spring: 0.45, length: 0.5, seed: 27 }),
  S("power-up", "Power up", "A rising stair-step arcade power-up arpeggio with sparkle.", { kind: "powerup", base: 261.6, rise: 3, spark: 0.8, length: 1.1, seed: 28 }),
  S("water-splash", "Water splash", "A big splash into water with foam hiss and water droplets.", { kind: "splash", size: 0.7, foam: 0.7, drop: 0.5, length: 1.3, seed: 29 }),
  S("shield-block", "Shield block", "A metallic shield clang ringing out after a sword parry.", { kind: "shield", metal: 760, clang: 0.85, tail: 0.5, length: 1.1, seed: 30 }),
  S("wind-howl", "Wind howl", "Cold wind whistling through a cave or canyon.", { kind: "wind", strength: 0.85, whistle: 0.9, length: 3, seed: 31 }),
  S("magic-sparkle", "Magic sparkle", "A shimmering high-pitched spell with echoing twinkles.", { kind: "magic", sparkle: 0.95, whoosh: 0.3, tone: 740, length: 1.5, seed: 32 }),
  S("heavy-door-slam", "Heavy door slam", "A heavy iron-banded gate closing with a deep door slam.", { kind: "door", creak: 0.15, weight: "heavy", close: 1, length: 1.2, seed: 33 }),

  M("night-drive", "Night drive", "Synthwave outrun night drive: dark minor key, 110 BPM, driving neon bass and wide pads.", { kind: "music", style: "outrun", mood: "dark", tempo: 110, length: 32, loop: false, seed: 101 }),
  M("boss-fight", "Boss fight", "Intense synthwave boss fight in F minor, 116 BPM, aggressive arpeggios and huge drums.", { kind: "music", style: "outrun", mood: "driving", tempo: 116, length: 32, loop: false, seed: 102 }),
  M("sad-ending", "Sad ending", "Melancholy dreamwave ending theme in minor, slow 82 BPM, soft wide pads and wistful lead.", { kind: "music", style: "dreamwave", mood: "melancholy", tempo: 82, length: 32, loop: false, seed: 103 }),
  M("menu", "Menu theme", "Warm neon synthwave menu theme in A minor, relaxed 96 BPM, loopable feel.", { kind: "music", style: "synthwave", mood: "neon", tempo: 96, length: 32, loop: false, seed: 104 }),
  M("chase", "Chase", "Fast high-energy synthwave chase track, 118 BPM, relentless bass and bright lead.", { kind: "music", style: "synthwave", mood: "driving", tempo: 118, length: 32, loop: false, seed: 105 }),
  M("victory", "Victory theme", "Uplifting neon synthwave victory track in minor key turning bright, 112 BPM.", { kind: "music", style: "synthwave", mood: "neon", tempo: 112, length: 32, loop: false, seed: 106 }),
  M("neon-city", "Neon city", "Rainy neon city synthwave groove in A minor, 104 BPM, lush chords and pulsing outrun bass.", { kind: "music", style: "outrun", mood: "neon", tempo: 104, length: 32, loop: false, seed: 107 }),
  M("dream", "Dream", "Dreamy floating synthwave in E minor, 88 BPM, atmospheric pads and soft echoing melody.", { kind: "music", style: "dreamwave", mood: "dark", tempo: 88, length: 32, loop: false, seed: 108 }),
];

const slugs = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

/** Short, runnable code example for a web game (uses our render() and plays the WAV). */
export function webCodeExample(t) {
  const json = JSON.stringify(t.recipe);
  if (t.kindGroup === "music") {
    return `import { render } from "./audio/render.mjs";

// Make the song from its recipe and play it (set loop for a seamless loop track).
const result = render(${json});
if (!result.ok) throw new Error(result.error);
const url = URL.createObjectURL(new Blob([result.wav], { type: "audio/wav" }));
const music = new Audio(url);
music.loop = ${t.recipe.loop ? "true" : "false"};
await music.play();
window.stopMusic = () => { music.pause(); music.currentTime = 0; URL.revokeObjectURL(url); };`;
  }
  return `import { render, renderVariation } from "./audio/render.mjs";

const recipe = ${json};
const result = render(recipe);
if (!result.ok) throw new Error(result.error);
const url = URL.createObjectURL(new Blob([result.wav], { type: "audio/wav" }));
const sfx = new Audio(url);
await sfx.play();

// For repeated hits in a game (variations 0..4 keep sounds fresh):
export async function playVariation(i) {
  const v = renderVariation(recipe, i % 5);
  const vUrl = URL.createObjectURL(new Blob([v.wav], { type: "audio/wav" }));
  const a = new Audio(vUrl);
  a.onended = () => URL.revokeObjectURL(vUrl);
  await a.play();
}`;
}

/** Short, runnable Godot 4 GDScript example (loads a downloaded WAV via AudioStreamWAV). */
export function godotCodeExample(t) {
  const file = `${slugs(t.name)}.wav`;
  if (t.kindGroup === "music") {
    return `# Godot 4: click "Download WAV" and put the file at res://music/${file}
extends Node

func _ready() -> void:
	var stream: AudioStreamWAV = AudioStreamWAV.load_from_file("res://music/${file}")
	var player := AudioStreamPlayer.new()
	player.stream = stream
	player.volume_db = -6.0
	add_child(player)
	player.play()
	# Repeat seamlessly for background music:
	player.finished.connect(player.play)
`;
  }
  return `# Godot 4: click "Download WAV" and put the file at res://sfx/${file}
extends Node

func play_sfx() -> AudioStreamPlayer:
	var stream: AudioStreamWAV = AudioStreamWAV.load_from_file("res://sfx/${file}")
	var player := AudioStreamPlayer.new()
	player.stream = stream
	add_child(player)
	player.finished.connect(player.queue_free)
	player.play()
	return player

func _ready() -> void:
	play_sfx()
`;
}

export function templatePrompt(t) {
  return `${buildPrompt(t.recipe)}\n\nTemplate name: ${t.name}\nSpecific wish: ${t.prompt}\nMake one recipe that matches this wish.`;
}
