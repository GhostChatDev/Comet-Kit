// A browser and the built site, for the browser tests of the tool pages.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { /* not installed */ }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };

/** The published site in a folder of its own: tests that run at the same time never take it from each other. gone() clears it away. */
export function buildSite() {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), "comet-site-")), site = path.join(own, "site"), gone = () => fs.rmSync(own, { recursive: true, force: true });
  try { execFileSync("python3", [path.join(root, "tools", "make_site.py"), site], { stdio: "pipe" }); } catch (e) { gone(); throw e; }
  return { site, gone };
}

export async function withSite(run) {
  const { site, gone } = buildSite();
  const server = http.createServer((req, res) => {
    const file = path.join(site, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!file.startsWith(site) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  let browser = null;
  try {
    browser = await chromium.launch();
    await run(browser, (name) => `http://127.0.0.1:${server.address().port}/${name}`);
  } finally {
    await browser?.close();
    server.close();
    gone();
  }
}

