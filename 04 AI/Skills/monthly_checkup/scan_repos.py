#!/usr/bin/env python3
"""Clone the repos linked from the home page and collect plain facts about each.

No AI needed for this part, so the checkup spends tokens only on judgement.

Usage:
  python3 scan_repos.py <clones_dir> <out_dir> --since YYYY-MM-DD [--only A,B] [--index index.html]

Writes <out_dir>/scan.json (all facts) and <out_dir>/scan.md (one table).
Keep both in a scratch folder: they can quote lines from other repos.
Reads only. It never writes to a repo or pushes.
"""
import argparse
import datetime as dt
import json
import os
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import unquote

HERE = os.path.dirname(os.path.abspath(__file__))
TOP = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
PRIVACY = os.path.join(TOP, "02 Refs", "Skills", "scripts", "privacy_scan.sh")
CODE = (".html", ".js", ".css", ".py", ".gd", ".mjs")
SKIP = re.compile(r"(^|/)(vendor|node_modules|Archive|archive|deprecated|V\d+[^/]*)/|\.min\.js$")
STALE = re.compile(r"no code yet|not applied|not yet applied|idea, round", re.I)


def run(args, cwd=None, timeout=600):
    try:
        p = subprocess.run(args, cwd=cwd, capture_output=True, text=True,
                           errors="replace", timeout=timeout,
                           env={**os.environ, "GIT_LFS_SKIP_SMUDGE": "1", "GIT_TERMINAL_PROMPT": "0"})
        return p.returncode, p.stdout, p.stderr
    except subprocess.TimeoutExpired:
        return 124, "", "timed out"


def git(repo, *a):
    return run(["git", "-c", "core.quotepath=off", *a], cwd=repo)[1].strip()


def read(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return ""


def linked_repos(index):
    names = re.findall(r"https://shimmycane\.github\.io/([^/\"'#?]+)", read(index), re.I)
    return sorted(set(names), key=str.lower)


def broken_links(repo, files):
    """Relative links in the front page and README that lead nowhere."""
    out = []
    for name in ("index.html", "README.md", "readme.md"):
        if name not in files:
            continue
        text = read(os.path.join(repo, name))
        pat = r'href="([^"]+)"' if name.endswith("html") else r"\]\(([^)\s]+)\)"
        for link in re.findall(pat, text):
            if re.match(r"[a-z][a-z0-9+.-]*:|//|#|/", link, re.I) or re.search(r"[${}+']", link):
                continue
            target = unquote(re.split(r"[#?]", link)[0])
            # ../Other-Repo/ is a neighbour on the Pages site, not a file in this repo
            if not target or target.startswith("../"):
                continue
            if not os.path.exists(os.path.join(repo, target)):
                out.append(f"{name}: {link}")
    return sorted(set(out))


def scan(name, repo, since):
    files = git(repo, "ls-files").splitlines()
    live = [f for f in files if not SKIP.search(f)]
    d = {"repo": name, "head": git(repo, "rev-parse", "--short", "HEAD"),
         "last_commit": git(repo, "log", "-1", "--format=%cs"), "files": len(files)}
    d["commits_since"] = int(git(repo, "rev-list", "--count", f"--since={since}T00:00:00Z", "HEAD") or 0)

    labels = [f for f in live if re.search(r"(^|/)(schematic|brief)\.md$", f)]
    d["label_file"] = min(labels, key=lambda f: (f.count("/"), f)) if labels else None
    d["label_date"] = git(repo, "log", "-1", "--format=%cs", "--", d["label_file"]) if labels else None
    d["label_days_behind"] = None
    if d["label_date"] and d["last_commit"]:
        d["label_days_behind"] = (dt.date.fromisoformat(d["last_commit"]) - dt.date.fromisoformat(d["label_date"])).days
    d["stale_lines"] = []
    for f in labels:
        for i, line in enumerate(read(os.path.join(repo, f)).splitlines(), 1):
            if STALE.search(line):
                d["stale_lines"].append(f"{f}:{i} {line.strip()[:140]}")
    d["stale_lines"] = d["stale_lines"][:6]

    lessons = [f for f in live if re.search(r"lessons[^/]*\.md$", f, re.I)]
    d["lessons"] = {f: git(repo, "log", "-1", "--format=%cs", "--", f) for f in lessons[:6]}
    todo = "\n".join(read(os.path.join(repo, f)) for f in live if re.search(r"(^|/)todo\.md$", f, re.I))
    d["todo_open"] = len(re.findall(r"^\s*[-*] \[ \]", todo, re.M))
    d["tests"] = sum(1 for f in live if re.search(r"(^|/)tests?/|\.test\.|(^|/)test_", f))
    d["ticket_skill"] = any("review_tickets" in f or "review-tickets" in f or "tutor-notes" in f for f in files)

    big = []
    for f in live:
        if f.endswith(CODE) and not re.search(r"data[^/]*\.js$|/data/", f):
            n = read(os.path.join(repo, f)).count("\n")
            if n > 2000:
                big.append((n, f))
    d["big_files"] = [f"{f} ({n} lines)" for n, f in sorted(big, reverse=True)[:4]]
    d["copy_folders"] = sorted({m.group(1) for f in files if (m := re.match(r"((?:.*/)?V\d+[^/]*)/", f)) and not re.search(r"vendor|archive", f, re.I)})[:8]
    d["broken_links"] = broken_links(repo, set(files))[:10]

    code, out, _ = run(["bash", PRIVACY], cwd=repo, timeout=240)
    if code == 124:
        d["privacy"] = {"checked": False}
    else:
        d["privacy"] = {"checked": True,
                        "block": [l[:160] for l in out.splitlines() if l.startswith("BLOCK")][:10],
                        "review": sum(1 for l in out.splitlines() if l.startswith("REVIEW"))}

    # Tidy-up points. A rough sort order for "which repos need care", not a grade.
    p = {}
    if d["stale_lines"] or (d["label_days_behind"] or 0) > 14:
        p["label out of date"] = 2
    if not d["label_file"]:
        p["no label"] = 2
    if d["broken_links"]:
        p["broken links"] = 2
    if d["big_files"]:
        p["very long files"] = 2
    if d["copy_folders"]:
        p["old version folders"] = 1
    if not lessons:
        p["no lessons log"] = 1
    if not d["tests"]:
        p["no tests"] = 1
    if not d["ticket_skill"]:
        p["no ticket skill"] = 1
    if d["privacy"].get("block"):
        p["privacy block"] = 3
    d["debt"] = p
    d["debt_points"] = sum(p.values())
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("clones")
    ap.add_argument("out")
    ap.add_argument("--since", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--index", default=os.path.join(TOP, "index.html"))
    a = ap.parse_args()
    os.makedirs(a.clones, exist_ok=True)
    os.makedirs(a.out, exist_ok=True)
    names = [n for n in a.only.split(",") if n] or linked_repos(a.index)
    rows, failed = [], []

    def one(n):
        path = os.path.join(a.clones, n)
        if not os.path.isdir(os.path.join(path, ".git")):
            # blob:none keeps the whole history but skips old file contents
            code, _, err = run(["git", "clone", "-q", "--filter=blob:none",
                                f"https://github.com/ShimmyCane/{n}", path], timeout=900)
            if code:
                return None, {"repo": n, "why": (err.strip().splitlines() or ["unknown"])[-1][:200]}
        return scan(n, path, a.since), None

    with ThreadPoolExecutor(max_workers=4) as pool:
        for n, (row, bad) in zip(names, pool.map(one, names)):
            (rows.append(row) if row else failed.append(bad))
            print("ok" if row else "FAILED", n, flush=True)
    rows.sort(key=lambda r: (-r["debt_points"], -r["commits_since"]))
    with open(os.path.join(a.out, "scan.json"), "w") as f:
        json.dump({"since": a.since, "repos": rows, "failed": failed}, f, indent=1)
    with open(os.path.join(a.out, "scan.md"), "w") as f:
        f.write(f"# Repo scan, changes since {a.since}\n\n| Repo | Last commit | Commits | To-dos | Points | Why |\n|---|---|---|---|---|---|\n")
        for r in rows:
            f.write(f"| {r['repo']} | {r['last_commit']} | {r['commits_since']} | {r['todo_open']} | {r['debt_points']} | {', '.join(r['debt'])} |\n")
        f.write("\nNot scanned: " + (", ".join(x["repo"] for x in failed) or "none") + "\n")
    print(f"scanned {len(rows)}, failed {len(failed)}")


if __name__ == "__main__":
    main()
