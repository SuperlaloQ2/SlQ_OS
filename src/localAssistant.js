const os = require('os');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { infoSistema } = require('./infoSistema');
const { estadoEquipo } = require('./estadoEquipo');
const { validateNetworkTarget, getLocalNetworkTarget } = require('./systemScanner');
const ollama = require('./ollamaLocal');

const execFileAsync = promisify(execFile);
const MAX_PROCESS_OUTPUT = 128 * 1024;
const MAX_NETWORK_SCAN_OUTPUT = 1024 * 1024;
const LOCAL_PERSONALITY =
  'Eres Lalo, el asistente local de SlQ-OS. Responde en español, breve y con precisión. ' +
  'No afirmes que consultaste Internet ni inventes datos del equipo.';

function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function matches(texto, pattern) {
  return pattern.test(normalizar(texto));
}

async function obtenerUsoDisco() {
  const root = path.parse(process.cwd()).root || process.cwd();
  const filesystem = await fs.promises.statfs(root);
  const totalBytes = filesystem.blocks * filesystem.bsize;
  const freeBytes = filesystem.bavail * filesystem.bsize;
  if (!Number.isFinite(totalBytes) || totalBytes <= 0 || !Number.isFinite(freeBytes) || freeBytes < 0) {
    throw new Error('El sistema devolvió datos de almacenamiento no válidos.');
  }
  return { totalBytes, freeBytes };
}

function formatearGigabytes(bytes) {
  return `${(bytes / (1024 ** 3)).toLocaleString('es-CL', { maximumFractionDigits: 1 })} GB`;
}

async function listarProcesos(run = execFileAsync) {
  if (process.platform === 'win32') {
    const { stdout } = await run('tasklist', ['/FO', 'TABLE', '/NH'], {
      encoding: 'utf8',
      timeout: 5000,
      maxBuffer: MAX_PROCESS_OUTPUT,
      windowsHide: true
    });
    return stdout.split(/\r?\n/).filter(Boolean).slice(0, 10).join('\n') || 'No se detectaron procesos.';
  }

  const args = process.platform === 'linux'
    ? ['-eo', 'pid,comm,%cpu,%mem', '--sort=-%cpu']
    : ['-A', '-o', 'pid,comm,%cpu,%mem'];
  const { stdout } = await run('ps', args, {
    encoding: 'utf8',
    timeout: 5000,
    maxBuffer: MAX_PROCESS_OUTPUT
  });
  return stdout.split(/\r?\n/).filter(Boolean).slice(0, 11).join('\n') || 'No se detectaron procesos.';
}

async function escanearRedLocal(target, run = execFileAsync) {
  const networkTarget = target ? validateNetworkTarget(target) : getLocalNetworkTarget();
  const scanner = process.platform === 'win32' ? 'nmap.exe' : 'nmap';
  let stdout;
  try {
    ({ stdout } = await run(scanner, ['-sn', '-T4', networkTarget], {
      encoding: 'utf8',
      timeout: 90_000,
      maxBuffer: MAX_NETWORK_SCAN_OUTPUT,
      windowsHide: true
    }));
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('No se encontró Nmap. Instálalo desde una fuente oficial para habilitar el inventario de la red local.');
    }
    throw new Error(`No se pudo completar el inventario de ${networkTarget}: ${(error.stderr || error.message).trim()}`);
  }

  const addresses = [...stdout.matchAll(/^Nmap scan report for (.+)$/gm)]
    .map(([, host]) => host.match(/\(((?:\d{1,3}\.){3}\d{1,3})\)$/)?.[1] || host)
    .filter((host) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host))
    .filter((host, index, list) => list.indexOf(host) === index);
  if (!addresses.length) {
    return `Inventario local completado para ${networkTarget}. No se detectaron equipos activos.`;
  }
  return `Inventario local completado para ${networkTarget}. Equipos activos detectados (${addresses.length}):\n${addresses.map((address) => `- ${address}`).join('\n')}`;
}

async function responderComandoLocal(consulta, options = {}) {
  const getSystemInfo = options.getSystemInfo || infoSistema;
  const getSystemState = options.getSystemState || estadoEquipo;
  const getProcesses = options.getProcesses || listarProcesos;
  const scanNetwork = options.scanNetwork || escanearRedLocal;
  const getDiskInfo = options.getDiskInfo || obtenerUsoDisco;

  const normalizedQuery = normalizar(consulta);
  const requestsMemory = /\b(memoria|ram)\b/.test(normalizedQuery);
  const requestsDisk = /\b(disco|almacenamiento)\b/.test(normalizedQuery);
  if (requestsMemory || requestsDisk) {
    const responses = [];
    if (requestsMemory) {
      const info = getSystemInfo();
      const availableMb = getSystemState().memoriaDisponibleMb ?? info.memoria.libreMb;
      responses.push(`Memoria disponible: ${availableMb} MB de ${info.memoria.totalMb} MB.`);
    }
    if (requestsDisk) {
      try {
        const { totalBytes, freeBytes } = await getDiskInfo();
        const usedPercent = Math.round(((totalBytes - freeBytes) / totalBytes) * 100);
        responses.push(
          `Almacenamiento del volumen del sistema: ${formatearGigabytes(freeBytes)} libres de ${formatearGigabytes(totalBytes)} (${usedPercent}% usado).`
        );
      } catch (error) {
        console.error(`No se pudo consultar el almacenamiento local: ${error.message}`);
        responses.push(`No se pudo consultar el almacenamiento local: ${error.message}`);
      }
    }
    return responses.join('\n');
  }

  const networkMatch = normalizedQuery.match(
    /\b(?:escanear|escanea|detectar|analizar|revisar)\b.*\b(?:red|equipos|dispositivos)\b|\b(?:listar|mostrar|ver)\b.*\b(?:equipos|dispositivos)\b.*\bred\b/
  );
  if (networkMatch) {
    const target = normalizedQuery.match(/\b\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2}\b/)?.[0];
    try {
      return await scanNetwork(target);
    } catch (error) {
      console.error(`No se pudo inventariar la red local: ${error.message}`);
      return `No se pudo escanear la red local: ${error.message}`;
    }
  }

  if (matches(consulta, /\b(escanear|detectar|mostrar|revisar|ver)\b.*\b(hardware|equipo|maquina|sistema)\b|\b(estado|salud)\b.*\b(equipo|maquina|sistema)\b/)) {
    const info = getSystemInfo();
    const state = getSystemState();
    return [
      'Estado local del equipo:',
      `Sistema: ${info.sistema.distribucion || os.platform()} · kernel ${info.sistema.kernel || os.release()}`,
      `CPU: ${info.cpu.modelo || 'No disponible'} (${info.cpu.hilos || os.cpus().length} hilos)`,
      `Memoria: ${info.memoria.libreMb} MB libres de ${info.memoria.totalMb} MB`,
      `Carga media por hilo: ${state.cargaPorHilo} · equipo ocupado: ${state.ocupado ? 'sí' : 'no'}`,
      `Arquitectura: ${info.cpu.arquitectura || os.arch()}`
    ].join('\n');
  }

  if (matches(consulta, /\b(escanear|detectar|mostrar|listar|ver)\b.*\b(procesos|procesos activos|tareas)\b|\b(que|cuales)\b.*\b(procesos|tareas)\b|^(procesos|tareas)$/)) {
    try {
      return `Procesos activos (vista local):\n${await getProcesses()}`;
    } catch (error) {
      console.error(`No se pudo consultar la lista local de procesos: ${error.message}`);
      return `No se pudieron consultar los procesos en este sistema: ${error.message}`;
    }
  }

  if (matches(consulta, /\b(escanear|detectar|listar|mostrar|ver)\b.*\b(software|programas|aplicaciones instaladas)\b/)) {
    const packages = options.getSoftwareInventory?.();
    if (packages) return `Software detectado localmente:\n${packages}`;
    return 'La consulta de programas instalados depende del sistema operativo y aún no está disponible en este entorno.';
  }

  if (matches(consulta, /\b(que hora es|hora actual|hora)\??$/)) {
    return `La hora local es ${new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })}.`;
  }

  return null;
}

async function processLocalQuery(consulta, options = {}) {
  const directResponse = await responderComandoLocal(consulta, options);
  if (directResponse) return directResponse;

  const localModel = options.ollama || ollama;
  if (!await localModel.disponible()) {
    return 'Modo local: puedo consultar el hardware, la memoria, el almacenamiento, la red local, la hora y los procesos. Para preguntas abiertas instala e inicia Ollama con un modelo local; no enviaré esta consulta a Internet.';
  }

  const getSystemState = options.getSystemState || estadoEquipo;
  const state = getSystemState();
  if (!process.env.SLQ_IGNORAR_CARGA && state.ocupado) {
    return 'El equipo está ocupado. Espera un momento o cierra alguna aplicación e inténtalo de nuevo.';
  }

  try {
    return `${await localModel.preguntar(consulta, LOCAL_PERSONALITY)} (respuesta de IA local; puede contener errores)`;
  } catch (error) {
    console.error(`No se pudo consultar la IA local: ${error.message}`);
    return 'No se pudo consultar Ollama localmente. La consulta no se envió a Internet.';
  }
}

module.exports = {
  processLocalQuery,
  responderComandoLocal,
  listarProcesos,
  escanearRedLocal,
  obtenerUsoDisco
};
