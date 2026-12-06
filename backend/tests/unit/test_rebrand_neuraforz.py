"""Regression guard for the platform rebrand Exzelon -> Neuraforz (Plan_Rebrand_Neuraforz.md).

Neuraforz is the platform operator; Exzelon is a *client* (Tenant #1). These tests pin both
halves of that rule:
  * client-owned content must keep saying "Exzelon";
  * platform code must not reintroduce "Exzelon" outside an explicit allowlist.
"""
import re
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

REPO = Path(__file__).resolve().parents[3]
BACKEND_APP = REPO / "backend" / "app"
FRONTEND_SRC = REPO / "frontend" / "src"

# Lines in app code allowed to mention Exzelon.
ALLOWED = [
    # --- Client (Tenant #1) content: permanent ---
    r"Exzelon Consulting", r"Why Exzelon\?", r"Exzelon Default (Outreach|Follow-up)",
    r"default Exzelon (outreach|follow-up)", r"[A-Z][a-z]+( [A-Z][a-z]+)? from Exzelon", r"Zane Martin - Exzelon",
    r"[A-Za-z.]+@exzelon\.(com|in)", r"Company: Exzelon Inc\.", r"Exzelon ICP", r"SEED_EXZELON_PASSWORD",
    r"Tenant #1 \(Exzelon\)", r"'Exzelon', 'exzelon'", r"'Exzelon Admin'", r"Exzelon admin creation",
    r"(?<![\w@.])exzelon\.com",
    # --- Legacy webhook header: remove in Phase 4 ---
    r"X-Exzelon-(Signature|Event)",
    # --- Pre-rebrand backup filenames: still accepted so old dumps stay restorable ---
    r"Exzelon -> Neuraforz",
    r"\(\?:neuraforz\|exzelon\)_ra_agent_", r"\(exzelon_ra_agent_\*\)",
]


def _offending_lines(root: Path, suffixes: tuple[str, ...]):
    for path in root.rglob("*"):
        if path.suffix not in suffixes or "node_modules" in path.parts or "__pycache__" in path.parts:
            continue
        for n, line in enumerate(path.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
            if not re.search("exzelon", line, re.I):
                continue
            masked = line
            for pat in ALLOWED:
                masked = re.sub(pat, "", masked)
            if re.search("exzelon", masked, re.I):
                yield f"{path.relative_to(REPO)}:{n}: {line.strip()[:160]}"


def test_backend_has_no_platform_exzelon_branding():
    offenders = list(_offending_lines(BACKEND_APP, (".py",)))
    assert not offenders, "Platform 'Exzelon' found (rename to Neuraforz, or allowlist if client):\n" + "\n".join(offenders)


@pytest.mark.skipif(not FRONTEND_SRC.exists(), reason="frontend not checked out")
def test_frontend_has_no_platform_exzelon_branding():
    offenders = list(_offending_lines(FRONTEND_SRC, (".ts", ".tsx", ".js", ".jsx", ".css")))
    assert not offenders, "Platform 'Exzelon' found in frontend:\n" + "\n".join(offenders)


def test_client_content_keeps_exzelon():
    main = (BACKEND_APP / "main.py").read_text(encoding="utf-8")
    # Default outreach template is the client's copy.
    assert "Exzelon Consulting Inc." in main
    assert 'name="Exzelon Default Outreach"' in main
    # Tenant #1 is the client and its admin account must not be renamed: renaming it would make
    # the startup migration create a second admin inside the client's tenant on next deploy.
    assert "'Exzelon', 'exzelon'" in main
    assert "WHERE email = 'admin@exzelon.com'" in main

    seed = (BACKEND_APP / "db" / "seed.py").read_text(encoding="utf-8")
    assert "Zanemartin@exzelon.com" in seed
    assert "Zane Martin - Exzelon" in seed


def test_platform_seed_accounts_use_neuraforz():
    seed = (BACKEND_APP / "db" / "seed.py").read_text(encoding="utf-8")
    for acct in ("admin", "bdm", "recruiter"):
        assert f'"email": "{acct}@neuraforz.com"' in seed
        assert f'"email": "{acct}@exzelon.com"' not in seed


def test_tenant_admin_seed_has_no_hardcoded_password():
    main = (BACKEND_APP / "main.py").read_text(encoding="utf-8")
    assert not re.search(r"SEED_EXZELON_PASSWORD\"\s*,\s*\"[^\"]+\"", main), \
        "SEED_EXZELON_PASSWORD must not have a hardcoded default"
    assert "ExzelonAdmin#" not in main and "NeuraforzAdmin#" not in main


def test_tour_popover_class_renamed():
    if not FRONTEND_SRC.exists():
        pytest.skip("frontend not checked out")
    # The tour CSS lives in app/app.css (app-only styles, loaded by AppShell) since
    # the landing polish pass moved it out of the root globals.css.
    css = (FRONTEND_SRC / "app" / "app.css").read_text(encoding="utf-8")
    root_css = (FRONTEND_SRC / "app" / "globals.css").read_text(encoding="utf-8")
    hook = (FRONTEND_SRC / "hooks" / "use-tour.ts").read_text(encoding="utf-8")
    assert ".neuraforz-tour-popover" in css and "exzelon-tour-popover" not in css
    assert "exzelon-tour-popover" not in root_css
    assert "'neuraforz-tour-popover'" in hook


# --- Phase 2: backup filename prefix (old dumps must stay usable) ---

def _touch_dump(dirpath, name, days_old=0):
    import os
    import time
    p = dirpath / name
    p.write_bytes(b"x")
    t = time.time() - days_old * 86400
    os.utime(p, (t, t))
    return p


def test_backups_new_prefix_and_legacy_prefix_both_listed(tmp_path, monkeypatch):
    from app.services import backup_service as bs
    monkeypatch.setattr(bs, "BACKUP_DIR", tmp_path)
    _touch_dump(tmp_path, "neuraforz_ra_agent_20261205_010000.sql.gz")
    _touch_dump(tmp_path, "exzelon_ra_agent_20261201_010000.sql.gz")
    _touch_dump(tmp_path, "other_db_20261201_010000.sql.gz")  # never listed
    names = {b["filename"] for b in bs.list_backups()}
    assert names == {"neuraforz_ra_agent_20261205_010000.sql.gz", "exzelon_ra_agent_20261201_010000.sql.gz"}
    assert bs.latest_backup_time().strftime("%Y%m%d") == "20261205"
    # Legacy file resolves for restore/download; traversal still rejected.
    assert bs.get_backup_path("exzelon_ra_agent_20261201_010000.sql.gz").exists()
    with pytest.raises(Exception):
        bs.get_backup_path("../exzelon_ra_agent_20261201_010000.sql.gz")


def test_backup_retention_prunes_legacy_prefix_too(tmp_path, monkeypatch):
    from app.services import backup_service as bs
    monkeypatch.setattr(bs, "BACKUP_DIR", tmp_path)
    old = _touch_dump(tmp_path, "exzelon_ra_agent_20200101_010000.sql.gz")
    keep = _touch_dump(tmp_path, f"neuraforz_ra_agent_{__import__('datetime').datetime.now():%Y%m%d_%H%M%S}.sql.gz")
    assert bs.cleanup_old_backups(30) == 1
    assert not old.exists() and keep.exists()


def test_new_backups_use_neuraforz_prefix():
    from app.services import backup_service as bs
    assert bs.BACKUP_PREFIX == "neuraforz_ra_agent_"
    assert bs.FILENAME_PATTERN.match("neuraforz_ra_agent_20261205_010000.sql.gz")


def test_infra_names_are_neuraforz():
    from app.core.config import Settings
    assert Settings.model_fields["DB_NAME"].default == "neuraforz_ra_agent"
    units = REPO / "deploy" / "systemd"
    assert (units / "neuraforz-api.service").exists() and (units / "neuraforz-web.service").exists()
    assert not list(units.glob("exzelon-*.service"))
    api_unit = (units / "neuraforz-api.service").read_text()
    assert "/opt/neuraforz-ra-agent/backend" in api_unit and "exzelon" not in api_unit.lower()
