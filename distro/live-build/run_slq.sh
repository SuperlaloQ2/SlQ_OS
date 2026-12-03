#!/bin/bash
set -e

DIR="$HOME/lalo/SlQ_lenguaje/distro/live-build"
cd "$DIR"

echo "==> 1. Creando archivo de configuración GRUB para arranque directo..."
mkdir -p mnt_efi_tmp
mkdir -p binary/boot/grub/

cat << 'GRUB_EOF' > embedded_grub.cfg
search --file --set=root /live/vmlinuz
set default=0
set timeout=3

menuentry "SlQ-OS Live (Auto-Boot)" {
    linux /live/vmlinuz boot=live components quiet
    initrd /live/initrd.img
}
GRUB_EOF

echo "==> 2. Generando imagen efi.img de 4MB..."
dd if=/dev/zero of=binary/boot/grub/efi.img bs=1M count=4
mkfs.vfat binary/boot/grub/efi.img

sudo mount binary/boot/grub/efi.img mnt_efi_tmp
sudo mkdir -p mnt_efi_tmp/EFI/BOOT
sudo cp /usr/lib/grub/x86_64-efi-signed/grubx64.efi.signed mnt_efi_tmp/EFI/BOOT/bootx64.efi 2>/dev/null || \
sudo cp /usr/lib/grub/x86_64-efi/*.efi mnt_efi_tmp/EFI/BOOT/bootx64.efi 2>/dev/null || true
sudo cp embedded_grub.cfg mnt_efi_tmp/EFI/BOOT/grub.cfg
sudo umount mnt_efi_tmp
rmdir mnt_efi_tmp
rm embedded_grub.cfg

echo "==> 3. Construyendo SlQ_OS_Final.iso..."
xorriso -as mkisofs \
    -iso-level 3 \
    -full-iso9660-filenames \
    -volid "SlQ_OS_Live" \
    -eltorito-alt-boot \
    -e boot/grub/efi.img \
    -no-emul-boot \
    -isohybrid-gpt-basdat \
    -output SlQ_OS_Final.iso \
    binary/

echo "==> 4. Iniciando QEMU en UEFI..."
cp /usr/share/OVMF/OVMF_VARS_4M.fd ./ovmf_vars.fd

qemu-system-x86_64 \
    -enable-kvm \
    -m 2G \
    -smp 2 \
    -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
    -drive if=pflash,format=raw,file=./ovmf_vars.fd \
    -cdrom SlQ_OS_Final.iso \
    -boot d
