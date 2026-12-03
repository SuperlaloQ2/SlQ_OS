#!/usr/bin/env bash
# Copia solo el modelo qwen2.5:1.5b de Ollama al árbol de la ISO.
set -euo pipefail
cd "$(dirname "$0")/.."

ORIGEN="/usr/share/ollama/.ollama/models"
RUTA="registry.ollama.ai/library/qwen2.5"
ETIQUETA="1.5b"
RAIZ="distro/trixie/config/includes.chroot/usr/share/ollama"
DEST="$RAIZ/.ollama/models"
MANIFEST="$ORIGEN/manifests/$RUTA/$ETIQUETA"

sudo test -f "$MANIFEST" || { echo "No existe $MANIFEST"; exit 1; }

BLOBS=$(sudo python3 -c '
import json, sys
m = json.load(open(sys.argv[1]))
digs = [m["config"]["digest"]] + [c["digest"] for c in m["layers"]]
print("\n".join(d.replace(":", "-") for d in digs))
' "$MANIFEST")

mkdir -p "$DEST/blobs" "$DEST/manifests/$RUTA"
sudo cp "$MANIFEST" "$DEST/manifests/$RUTA/$ETIQUETA"
for b in $BLOBS; do
  [ -s "$DEST/blobs/$b" ] || sudo cp "$ORIGEN/blobs/$b" "$DEST/blobs/$b"
done
sudo chown -R "$USER":"$USER" "$RAIZ"

IGN="/distro/trixie/config/includes.chroot/usr/share/ollama/"
grep -qxF "$IGN" .gitignore || echo "$IGN" >> .gitignore

echo "Archivos copiados:"
ls -la "$DEST/blobs"
du -sh "$RAIZ"