#!/usr/bin/env bash
# Install the locked release in its own virtual environment.
set -eu -o pipefail
root_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$root_dir"
if [[ "$#" -gt 1 || ( "$#" -eq 1 && "$1" != "--dependencies-only" ) ]]; then
  echo 'Usage: bash scripts/install.sh [--dependencies-only]' >&2
  exit 2
fi
python_bin="${PYTHON:-python3}"
"$python_bin" -c 'import sys; sys.exit("Python 3.12+ is required") if sys.version_info < (3,12) else None'
if [[ ! -x .venv/bin/python ]]; then
  "$python_bin" -m venv .venv
fi
opts=(--disable-pip-version-check --only-binary=:all:)
if [[ -n "${WHEELHOUSE:-}" ]]; then
  opts+=(--no-index --find-links "$WHEELHOUSE")
fi
.venv/bin/python -m pip install "${opts[@]}" --requirement requirements.txt
.venv/bin/python -m pip check
if [[ "${1:-}" != "--dependencies-only" ]]; then
  .venv/bin/python scripts/manage.py init
fi
