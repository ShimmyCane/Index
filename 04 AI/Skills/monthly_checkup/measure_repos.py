#!/usr/bin/env python3
"""Measure working-tree size of each linked repo (excluding .git) and build a
two-level tree (repo > top folder > sub folder) for the treemap.

Writes:
  <out>/repo_sizes_<date>.json   full snapshot (tree + totals)
  <out>/repo_sizes_history.csv   one row per repo per check-up (appended)
"""
import csv
import json
import os
import subprocess
import sys
from datetime import date

CLONES = sys.argv[1]
OUT = sys.argv[2]
TODAY = sys.argv[3] if len(sys.argv) > 3 else date.today().isoformat()
REPOS = [l.strip() for l in open(sys.argv[4]) if l.strip()]
# Clone folder names differ from the Pages link names only in case for one repo.
CLONE_NAME = {"Proposal_Drafter": "Proposal_Drafter"}


def walk(root_dir):
    """Yield (relative_path_parts, size) for every file, skipping .git."""
    for dirpath, dirnames, filenames in os.walk(root_dir):
        dirnames[:] = [d for d in dirnames if d != ".git"]
        for f in filenames:
            full = os.path.join(dirpath, f)
            if os.path.islink(full):
                continue
            try:
                size = os.path.getsize(full)
            except OSError:
                continue
            rel = os.path.relpath(full, root_dir)
            yield rel.split(os.sep), size


def git_date(path):
    try:
        return subprocess.check_output(
            ["git", "-C", path, "log", "-1", "--format=%cs"],
            stderr=subprocess.DEVNULL,
        ).decode().strip()
    except subprocess.CalledProcessError:
        return ""


def git_dir_size(path):
    total = 0
    gd = os.path.join(path, ".git")
    if not os.path.isdir(gd):
        return 0
    for dp, _, fns in os.walk(gd):
        for f in fns:
            try:
                total += os.path.getsize(os.path.join(dp, f))
            except OSError:
                pass
    return total


def build_repo(name):
    path = os.path.join(CLONES, CLONE_NAME.get(name, name))
    files = list(walk(path))
    total = sum(s for _, s in files)

    # Level 1: top folders and loose files at repo root.
    top = {}
    for parts, size in files:
        key = parts[0] if len(parts) > 1 else "(root files)"
        top.setdefault(key, {"size": 0, "files": 0, "sub": {}})
        top[key]["size"] += size
        top[key]["files"] += 1
        # Level 2: sub folders inside each top folder.
        if len(parts) > 2:
            sub = parts[1]
        elif len(parts) == 2:
            sub = "(files here)"
        else:
            sub = "(files here)"
        if key == "(root files)":
            continue
        s = top[key]["sub"].setdefault(sub, {"size": 0, "files": 0})
        s["size"] += size
        s["files"] += 1

    children = []
    for key, v in sorted(top.items(), key=lambda kv: -kv[1]["size"]):
        kids = [
            {"name": k, "size": s["size"], "files": s["files"]}
            for k, s in sorted(v["sub"].items(), key=lambda kv: -kv[1]["size"])
        ]
        children.append({
            "name": key,
            "size": v["size"],
            "files": v["files"],
            "children": kids if key != "(root files)" else [],
        })

    return {
        "name": name,
        "size": total,
        "files": len(files),
        "top_folders": len([c for c in children if c["name"] != "(root files)"]),
        "last_commit": git_date(path),
        "git_bytes": git_dir_size(path),
        "children": children,
    }


def main():
    repos = [build_repo(r) for r in REPOS]
    repos.sort(key=lambda r: -r["size"])
    snapshot = {
        "date": TODAY,
        "measure": "working tree, excluding .git; bytes on disk, apparent size",
        "repo_count": len(repos),
        "total_bytes": sum(r["size"] for r in repos),
        "repos": repos,
    }
    json_path = os.path.join(OUT, f"repo_sizes_{TODAY}.json")
    with open(json_path, "w") as fh:
        json.dump(snapshot, fh, indent=1)

    hist_path = os.path.join(OUT, "repo_sizes_history.csv")
    new_file = not os.path.exists(hist_path)
    # Re-running on the same date replaces that date's rows, so history stays clean.
    kept = []
    if not new_file:
        with open(hist_path) as fh:
            kept = [row for row in csv.DictReader(fh) if row["date"] != TODAY]
    with open(hist_path, "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["date", "repo", "working_tree_bytes", "files", "top_folders", "last_commit"])
        for row in kept:
            w.writerow([row["date"], row["repo"], row["working_tree_bytes"],
                        row["files"], row["top_folders"], row["last_commit"]])
        for r in repos:
            w.writerow([TODAY, r["name"], r["size"], r["files"], r["top_folders"], r["last_commit"]])

    print(f"repos={len(repos)} total_bytes={snapshot['total_bytes']}")
    for r in repos:
        print(f"{r['size']:>12}  {r['files']:>5} files  {r['name']}")


if __name__ == "__main__":
    main()
