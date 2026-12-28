#!/usr/bin/env python3
"""Golden SHA-256 list check for Step 2 (Safe ground).

Usage: python3 tools/check_safe.py [--update]
A mismatch names every template or sound whose output changed.
"""
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

GOLDEN_PATH = ROOT / "tests/golden.json"

# Three.js-free GLB export of every 3D recipe, so a change in the model bytes (not
# just the preview PNG) is caught. One node process loads Manifold and hashes them all.
GLB_CODE = """
import fs from 'node:fs';
import crypto from 'node:crypto';
import { loadManifold } from './cad/shapes.mjs';
import { buildParts } from './cad/build.mjs';
import { toGlb } from './cad/glb.mjs';
const jobs = JSON.parse(process.env.COMET_GLB_JOBS);
const M = await loadManifold();
const out = {};
for (const [key, file] of jobs) {
  const recipe = JSON.parse(fs.readFileSync(file, 'utf8'));
  const parts = buildParts(M, recipe);
  try {
    out[key] = crypto.createHash('sha256').update(toGlb(parts, { palette: recipe.palette || {}, heightCm: 8 })).digest('hex');
  } finally {
    for (const p of parts) { try { p.solid.delete(); } catch { /* freed */ } }
  }
}
console.log(JSON.stringify(out));
"""


def glb_hashes(jobs: list[tuple[str, str]]) -> dict:
    """{key: sha256 of the exported GLB} for [key, recipe path relative to ROOT] jobs."""
    if not jobs:
        return {}
    env = {**os.environ, "COMET_GLB_JOBS": json.dumps(jobs)}
    out = subprocess.check_output(["node", "--input-type=module", "-e", GLB_CODE], cwd=ROOT, text=True, env=env)
    return json.loads(out)



def compare_golden(golden: dict, current: dict) -> list[str]:
    """Every field that changed, named. sha256 covers the strip; glb_sha256 the exported model."""
    problems = []
    for key, entry in golden.items():
        if key not in current:
            problems.append(f"{key}: missing from current makers")
            continue
        for field, want in entry.items():
            got = current[key].get(field)
            if got == want:
                continue
            if field.endswith("sha256") and isinstance(want, str) and isinstance(got, str):
                problems.append(f"{key}: {field} changed ({want[:12]} -> {got[:12]})")
            else:
                problems.append(f"{key}: {field} changed ({want!r} -> {got!r})")
    for key in current:
        if key not in golden:
            problems.append(f"{key}: new output is not in golden.json")
    return problems


def current_golden() -> dict:
    import recipe

    code = """
import fs from 'node:fs';
import crypto from 'node:crypto';
import { TEMPLATES } from './audio/templates.mjs';
import { render } from './audio/render.mjs';
const out = {};
for (const t of TEMPLATES) {
  const r = render(t.recipe);
  if (!r.ok) throw new Error(t.id + ': ' + r.error);
  out['sound:' + t.id] = { kind: t.kindGroup, sha256: crypto.createHash('sha256').update(r.wav).digest('hex'), bytes: r.wav.length };
}
for (const style of ['synthwave', 'outrun', 'dreamwave', 'chiptune']) {
  const r = render({ kind: 'music', style, mood: 'dark', tempo: 104, length: 8, loop: true, seed: 7 });
  if (!r.ok) throw new Error('loop:' + style + ': ' + r.error);
  out['loop:' + style] = { kind: 'loop', sha256: crypto.createHash('sha256').update(r.wav).digest('hex'), bytes: r.wav.length };
}
console.log(JSON.stringify(out));
"""
    out = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT, text=True))
    # Every 3D recipe, so the exported GLB is checked too, not only the preview PNG.
    farm = [p for p in sorted((ROOT / "templates").glob("*/recipe.json")) if p.parent.name != "wishes"]
    wishes = json.loads((ROOT / "templates/wishes/index.json").read_text())["templates"]
    jobs: list[tuple[str, str]] = []
    for p in farm:
        jobs.append((f"3d:{p.parent.name}", str(p.relative_to(ROOT))))
    for t in wishes:
        jobs.append((f"wish:{t['name']}", f"templates/{t['recipe']}"))
    glb = glb_hashes(jobs)
    for p in farm:
        d, errs = recipe.export(json.loads(p.read_text()))
        if errs:
            raise RuntimeError(f"{p}: {errs}")
        meta = json.dumps(d["meta"], sort_keys=True, separators=(",", ":")).encode()
        out[f"3d:{p.parent.name}"] = {"sha256": hashlib.sha256(d["png"] + meta).hexdigest(), "png_bytes": len(d["png"]), "glb_sha256": glb[f"3d:{p.parent.name}"]}
    for t in wishes:
        d, errs = recipe.export(json.loads((ROOT / "templates" / t["recipe"]).read_text()))
        if errs:
            raise RuntimeError(f"{t['name']}: {errs}")
        meta = json.dumps(d["meta"], sort_keys=True, separators=(",", ":")).encode()
        out[f"wish:{t['name']}"] = {"sha256": hashlib.sha256(d["png"] + meta).hexdigest(), "png_bytes": len(d["png"]), "glb_sha256": glb[f"wish:{t['name']}"]}
    return {"version": 1, "items": dict(sorted(out.items()))}


def main() -> int:
    if "--update" in sys.argv:
        GOLDEN_PATH.write_text(json.dumps(current_golden(), indent=2, sort_keys=True) + "\n")
        print(f"Updated {GOLDEN_PATH}")
        return 0
    golden = json.loads(GOLDEN_PATH.read_text())["items"]
    problems = compare_golden(golden, current_golden()["items"])
    if problems:
        for p in problems:
            print("GOLDEN MISMATCH:", p)
        print("If the change was meant, explain why in the PR with before/after pictures and run --update.")
        return 1
    print(f"GOLDEN: PASS ({len(golden)} templates and sounds unchanged)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
