// Finds kit folders (mech/, pixel/, audio/, RECIPES.md) in both layouts:
// published at dist/site root ("./mech/...") or served from the repo ("./site/" -> "../mech/...").
// Nothing is cached as a constant before the check, so a fetch 404 never breaks module load.

let basePromise = null;

export function kitBase() {
  if (!basePromise) {
    basePromise = (async () => {
      for (const base of ["./", "../"]) {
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
