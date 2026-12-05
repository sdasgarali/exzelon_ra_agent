#!/usr/bin/env python3
"""Phase-2 rebrand: production infrastructure names (Plan_Rebrand_Neuraforz.md).
Repo/folder name (sdasgarali/exzelon_ra_agent) is Phase 3 and left untouched. usage: rebrand_phase2.py <repo> [--apply]"""
import re, subprocess, sys, pathlib
repo = pathlib.Path(sys.argv[1]); APPLY = "--apply" in sys.argv
SKIP = {"Plan_Rebrand_Neuraforz.md", "backend/tests/unit/test_rebrand_neuraforz.py", "backend/app/services/backup_service.py"}
RULES = [
    (r"/opt/exzelon-ra-agent", "/opt/neuraforz-ra-agent"),
    (r"exzelon-api", "neuraforz-api"), (r"exzelon-web", "neuraforz-web"),
    (r"exzelon-scheduler", "neuraforz-scheduler"), (r"exzelon_migration", "neuraforz_migration"),
    (r"exzelon_restore_drill", "neuraforz_restore_drill"),
    (r"(?<!sdasgarali/)exzelon_ra_agent", "neuraforz_ra_agent"),
]
files = subprocess.run(["git", "grep", "-Il", "-E", "exzelon[-_](ra|api|web|scheduler|migration|restore)"],
                       cwd=repo, capture_output=True, text=True).stdout.split()
n_files = n_subs = 0
for f in files:
    if f in SKIP or f.startswith("docs/rebrand/"):
        continue
    p = repo / f; s = p.read_text(encoding="utf-8"); new = s
    for pat, rep in RULES:
        new, k = re.subn(pat, rep, new); n_subs += k
    if new != s:
        n_files += 1
        if APPLY: p.write_text(new, encoding="utf-8")
print(f"{n_subs} substitutions in {n_files} files", "APPLIED" if APPLY else "dry-run")
