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
    # --- Production infrastructure names: remove in Phase 2 ---
    r"exzelon_ra_agent", r"exzelon_migration", r"exzelon-scheduler\.lock", r"exzelon-api",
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
    css = (FRONTEND_SRC / "app" / "globals.css").read_text(encoding="utf-8")
    hook = (FRONTEND_SRC / "hooks" / "use-tour.ts").read_text(encoding="utf-8")
    assert ".neuraforz-tour-popover" in css and "exzelon-tour-popover" not in css
    assert "'neuraforz-tour-popover'" in hook
