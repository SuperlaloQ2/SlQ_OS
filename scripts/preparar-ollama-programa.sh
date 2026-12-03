#!/usr/bin/env bash
# Copia el programa de Ollama (solo CPU), su servicio y su hook al árbol de la ISO.
set -euo pipefail
cd "$(dirname "$0")/.."

RAIZ="distro/trixie/config/includes.chroot"
LIB_ORIGEN="/usr/local/lib/ollama"
HOOK="distro/trixie/config/hooks/normal/0200-ollama.hook.chroot"

[ -x /usr/local/bin/ollama ] || { echo "No se encuentra /usr/local/bin/ollama"; exit 1; }
[ -d "$LIB_ORIGEN" ] || { echo "No se encuentra $LIB_ORIGEN"; exit 1; }

mkdir -p "$RAIZ/usr/local/bin" "$RAIZ/usr/local/lib/ollama" "$RAIZ/etc/systemd/system"
cp /usr/local/bin/ollama "$RAIZ/usr/local/bin/ollama"

# Solo CPU: se excluyen las bibliotecas de GPU. Las licencias se conservan.
rsync -a --delete \
  --exclude='cuda_*' --exclude='rocm*' --exclude='vulkan*' --exclude='mlx*' \
  "$LIB_ORIGEN/" "$RAIZ/usr/local/lib/ollama/"

cat > "$RAIZ/etc/systemd/system/ollama.service" <<'EOF'
[Unit]
Description=Ollama, la IA local de Lalo
After=network.target

[Service]
ExecStart=/usr/local/bin/ollama serve
User=ollama
Group=ollama
Restart=on-failure
RestartSec=3
Environment="HOME=/usr/share/ollama"
Environment="OLLAMA_HOST=127.0.0.1:11434"
Environment="OLLAMA_NUM_PARALLEL=1"
Environment="OLLAMA_MAX_LOADED_MODELS=1"
Environment="CUDA_VISIBLE_DEVICES="
Environment="ROCM_VISIBLE_DEVICES="
Environment="GGML_VK_VISIBLE_DEVICES="

[Install]
WantedBy=multi-user.target
EOF

cat > "$HOOK" <<'EOF'
#!/bin/sh
set -e
getent group ollama >/dev/null || addgroup --system ollama
getent passwd ollama >/dev/null || adduser --system --ingroup ollama --home /usr/share/ollama --no-create-home --shell /usr/sbin/nologin ollama
chown -R root:root /usr/local/bin/ollama /usr/local/lib/ollama /etc/systemd/system/ollama.service
chown -R ollama:ollama /usr/share/ollama
systemctl enable ollama.service
EOF
chmod +x "$HOOK"

for linea in "/$RAIZ/usr/local/bin/ollama" "/$RAIZ/usr/local/lib/ollama/"; do
  grep -qxF "$linea" .gitignore || echo "$linea" >> .gitignore
done

echo "Tamaños:"
du -sh "$RAIZ/usr/local/bin/ollama" "$RAIZ/usr/local/lib/ollama"
echo "Variantes de CPU incluidas:"
ls "$RAIZ/usr/local/lib/ollama" | grep cpu || true
echo "Carpetas que quedaron (no deben ser de GPU):"
ls -d "$RAIZ"/usr/local/lib/ollama/*/ 2>/dev/null || echo "(ninguna)"
