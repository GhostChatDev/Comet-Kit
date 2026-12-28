import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("hostile-1: /audio/index.html loads real sound tools without redirect to missing page", () => {
  const root = process.cwd();
  // Check primary audio/index.html (the source for /audio and /dist/site/audio)
  const html = fs.readFileSync(path.join(root, "audio", "index.html"), "utf8");
  assert.ok(html.includes("Comet Kit: Sounds"), "must contain page title");
  assert.ok(html.includes('id="sound-grid"'), "must contain sound grid");
  assert.ok(html.includes('id="play-btn"'), "must contain play button");
  assert.ok(!html.includes('http-equiv="refresh"'), "must not contain redirect refresh");
  assert.ok(!html.includes("./site/index.html"), "must not redirect to ./site/index.html");

  // Verify that stray site/audio/index.html does not exist in source
  assert.equal(fs.existsSync(path.join(root, "site", "audio", "index.html")), false);

  // Home page link should point to ./audio/index.html
  const homeHtml = fs.readFileSync(path.join(root, "site", "index.html"), "utf8");
  assert.ok(homeHtml.includes('href="./audio/index.html"'), "home page must link to ./audio/index.html");
});
