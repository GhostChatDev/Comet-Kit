"""Step 2 Safe ground: limits table, golden list coverage, and check_all reporting."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIMITS = json.loads((ROOT / "tests/limits.json").read_text())
GOLDEN = json.loads((ROOT / "tests/golden.json").read_text())["items"]


def test_limits_table_values_and_page_sizes():
    assert LIMITS["seconds_per_maker"] == 5
    assert LIMITS["strange_timeout_seconds"] == 5
    assert LIMITS["strange_inputs_per_maker"] == 300
    assert LIMITS["max_file_bytes"] > 0 and LIMITS["max_page_bytes"] > 0
    # max_file_bytes matches the tool's own cap in mcp/tools.mjs
    tools_js = (ROOT / "mcp/tools.mjs").read_text()
    m = re.search(r"MAX_FILE_BYTES\s*=\s*(\d+)\s*\*\s*1024\s*\*\s*1024", tools_js)
    assert m and int(m.group(1)) * 1024 * 1024 == LIMITS["max_file_bytes"]
    # every page source (and built page if built) fits max_page_bytes
    pages = list((ROOT / "site").glob("*.html")) + list((ROOT / "dist/site").glob("*.html"))
    assert pages
    for p in pages:
        assert p.stat().st_size <= LIMITS["max_page_bytes"], f"{p.name} too big"


def test_golden_covers_every_template_and_sound():
    # 14 farm 3D + 50 wishes + 32 sounds/songs + 4 looping songs = 100
    counts = {"3d": 0, "wish": 0, "sound": 0}
    for key, entry in GOLDEN.items():
        group = key.split(":", 1)[0]
        counts[group] = counts.get(group, 0) + 1
        assert re.fullmatch(r"[0-9a-f]{64}", entry["sha256"])
    assert counts["3d"] == 14
    # One looping song per music style: loop:<style>
    styles = {"synthwave", "outrun", "dreamwave", "chiptune"}
    loop_keys = {k.split(":", 1)[1] for k in GOLDEN if k.startswith("loop:")}
    assert loop_keys == styles and counts["loop"] == 4
    wishes = json.loads((ROOT / "templates/wishes/index.json").read_text())["templates"]
    assert counts["wish"] == len(wishes) == 50
    # every sound/music template id appears as sound:<id>
    ids = set(re.findall(r'"id"\s*:\s*"([^"]+)"', (ROOT / "audio/templates.mjs").read_text()))
    if not ids:
        import subprocess
        out = subprocess.check_output(
            ["node", "--input-type=module", "-e",
             "import { TEMPLATES } from './audio/templates.mjs'; console.log(JSON.stringify(TEMPLATES.map(t=>t.id)))"],
            cwd=ROOT, text=True)
        ids = set(json.loads(out))
    sound_keys = {k.split(":", 1)[1] for k in GOLDEN if k.startswith("sound:")}
    assert sound_keys == ids and len(ids) == 32


def test_check_safe_module_names_changed_item(tmp_path, monkeypatch):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_safe

    # compare_golden must name the item whose hash changed and ignore matching ones
    golden = {"3d:barn": {"sha256": "a" * 64, "png_bytes": 1}, "sound:x": {"sha256": "b" * 64}}
    current = {"3d:barn": {"sha256": "c" * 64, "png_bytes": 1}, "sound:x": {"sha256": "b" * 64}}
    bad = check_safe.compare_golden(golden, current)
    assert len(bad) == 1 and "3d:barn" in bad[0]


def test_golden_covers_the_exported_glb_of_every_3d_recipe():
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_safe

    live = check_safe.glb_hashes([(n, f"templates/{n}/recipe.json") for n in check_safe.GLB_3D])
    for name in check_safe.GLB_3D:
        entry = GOLDEN.get(f"glb:{name}")
        assert entry is not None and entry["sha256"] == live[name], (
            "GLB_PINS=" + " ".join(f"{k}={v}" for k, v in live.items())
        )

    # compare_golden names a GLB-only change
    golden = {"glb:carrot": {"sha256": "b" * 64}}
    current = {"glb:carrot": {"sha256": "c" * 64}}
    bad = check_safe.compare_golden(golden, current)
    assert len(bad) == 1 and "glb:carrot" in bad[0]


def test_safe_makers_measures_real_times_and_file_sizes():
    # MEASURED comes from the run itself: real call times and real made-file sizes.
    import subprocess
    p = subprocess.run(["node", "tools/safe_makers.mjs"], cwd=ROOT, capture_output=True, text=True, timeout=180)
    assert p.returncode == 0, p.stdout + p.stderr
    m = re.search(r"^MEASURED: (\{.*\})$", p.stdout, re.M)
    assert m, f"missing MEASURED line:\n{p.stdout[-400:]}"
    measured = json.loads(m.group(1))
    assert measured["file_count"] > 0, "the run made no files to measure"
    assert measured["largest_file_bytes"] <= LIMITS["max_file_bytes"]
    assert measured["slowest_call_ms"] <= LIMITS["strange_timeout_seconds"] * 1000
    assert measured["slowest_maker_total_ms"] <= LIMITS["seconds_per_maker"] * 1000 * 3


def test_check_all_reports_display_tests_as_not_run_and_red(monkeypatch, capsys):
    # xvfb-run missing: picture.gd is not run, so the run must not say GREEN.
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    monkeypatch.setattr(check_all.shutil, "which", lambda name: None if name == "xvfb-run" else f"/usr/bin/{name}")
    monkeypatch.setattr(check_all, "run_step", lambda name, cmd, **kw: True)
    monkeypatch.setattr("sys.argv", ["check_all.py"])
    try:
        check_all.main()
        code = 0
    except SystemExit as e:
        code = e.code
    out = capsys.readouterr().out
    assert code == 1 and "xvfb-run not installed" in out and "CHECK_ALL: GREEN" not in out
    # The omitted Godot tests are named, not silently dropped.
    assert "tests/lit_picture.gd" in out and "tests/speed_200.gd" in out


def test_check_all_runs_display_scripts_under_xvfb_and_can_be_green(monkeypatch, capsys):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    # Godot and xvfb-run present: all three display scripts are actually invoked.
    monkeypatch.setattr(check_all.shutil, "which", lambda name: f"/usr/bin/{name}")
    cmds = []
    monkeypatch.setattr(check_all, "run_step", lambda name, cmd, **kw: cmds.append((name, cmd)) or True)
    monkeypatch.setattr("sys.argv", ["check_all.py"])
    try:
        check_all.main()
        code = 0
    except SystemExit as e:
        code = e.code
    out = capsys.readouterr().out
    assert code == 0, out
    assert "CHECK_ALL: GREEN" in out and "NOT RUN: nothing" in out
    scripts = [cmd[cmd.index("--script") + 1] for _, cmd in cmds if "--script" in cmd]
    for s in ("res://tests/picture.gd", "res://tests/lit_picture.gd", "res://tests/speed_200.gd"):
        assert s in scripts, f"{s} was not run even with Xvfb present: {scripts}"


def test_display_jobs_import_recipe_with_only_tools_on_syspath():
    import subprocess
    # Simulate running `python3 tools/check_all.py` where sys.path has tools/ only.
    runner = (
        "import sys, importlib.util, tempfile\n"
        "from pathlib import Path\n"
        f"root = {str(ROOT)!r}\n"
        "sys.path.insert(0, root + '/tools'); sys.path.remove(root) if root in sys.path else None\n"
        "sys.path[:] = [p for i, p in enumerate(sys.path) if i == 0 or p != root]\n"
        "spec = importlib.util.spec_from_file_location('check_all', root + '/tools/check_all.py')\n"
        "mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)\n"
        "assert root not in sys.path\n"
        "with tempfile.TemporaryDirectory() as td:\n"
        "    jobs = mod._display_jobs(Path(td))\n"
        "    assert 'tests/lit_picture.gd' in jobs and 'tests/speed_200.gd' in jobs\n"
        "assert root not in sys.path\n"
    )
    import sys as _sys
    out = subprocess.run([_sys.executable, "-c", runner], capture_output=True, text=True, timeout=120)
    assert out.returncode == 0, out.stderr


def test_display_jobs_point_at_real_files_on_disk():
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all
    import tempfile

    with tempfile.TemporaryDirectory() as td:
        jobs = check_all._display_jobs(Path(td))
        assert set(jobs) == {"tests/lit_picture.gd", "tests/speed_200.gd"}
        lit_args = jobs["tests/lit_picture.gd"][1]
        assert lit_args[0] == "--" and json.loads(Path(lit_args[1]).read_text())["things"]
        speed_args = jobs["tests/speed_200.gd"][1]
        assert Path(speed_args[1]).is_file() and Path(speed_args[1]).with_suffix(".json").is_file()


def test_check_all_never_deletes_a_tracked_import_when_git_ls_files_fails(monkeypatch):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    # A tracked .import file absent on disk at start is recreated by Godot mid-run.
    target = ROOT / "icon.svg.import"
    assert target.is_file() and "icon.svg" not in ""
    original = target.read_bytes()
    backup = target.read_bytes()
    target.unlink()
    restored = False

    def fake_run(name, cmd, **kw):
        nonlocal restored
        if name == "godot import":
            target.write_bytes(backup)
            restored = True
        return True

    def failing_git(*a, **k):
        raise OSError("git not available")

    monkeypatch.setattr(check_all.subprocess, "check_output", failing_git)
    monkeypatch.setattr(check_all.shutil, "which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr(check_all, "run_step", fake_run)
    monkeypatch.setattr("sys.argv", ["check_all.py"])
    try:
        check_all.main()
        code = 0
    except SystemExit as e:
        code = e.code
    finally:
        target.write_bytes(backup)
    assert restored and target.exists() and target.read_bytes() == original
    assert code == 1, "skipped *.import cleanup must make check_all exit red, not green"


def test_check_all_runs_every_godot_test_on_disk(monkeypatch):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    on_disk = sorted(p.name for p in (ROOT / "tests").glob("*.gd")) + sorted(p.name for p in ROOT.glob("test_*.gd"))
    ran = check_all.headless_script_tests()
    ran_names = sorted(n.split("/")[-1] for n in ran)
    for name in ("test_frames.gd", "test_lit.gd", "test_sheet.gd", "test_farm.gd", "stack_scale.gd", "test_game.gd", "test_sprite_stack.gd"):
        assert name in ran_names, f"{name} is on disk but never run"
    # The three that need a display or extra arguments are not in the headless list.
    for name in ("picture.gd", "lit_picture.gd", "speed_200.gd", "smoke.gd"):
        assert name not in ran_names
    # Helpers that another node test runs with the files it makes; alone they can only fail.
    helpers = {h.split("/")[-1]: caller for h, caller in check_all.GODOT_HELPERS.items()}
    for name, caller in helpers.items():
        assert name not in ran_names
        assert (ROOT / caller).is_file(), f"{name} is covered by {caller}, which is missing"
    assert len(ran_names) >= len(on_disk) - 4 - len(helpers)


def test_check_all_turns_red_when_godot_import_or_site_build_fails(monkeypatch):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    for broken_name in ("godot import", "make_site.py"):
        monkeypatch.setattr(check_all.shutil, "which", lambda name, b=broken_name: "/usr/bin/godot" if b.startswith("godot") and name == "godot" else (None if name == "xvfb-run" else "/usr/bin/node"))
        monkeypatch.setattr(check_all, "run_step", lambda name, cmd, **kw: name != broken_name)
        monkeypatch.setattr(check_all.subprocess, "run", lambda *a, **k: None)
        monkeypatch.setattr("sys.argv", ["check_all.py"])
        try:
            check_all.main()
            code = 0
        except SystemExit as e:
            code = e.code
        assert code == 1, f"{broken_name} failure did not make check_all exit red"


def test_strange_inputs_are_at_least_200_distinct_per_maker():
    import subprocess
    p = subprocess.run(["node", "tools/safe_makers.mjs"], cwd=ROOT, capture_output=True, text=True, timeout=180)
    assert p.returncode == 0, p.stdout + p.stderr
    m = re.search(r"^DISTINCT: (\{.*\})$", p.stdout, re.M)
    assert m, f"missing DISTINCT counts line in output:\n{p.stdout[-400:]}"
    counts = json.loads(m.group(1))
    assert len(counts) == 8
    for maker, n in counts.items():
        assert n >= 200, f"{maker} had only {n} distinct strange inputs"
        assert n >= LIMITS["strange_inputs_per_maker"]


def test_check_all_cleans_only_new_import_files(tmp_path, monkeypatch):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    pre_existing = ROOT / "art" / "zz_pre_existing_test.import"
    pre_existing.write_text("keep me")
    try:
        def fake_run(name, cmd, **kw):
            if name == "godot import":
                (ROOT / "art" / "zz_generated_new.import").write_text("remove me")
            return True

        monkeypatch.setattr(check_all.shutil, "which", lambda name: f"/usr/bin/{name}")
        monkeypatch.setattr(check_all, "run_step", fake_run)
        monkeypatch.setattr("sys.argv", ["check_all.py"])
        try:
            check_all.main()
        except SystemExit:
            pass
        assert pre_existing.exists() and pre_existing.read_text() == "keep me"
        assert not (ROOT / "art" / "zz_generated_new.import").exists()
        assert ".gitignore" and "*.import" in (ROOT / ".gitignore").read_text().splitlines()
    finally:
        pre_existing.unlink(missing_ok=True)
        (ROOT / "art" / "zz_generated_new.import").unlink(missing_ok=True)


def test_check_all_turns_red_when_godot_binary_is_missing(monkeypatch, capsys):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    monkeypatch.setattr(check_all.shutil, "which", lambda name: None if name in ("godot", "xvfb-run") else "/usr/bin/node")
    monkeypatch.setattr(check_all, "run_step", lambda name, cmd, **kw: True)
    monkeypatch.setattr("sys.argv", ["check_all.py"])
    try:
        check_all.main()
        code = 0
    except SystemExit as e:
        code = e.code
    out = capsys.readouterr().out
    assert code == 1 and "all godot scripts (godot binary not installed)" in out and "CHECK_ALL: RED" in out and "CHECK_ALL: GREEN" not in out


def test_safe_makers_catches_a_blocking_synchronous_call():
    # Simulate a maker bug where one call blocks synchronously (20s busy loop) and
    # starves setTimeout. The worker supervisor must still fail fast and non-zero.
    import os
    import subprocess
    import time

    env = {**os.environ, "COMET_SAFE_BLOCK_MS": "20000"}
    t0 = time.time()
    p = subprocess.run(["node", "tools/safe_makers.mjs"], cwd=ROOT, env=env, capture_output=True, text=True, timeout=120)
    elapsed = time.time() - t0
    assert p.returncode != 0 and "exceeded" in (p.stdout + p.stderr) and elapsed < 40, f"{elapsed:.1f}s: {(p.stdout + p.stderr)[-300:]}"


def test_check_all_fails_on_oversized_built_page_after_make_site(monkeypatch):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    big_page = ROOT / "dist/site" / "zz_oversized_test_page.html"
    (ROOT / "dist/site").mkdir(parents=True, exist_ok=True)

    def fake_run(name, cmd, **kw):
        if name == "make_site.py":
            big_page.write_text("x" * (LIMITS["max_page_bytes"] + 100))
        return True

    monkeypatch.setattr(check_all.shutil, "which", lambda name: None if name == "godot" else f"/usr/bin/{name}")
    monkeypatch.setattr(check_all, "run_step", fake_run)
    monkeypatch.setattr("sys.argv", ["check_all.py"])
    try:
        check_all.main()
        code = 0
    except SystemExit as e:
        code = e.code
    finally:
        big_page.unlink(missing_ok=True)
    assert code == 1, "an oversized page generated by make_site must turn check_all RED"


def test_strange_inputs_fail_when_calls_exceed_time_limit():
    import os
    import subprocess
    env = {**os.environ, "COMET_SAFE_LIMIT_MS": "1"}
    p = subprocess.run(["node", "tools/safe_makers.mjs"], cwd=ROOT, env=env, capture_output=True, text=True, timeout=180)
    assert p.returncode != 0 and "limit 1 ms" in (p.stdout + p.stderr)


def test_check_all_runs_every_node_test_and_survives_missing_node(monkeypatch, capsys):
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_all

    cmds = []
    monkeypatch.setattr(check_all.shutil, "which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr(check_all, "run_step", lambda name, cmd, **kw: cmds.append(cmd) or True)
    monkeypatch.setattr("sys.argv", ["check_all.py"])
    try:
        check_all.main()
    except SystemExit as e:
        # lit_picture.gd and speed_200.gd really run under the mocked xvfb-run above.
        assert e.code == 0
    node_cmds = [c for c in cmds if c[:2] == ["node", "--test"]]
    expected = sorted(p.name for p in (ROOT / "tests").glob("*.test.mjs"))
    assert node_cmds and sorted(x.split("/")[-1] for x in node_cmds[0][2:]) == expected and len(expected) > 5

    # Without node: golden is reported NOT RUN, final line is RED, and there is no traceback.
    monkeypatch.setattr(check_all.shutil, "which", lambda name: None)
    monkeypatch.setattr(check_all, "run_step", lambda name, cmd, **kw: True)
    try:
        check_all.main()
        code = 0
    except SystemExit as e:
        code = e.code
    out = capsys.readouterr().out
    assert code == 1 and "golden SHA-256 list (node missing)" in out and "CHECK_ALL: RED" in out

    # run_step catches OSError (missing executable) instead of raising FileNotFoundError.
    import importlib
    importlib.reload(check_all)
    assert check_all.run_step("missing exe", ["/no/such/binary-xyz"]) is False
