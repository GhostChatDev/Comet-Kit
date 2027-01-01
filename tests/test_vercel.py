"""vercel.json puts the same web pages online as GitHub Pages: built by the same command, with nothing to install, and only from main."""
import ast
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SETUP = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))


def test_it_runs_the_command_that_github_pages_runs():
    assert SETUP["buildCommand"] == "python3 tools/make_site.py"
    assert f"run: {SETUP['buildCommand']}" in (ROOT / ".github/workflows/pages.yml").read_text(encoding="utf-8")
    sys.path.insert(0, str(ROOT))
    from tools import make_site
    assert ROOT / SETUP["outputDirectory"] == make_site.OUT_DIR
    assert SETUP["framework"] is None  # plain files: server.py is a tool for your own computer and never goes online


def test_nothing_is_installed_so_the_build_may_only_use_python_itself():
    assert SETUP["installCommand"] == ""
    tree = ast.parse((ROOT / "tools/make_site.py").read_text(encoding="utf-8"))
    used = {a.name.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
    used |= {n.module.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.ImportFrom) and n.module}
    assert used <= set(sys.stdlib_module_names)


def test_only_main_goes_online():
    assert SETUP["git"]["deploymentEnabled"] == {"**": False, "main": True}
