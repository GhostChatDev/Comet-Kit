// How good are the things an AI makes from words? Runs every wish through the same loop a
// person's AI would use (guide, recipe, check, mend, look, mend) and writes the recipes, the
// pictures and a report. You bring the AI: any endpoint that speaks the common chat format.
//   AI_URL=.../chat/completions AI_KEY=... AI_MODEL=... node tools/measure_wishes.mjs out_folder [how many]
// Every run costs whatever your AI costs. A person scores the pictures: no number here says "good".
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findProblems } from "../mcp/validate.mjs";
import { recipeRulesText } from "../mcp/tools.mjs";
import { lookPicture } from "../mcp/tools_look.mjs";
import { encodePng } from "../mcp/png.mjs";

/** The first {...} in a reply that reads as JSON, or null. */
export function recipeIn(reply) {
  const start = String(reply).indexOf("{");
  for (let end = String(reply).lastIndexOf("}"); start >= 0 && end > start; end = String(reply).lastIndexOf("}", end - 1)) {
    try { return JSON.parse(reply.slice(start, end + 1)); } catch { /* try a shorter piece */ }
  }
  return null;
}

/**
 * One wish: up to `fixes` rounds on the checker's sentence, then `looks` rounds on the picture.
 * `ask(messages)` returns the AI's reply as text. Gives { recipe, firstTry, rounds, problem }.
 */
export async function runWish(wish, ask, { fixes = 3, looks = 1 } = {}) {
  const messages = [
    { role: "system", content: `${recipeRulesText()}\nReply with one JSON recipe and nothing else.` },
    { role: "user", content: `Make: ${wish}` },
  ];
  let recipe = null, problem = "", rounds = 0, firstTry = false;
  const attempt = async () => {
    const reply = await ask(messages);
    rounds += 1;
    messages.push({ role: "assistant", content: reply });
    const next = recipeIn(reply);
    problem = next ? findProblems(next)[0] ?? "" : "the reply holds no JSON recipe";
    if (!problem) recipe = next;
  };
  await attempt();
  firstTry = !problem;
  for (let i = 0; i < fixes && problem; i += 1) {
    messages.push({ role: "user", content: `The checker says: ${problem}\nSend the whole recipe again.` });
    await attempt();
  }
  for (let i = 0; i < looks && recipe && !problem; i += 1) {
    const picture = lookPicture(recipe);
    const url = `data:image/png;base64,${Buffer.from(encodePng(picture.width, picture.height, picture.data)).toString("base64")}`;
    messages.push({ role: "user", content: [
      { type: "text", text: `This is how it looks from four sides and four corners. Does it look like "${wish}"? Take away anything that was not asked for, mend what is weakest and send the whole recipe again.` },
      { type: "image_url", image_url: { url } }] });
    await attempt();
    for (let j = 0; j < fixes && problem; j += 1) {
      messages.push({ role: "user", content: `The checker says: ${problem}\nSend the whole recipe again.` });
      await attempt();
    }
  }
  return { recipe, firstTry, rounds, problem: recipe ? "" : problem };
}

async function askEndpoint(messages) {
  const reply = await fetch(process.env.AI_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.AI_KEY || "none"}` },
    body: JSON.stringify({ model: process.env.AI_MODEL, messages }),
  });
  if (!reply.ok) throw new Error(`the AI endpoint answered ${reply.status}`);
  return (await reply.json()).choices[0].message.content;
}

export async function measure(wishes, outDir, ask = askEndpoint) {
  fs.mkdirSync(outDir, { recursive: true });
  const results = [];
  for (const [n, wish] of wishes.entries()) {
    const file = String(n + 1).padStart(2, "0");
    let result;
    try { result = await runWish(wish, ask); } catch (err) { result = { recipe: null, firstTry: false, rounds: 0, problem: err.message }; }
    if (result.recipe) {
      fs.writeFileSync(path.join(outDir, `${file}.json`), JSON.stringify(result.recipe, null, 1));
      const picture = lookPicture(result.recipe);
      fs.writeFileSync(path.join(outDir, `${file}.png`), encodePng(picture.width, picture.height, picture.data));
    }
    results.push({ file, wish, made: Boolean(result.recipe), firstTry: result.firstTry, rounds: result.rounds, problem: result.problem });
    console.log(`${file} ${result.recipe ? "made" : "FAILED"} in ${result.rounds} round(s): ${wish}${result.problem ? ` (${result.problem})` : ""}`);
  }
  const made = results.filter((r) => r.made).length, first = results.filter((r) => r.firstTry).length;
  const report = [`# ${results.length} wishes`, "", `Made: ${made}. Passed the checker at the first try: ${first}.`,
    "Looks right (1 to 5) is for a person to fill in after seeing each picture.", "", "| # | wish | made | first try | rounds | looks right |", "|---|---|---|---|---|---|",
    ...results.map((r) => `| ${r.file} | ${r.wish} | ${r.made ? "yes" : "no"} | ${r.firstTry ? "yes" : "no"} | ${r.rounds} | |`)];
  fs.writeFileSync(path.join(outDir, "report.md"), `${report.join("\n")}\n`);
  return { made, first, results };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.env.AI_URL || !process.env.AI_MODEL || !process.argv[2]) {
    console.log("Set AI_URL and AI_MODEL (and AI_KEY), then: node tools/measure_wishes.mjs out_folder [how many]");
    process.exit(2);
  }
  const all = fs.readFileSync(new URL("./wishes.txt", import.meta.url), "utf8").trim().split("\n");
  await measure(all.slice(0, Number(process.argv[3]) || all.length), process.argv[2]);
}
