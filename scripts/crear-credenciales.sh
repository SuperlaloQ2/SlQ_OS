#!/usr/bin/env bash
set -euo pipefail
archivo="${1:-$HOME/.config/slq-os/web-auth.env}"
umask 077
mkdir -p "$(dirname "$archivo")"

read -r -p "Usuario del Frontweb [lalo]: " usuario
usuario="${usuario:-lalo}"
if [[ ! "$usuario" =~ ^[A-Za-z0-9_.-]{1,64}$ ]]; then
  echo "El usuario solo puede tener letras, números, punto, guion y guion bajo." >&2
  exit 1
fi
read -r -s -p "Contraseña (mínimo 12 caracteres): " clave; echo
read -r -s -p "Repite la contraseña: " clave2; echo
if [[ "$clave" != "$clave2" || ${#clave} -lt 12 || ${#clave} -gt 1024 ]]; then
  unset clave clave2
  echo "No coinciden o no tienen entre 12 y 1024 caracteres." >&2
  exit 1
fi

sal="$(node -e 'process.stdout.write(require("crypto").randomBytes(16).toString("hex"))')"
hash="$(printf '%s' "$clave" | SLQ_WEB_SAL="$sal" node -e '
  const crypto = require("crypto");
  const trozos = [];
  process.stdin.on("data", (t) => trozos.push(t));
  process.stdin.on("end", () => {
    crypto.scrypt(Buffer.concat(trozos), Buffer.from(process.env.SLQ_WEB_SAL, "hex"), 32,
      (error, derivada) => {
        if (error) { console.error(error.message); process.exitCode = 1; }
        else process.stdout.write(derivada.toString("hex"));
      });
  });
')"
unset clave clave2

{
  printf 'SLQ_WEB_USER=%s\n' "$usuario"
  printf 'SLQ_WEB_PASSWORD_SALT=%s\n' "$sal"
  printf 'SLQ_WEB_PASSWORD_HASH=%s\n' "$hash"
} > "$archivo"
chmod 0600 "$archivo"
echo "Credenciales guardadas en $archivo"
