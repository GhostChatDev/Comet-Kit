// Finds kit folders (mech/, pixel/, audio/, RECIPES.md) in both layouts:
// published at dist/site root ("./mech/...") or served from the repo ("./site/" -> "../mech/...").
// Nothing is cached as a constant before the check, so a fetch 404 never breaks module load.

let basePromise = null;

export function kitBase() {
  if (!basePromise) {
    basePromise = (async () => {
      // Try the likely layout first (served from the repo, this file sits in site/), so no 404.
      const inSite = /\/site\/[^/]*$/.test(new URL(import.meta.url).pathname);
      for (const base of inSite ? ["../", "./"] : ["./", "../"]) {
        try {
          const r = await fetch(`${base}mech/rules.mjs`, { method: "HEAD" });
          if (r.ok) return base;
        } catch { /* try next */ }
      }
      return "./"; // published layout fallback
    })();
  }
  return basePromise;
}

export async function kitUrl(rel) {
  const base = await kitBase();
  // RECIPES.md lives at repo root and in dist/site; studio also fetches ./godot and ./templates.
  return `${base}${rel.replace(/^\.\//, "")}`;
}
