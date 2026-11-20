from pathlib import Path
import os
import runpy
import subprocess
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


COUNTS = {
    "PER_IP_PER_HOUR": 10,
    "DAILY_CAP": 200,
    "CHAT_PER_IP_PER_HOUR": 30,
    "CHAT_DAILY_CAP": 400,
    "CONCURRENCY": 2,
    "PORT": 8080,
}
TIMEOUTS = {"TIMEOUT_S": 90, "CHAT_TIMEOUT_S": 60}


@pytest.mark.parametrize("raw", ["", "abc", "0", "-1", "NaN", "Infinity", "-Infinity", "1.5",
                                  "9007199254740992", "9" * 5000, "1_000", "²"])
def test_invalid_counts_fall_back(monkeypatch, raw):
    for name, default in COUNTS.items():
        monkeypatch.setenv(name, raw)
        maximum = 65535 if name == "PORT" else 2**53 - 1
        assert server.positive_int(name, default, maximum) == default


@pytest.mark.parametrize("raw", ["", "abc", "0", "-0.0", "-1", "NaN", "Infinity", "-Infinity",
                                  "1e999", "1e-320", "1_0", "1e1", "0.0009", "9" * 5000])
def test_invalid_timeouts_fall_back(monkeypatch, raw):
    for name, default in TIMEOUTS.items():
        monkeypatch.setenv(name, raw)
        assert server.positive_float(name, default) == default


@pytest.mark.parametrize(("raw", "expected"), [("10", 10), (" 1.25 ", 1.25), (".001", 0.001)])
def test_plain_decimal_timeouts(monkeypatch, raw, expected):
    monkeypatch.setenv("TIMEOUT_S", raw)
    assert server.positive_float("TIMEOUT_S", 90) == expected


@pytest.mark.parametrize(("entry", "reason"), [
    ("invalid-network", "expected an IP address or CIDR"),
    ("0.0.0.0/0", "/0 networks are not allowed"),
    ("::/0", "/0 networks are not allowed"),
])
def test_invalid_proxy_network_exits_cleanly_at_startup(entry, reason):
    result = subprocess.run(
        [sys.executable, server.__file__],
        env=dict(os.environ, TRUSTED_PROXY_NETWORKS=f"127.0.0.1, {entry}"),
        capture_output=True, text=True, timeout=5,
    )
    assert result.returncode == 1
    assert result.stderr.splitlines() == [f"Invalid TRUSTED_PROXY_NETWORKS entry {entry!r}: {reason}"]


@pytest.mark.parametrize("invalid", [False, True])
def test_environment_wiring(monkeypatch, invalid):
    settings = dict.fromkeys(COUNTS, "100000")
    settings.update(CONCURRENCY=" 8 ", PORT="65535", TIMEOUT_S="1.5", CHAT_TIMEOUT_S="0.25")
    if invalid:
        settings.update(dict.fromkeys(settings, "NaN"), PORT="65536")
    for name, value in settings.items():
        monkeypatch.setenv(name, value)
    loaded = runpy.run_path(server.__file__)
    expected = COUNTS | TIMEOUTS if invalid else {name: float(value) if name in TIMEOUTS else int(value)
                                                 for name, value in settings.items()}
    assert {name: loaded[name] for name in settings} == expected


@pytest.mark.parametrize(("text", "expected"), [
    ("ZIP 46204, or (47401).", "ZIP [ZIP], or ([ZIP])."),
    ("Indianapolis, IN 46204-1234.", "Indianapolis, IN [ZIP]."),
    ("IN-46204 and IN-47401-1234.", "IN-[ZIP] and IN-[ZIP]."),
    ("317-46204 and 317-46204-1234.", "317-46204 and [NUMBER]."),
    ("IC 34-26-5 and PO-0100 in 2026.", "IC 34-26-5 and PO-0100 in 2026."),
    ("PO-12345 and 34-12345-5.", "PO-12345 and 34-12345-5."),
    ("$12500, 12500.50, and 1,23456.", "$12500, 12500.50, and 1,23456."),
])
def test_review_zip_redaction(text, expected):
    assert server.scrub(text) == expected
