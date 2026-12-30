#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
unset DISPLAY WAYLAND_DISPLAY
: "${PYTHON:=python3}"
work=$(mktemp -d)
trap 'if [[ -n "$work" && -d "$work" ]]; then python3 -c "import shutil,sys; shutil.rmtree(sys.argv[1])" "$work"; fi' EXIT
export TESTPILOT_ROOTS="$work:${TMPDIR:-/tmp}" TESTPILOT_DATA_DIR="$work/profile"
export PYTHONDONTWRITEBYTECODE=1
node build.mjs
node --test tests/*.test.mjs
node tools/test-p4-stats.mjs
for f in tools/test_*.py; do
  echo "=== $f ==="
  "$PYTHON" -B "$f"
done
