#!/usr/bin/env python3
"""The local upload service: who may ask it, and plain words when something is wrong."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path
from urllib import request as urlreq
from urllib.error import HTTPError

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))

from test_server import post_multipart, start  # noqa: E402


def ask(base: str, **headers) -> int:
    req = urlreq.Request(base + "/build", data=b"x", headers=headers, method="POST")
    try:
        with urlreq.urlopen(req, timeout=20) as r:
            return r.status
    except HTTPError as err:
        return err.code


def test_another_website_can_not_use_it():
    server, base = start()
    try:
        assert ask(base, Origin="https://evil.example") == 403
        assert ask(base, Origin="null") == 403
        assert ask(base, Host="evil.example") == 403
        assert ask(base, Origin=base) == 400  # its own page: let in, and the picture is then refused
        assert ask(base) == 400
    finally:
        server.shutdown()


def test_a_text_file_is_refused_in_plain_words():
    server, base = start()
    try:
        status, body, _ = post_multipart(base, b"hello, no picture", "notes.txt")
        assert status == 400
        assert b"not a picture" in body and b"BytesIO" not in body and b"0x" not in body
    finally:
        server.shutdown()


@pytest.mark.parametrize("script", ["server.py", "start.py"])
def test_an_impossible_port_is_one_sentence(script):
    got = subprocess.run([sys.executable, script, "--port", "99999"], cwd=ROOT, capture_output=True, text=True, timeout=30)
    assert got.returncode != 0 and "Traceback" not in got.stderr and "no port" in got.stderr
