#!/usr/bin/env bash
set -eu -o pipefail
root_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$root_dir"
if [[ ! -x .venv/bin/python ]]; then
  echo 'Run bash scripts/install.sh first.' >&2
  exit 1
fi
exec .venv/bin/python scripts/manage.py start "$@"
