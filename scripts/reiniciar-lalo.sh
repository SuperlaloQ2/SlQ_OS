#!/usr/bin/env bash
# Reinicia el servidor de Lalo de desarrollo.
# Uso: ./scripts/reiniciar-lalo.sh            (reinicia en el puerto 3100)
#      ./scripts/reiniciar-lalo.sh detener    (solo lo detiene)
#      PORT=3000 ./scripts/reiniciar-lalo.sh  (otro puerto)
cd "$(dirname "$0")/.." || exit 1
PORT="${PORT:-3100}"
DATOS="$HOME/.local/share/slq-os"
LOG="$DATOS/lalo-$PORT.log"
mkdir -p "$DATOS/links"

pid=$(ss -ltnpH sport = :"$PORT" 2>/dev/null | grep -oP 'pid=\K[0-9]+' | head -1)
if [ -n "$pid" ]; then
  cmd=$(ps -p "$pid" -o args= 2>/dev/null)
  case "$cmd" in
    *lalo-web.js*|*src/index.js*)
      echo "Deteniendo el servidor anterior (PID $pid)..."
      kill "$pid"
      for _ in $(seq 1 20); do kill -0 "$pid" 2>/dev/null || break; sleep 0.25; done
      kill -0 "$pid" 2>/dev/null && kill -9 "$pid"
      ;;
    *)
      echo "El puerto $PORT lo usa otro programa: $cmd"
      echo "No lo toco. Prueba con otro puerto: PORT=3101 $0"
      exit 1
      ;;
  esac
fi

[ "$1" = "detener" ] && { echo "Servidor detenido."; exit 0; }

SLQ_PROJECT_APPROVALS_FILE="$DATOS/project-approvals.json" \
SLQ_LINKS_DIRECTORY="$DATOS/links" \
PORT="$PORT" setsid nohup node src/lalo-web.js >"$LOG" 2>&1 &

for _ in $(seq 1 20); do
  ss -ltn sport = :"$PORT" 2>/dev/null | grep -q LISTEN && break
  sleep 0.25
done

if ss -ltn sport = :"$PORT" 2>/dev/null | grep -q LISTEN; then
  echo "Listo: http://127.0.0.1:$PORT   (registro: $LOG)"
else
  echo "El servidor no arrancó. Últimas líneas del registro:"
  tail -n 20 "$LOG"
  exit 1
fi