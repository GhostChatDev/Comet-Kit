#!/usr/bin/env python3
"""Run every Comet Kit check and end with ONE green or red line plus what was NOT run.

Usage: python3 tools/check_all.py
Exit code 0 = green, 1 = red. Every check prints PASS or FAIL with its reason.
"""
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Godot script tests that need extra arguments or a real rendering driver; the CI
# workflow runs them under Xvfb. They are named in the NOT RUN line, never dropped
# silently, and are never counted as a pass.
GODOT_NEEDS_DISPLAY = ("tests/picture.gd", "tests/lit_picture.gd", "tests/speed_200.gd")


def headless_script_tests() -> list[str]:
    """Every Godot script test on disk that runs headless with no extra arguments.

    Discovered from the files, so a new tests/*.gd test is run without editing this file.
    tests/smoke.gd is a scene script: it is run through res://tests/smoke.tscn instead.
    """
    found = sorted(str(p.relative_to(ROOT)) for p in ROOT.glob("*.gd") if p.name.startswith("test_"))
    found += sorted(str(p.relative_to(ROOT)) for p in (ROOT / "tests").glob("*.gd"))
    return [name for name in found if name not in GODOT_NEEDS_DISPLAY and name != "tests/smoke.gd"]


def run_step(name, cmd, timeout=600, env=None):
    t0 = time.time()
    try:
        p = subprocess.run(cmd, cwd=ROOT, env={**os.environ, **(env or {})}, capture_output=True, text=True, timeout=timeout)
        ok = p.returncode == 0
        tail = (p.stdout + p.stderr).strip().splitlines()[-1:] or [""]
        print(f"{'PASS' if ok else 'FAIL'}: {name} ({time.time() - t0:.1f}s) {tail[0][:140]}", flush=True)
        if not ok:
            lines = (p.stdout + "\n" + p.stderr).splitlines()
            detail = [l for l in lines if "GOLDEN MISMATCH" in l or "FAIL" in l or "AssertionError" in l][:5]
            for l in detail or lines[-8:]:
                print("   ", l[:200], flush=True)
        return ok
    except subprocess.TimeoutExpired:
        print(f"FAIL: {name} timed out after {timeout}s", flush=True)
        return False
    except OSError as exc:
        print(f"FAIL: {name} could not start ({exc})", flush=True)
        return False


def main():
    ran, failed, not_run = [], [], []
    py_ok = run_step("python pytest", [sys.executable, "-m", "pytest", "tests", "-q"])
    (ran if py_ok else failed).append("python pytest")
    build_ok = run_step("build strip", [sys.executable, "build.py"])
    (ran if build_ok else failed).append("build strip")
    has_node = bool(shutil.which("node"))
    if has_node:
        golden_ok = run_step("golden SHA-256 list", [sys.executable, "tools/check_safe.py"])
        (ran if golden_ok else failed).append("golden SHA-256 list")
        strange_ok = run_step("strange inputs (300 per maker)", ["node", "tools/safe_makers.mjs"])
        # Run every tests/*.test.mjs file, matching CI's `node --test tests/*.test.mjs`.
        node_tests = [str(p.relative_to(ROOT)) for p in sorted((ROOT / "tests").glob("*.test.mjs"))]
        node_ok = run_step(f"all node tests ({len(node_tests)} files)", ["node", "--test", *node_tests], timeout=600)
        (ran if strange_ok else failed).append("strange inputs")
        (ran if node_ok else failed).append("all node tests")
    else:
        missing = ["golden SHA-256 list (node missing)", "strange inputs (node missing)", "all node tests (node missing)"]
        not_run += missing
        failed += missing

    godot = shutil.which("godot")
    if godot:
        # Remember .import files that were already there (or tracked) so we only
        # delete new ones Godot generated during this run, never pre-existing ones.
        tracked = None
        try:
            out = subprocess.check_output(["git", "ls-files", "*.import"], cwd=ROOT, text=True, stderr=subprocess.DEVNULL)
            tracked = {(ROOT / line.strip()).resolve() for line in (out or "").splitlines() if line.strip()}
        except Exception:
            # No git, or git refused: we do not know which .import files are tracked,
            # so cleanup must not delete anything it cannot prove was new.
            tracked = None
        before = {p.resolve() for p in ROOT.rglob("*.import")} | (tracked or set())
        try:
            ok = run_step("godot import", [godot, "--headless", "--path", ".", "--import", "--quit"])
            (ran if ok else failed).append("godot import")
            for script in headless_script_tests():
                ok = run_step(f"godot {script}", [godot, "--headless", "--path", ".", "--script", f"res://{script}"])
                (ran if ok else failed).append(script)
            ok = run_step("godot smoke scene", [godot, "--headless", "--path", ".", "res://tests/smoke.tscn"])
            (ran if ok else failed).append("godot smoke")
            if shutil.which("xvfb-run"):
                ok = run_step("godot picture.gd", ["xvfb-run", "-a", godot, "--path", ".", "--audio-driver", "Dummy", "--rendering-driver", "opengl3", "--script", "res://tests/picture.gd"])
                (ran if ok else failed).append("godot picture")
            else:
                # A check that did not run is not a pass: the run must not end green.
                msg = "godot picture.gd (xvfb-run not installed)"
                not_run.append(msg)
                failed.append(msg)
            for script in GODOT_NEEDS_DISPLAY:
                if script != "tests/picture.gd":
                    msg = f"{script} (needs a rendering driver and extra arguments; CI runs it under Xvfb)"
                    not_run.append(msg)
                    failed.append(msg)
        finally:
            if tracked is None:
                print("Skipped *.import cleanup (git ls-files failed; never delete a file that might be tracked)")
            else:
                removed = 0
                for p in ROOT.rglob("*.import"):
                    if p.resolve() not in before:
                        p.unlink(missing_ok=True)
                        removed += 1
                print(f"Cleaned up {removed} new *.import file(s) from Godot (kept all pre-existing ones)")
    else:
        msg = "all godot scripts (godot binary not installed)"
        not_run.append(msg)
        failed.append(msg)

    site_ok = run_step("make_site.py", [sys.executable, "tools/make_site.py"])
    (ran if site_ok else failed).append("make_site.py")
    if site_ok and has_node:
        web_ok = run_step("web_pages_check.cjs", ["node", "tests/web_pages_check.cjs"])
        (ran if web_ok else failed).append("web pages in browser")
    else:
        not_run.append("web_pages_check.cjs (make_site failed or node missing)")

    if not_run:
        print("NOT RUN: " + "; ".join(not_run))
    else:
        print("NOT RUN: nothing (all groups ran)")
    if failed:
        print(f"CHECK_ALL: RED - failed: {', '.join(failed)}")
        sys.exit(1)
    print(f"CHECK_ALL: GREEN - all {len(ran)} check groups passed")
    sys.exit(0)


if __name__ == "__main__":
    main()
