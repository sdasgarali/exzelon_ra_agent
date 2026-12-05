#!/usr/bin/env python3
"""Phase-1 rebrand: platform Exzelon -> Neuraforz, keeping client (Exzelon tenant) content.

usage: rebrand.py <repo> [--apply] [--report out.tsv]
Spans matched by KEEP or DEFER are masked before the rename runs, so they are untouched.
"""
import re, subprocess, sys, pathlib

repo = pathlib.Path(sys.argv[1])
APPLY = "--apply" in sys.argv
REPORT = sys.argv[sys.argv.index("--report") + 1] if "--report" in sys.argv else None

# Phase 2 (prod infra) / Phase 3 (repo, local folder) -- not touched now.
DEFER = [
    r"/opt/exzelon-ra-agent", r"exzelon-ra-agent", r"exzelon-api(?:\.service)?", r"exzelon-web(?:\.service)?",
    r"exzelon_ra_agent\w*", r"exzelon-scheduler\.lock", r"exzelon_migration", r"exzelon_restore_drill\w*",
    r"Rizwan-Taiyab/Exzelon\S*", r"Exzelon/AI-Agent-RA\S*",
]
# Client (Exzelon = Tenant #1) content.
KEEP = [
    r"\b(?!(?:admin|superadmin|operator|viewer|bdm|recruiter)@)[A-Za-z][A-Za-z.]*@exzelon\.com",
    r"(?<![\w@.])exzelon\.com(?:/[\w./-]*)?", r"(?<![\w.])@exzelon\.com",
    r"Exzelon Consulting(?: Inc\.)?", r"Why Exzelon\?", r"Exzelon Default (?:Outreach|Follow-up)",
    r"default Exzelon (?:outreach|follow-up)", r"Zane Martin - Exzelon", r"[A-Z][a-z]+(?: [A-Z][a-z]+)? from Exzelon",
    r"Company: Exzelon Inc\.", r"Exzelon ICP", r"EXZELON_LOGO", r"exzelon_logo\w*", r"SEED_EXZELON_PASSWORD",
    r"Tenant #1 \(Exzelon\)", r"'Exzelon', 'exzelon'", r"Exzelon admin creation", r"'Exzelon Admin'",
    r"[\w-]*Exzelon[\w-]*\.(?:docx|xlsx|pdf|md|mp4)",  # names of existing historical client files
    r"[\w.-]*@?exzelon\.in", r"Exzelon tenant", r"Exzelon has", r"Exzelon/Neuraforz/Medeoan", r'"Exzelon"',
    r"Tenant #1 \(Exzelon", r"Exzelon \(tenant_id=1\)", r"tenant_id=1 = exzelon", r"Exzelon mailboxes",
    r"Exzelon team", r"Exzelon[’']s 10-step", r"Single Exzelon tenant", r"Sender for Exzelon", r"Exzelon Notifications",
    r"Exzelon Research Analysts", r"Exzelon logo", r'"exzelon" not in', r"Exzelon@2631", r"exzelon-\{[^}]*\}[\w.-]*",
    r"Exzelon Outreach", r"\\Exzelon\\",
]
# Per-file KEEP additions (tenant-1 admin account is the client's).
FILE_KEEP = {
    "backend/app/main.py": [r"admin@exzelon\.com"],
}
SKIP_FILES = {"Plan_Rebrand_Neuraforz.md", "scripts/generate_resource_pool_integration_plan.js"}

def rename(s):
    return re.sub(r"EXZELON|Exzelon|exzelon",
                  lambda m: {"EXZELON": "NEURAFORZ", "Exzelon": "Neuraforz", "exzelon": "neuraforz"}[m.group()], s)

def process_line(line, keep_res):
    spans = []
    for pat in DEFER + keep_res:
        for m in re.finditer(pat, line, flags=re.I if pat in DEFER else 0):
            spans.append((m.start(), m.end()))
    out, i = [], 0
    for a, b in sorted(spans):
        if a < i:
            a = i
        if a >= b:
            continue
        out.append(rename(line[i:a])); out.append(line[a:b]); i = b
    out.append(rename(line[i:]))
    return "".join(out)

files = subprocess.run(["git", "grep", "-Iil", "exzelon"], cwd=repo, capture_output=True, text=True).stdout.split()
rows, changed_files = [], 0
for f in files:
    if f in SKIP_FILES:
        continue
    p = repo / f
    text = p.read_text(encoding="utf-8")
    keep_res = KEEP + FILE_KEEP.get(f, [])
    new_lines = []
    for n, line in enumerate(text.splitlines(keepends=True), 1):
        if re.search("exzelon", line, re.I):
            new = process_line(line, keep_res)
            status = "RENAME" if new != line else "KEEP/DEFER"
            if new != line and re.search("exzelon", new, re.I):
                status = "PARTIAL"
            rows.append((status, f, n, line.strip()[:200], new.strip()[:200] if new != line else ""))
            line = new
        new_lines.append(line)
    new_text = "".join(new_lines)
    if new_text != text:
        changed_files += 1
        if APPLY:
            p.write_text(new_text, encoding="utf-8")

if REPORT:
    with open(REPORT, "w") as fh:
        fh.write("status\tfile\tline\tbefore\tafter\n")
        for r in rows:
            fh.write("\t".join(map(str, r)) + "\n")
from collections import Counter
print(Counter(r[0] for r in rows), f"files changed: {changed_files}", "APPLIED" if APPLY else "dry-run")
