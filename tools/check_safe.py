#!/usr/bin/env python3
"""Golden SHA-256 list check for Step 2 (Safe ground).

Usage: python3 tools/check_safe.py [--update]
A mismatch names every template, GLB or sound whose output changed.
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

# GLB bytes of the 14 farm 3D recipes are hashed too, so a change in model export
# that leaves the preview PNG and metadata untouched still turns the check red.
GLB_3D = [
    "barn", "carrot", "cart", "chest", "fence", "house", "lighthouse",
    "pumpkin", "shed", "tractor", "tree", "well", "wheat", "windmill",
]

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
    """{key: sha256 of the exported GLB bytes} for [key, recipe path relative to ROOT] jobs."""
    if not jobs:
        return {}
    env = {**os.environ, "COMET_GLB_JOBS": json.dumps(jobs)}
    out = subprocess.check_output(["node", "--input-type=module", "-e", GLB_CODE], cwd=ROOT, text=True, env=env)
    return json.loads(out)


def compare_golden(golden: dict, current: dict) -> list[str]:
    problems = []
    for key, entry in golden.items():
        if key not in current:
            problems.append(f"{key}: missing from current makers")
        elif current[key]["sha256"] != entry["sha256"]:
            problems.append(f"{key}: output SHA-256 changed ({entry['sha256'][:12]} -> {current[key]['sha256'][:12]})")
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
    for key, digest in glb_hashes([(name, f"templates/{name}/recipe.json") for name in GLB_3D]).items():
        out[f"glb:{key}"] = {"kind": "glb", "sha256": digest}
    for p in sorted((ROOT / "templates").glob("*/recipe.json")):
        if p.parent.name == "wishes":
            continue
        d, errs = recipe.export(json.loads(p.read_text()))
        if errs:
            raise RuntimeError(f"{p}: {errs}")
        meta = json.dumps(d["meta"], sort_keys=True, separators=(",", ":")).encode()
        out[f"3d:{p.parent.name}"] = {"sha256": hashlib.sha256(d["png"] + meta).hexdigest(), "png_bytes": len(d["png"])}
    wishes = json.loads((ROOT / "templates/wishes/index.json").read_text())["templates"]
    for t in wishes:
        d, errs = recipe.export(json.loads((ROOT / "templates" / t["recipe"]).read_text()))
        if errs:
            raise RuntimeError(f"{t['name']}: {errs}")
        meta = json.dumps(d["meta"], sort_keys=True, separators=(",", ":")).encode()
        out[f"wish:{t['name']}"] = {"sha256": hashlib.sha256(d["png"] + meta).hexdigest(), "png_bytes": len(d["png"])}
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
    print(f"GOLDEN: PASS ({len(golden)} templates, GLBs and sounds unchanged)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
