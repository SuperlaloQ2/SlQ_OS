const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { promisify } = require('util');
const express = require('express');

const execFileAsync = promisify(execFile);
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_OUTPUT = 8 * 1024 * 1024;
const OFFICIAL_REPOSITORY_DOMAINS = {
  debian: ['debian.org'],
  ubuntu: ['ubuntu.com', 'canonical.com'],
  linuxmint: ['linuxmint.com', 'ubuntu.com', 'canonical.com'],
  pop: ['system76.com', 'ubuntu.com', 'canonical.com']
};

function parseOsRelease(contents) {
  const values = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (!match) continue;
    const raw = match[2];
    values[match[1]] = raw.startsWith('"') && raw.endsWith('"')
      ? raw.slice(1, -1).replace(/\\(["\\$`])/g, '$1')
      : raw.startsWith("'") && raw.endsWith("'")
        ? raw.slice(1, -1)
        : raw;
  }
  const id = (values.ID || '').toLowerCase();
  const name = values.PRETTY_NAME || values.NAME || id || 'Distribución no identificada';
  return {
    id,
    name,
    domains: OFFICIAL_REPOSITORY_DOMAINS[id] || []
  };
}

function packageSourcesFromText(contents, distribution = { domains: [] }) {
  const sources = [];
  let stanza = [];

  const addSource = (uri, flags = '') => {
    let parsed;
    try {
      parsed = new URL(uri);
    } catch (_error) {
      sources.push({ origin: uri.startsWith('file:') ? 'Origen local' : 'Origen no reconocido', official: false, insecure: false });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const official = (distribution.domains || []).some((domain) =>
      host === domain || host.endsWith(`.${domain}`));
    const lowerFlags = flags.toLowerCase();
    sources.push({
      origin: host || parsed.protocol.replace(':', ''),
      official,
      insecure: /\btrusted\s*=\s*yes\b|\ballow-insecure\s*=\s*yes\b/.test(lowerFlags)
    });
  };

  const parseDeb822 = (block) => {
    const fields = {};
    for (const line of block) {
      if (/^\s/.test(line) && fields.lastField) {
        fields[fields.lastField] += ` ${line.trim()}`;
        continue;
      }
      const match = line.match(/^([A-Za-z][A-Za-z0-9-]*):\s*(.*)$/);
      if (!match) continue;
      fields[match[1].toLowerCase()] = match[2];
      fields.lastField = match[1].toLowerCase();
    }
    if (fields.enabled?.toLowerCase() === 'no') return;
    const insecure = /^(yes|true)$/i.test(fields.trusted || '') ||
      /^(yes|true)$/i.test(fields['allow-insecure'] || '');
    for (const uri of (fields.uris || '').split(/\s+/).filter(Boolean)) {
      addSource(uri, insecure ? 'trusted=yes' : '');
    }
  };

  for (const line of contents.split(/\r?\n/)) {
    if (line.trim() === '') {
      if (stanza.length) parseDeb822(stanza);
      stanza = [];
      continue;
    }
    stanza.push(line);
    const match = line.match(/^\s*deb(?:-src)?\s+(?:\[([^\]]*)\]\s+)?(\S+)/);
    if (match) addSource(match[2], match[1] || '');
  }
  if (stanza.length) parseDeb822(stanza);

  const unique = new Map();
  for (const source of sources) {
    const existing = unique.get(source.origin);
    unique.set(source.origin, {
      origin: source.origin,
      official: source.official || Boolean(existing?.official),
      insecure: source.insecure || Boolean(existing?.insecure),
      distribution: distribution.name || null
    });
  }
  return [...unique.values()].sort((left, right) => left.origin.localeCompare(right.origin));
}

function packageOriginsFromPolicy(contents, sources) {
  const origins = {};
  let packageName = null;
  let candidateVersion = null;
  let candidateBlock = false;
  let packageOrigins = [];

  const save = () => {
    if (packageName && candidateVersion) {
      origins[packageName] = {
        candidate: candidateVersion,
        origins: packageOrigins
      };
    }
  };

  for (const line of contents.split(/\r?\n/)) {
    const heading = line.match(/^([^\s:][^:]*):$/);
    if (heading) {
      save();
      packageName = heading[1];
      candidateVersion = null;
      candidateBlock = false;
      packageOrigins = [];
      continue;
    }
    const candidate = line.match(/^\s*Candidate:\s*(\S+)/);
    if (candidate) {
      candidateVersion = candidate[1] === '(none)' ? null : candidate[1];
      continue;
    }
    const version = line.match(/^\s+(?:\*\*\*\s+)?(\S+)\s+\d+/);
    if (version) {
      candidateBlock = version[1] === candidateVersion;
      continue;
    }
    if (!candidateBlock) continue;
    const repository = line.match(/^\s+\d+\s+(https?:\/\/\S+)/);
    if (!repository) continue;
    let host;
    try {
      host = new URL(repository[1]).hostname.toLowerCase();
    } catch (_error) {
      continue;
    }
    const configured = sources.find((source) => source.origin === host);
    if (!packageOrigins.some((source) => source.origin === host)) {
      packageOrigins.push({
        origin: host,
        official: configured?.official || false,
        insecure: configured?.insecure || false
      });
    }
  }
  save();
  return origins;
}

function createMaintenanceManager(root, options = {}) {
  const stateFile = options.stateFile ||
    path.join(os.homedir(), '.local', 'state', 'slq-os', 'maintenance.json');
  const sourceFiles = options.sourceFiles || [
    '/etc/apt/sources.list',
    '/etc/apt/sources.list.d'
  ];
  const aptGetPath = options.aptGetPath || '/usr/bin/apt-get';
  const aptCachePath = options.aptCachePath || '/usr/bin/apt-cache';
  const osReleaseFile = options.osReleaseFile || '/etc/os-release';
  const getUid = options.getUid || (() => typeof process.getuid === 'function' ? process.getuid() : null);
  const notifyUpdates = options.onUpdates || ((total) => {
    execFile('notify-send', [
      'Actualizaciones disponibles',
      `Hay ${total} actualizaciones disponibles. Revisa el panel de mantenimiento.`
    ], (error) => {
      if (error) {
        console.error(`No se pudo mostrar el aviso de actualizaciones: ${error.message}`);
      }
    });
  });
  const run = options.runCommand || ((command, args, settings = {}) =>
    execFileAsync(command, args, {
      encoding: 'utf8',
      timeout: settings.timeout || 30_000,
      maxBuffer: MAX_OUTPUT,
      env: { ...process.env, LC_ALL: 'C' }
    }));
  const getApplications = options.getApplications || (async () => []);
  let checkPromise = null;
  let checkIsManual = false;
  let scheduledError = null;
  let timer = null;

  async function loadState() {
    try {
      const contents = await fs.promises.readFile(stateFile, 'utf8');
      const state = JSON.parse(contents);
      if (!state || typeof state !== 'object' || Array.isArray(state)) {
        throw new Error('El archivo de estado no contiene un objeto válido.');
      }
      return {
        checkedAt: typeof state.checkedAt === 'string' ? state.checkedAt : null,
        indexesRefreshed: typeof state.indexesRefreshed === 'boolean' ? state.indexesRefreshed : null,
        indexDate: typeof state.indexDate === 'string' ? state.indexDate : null,
        totalUpdates: Number.isSafeInteger(state.totalUpdates) && state.totalUpdates >= 0
          ? state.totalUpdates
          : null,
        updates: Array.isArray(state.updates)
          ? state.updates.filter((name) => typeof name === 'string').slice(0, 100)
          : [],
        packageOrigins: state.packageOrigins && typeof state.packageOrigins === 'object'
          ? state.packageOrigins
          : {},
        originError: typeof state.originError === 'string' ? state.originError : null,
        error: typeof state.error === 'string' ? state.error : null
      };
    } catch (error) {
      if (error.code === 'ENOENT') return {};
      throw new Error(`No se pudo leer el estado de mantenimiento: ${error.message}`);
    }
  }

  async function saveState(state) {
    const directory = path.dirname(stateFile);
    await fs.promises.mkdir(directory, { recursive: true, mode: 0o700 });
    const temporaryFile = `${stateFile}.${process.pid}.tmp`;
    await fs.promises.writeFile(temporaryFile, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
    await fs.promises.rename(temporaryFile, stateFile);
  }

  async function findAptIndexDate() {
    try {
      const directory = '/var/lib/apt/lists';
      const names = await fs.promises.readdir(directory);
      let newest = 0;
      for (const name of names) {
        if (name === 'lock' || name === 'partial') continue;
        const stats = await fs.promises.stat(path.join(directory, name));
        if (stats.isFile()) newest = Math.max(newest, stats.mtimeMs);
      }
      return newest ? new Date(newest).toISOString() : null;
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'EACCES') return null;
      throw error;
    }
  }

  async function readSourceFiles() {
    const contents = [];
    for (const sourceFile of sourceFiles) {
      let stats;
      try {
        stats = await fs.promises.lstat(sourceFile);
      } catch (error) {
        if (error.code === 'ENOENT') continue;
        throw error;
      }
      if (stats.isSymbolicLink()) continue;
      if (stats.isFile()) {
        if (sourceFile.endsWith('.list') || sourceFile.endsWith('.sources') ||
            sourceFile.endsWith('/sources.list')) {
          contents.push(await fs.promises.readFile(sourceFile, 'utf8'));
        }
        continue;
      }
      if (!stats.isDirectory()) continue;
      const entries = await fs.promises.readdir(sourceFile, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isSymbolicLink() || !entry.isFile() ||
            (!entry.name.endsWith('.list') && !entry.name.endsWith('.sources'))) continue;
        contents.push(await fs.promises.readFile(path.join(sourceFile, entry.name), 'utf8'));
      }
    }
    return packageSourcesFromText(contents.join('\n\n'), await readDistribution());
  }

  async function readDistribution() {
    try {
      return parseOsRelease(await fs.promises.readFile(osReleaseFile, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'EACCES') {
        return { id: '', name: 'Distribución no identificada', domains: [] };
      }
      throw error;
    }
  }

  async function readPackageCount() {
    if (options.packageCount !== undefined) return options.packageCount;
    try {
      const { stdout } = await run('dpkg-query', ['-W', '-f=${binary:Package}\\n'], { timeout: 30_000 });
      return stdout.split(/\r?\n/).filter(Boolean).length;
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw new Error(`No se pudo contar los paquetes instalados: ${(error.stderr || error.message).trim()}`);
    }
  }

  async function listUpgradablePackages() {
    try {
      const { stdout } = await run(aptGetPath, ['-s', 'upgrade'], { timeout: 60_000 });
      return [...stdout.matchAll(/^Inst\s+(\S+)/gm)].map(([, name]) => name);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return { error: 'APT no está disponible en este sistema.' };
      }
      return { error: `No se pudieron consultar las actualizaciones: ${(error.stderr || error.message).trim()}` };
    }
  }

  async function getCandidateOrigins(packages, sources) {
    if (!packages.length) return { origins: {}, error: null };
    try {
      const { stdout } = await run(aptCachePath, ['policy', ...packages], { timeout: 60_000 });
      return { origins: packageOriginsFromPolicy(stdout, sources), error: null };
    } catch (error) {
      return {
        origins: {},
        error: error.code === 'ENOENT'
          ? 'No se encontró apt-cache para consultar el origen de los paquetes.'
          : `No se pudo consultar el origen de los paquetes: ${(error.stderr || error.message).trim()}`
      };
    }
  }

  async function refreshPackageIndexes(manual) {
    const uid = getUid();
    if (uid === 0) {
      await run(aptGetPath, ['update'], { timeout: 10 * 60_000 });
      return true;
    }
    if (!manual) return false;
    await run('pkexec', [aptGetPath, 'update'], { timeout: 10 * 60_000 });
    return true;
  }

  async function checkUpdates({ manual = false } = {}) {
    if (checkPromise) {
      if (!manual || checkIsManual) return checkPromise;
      await checkPromise.catch(() => {});
      return checkUpdates({ manual });
    }
    checkIsManual = manual;
    checkPromise = (async () => {
      const checkedAt = new Date().toISOString();
      let indexesRefreshed = false;
      let refreshError = null;
      try {
        indexesRefreshed = await refreshPackageIndexes(manual);
      } catch (error) {
        refreshError = error.code === 'ENOENT'
          ? 'No se encontró pkexec para actualizar los índices. Puedes usar el gestor de software del sistema.'
          : `No se pudieron actualizar los índices: ${(error.stderr || error.message).trim()}`;
        if (manual) {
          const previous = await loadState();
          const state = { ...previous, checkedAt, error: refreshError };
          await saveState(state);
          return state;
        }
      }

      const packages = await listUpgradablePackages();
      const previous = await loadState();
      const sources = await readSourceFiles();
      const packageOrigins = Array.isArray(packages)
        ? await getCandidateOrigins(packages, sources)
        : { origins: {}, error: null };
      const state = {
        ...previous,
        checkedAt,
        indexesRefreshed,
        indexDate: await findAptIndexDate(),
        ...(Array.isArray(packages)
          ? {
              updates: packages.slice(0, 100),
              packageOrigins: packageOrigins.origins,
              originError: packageOrigins.error,
              totalUpdates: packages.length,
              error: refreshError
            }
          : { updates: [], totalUpdates: null, error: packages.error })
      };
      await saveState(state);
      if (state.totalUpdates > 0) {
        try {
          notifyUpdates(state.totalUpdates, state.updates);
        } catch (error) {
          console.error(`No se pudo mostrar el aviso de actualizaciones: ${error.message}`);
        }
      }
      scheduledError = null;
      return state;
    })().finally(() => {
      checkPromise = null;
      checkIsManual = false;
    });
    return checkPromise;
  }

  async function checkIfDue() {
    try {
      const state = await loadState();
      const checkedAt = Date.parse(state.checkedAt || '');
      if (Number.isFinite(checkedAt) && Date.now() - checkedAt < WEEK_MS) return state;
      return await checkUpdates();
    } catch (error) {
      scheduledError = error.message;
      console.error(`Falló la comprobación programada de actualizaciones: ${error.message}`);
      return null;
    }
  }

  async function getSystemStatus() {
    const [filesystem, applications, packageCount, sources, state, distribution] = await Promise.all([
      fs.promises.statfs(root),
      getApplications(),
      readPackageCount(),
      readSourceFiles(),
      loadState(),
      readDistribution()
    ]);
    const totalBytes = filesystem.blocks * filesystem.bsize;
    const availableBytes = filesystem.bavail * filesystem.bsize;
    let packageOrigins = state.packageOrigins || {};
    let originError = state.originError || null;
    if (state.updates.length && !Object.keys(packageOrigins).length) {
      const discoveredOrigins = await getCandidateOrigins(state.updates, sources);
      packageOrigins = discoveredOrigins.origins;
      originError = discoveredOrigins.error;
    }
    const memInfo = await fs.promises.readFile('/proc/meminfo', 'utf8').catch((error) => {
      if (error.code === 'ENOENT' || error.code === 'EACCES') return '';
      throw error;
    });
    const availableMemoryKb = Number(memInfo.match(/^MemAvailable:\s+(\d+)/m)?.[1]) || os.freemem() / 1024;
    return {
      checkedAt: new Date().toISOString(),
      system: {
        platform: os.platform(),
        architecture: os.arch(),
        distribution: distribution.name,
        uptimeSeconds: Math.floor(os.uptime()),
        loadAverage: os.loadavg().slice(0, 3),
        memoryTotalBytes: os.totalmem(),
        memoryAvailableBytes: Math.round(availableMemoryKb * 1024),
        diskTotalBytes: totalBytes,
        diskAvailableBytes: availableBytes,
        diskAvailablePercent: totalBytes ? Math.round((availableBytes / totalBytes) * 100) : null,
        applicationCount: applications.length,
        packageCount
      },
      updates: {
        supported: process.platform === 'linux' && fs.existsSync(aptGetPath),
        checkedAt: state.checkedAt || null,
        indexDate: state.indexDate || await findAptIndexDate(),
        indexesRefreshed: state.indexesRefreshed ?? null,
        total: state.totalUpdates ?? null,
        packages: state.updates || [],
        packageOrigins,
        originError,
        error: state.error || scheduledError || null
      },
      repositories: {
        sources,
        officialCount: sources.filter((source) => source.official).length,
        externalCount: sources.filter((source) => !source.official).length,
        insecureCount: sources.filter((source) => source.insecure).length
      }
    };
  }

  const router = express.Router();
  router.get('/api/maintenance', async (_request, response) => {
    try {
      await checkIfDue();
      response.set('Cache-Control', 'no-store').json(await getSystemStatus());
    } catch (error) {
      console.error(`No se pudo obtener el estado de mantenimiento: ${error.message}`);
      response.status(500).json({ error: 'No se pudo obtener el estado de mantenimiento.' });
    }
  });
  router.post('/api/maintenance/check-updates', async (_request, response) => {
    try {
      const state = await checkUpdates({ manual: true });
      response.set('Cache-Control', 'no-store').json(state);
    } catch (error) {
      console.error(`No se pudo comprobar actualizaciones: ${error.message}`);
      response.status(500).json({ error: 'No se pudieron comprobar las actualizaciones.' });
    }
  });

  if (options.schedule !== false) {
    timer = setInterval(checkIfDue, 6 * 60 * 60 * 1000);
    timer.unref();
    setImmediate(checkIfDue);
  }

  return {
    router,
    getSystemStatus,
    checkUpdates,
    close() {
      if (timer) clearInterval(timer);
    }
  };
}

module.exports = {
  createMaintenanceManager,
  packageSourcesFromText,
  packageOriginsFromPolicy,
  parseOsRelease
};
