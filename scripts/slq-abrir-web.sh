#!/usr/bin/env bash
URL="${SLQ_URL:-http://127.0.0.1:3000}"
F="${SLQ_TOKEN_FILE:-${XDG_RUNTIME_DIR:-/tmp}/slq-os/token}"
for _ in $(seq 1 60); do [ -s "$F" ] && curl -s -o /dev/null -m 2 "$URL/" && break; sleep 1; done
[ -s "$F" ] || { echo "Sin sesión de Lalo (falta $F)" >&2; exit 1; }
exec xdg-open "$URL/?entrar=$(tr -d '\n' < "$F")"
