const fs = require('fs');
const path = require('path');
const express = require('express');

const MAX_SCRIPT_BYTES = 256 * 1024;
const libraryCategories = ['piezas', 'examples'];

function routeError(status, message) {
  return Object.assign(new Error(message), { status });
}

function isWithinDirectory(directory, candidate) {
  const relative = path.relative(directory, candidate);
  return relative !== '' && relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

async function listScripts(directory, category = null) {
  const directoryStats = await fs.promises.lstat(directory);
  if (!directoryStats.isDirectory() || directoryStats.isSymbolicLink()) {
    throw routeError(500, 'La carpeta de scripts no es válida.');
  }
  const entries = await fs.promises.readdir(directory, { withFileTypes: true });
  const scripts = [];
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.startsWith('.') ||
        !entry.name.toLowerCase().endsWith('.slq')) continue;
    const filePath = path.join(directory, entry.name);
    const stats = await fs.promises.lstat(filePath);
    if (!stats.isFile() || stats.isSymbolicLink()) continue;
    scripts.push({
      name: category ? `${category}/${entry.name}` : entry.name,
      ...(category ? { category } : {}),
      size: stats.size,
      modifiedAt: stats.mtime.toISOString()
    });
  }
  return scripts;
}

function sendRouteError(response, error) {
  const status = Number.isInteger(error.status)
    ? error.status
    : error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500;
  if (status >= 500) console.error(`Error en catálogo SlQ: ${error.message}`);
  response.status(status).json({
    error: status >= 500 ? 'No se pudo cargar el catálogo de scripts.' : error.message
  });
}

function createScriptLibraryRouter(rootDirectory) {
  const root = path.resolve(rootDirectory);
  const libraryRoot = path.join(root, 'slq-dialecto-repo');
  const router = express.Router();

  router.get('/api/manage/scripts', async (_request, response) => {
    try {
      const scripts = await listScripts(root);
      scripts.sort((left, right) => left.name.localeCompare(right.name));
      response.set('Cache-Control', 'no-store').json(scripts);
    } catch (error) {
      sendRouteError(response, error);
    }
  });

  router.get('/api/manage/library-scripts', async (_request, response) => {
    try {
      const scripts = [];
      for (const category of libraryCategories) {
        scripts.push(...await listScripts(path.join(libraryRoot, category), category));
      }
      scripts.sort((left, right) => left.name.localeCompare(right.name));
      response.set('Cache-Control', 'no-store').json(scripts);
    } catch (error) {
      sendRouteError(response, error);
    }
  });

  router.get('/api/manage/library-scripts/content', async (request, response) => {
    let handle;
    try {
      const relativePath = request.query.path;
      if (typeof relativePath !== 'string') {
        throw routeError(400, 'Ruta de script no válida.');
      }
      const segments = relativePath.split('/');
      if (segments.length !== 2 || !libraryCategories.includes(segments[0]) ||
          !segments[1] || segments[1].startsWith('.') ||
          /[\/\\\0]/.test(segments[1]) || !segments[1].toLowerCase().endsWith('.slq')) {
        throw routeError(400, 'Ruta de script no permitida.');
      }
      const categoryPath = path.join(libraryRoot, segments[0]);
      const libraryStats = await fs.promises.lstat(libraryRoot);
      const categoryStats = await fs.promises.lstat(categoryPath);
      if (!libraryStats.isDirectory() || libraryStats.isSymbolicLink() ||
          !categoryStats.isDirectory() || categoryStats.isSymbolicLink()) {
        throw routeError(404, 'El script no existe en la biblioteca.');
      }

      const libraryRealPath = await fs.promises.realpath(libraryRoot);
      const filePath = path.join(categoryPath, segments[1]);
      handle = await fs.promises.open(filePath, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
      const stats = await handle.stat();
      const realPath = await fs.promises.realpath(filePath);
      if (!stats.isFile() || !isWithinDirectory(libraryRealPath, realPath)) {
        throw routeError(404, 'El script no existe en la biblioteca.');
      }
      if (stats.size > MAX_SCRIPT_BYTES) {
        throw routeError(413, 'El script supera el límite de vista previa.');
      }
      const content = await handle.readFile({ encoding: 'utf8' });
      response
        .set('Cache-Control', 'no-store')
        .set('X-Content-Type-Options', 'nosniff')
        .json({ name: relativePath, content });
    } catch (error) {
      sendRouteError(response, error);
    } finally {
      await handle?.close();
    }
  });

  return router;
}

module.exports = { createScriptLibraryRouter };
