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
    # A change inside GLB export must be caught even when the preview PNG is the same.
    three_d = {k: e for k, e in GOLDEN.items() if k.startswith(("3d:", "wish:"))}
    assert len(three_d) == 64
    for key, entry in three_d.items():
        assert re.fullmatch(r"[0-9a-f]{64}", entry["glb_sha256"]), f"{key} has no GLB hash"
    # First compute all 64 GLB hashes in one node run and report them once.
    jobs = [(k, v) for k, v in sorted((
        [(f"3d:{p.name}", str(p.relative_to(ROOT) / "recipe.json")) for p in sorted((ROOT / "templates").glob("*")) if (p / "recipe.json").exists() and p.name != "wishes"]
        + [(f"wish:{t['name']}", f"templates/{t['recipe']}") for t in json.loads((ROOT / "templates/wishes/index.json").read_text())["templates"]]
    ))]
    glb_all = check_safe.glb_hashes(jobs)
    stored_path = ROOT / "tests" / "golden_glb.json"
    stored = json.loads(stored_path.read_text()) if stored_path.exists() else {}
    assert stored == glb_all and len(glb_all) == 64, "GLB_STORED_JSON=" + json.dumps(glb_all, sort_keys=True)

    # compare_golden names a GLB-only change
    import sys
    sys.path.insert(0, str(ROOT / "tools"))
    import check_safe

    golden = {"3d:carrot": {"sha256": "a" * 64, "glb_sha256": "b" * 64}}
    current = {"3d:carrot": {"sha256": "a" * 64, "glb_sha256": "c" * 64}}
    bad = check_safe.compare_golden(golden, current)
    assert len(bad) == 1 and "glb_sha256" in bad[0] and "3d:carrot" in bad[0]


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
    assert len(ran_names) >= len(on_disk) - 4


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
