#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "Preparando estructura base del repositorio en: $ROOT_DIR"
ls -la "$ROOT_DIR" "$ROOT_DIR/src" "$ROOT_DIR/scripts" "$ROOT_DIR/examples"
