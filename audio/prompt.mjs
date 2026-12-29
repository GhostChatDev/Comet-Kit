// Prompt text for an AI to write sound recipes. Pure JS, runs in browser and Node.
import { SPECS, KINDS } from "./sfx.mjs";

/** Build a copyable prompt that includes the recipe guide and the user's current recipe/wish. */
export function buildPrompt(currentRecipe = { kind: "sword", seed: 7 }) {
  const lines = [
    "Write sound-effect recipes for a math-only sound machine.",
    "Output ONLY one valid JSON object (no markdown, no code fences, no comments).",
    "Rules:",
    '- Fields: "kind" (required), optional "seed" (integer 0..4294967295), optional "variations" (integer 1..64), optional "length" (seconds).',
    "- All waves, noise, envelopes, filters and effects are made by math; same recipe + seed gives identical 44,100 Hz stereo 16-bit WAV.",
    "- Never add unknown fields. Every numeric setting must stay inside its allowed range.",
    "Allowed kinds and settings:",
  ];
  for (const kind of KINDS) {
    const spec = SPECS[kind];
    const parts = Object.entries(spec.p).map(([name, rule]) =>
      rule.type === "enum" ? `${name}: ${rule.values.join("|")} (default ${rule.def})` : `${name}: ${rule.min}-${rule.max} (default ${rule.def})`,
    );
    lines.push(`- ${kind}: ${parts.join("; ")}; length ${spec.len[0]}-${spec.len[1]} s`);
  }
  lines.push('- music: {"kind":"music","style":"synthwave|outrun|dreamwave|chiptune|jazz|retro","tempo":80-118 (chiptune up to 170),"mood":"dark|neon|melancholy|driving|lofi|chill|heroic|tense","chords":4|6,"length":4-120,"loop":true|false,"seed":int}');
  lines.push("Example: {\"kind\":\"sword\",\"weight\":\"heavy\",\"material\":\"rusty\",\"seed\":7}");
  lines.push("", `My current recipe: ${JSON.stringify(currentRecipe)}`);
  lines.push("My wish: (describe here what sound you want, or change the settings above)");
  return lines.join("\n");
}
