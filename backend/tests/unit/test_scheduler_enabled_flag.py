"""SCHEDULER_ENABLED flag: the background scheduler can be switched off for local
development against a database that holds real mailboxes (2026-12-05).

Before the flag, the only way to stop a local backend on macOS/Linux from running
every job against the local mailboxes was to hold /tmp/neuraforz-scheduler.lock
from a separate process before starting uvicorn.
"""
import fcntl
import sys

import pytest

from app import main
from app.core.config import Settings, settings

pytestmark = pytest.mark.unit

posix_only = pytest.mark.skipif(sys.platform == "win32", reason="file lock path is POSIX-only")


@pytest.fixture
def init_calls(monkeypatch, tmp_path):
    """Record init_scheduler() calls and point the lock at a private temp file."""
    calls = []
    import app.services.warmup.scheduler as sched
    monkeypatch.setattr(sched, "init_scheduler", lambda: calls.append(1))
    monkeypatch.setattr(main, "SCHEDULER_LOCK_PATH", str(tmp_path / "scheduler.lock"))
    return calls


def test_flag_defaults_to_true(monkeypatch):
    """Production must keep running the scheduler when the env var is absent."""
    monkeypatch.delenv("SCHEDULER_ENABLED", raising=False)
    assert Settings(_env_file=None).SCHEDULER_ENABLED is True


@pytest.mark.parametrize("raw", ["false", "False", "0", "no", "off"])
def test_flag_parses_false_values(monkeypatch, raw):
    monkeypatch.setenv("SCHEDULER_ENABLED", raw)
    assert Settings(_env_file=None).SCHEDULER_ENABLED is False


def test_disabled_never_starts_scheduler(monkeypatch, init_calls):
    monkeypatch.setattr(settings, "SCHEDULER_ENABLED", False)
    assert main._start_scheduler() is None
    assert init_calls == []


@posix_only
def test_disabled_does_not_touch_lock(monkeypatch, init_calls):
    """With the flag off, the lock stays free, so no blocker process is needed and
    another (enabled) worker could still take it."""
    monkeypatch.setattr(settings, "SCHEDULER_ENABLED", False)
    main._start_scheduler()
    with open(main.SCHEDULER_LOCK_PATH, "w") as fd:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)  # raises if anyone holds it
        fcntl.flock(fd, fcntl.LOCK_UN)


@posix_only
def test_enabled_starts_scheduler_and_holds_lock(monkeypatch, init_calls):
    monkeypatch.setattr(settings, "SCHEDULER_ENABLED", True)
    fd = main._start_scheduler()
    try:
        assert fd is not None
        assert init_calls == [1]
        with open(main.SCHEDULER_LOCK_PATH, "w") as other:
            with pytest.raises(OSError):
                fcntl.flock(other, fcntl.LOCK_EX | fcntl.LOCK_NB)
    finally:
        fd.close()


@posix_only
def test_enabled_skips_when_another_worker_owns_lock(monkeypatch, init_calls):
    monkeypatch.setattr(settings, "SCHEDULER_ENABLED", True)
    with open(main.SCHEDULER_LOCK_PATH, "w") as owner:
        fcntl.flock(owner, fcntl.LOCK_EX | fcntl.LOCK_NB)
        assert main._start_scheduler() is None
    assert init_calls == []
