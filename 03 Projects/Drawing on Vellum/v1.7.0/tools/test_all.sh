#!/usr/bin/env bash
# Runs every logic test, then every browser check, one file at a time.
# Usage: tools/test_all.sh [--logic] [screenshot dir]
cd "$(dirname "$0")/.." || exit 1
logic_only=0
if [ "$1" = "--logic" ]; then logic_only=1; shift; fi
shots=${1:-$(mktemp -d)}
export NODE_PATH=${NODE_PATH:-$(npm root -g)}
passed=0; failed=()
run() {
  if out=$(timeout 600 node "$@" 2>&1); then passed=$((passed + 1)); else failed+=("$1"); printf '== FAIL %s\n%s\n' "$1" "$(echo "$out" | tail -8)"; fi
}
for f in tests/test_*.js; do run "$f"; done
if [ $logic_only = 0 ]; then for f in tests/smoke*.js; do run "$f" "$shots"; done; fi
echo "$passed passed, ${#failed[@]} failed ${failed[*]}"
[ ${#failed[@]} = 0 ]
