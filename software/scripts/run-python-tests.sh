#!/usr/bin/env bash
# Run the software package's pytest suite.
#
# The suite guards the per-save seed reset in run_immunebuilder.py, which is
# what makes a folded structure reproducible across batch positions and dedup
# cache hits. Nothing downstream can detect that regression — confidence.tsv is
# computed before refinement — so this suite is the only check there is.
#
# It deliberately does NOT install src_python/requirements.txt. The runtime
# needs torch, OpenMM, pdbfixer and ANARCI; the last two are not installable
# from PyPI at all, which is why the package carries its own Dockerfile. The
# tests fake ImmuneBuilder instead, so numpy (used by _set_seed) is the only
# real dependency.
#
# Two paths, preferring uv because it resolves and caches the environment in
# seconds and fetches its own interpreter, so the runner needs nothing but uv:
#
#   uv present   -> ephemeral env, no state left behind
#   uv absent    -> a venv under .cache/, reused across runs
#
# If neither uv nor python3 exists the script FAILS rather than skipping: a
# silently-skipped test suite is worse than no suite, because it reports green.
set -euo pipefail

cd "$(dirname "$0")/.."

PYTEST_ARGS=("test" "-q")
# numpy: run_immunebuilder._set_seed seeds numpy's global stream unguarded.
DEPS=("numpy" "pytest")

if command -v uv >/dev/null 2>&1; then
  echo "[python-tests] using uv"
  WITH_ARGS=()
  for dep in "${DEPS[@]}"; do WITH_ARGS+=(--with "$dep"); done
  exec uv run --quiet --python 3.12 "${WITH_ARGS[@]}" pytest "${PYTEST_ARGS[@]}"
fi

if command -v python3 >/dev/null 2>&1; then
  VENV=".cache/pytest-venv"
  if [ ! -x "$VENV/bin/python" ]; then
    echo "[python-tests] uv not found; creating venv at $VENV"
    python3 -m venv "$VENV"
    "$VENV/bin/python" -m pip install --quiet --upgrade pip
  else
    echo "[python-tests] uv not found; reusing venv at $VENV"
  fi
  "$VENV/bin/python" -m pip install --quiet "${DEPS[@]}"
  exec "$VENV/bin/python" -m pytest "${PYTEST_ARGS[@]}"
fi

echo "[python-tests] ERROR: neither 'uv' nor 'python3' is available." >&2
echo "[python-tests] Install uv (https://docs.astral.sh/uv/) or provide python3." >&2
exit 1
