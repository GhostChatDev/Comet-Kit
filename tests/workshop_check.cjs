// Browser check of dist/site/workshop.html at 390 and 1280 px wide.
//   python3 tools/make_site.py && node tests/workshop_check.cjs [folder for pictures]
const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");

const root = path.join(__dirname, "..");
const site = path.join(root, "dist", "site");
const shots = process.argv[2] || path.join(root, "build", "shots");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
fs.mkdirSync(shots, { recursive: true });

const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(site) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
});

const failures = [];
const ok = (good, text) => { if (!good) failures.push(text); console.log(`${good ? "ok  " : "FAIL"} ${text}`); };

async function atWidth(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, hasTouch: width === 390, isMobile: width === 390, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/workshop.html`);
  await page.waitForFunction(() => window.__workshopReady === true, null, { timeout: 60000 });
  const status = () => page.locator("#status").textContent();
  const picked = () => page.locator("#picked").textContent();
  const look = () => page.locator("#stage").screenshot();
  const download = async (selector) => {
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click(selector)]);
    return { name: dl.suggestedFilename(), bytes: fs.readFileSync(await dl.path()) };
  };
  const tidy = async (when) => {
    const touching = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".card")].map((el) => el.getBoundingClientRect());
      return cards.filter((a, i) => cards.some((b, j) => i !== j && a.left < b.right && b.left < a.right && a.top >= b.top && a.top < b.bottom + 8)).length;
    });
    ok(!touching, `${width} ${when}: every card has a gap above it (${touching} touch)`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(over <= 0, `${width} ${when}: no sideways scroll (${over})`);
    const small = await page.evaluate(() => [...document.querySelectorAll("button, a.btn, input:not([type=range]):not([type=checkbox])")]
      .filter((el) => el.offsetParent && el.getBoundingClientRect().height < 44).map((el) => el.id || el.textContent));
    ok(!small.length, `${width} ${when}: buttons are 44 px or taller (${small.join(", ")})`);
  };

  await looks(page, width, download, look);
  // Tap the middle of the hero; a drag only turns it.
  await page.locator("#stage").scrollIntoViewIfNeeded();
  const box = await page.locator("#stage").boundingBox();
  const mid = [box.x + box.width / 2, box.y + box.height / 2];
  const before = await look();
  await page.mouse.move(...mid);
  await page.mouse.down();
  await page.mouse.move(mid[0] + 60, mid[1], { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  ok((await picked()) === "" && !before.equals(await look()), `${width}: a drag turns and picks nothing`);
  if (width === 390) await page.touchscreen.tap(...mid);
  else await page.mouse.click(...mid);
  ok((await picked()) !== "", `${width}: a tap picks a part and names it (${await picked()})`);
  ok((await page.locator('#groups [aria-pressed="true"]').textContent()) === (await picked()), `${width}: the list shows the same part`);

  // The keyboard does the same.
  await page.locator('#groups [data-group="headwear"]').focus();
  await page.keyboard.press("Enter");
  if ((await picked()) !== "Headwear") await page.keyboard.press("Enter");
  ok((await picked()) === "Headwear", `${width}: Enter picks a part`);
  await page.locator("#stage").scrollIntoViewIfNeeded();
  await page.locator("#stage").focus();
  const still = await look();
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(200);
  ok(!still.equals(await look()), `${width}: an arrow key turns the model`);

  const lit = await look();
  await page.locator('#swatches [data-colour="#5c8f3e"]').click();
  await page.waitForTimeout(200);
  ok(!lit.equals(await look()) && /Headwear is now #5c8f3e/.test(await status()), `${width}: recolour changes the picture`);
  await tidy("with a part picked");
  await page.screenshot({ path: path.join(shots, `part1_${width}.png`), fullPage: true });

  for (const kind of ["glb", "stl"]) {
    const file = await download(`#part-${kind}`);
    ok(file.name === `knight_hero-headwear.${kind}` && file.bytes.length > 100, `${width}: ${file.name} (${file.bytes.length} bytes)`);
  }
  const zip = await download("#all-zip");
  ok(zip.name === "knight_hero-parts.zip" && zip.bytes.includes("hero.glb") && zip.bytes.includes("headwear.glb") && zip.bytes.includes("#5c8f3e"),
    `${width}: ${zip.name} with the parts and the new colour (${zip.bytes.length} bytes)`);

  await page.click('#levels [data-level="detailed"]');
  const { heroOf } = await import("../site/cast.js"); // the ready knight now has a sword and a shield
  const every = new Set(heroOf("knight").parts.map((p) => p.name)).size;
  ok((await page.locator("#groups button").count()) === every, `${width}: Detailed lists every part of the knight (${every})`);
  await page.click('#levels [data-level="simple"]');
  ok((await page.locator("#groups button").count()) === 5, `${width}: Simple has five`);
  await page.fill("#split-words", "head, hands, wings");
  await page.press("#split-words", "Enter");
  ok((await page.locator("#groups button").allTextContents()).join() === "Head,Hands,Rest" && /don't know: wings/.test(await status()), `${width}: ${await status()}`);
  await page.click('#levels [data-level="balanced"]');
  await page.fill("#words", "a wizard");
  await page.press("#words", "Enter");
  ok((await page.locator("#groups").textContent()).includes("Held item"), `${width}: the words box makes a wizard`);
  for (const preset of ["robot", "small hero", "knight"]) await page.click(`[data-preset="${preset}"]`);
  await tidy("after every control");

  // The slider: keys move it, everything stays on the picture, and together is as before.
  const value = () => page.locator("#apart").getAttribute("aria-valuetext");
  const offScreen = () => page.evaluate(() => {
    const stage = document.getElementById("stage");
    return Object.entries(window.__workshop.boxes())
      .filter(([, b]) => b.x0 < 0 || b.y0 < 0 || b.x1 > stage.clientWidth || b.y1 > stage.clientHeight).map(([n]) => n);
  });
  await page.waitForTimeout(200);
  // Two animation frames on, the picture on the canvas is the newest one.
  const pixels = () => page.evaluate(() => new Promise((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => done(document.getElementById("stage").toDataURL())))));
  const whole = await pixels();
  const zipTogether = (await download("#all-zip")).bytes;
  await page.locator("#apart").focus();
  await page.keyboard.press("ArrowRight");
  ok((await value()) === "1% apart", `${width}: an arrow key moves the slider (${await value()})`);
  await page.keyboard.press("End");
  ok((await value()) === "Fully apart", `${width}: End is fully apart`);
  await page.waitForTimeout(200);
  ok(whole !== (await pixels()), `${width}: the parts move`);
  for (const preset of ["wizard", "knight"]) {
    await page.click(`[data-preset="${preset}"]`);
    for (const level of ["simple", "detailed", "balanced"]) {
      await page.click(`#levels [data-level="${level}"]`);
      ok(!(await offScreen()).length, `${width} ${preset} ${level}: nothing leaves the screen (${await offScreen()})`);
      await page.check("#show-names");
      const names = await page.evaluate(() => window.__workshop.names());
      const overlap = names.some((a, i) => names.slice(i + 1).some((b) => a.x < b.x + b.width && b.x < a.x + a.width && Math.abs(a.y - b.y) < 20));
      ok(names.length === (await page.locator("#groups button").count()) && !overlap, `${width} ${preset} ${level}: ${names.length} names, none overlap`);
      await page.uncheck("#show-names");
    }
  }
  ok((await download("#all-zip")).bytes.equals(zipTogether), `${width}: apart, the download is still the hero together`);

  // A part that floats free can be tapped.
  await page.locator("#stage").scrollIntoViewIfNeeded();
  const head = await page.evaluate(() => window.__workshop.boxes().head);
  const at = await page.locator("#stage").boundingBox();
  const spot = [at.x + (head.x0 + head.x1) / 2, at.y + (head.y0 + head.y1) / 2];
  if (width === 390) await page.touchscreen.tap(...spot);
  else await page.mouse.click(...spot);
  ok((await picked()) === "Head", `${width}: the floating head can be tapped (${await picked()})`);

  await page.click(`#levels [data-level="balanced"]`); // nothing picked
  await page.check("#show-names");
  await page.waitForTimeout(200);
  const png = await download("#save-picture");
  ok(png.name === "knight_hero-parts.png" && png.bytes.subarray(1, 4).toString() === "PNG", `${width}: ${png.name} (${png.bytes.length} bytes)`);
  await tidy("apart");
  await page.screenshot({ path: path.join(shots, `part2_${width}.png`), fullPage: true });
  fs.writeFileSync(path.join(shots, `part2_saved_${width}.png`), png.bytes);
  await page.uncheck("#show-names");

  // Glide both ways; with reduced motion it jumps.
  await page.click("#together");
  await page.waitForFunction(() => document.getElementById("apart").value === "0");
  await page.waitForTimeout(200);
  const again = await pixels();
  if (whole !== again) {
    fs.writeFileSync(path.join(shots, `differs_a_${width}.png`), Buffer.from(whole.split(",")[1], "base64"));
    fs.writeFileSync(path.join(shots, `differs_b_${width}.png`), Buffer.from(again.split(",")[1], "base64"));
  }
  ok(whole === again, `${width}: together again is the same picture`);
  await page.click("#fully-apart");
  await page.waitForFunction(() => { const v = Number(document.getElementById("apart").value); return v > 0 && v < 100; });
  await page.waitForFunction(() => document.getElementById("apart").value === "100");
  ok(true, `${width}: Apart glides there`);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const jumped = await page.evaluate(() => { document.getElementById("together").click(); return document.getElementById("apart").value; });
  ok(jumped === "0", `${width}: with reduced motion it jumps`);
  await swapping(page, width, download, look, tidy);
  ok(!errors.length, `${width}: no page error (${errors.join(" | ")})`);
  await context.close();
}

// The ready models: every picture loads, a download is a game file, Open loads the hero and Undo keeps yours.
async function gallery(browser) {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, acceptDownloads: true });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/models.html`);
    await page.waitForFunction(() => window.__modelsReady === true, null, { timeout: 30000 });
    await page.evaluate(() => Promise.all([...document.images].map((i) => { i.loading = "eager"; return i.decode(); })));
    ok((await page.locator(".card").count()) === 16 && (await page.locator("h2").count()) === 2, `${width}: 16 ready models in two styles`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(over <= 0, `${width}: the gallery has no sideways scroll (${over})`);
    const small = await page.evaluate(() => [...document.querySelectorAll("a.btn")].filter((a) => a.getBoundingClientRect().height < 44).length);
    ok(!small, `${width}: the gallery's buttons are 44 px or taller`);
    const out = await page.evaluate(() => [...document.querySelectorAll(".card a.btn")]
      .filter((a) => a.getBoundingClientRect().right > a.closest(".card").getBoundingClientRect().right - 4).length);
    ok(!out, `${width}: every button stays inside its card (${out} poke out)`);
    await page.screenshot({ path: path.join(shots, `models_${width}.png`), fullPage: true });
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[aria-label="Download Archer, Voxels"]')]);
    ok(dl.suggestedFilename() === "archer-voxels.glb" && fs.readFileSync(await dl.path()).subarray(0, 4).toString() === "glTF", `${width}: a download is a game model`);
    await page.click('[aria-label="Open Pirate, Voxels"]');
    await page.waitForFunction(() => window.__workshopReady === true, null, { timeout: 60000 });
    ok((await page.locator('#looks [aria-pressed="true"]').textContent()) === "Voxels" && /Opened/.test(await page.locator("#status").textContent()), `${width}: Open shows the pirate in voxels`);
    await page.click("#undo");
    ok(/knight/.test(await page.evaluate(() => JSON.parse(localStorage.getItem("comet.workshop")).recipe.name)), `${width}: Undo brings your hero back`);
    ok(!errors.length, `${width}: the gallery has no page error (${errors.join(" | ")})`);
    await page.close();
  }
}

// The looks: blocks first, the same hero in another look, one choice lit, an old save stays classic.
async function looks(page, width, download, look) {
  const on = () => page.locator('#looks [aria-pressed="true"]').textContent();
  ok((await on()) === "Blocks", `${width}: a new visitor sees blocks (${await on()})`);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("comet.workshop")));
  await page.fill("#words", "knight, green cape");
  await page.press("#words", "Enter");
  const hero = JSON.stringify((await saved()).recipe), blocks = await look();
  for (const id of await page.locator("#looks button").evaluateAll((list) => list.map((b) => b.dataset.look).reverse())) {
    await page.click(`#looks [data-look="${id}"]`);
    await page.waitForTimeout(200);
    ok(JSON.stringify((await saved()).recipe) === hero && (await saved()).look === id, `${width}: ${id} keeps the hero and is saved`);
  }
  ok(blocks.equals(await look()) || (await on()) === "Blocks", `${width}: back to blocks`);
  for (const place of ["head", "legs", "arms", "body"]) {
    await page.click(`#places [data-place="${place}"]`);
    ok((await page.locator('#choices [aria-pressed="true"]').count()) === 1, `${width}: one choice is lit for ${place}`);
  }
  const still = await look();
  for (const id of ["idle", "walk", "strike"]) {
    await page.click(`#moves [data-move="${id}"]`);
    await page.waitForTimeout(350);
    ok(!still.equals(await look()), `${width}: ${id} moves the hero`);
  }
  await page.click('#moves [data-move=""]');
  await page.waitForTimeout(200);
  ok(still.equals(await look()), `${width}: Still stands as before`);
  await page.click('#looks [data-look="classic"]');
  ok(!(await page.locator("#moves-row").isVisible()), `${width}: the classic hero has no moves row`);
  await page.click('#looks [data-look="blocks"]');
  const zip = await download("#all-zip");
  ok(zip.bytes.includes("held-item.glb") && zip.bytes.includes("hero.glb"), `${width}: the armed block knight downloads (${zip.bytes.length} bytes)`);
  const old = (await saved()).recipe;
  await page.evaluate((text) => localStorage.setItem("comet.workshop", text), JSON.stringify({ v: 1, recipe: old, start: old }));
  await page.reload();
  await page.waitForFunction(() => window.__workshopReady === true, null, { timeout: 60000 });
  ok((await on()) === "Blocks", `${width}: a save from before looks, as the live page wrote it, opens in blocks (${await on()})`);
  await page.click('#looks [data-look="classic"]');
  await page.reload();
  await page.waitForFunction(() => window.__workshopReady === true, null, { timeout: 60000 });
  ok((await on()) === "Classic", `${width}: a chosen Classic stays (${await on()})`);
  await page.click('#looks [data-look="blocks"]');
  await page.click('[data-preset="knight"]');
}

// Swap a part, undo, reload, download; the seed; a damaged save.
async function swapping(page, width, download, look, tidy) {
  const status = () => page.locator("#status").textContent();
  const saved = () => page.evaluate(() => localStorage.getItem("comet.workshop"));
  const reload = async () => {
    await page.reload();
    await page.waitForFunction(() => window.__workshopReady === true, null, { timeout: 60000 });
  };
  const pressed = async () => (await page.locator('#choices [aria-pressed="true"]').allTextContents()).join();
  await page.evaluate(() => localStorage.setItem("comet.hero", "the make page's own"));
  await page.click('[data-preset="knight"]');
  await page.locator("#stage").scrollIntoViewIfNeeded();
  const knight = await saved();
  await page.locator('#places [data-place="headwear"]').focus();
  await page.keyboard.press("Enter");
  ok((await pressed()) === "Knight", `${width}: the knight wears its own headwear (${await pressed()})`);
  await page.locator('#choices [data-choice="wizard"]').focus();
  await page.keyboard.press("Enter");
  ok((await pressed()) === "Wizard" && (await saved()) !== knight, `${width}: a wizard's hat on a knight`);
  await page.click('#places [data-place="head"]');
  await page.click('#choices [data-choice="robot"]');
  await page.click('#places [data-place="held"]');
  await page.click('#choices [data-choice="wizard"]');
  await tidy("after swapping");
  await page.screenshot({ path: path.join(shots, `part3_${width}.png`), fullPage: true });
  const mixed = await saved();
  await page.click("#undo");
  ok((await saved()) !== mixed, `${width}: Undo takes the staff back`);
  await page.click("#again");
  ok((await saved()) === knight, `${width}: Start again is the knight`);
  await page.click("#undo");
  await reload();
  ok(/saved hero is ready/.test(await status()), `${width}: ${await status()}`);
  await page.click('#places [data-place="headwear"]');
  ok((await pressed()) === "Wizard", `${width}: the hat is still there after a reload`);
  const zip = await download("#all-zip");
  ok(zip.bytes.includes("brim") && zip.bytes.includes("glow"), `${width}: the swapped hero downloads (${zip.bytes.length} bytes)`);
  ok((await page.evaluate(() => localStorage.getItem("comet.hero"))) === "the make page's own", `${width}: the Make page's save is not touched`);

  await page.click("#surprise");
  const seed = await page.inputValue("#seed");
  const made = await saved();
  await page.click('[data-preset="robot"]');
  await page.fill("#seed", seed);
  await page.press("#seed", "Enter");
  ok(JSON.stringify(JSON.parse(await saved()).recipe) === JSON.stringify(JSON.parse(made).recipe), `${width}: seed ${seed} makes the same hero`);

  // A hero saved with one "torso" (before chest and hips) still opens and swaps.
  const { fixture, TRUNK } = await import("./heroes_fixture.mjs");
  const old = fixture("torso", "wizard");
  await page.evaluate((text) => localStorage.setItem("comet.workshop", text), JSON.stringify({ v: 1, recipe: old, start: old }));
  await reload();
  ok(/saved hero is ready/.test(await status()), `${width}: a torso hero opens: ${await status()}`);
  await page.click('#places [data-place="body"]');
  await page.click('#choices [data-choice="small"]');
  const trunk = JSON.parse(await saved()).recipe.parts.map((p) => p.name).filter((n) => TRUNK.includes(n));
  const one = trunk.join() === "torso", halves = [...trunk].sort().join() === "chest_l,chest_r,hips_l,hips_r";
  ok(one || halves, `${width}: and takes this maker's body, one kind only (${trunk})`);

  await page.evaluate(() => localStorage.setItem("comet.workshop", "{broken"));
  await reload();
  ok(/started fresh/.test(await status()), `${width}: ${await status()}`);
}

(async () => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    await atWidth(browser, 390);
    await atWidth(browser, 1280);
    await gallery(browser);
  } catch (err) { failures.push(String(err)); }
  await browser.close();
  server.close();
  failures.forEach((f) => console.log(`FAIL ${f}`));
  console.log(failures.length ? "WORKSHOP: FAIL" : "WORKSHOP: PASS");
  process.exit(failures.length ? 1 : 0);
})();
