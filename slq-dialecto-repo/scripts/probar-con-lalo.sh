#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "Probando dialecto .slq desde: $ROOT_DIR"
node "$ROOT_DIR/bin/slq" "$ROOT_DIR/examples/hola_lalo.slq"
