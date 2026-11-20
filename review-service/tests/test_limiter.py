import datetime
from pathlib import Path
import sys
import threading

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


@pytest.fixture
def clock(monkeypatch):
    class Clock(datetime.datetime):
        wall = datetime.datetime(2026, 3, 7, 23, 59, 59, tzinfo=server.TZ)
        elapsed = 36000.0

        @classmethod
        def now(cls, tz):
            return cls.wall.astimezone(tz)

    monkeypatch.setattr(server.datetime, "datetime", Clock)
    monkeypatch.setattr(server.time, "monotonic", lambda: Clock.elapsed)
    return Clock


def test_midnight_eastern_resets_daily_cap_but_preserves_hour(clock):
    limiter = server.Limiter(1, 1)
    old, _, _ = limiter.check("old")
    assert limiter.check("new") == (None, "daily_cap", 2)
    clock.wall += datetime.timedelta(seconds=1)
    clock.elapsed += 1
    assert limiter.remaining() == 1
    assert limiter.check("old") == (None, "rate_limited", 3600)
    assert limiter.check("new")[0]
    limiter.release(old)
    assert limiter.remaining() == 0
    assert limiter.check("other") == (None, "daily_cap", 23 * 3600 + 1)


def test_release_refunds_exact_reservation(clock):
    limiter = server.Limiter(2, 5)
    first, _, _ = limiter.check("ip")
    clock.elapsed += 3
    limiter.check("ip")
    limiter.release(first)
    assert limiter.remaining() == 4
    clock.elapsed += 2
    assert limiter.check("ip")[0]
    assert limiter.check("ip") == (None, "rate_limited", 3599)


def test_sliding_window_and_pruning_at_live_limits(clock):
    limiter = server.Limiter(100000, 100000)
    for _ in range(90000):
        assert limiter.check("hot")[0]
    clock.elapsed += 1
    for i in range(10000):
        assert limiter.check(str(i))[0]
    assert len(limiter.hits) == 10001
    clock.elapsed += 3599
    clock.wall += datetime.timedelta(hours=1)
    assert limiter.check("hot")[0]
    assert len(limiter.hits) == 10001
    assert len(limiter.hits["hot"][1]) == 1
    clock.elapsed += 1
    assert limiter.check("hot")[0]
    assert len(limiter.hits) == 1


def test_concurrent_reservations_cannot_exceed_daily_cap():
    limiter = server.Limiter(8, 1)
    barrier = threading.Barrier(8)
    results = []

    def reserve():
        barrier.wait()
        results.append(limiter.check("ip"))

    threads = [threading.Thread(target=reserve) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sum(reservation is not None for reservation, _, _ in results) == 1
    assert sum(reason == "daily_cap" for _, reason, _ in results) == 7
