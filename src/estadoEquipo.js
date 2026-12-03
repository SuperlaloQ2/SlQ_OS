// Estado del equipo en este momento: carga del procesador y memoria realmente disponible.
const fs = require('fs');
const os = require('os');

// MemAvailable cuenta la memoria que el sistema puede liberar (caché incluida);
// os.freemem() solo cuenta la que está totalmente vacía y exagera la falta de memoria.
function memoriaDisponibleMb() {
  try {
    const m = fs.readFileSync('/proc/meminfo', 'utf8').match(/^MemAvailable:\s+(\d+) kB/m);
    if (m) return Math.round(Number(m[1]) / 1024);
  } catch (_e) { /* se usa el valor alternativo */ }
  return Math.round(os.freemem() / 1048576);
}

// Umbrales iniciales: se ajustan con pruebas en equipos reales.
const CARGA_MAXIMA_POR_HILO = 2;
const MEMORIA_MINIMA_MB = 1500;

function estadoEquipo() {
  const hilos = os.cpus().length || 1;
  const cargaPorHilo = os.loadavg()[0] / hilos;
  const memoriaDisponibleMbActual = memoriaDisponibleMb();
  return {
    hilos,
    cargaPorHilo: Math.round(cargaPorHilo * 100) / 100,
    memoriaDisponibleMb: memoriaDisponibleMbActual,
    ocupado: cargaPorHilo > CARGA_MAXIMA_POR_HILO || memoriaDisponibleMbActual < MEMORIA_MINIMA_MB
  };
}

module.exports = { estadoEquipo, memoriaDisponibleMb };
