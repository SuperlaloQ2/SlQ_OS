const assert = require('node:assert/strict');
const test = require('node:test');
const {
  processLocalQuery,
  responderComandoLocal,
  listarProcesos,
  escanearRedLocal
} = require('../src/localAssistant');

test('local hardware queries return system inventory without an online assistant', async () => {
  const response = await processLocalQuery('escanear hardware', {
    getSystemInfo: () => ({
      sistema: { distribucion: 'Linux de prueba', kernel: '6.1' },
      cpu: { modelo: 'CPU de prueba', hilos: 4, arquitectura: 'x64' },
      memoria: { libreMb: 2048, totalMb: 8192 }
    }),
    getSystemState: () => ({ cargaPorHilo: 0.25, ocupado: false }),
    ollama: {
      disponible: async () => { throw new Error('No debe usarse Ollama para el comando directo'); }
    }
  });

  assert.match(response, /Estado local del equipo/);
  assert.match(response, /Linux de prueba/);
  assert.match(response, /CPU de prueba/);
});

test('memory and disk requests are answered directly, including combined resource requests', async () => {
  let diskQueried = false;
  const response = await processLocalQuery('obtener memoria, obtener disco', {
    getSystemInfo: () => ({
      memoria: { libreMb: 1234, totalMb: 8192 }
    }),
    getSystemState: () => ({ memoriaDisponibleMb: 2048 }),
    getDiskInfo: async () => {
      diskQueried = true;
      return { freeBytes: 50 * 1024 ** 3, totalBytes: 100 * 1024 ** 3 };
    },
    ollama: {
      disponible: async () => { throw new Error('No debe usarse Ollama para consultar recursos'); }
    }
  });

  assert.equal(diskQueried, true);
  assert.match(response, /Memoria disponible: 2048 MB de 8192 MB/);
  assert.match(response, /50 GB libres de 100 GB \(50% usado\)/);
});

test('memory and disk request variants are handled as local commands', async () => {
  const response = await responderComandoLocal('memoria RAM y espacio en disco', {
    getSystemInfo: () => ({ memoria: { libreMb: 512, totalMb: 2048 } }),
    getSystemState: () => ({ memoriaDisponibleMb: 768 }),
    getDiskInfo: async () => ({ freeBytes: 20 * 1024 ** 3, totalBytes: 80 * 1024 ** 3 })
  });

  assert.match(response, /Memoria disponible: 768 MB de 2048 MB/);
  assert.match(response, /20 GB libres de 80 GB \(75% usado\)/);
});

test('disk query failures are reported locally without falling back to Ollama', async () => {
  const response = await processLocalQuery('obtener disco', {
    getDiskInfo: async () => { throw new Error('permiso denegado'); },
    ollama: {
      disponible: async () => { throw new Error('No debe usarse Ollama para consultar el disco'); }
    }
  });

  assert.match(response, /No se pudo consultar el almacenamiento local: permiso denegado/);
});

test('process queries use the local process provider', async () => {
  const response = await responderComandoLocal('¿Qué procesos están activos?', {
    getProcesses: async () => 'PID COMMAND %CPU %MEM\n20 editor 1.0 2.0'
  });

  assert.match(response, /Procesos activos \(vista local\)/);
  assert.match(response, /20 editor/);
});

test('process listing uses platform-specific safe arguments', async () => {
  let invoked = null;
  await listarProcesos(async (command, args) => {
    invoked = { command, args };
    return { stdout: 'PID COMMAND %CPU %MEM\n20 editor 1.0 2.0' };
  });

  assert.equal(invoked.command, 'ps');
  assert.deepEqual(invoked.args, process.platform === 'linux'
    ? ['-eo', 'pid,comm,%cpu,%mem', '--sort=-%cpu']
    : ['-A', '-o', 'pid,comm,%cpu,%mem']);
});

test('network scan uses a bounded private subnet and returns only discovered hosts', async () => {
  let invocation = null;
  const result = await escanearRedLocal('192.168.1.0/24', async (command, args, options) => {
    invocation = { command, args, options };
    return {
      stdout: [
        'Nmap scan report for router.local (192.168.1.1)',
        'Nmap scan report for 192.168.1.20',
        'Nmap scan report for 192.168.1.20'
      ].join('\n')
    };
  });

  assert.equal(invocation.command, 'nmap');
  assert.deepEqual(invocation.args, ['-sn', '-T4', '192.168.1.0/24']);
  assert.equal(invocation.options.timeout, 90_000);
  assert.match(result, /192\.168\.1\.1/);
  assert.match(result, /192\.168\.1\.20/);
  assert.doesNotMatch(result, /sistema operativo/i);
  assert.equal((result.match(/192\.168\.1\.20/g) || []).length, 1);
});

test('network scan rejects non-private or overly broad targets before running Nmap', async () => {
  let invoked = false;
  const run = async () => {
    invoked = true;
    return { stdout: '' };
  };
  await assert.rejects(escanearRedLocal('8.8.8.0/24', run), /subred IPv4 privada/);
  await assert.rejects(escanearRedLocal('10.0.0.0/16', run), /se limita a subredes/);
  assert.equal(invoked, false);
});

test('network scan requests are routed locally and never sent to Ollama', async () => {
  let targetSeen;
  const response = await responderComandoLocal('escanear red 192.168.1.0/24', {
    scanNetwork: async (target) => {
      targetSeen = target;
      return 'Inventario local completado para la subred autorizada.';
    },
    ollama: {
      disponible: async () => { throw new Error('No debe consultarse Ollama para escanear la red'); }
    }
  });

  assert.equal(targetSeen, '192.168.1.0/24');
  assert.match(response, /Inventario local completado/);
});

test('local open-ended questions do not fall back to Internet', async () => {
  const response = await processLocalQuery('explica el modo local', {
    ollama: { disponible: async () => false }
  });

  assert.match(response, /Modo local/);
  assert.match(response, /no enviaré esta consulta a Internet/);
});
