#!/usr/bin/env bash
set -euo pipefail
PKG_NAME="slqmodule"
VERSION="0.1.0"
ARCH="all"
STAGE_DIR="/tmp/${PKG_NAME}_${VERSION}_${ARCH}"

rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR/DEBIAN" "$STAGE_DIR/usr/lib/slqmodule" "$STAGE_DIR/usr/bin"

cat <<CONTROL > "$STAGE_DIR/DEBIAN/control"
Package: ${PKG_NAME}
Version: ${VERSION}
Section: utils
Priority: optional
Architecture: ${ARCH}
Depends: nodejs
Maintainer: SlQ OS <dev@example.org>
Description: Entorno e interprete del dialecto .slq para Linux y V8 (Node.js)
CONTROL

cp -r "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"/{package.json,src,bin,examples} "$STAGE_DIR/usr/lib/slqmodule/"
ln -sf /usr/lib/slqmodule/bin/slq "$STAGE_DIR/usr/bin/slq"

dpkg-deb --build "$STAGE_DIR"
echo "Paquete generado en: ${STAGE_DIR}.deb"
