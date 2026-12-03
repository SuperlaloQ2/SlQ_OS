const fs = require('fs');
const os = require('os');

function leerDmi(archivo) {
  try { return fs.readFileSync(`/sys/class/dmi/id/${archivo}`, 'utf8').trim(); }
  catch (_e) { return ''; }
}

// Umbrales iniciales: se ajustan cuando probemos en equipos reales.
function perfilPorRam(mb) {
  if (mb < 1500) return 'minimo';
  if (mb < 3500) return 'basico';
  if (mb < 7500) return 'medio';
  return 'completo';
}

function infoSistema() {
  const cpus = os.cpus();
  const totalMb = Math.round(os.totalmem() / 1048576);
  let distribucion = '';
  try {
    const m = fs.readFileSync('/etc/os-release', 'utf8').match(/^PRETTY_NAME="?([^"\n]*)"?/m);
    distribucion = m ? m[1] : '';
  } catch (_e) {}
  return {
    equipo: { fabricante: leerDmi('sys_vendor'), modelo: leerDmi('product_name') },
    bios: { proveedor: leerDmi('bios_vendor'), version: leerDmi('bios_version'), fecha: leerDmi('bios_date') },
    cpu: { modelo: cpus[0] ? cpus[0].model.trim() : '', hilos: cpus.length, arquitectura: os.arch() },
    memoria: { totalMb, libreMb: Math.round(os.freemem() / 1048576) },
    sistema: { distribucion, kernel: os.release() },
    perfil: perfilPorRam(totalMb)
  };
}

module.exports = { infoSistema };
