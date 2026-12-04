const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');

const DEFAULT_PORTAL = {
  format: 'slq.portal.v1',
  title: 'Portal web personalizado',
  subtitle: 'Tus redes y páginas favoritas, reunidas en un solo lugar.',
  selectedSocialIds: null,
  selectedWebIds: null
};

function portalError(status, message) {
  return Object.assign(new Error(message), { status });
}

function normalizeText(value, field, fallback, maximum) {
  if (typeof value !== 'string' || value.trim().length > maximum) {
    throw portalError(400, `${field} debe ser texto de hasta ${maximum} caracteres.`);
  }
  return value.trim() || fallback;
}

function normalizeIds(value, field) {
  if (!Array.isArray(value) || value.length > 200 ||
      value.some((id) => typeof id !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
    throw portalError(400, `La selección de ${field} no es válida.`);
  }
  return [...new Set(value)];
}

function createPortalManager(rootDirectory) {
  const filePath = path.join(path.resolve(rootDirectory), 'data', 'portal.json');
  const router = express.Router();
  let writeQueue = Promise.resolve();

  async function readPortal() {
    try {
      const stats = await fs.promises.lstat(filePath);
      if (!stats.isFile() || stats.isSymbolicLink()) {
        throw portalError(500, 'El archivo del portal no es un archivo normal.');
      }
      const data = JSON.parse(await fs.promises.readFile(filePath, 'utf8'));
      if (data?.format !== DEFAULT_PORTAL.format ||
          typeof data.title !== 'string' || typeof data.subtitle !== 'string' ||
          !Array.isArray(data.selectedSocialIds) || !Array.isArray(data.selectedWebIds)) {
        throw portalError(500, 'La configuración del portal tiene un formato inválido.');
      }
      return data;
    } catch (error) {
      if (error.code === 'ENOENT') return { ...DEFAULT_PORTAL };
      throw error;
    }
  }

  async function writePortal(config) {
    const directory = path.dirname(filePath);
    await fs.promises.mkdir(directory, { recursive: true, mode: 0o750 });
    const temporaryPath = `${filePath}.${process.pid}.${crypto.randomBytes(8).toString('hex')}.tmp`;
    try {
      await fs.promises.writeFile(temporaryPath, `${JSON.stringify(config, null, 2)}\n`, {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600
      });
      await fs.promises.rename(temporaryPath, filePath);
    } catch (error) {
      await fs.promises.unlink(temporaryPath).catch((cleanupError) => {
        if (cleanupError.code !== 'ENOENT') {
          console.error(`No se pudo limpiar una configuración temporal del portal: ${cleanupError.message}`);
        }
      });
      throw error;
    }
  }

  router.get('/api/portal', async (_request, response) => {
    try {
      response.set('Cache-Control', 'no-store').json(await readPortal());
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 500;
      if (status >= 500) console.error(`No se pudo cargar el portal: ${error.message}`);
      response.status(status).json({ error: status >= 500 ? 'No se pudo cargar el portal.' : error.message });
    }
  });

  router.put('/api/portal', express.json({ limit: '16kb' }), async (request, response) => {
    try {
      if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
        throw portalError(400, 'La configuración recibida no es válida.');
      }
      const config = {
        format: DEFAULT_PORTAL.format,
        title: normalizeText(request.body.title, 'El título', DEFAULT_PORTAL.title, 80),
        subtitle: normalizeText(request.body.subtitle, 'La descripción', DEFAULT_PORTAL.subtitle, 180),
        selectedSocialIds: normalizeIds(request.body.selectedSocialIds, 'redes sociales'),
        selectedWebIds: normalizeIds(request.body.selectedWebIds, 'páginas web')
      };
      const currentWrite = writeQueue.then(() => writePortal(config), () => writePortal(config));
      writeQueue = currentWrite.catch(() => {});
      await currentWrite;
      response.set('Cache-Control', 'no-store').json(config);
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 500;
      if (status >= 500) console.error(`No se pudo guardar el portal: ${error.message}`);
      response.status(status).json({ error: status >= 500 ? 'No se pudo guardar el portal.' : error.message });
    }
  });

  router.post('/api/crear-portal', express.json({ limit: '16kb' }), async (request, response) => {
    try {
      const current = await readPortal();
      const config = {
        ...current,
        title: normalizeText(request.body?.titulo, 'El título', DEFAULT_PORTAL.title, 80)
      };
      const currentWrite = writeQueue.then(() => writePortal(config), () => writePortal(config));
      writeQueue = currentWrite.catch(() => {});
      await currentWrite;
      response.json({
        exito: true,
        mensaje: 'Tu portal está listo para personalizar.',
        ruta: '/frontweb/portal.html'
      });
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 500;
      if (status >= 500) console.error(`No se pudo preparar el portal: ${error.message}`);
      response.status(status).json({ error: status >= 500 ? 'No se pudo preparar el portal.' : error.message });
    }
  });

  return router;
}

module.exports = { createPortalManager };
