// The small farm on the create page, on a phone and a computer: made part by part from one sentence, walked through, changed by a second sentence, saved.
// A made-up AI answers behind OpenRouter's address.   node --test tests/create_game_browser.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, withSite } from "./studio_site.mjs";

const FARM = JSON.parse(fs.readFileSync(new URL("../site/create/games/small_farm.json", import.meta.url), "utf8")), of = (name) => FARM.things.find((t) => t.name === name), SHOTS = process.env.SHOTS, line = (says, fact, want) => ({ says, fact, want });
const NAMES = ["farmer", "barn", "cow", "sky", "song"], SAY = { farmer: "a farmer in a red shirt", barn: "a big red barn", cow: "a cow with horns", sky: "a meadow at sunset", song: "a calm song that loops" };
const LIST = { ...FARM, things: NAMES.map((name) => { const { recipe: _, plan: __, ...t } = of(name); return { ...t, say: SAY[name] }; }), plan: [line("a farmer who walks", "player walks", true), line("a cow", "has cow", true), line("sunset", "mood", "sunset")] };
/** Answers by what is asked, for the cow fails the first time: every one after "No cow" comes from the second sentence. */
function answer(text, pictures, was) {
  if (/^The game now/.test(text)) return { add: [{ ...of("cow"), recipe: undefined, plan: undefined, say: SAY.cow }], remove: ["song"], plan: [line("no song", "music", false)] };
  if (pictures) return { good: true, opinion: "Clear at once.", place: [] };
  for (const name of NAMES) if (text.includes(SAY[name])) return name === "cow" && !was.cow ? ((was.cow = true), { cannot: "No cow today." }) : { plan: [], recipe: of(name).recipe };
  return null;
}

test("create: a farm game from one sentence, one thing after the other, then walked through", { skip: !chromium, timeout: 240000 }, async () => {
  await withSite(async (browser, url) => {
    await Promise.all([[1280, 860], [390, 844]].map(async ([width, height]) => {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" }), page = await context.newPage(), errors = [], asked = [], was = {};
      page.setDefaultTimeout(60000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await context.route((u) => u.hostname !== "127.0.0.1", async (route) => {
        const order = route.request(), json = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
        if (!order.url().startsWith("https://openrouter.ai/api/v1/")) { errors.push(`asked ${order.url()}`); return route.abort(); }
        if (order.url().endsWith("/models")) return json({ data: [{ id: "anthropic/claude-sonnet-5.6", pricing: { prompt: "0.000002", completion: "0.00001" } }] });
        const { messages } = order.postDataJSON(), { content } = messages[1], text = typeof content === "string" ? content : content.filter((c) => c.type === "text").map((c) => c.text).join("\n"), n = asked.push(text), said = n === 1 ? { tool: "pack", why: "Several things in one world." } : n === 2 ? LIST : answer(text, typeof content !== "string", was);
        if (!said) errors.push(`no answer for: ${text.slice(0, 200)}`);
        return json({ choices: [{ message: { content: JSON.stringify(said) } }], usage: { cost: 0.01 } });
      });
      const idle = () => page.waitForFunction(() => document.querySelector("main").getAttribute("aria-busy") === "false"), more = async () => { if (width < 861) await page.click("#more"); }, shot = async (name) => { if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/game_${name}_${width}.png` }); } };
      await page.goto(url("create.html")); await page.waitForFunction(() => window.__createReady); await page.evaluate(() => { document.getElementById("ai").open = true; }); await page.fill("#key", "made-up-for-this-test"); await page.locator("#key").blur();
      await page.evaluate(() => { window.__said = []; new MutationObserver(() => window.__said.push(document.getElementById("status").textContent)).observe(document.getElementById("status"), { childList: true, characterData: true, subtree: true }); });

      await page.fill("#idea", "a small farm game: a farmer who walks, a barn, a cow, a sky at sunset, and a song"); await page.click("#go"); await idle();
      assert.match(await page.textContent("#status"), /^Not finished/, "the cow is missing, so it is not finished"); const said = (await page.evaluate(() => window.__said)).join("\n");
      for (const words of [/Making 5 things: farmer, barn, cow, sky, song/, /2 of 5: barn/, /farmer is ready/, /cow did not work: .*No cow today.* The others go on/s]) assert.match(said, words);
      assert.ok(await page.isVisible("#world")); await shot("first"); await more(); assert.match(await page.textContent("#parts"), /farmer.*barn.*sky.*song.*cow: missing/s); await shot("plan"); await more();

      // Walk: a held key moves the farmer and plays the walk, and a tap strikes.
      const now = () => page.evaluate(() => window.__game()), from = await now(); assert.equal(from.clip, "idle"); await page.focus("#world"); await page.keyboard.down("ArrowRight"); await page.waitForFunction((x) => window.__game().at[0] > x + 0.5, from.at[0]); assert.equal((await now()).clip, "walk"); await page.keyboard.up("ArrowRight"); await page.waitForFunction(() => window.__game().clip === "idle");
      const box = await page.locator("#world").boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForFunction(() => window.__game().clip === "strike"); await page.waitForFunction(() => window.__game().clip === "idle");
      const here = await now(); await page.mouse.move(box.x + 30, box.y + box.height * 0.75); await page.mouse.down(); await page.waitForFunction((x) => window.__game().at[0] < x - 0.3, here.at[0]); await page.mouse.up();

      // The second sentence adds the cow and takes the song away; nothing else is made anew. (Once, on the computer: this browser draws without a graphics card.)
      if (width > 860) {
      const before = asked.length; await page.fill("#idea", "add the cow and take the song away"); await page.click("#go"); await idle(); assert.match(await page.textContent("#status"), /^Finished/, await page.textContent("#lines")); assert.match(await page.textContent("#changed"), /cow is new/); await shot("cow");
      assert.ok(!asked.slice(before).some((t) => [SAY.barn, SAY.farmer, SAY.sky].some((s) => t.includes(s)) && !/^(The game now|Asked for)/.test(t)), "the others are not made again");
      await more(); assert.deepEqual(await page.$$eval("#parts .btn", (all) => all.map((b) => b.textContent)), ["All of it", "farmer", "barn", "sky", "cow"]); await page.click("#parts button:nth-child(3)"); if (width < 861) await more(); await page.waitForFunction(() => !document.getElementById("stage").hidden && document.getElementById("world").hidden); await shot("part");
      await more(); const [zip] = await Promise.all([page.waitForEvent("download"), page.click('[data-file="Godot"]')]); assert.equal(fs.readFileSync(await zip.path()).subarray(0, 2).toString(), "PK"); await idle();

      }

      // The ready idea works without an AI, after a fresh start. (Once, on the phone.)
      if (width < 861) {
      await page.reload(); await page.waitForFunction(() => window.__createReady); if (await page.isHidden('[data-example="small-farm"]')) await page.click("#fresh"); await page.click('[data-example="small-farm"]'); await idle(); assert.match(await page.textContent("#status"), /^Finished/); await shot("ready"); }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); assert.deepEqual(errors, []); await context.close();
    }));
  });
});
