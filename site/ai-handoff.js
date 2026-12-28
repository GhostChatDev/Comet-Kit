// Shared hand-off rules for the Studio, parts and pixel pages.
// A copied guide can contain example recipes, so only an answer after the
// instruction's final Make/My wish line counts as a new recipe.
export const COPIED_INSTRUCTION_MESSAGE =
  "That is the instruction. Send it to your AI first, then paste its answer here.";

const INSTRUCTION_MARKERS = [
  "A recipe is JSON",
  "A part is JSON",
  "A picture is JSON",
  "Write sound-effect recipes for a math-only sound machine",
  "My current recipe:",
  "My part now:",
  "My picture now:",
];

function hasInstructionMarker(text) {
  return INSTRUCTION_MARKERS.some((marker) => text.includes(marker));
}

function answerBoundary(text) {
  let boundary = -1;
  for (const match of text.matchAll(/^(?:Make|My wish):[^\n]*(?:\n|$)/gm)) {
    boundary = match.index + match[0].length;
  }
  return boundary;
}

/** Return balanced JSON objects with their positions in the pasted text. */
function jsonObjects(text) {
  const found = [];
  for (let start = 0; start < text.length; start += 1) {
    if (text[start] !== "{") continue;
    let depth = 0;
    let quoted = false;
    let escaped = false;
    let end = -1;
    for (let i = start; i < text.length; i += 1) {
      const char = text[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === "\"") quoted = false;
        continue;
      }
      if (char === "\"") quoted = true;
      else if (char === "{") depth += 1;
      else if (char === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) continue;
    try {
      const value = JSON.parse(text.slice(start, end + 1));
      if (value && typeof value === "object" && !Array.isArray(value)) {
        found.push({ value, start, end });
        start = end;
      }
    } catch {
      // A brace in prose can be invalid JSON; keep looking for the answer.
    }
  }
  return found;
}

/**
 * Parse an AI answer. The result is either {ok:true, recipe} or
 * {ok:false, reason, message}; pages choose their own invalid-answer text.
 */
export function parseAIAnswer(text) {
  const source = typeof text === "string" ? text : "";
  const objects = jsonObjects(source);
  if (hasInstructionMarker(source) && answerBoundary(source) < 0 && objects.some((item) => item.value.kind)) {
    return { ok: true, recipe: objects[objects.length - 1].value };
  }
  if (hasInstructionMarker(source)) {
    const boundary = answerBoundary(source);
    const ownAnswers = boundary < 0 ? [] : objects.filter((item) => item.start >= boundary);
    if (!ownAnswers.length) {
      return { ok: false, reason: "instruction", message: COPIED_INSTRUCTION_MESSAGE };
    }
    return { ok: true, recipe: ownAnswers[ownAnswers.length - 1].value };
  }
  if (!objects.length) {
    return { ok: false, reason: "invalid", message: "No recipe JSON was found." };
  }
  return { ok: true, recipe: objects[objects.length - 1].value };
}
