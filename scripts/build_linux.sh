#!/usr/bin/env bash
set -euo pipefail

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${1:-/home/dell/Apps}"

python3 "$SOURCE/scripts/build.py" --target "$TARGET" --only all
