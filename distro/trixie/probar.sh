#!/bin/bash
# Uso: ./probar.sh bios   |   ./probar.sh uefi
cd "$(dirname "$0")"
ISO=live-image-amd64.hybrid.iso
[ -f "$ISO" ] || { echo "No existe $ISO"; exit 1; }
RAM=${RAM:-1G}

if [ "$1" = "uefi" ]; then
  cp /usr/share/OVMF/OVMF_VARS_4M.fd /tmp/ovmf_vars.fd
  qemu-system-x86_64 -enable-kvm -m "$RAM" -smp 2 \
    -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
    -drive if=pflash,format=raw,file=/tmp/ovmf_vars.fd \
    -nic user,hostfwd=tcp:127.0.0.1:3000-:3000,hostfwd=tcp:127.0.0.1:2222-:22 \
    -cdrom "$ISO" -boot d
else
  qemu-system-x86_64 -enable-kvm -m "$RAM" -smp 2 \
    -nic user,hostfwd=tcp:127.0.0.1:3000-:3000,hostfwd=tcp:127.0.0.1:2222-:22 \
    -cdrom "$ISO" -boot d
fi
