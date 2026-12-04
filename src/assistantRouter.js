const express = require('express');
const { processNaturalQuery } = require('./aiAssistant');
const { processLocalQuery, responderComandoLocal } = require('./localAssistant');

function queryNatural(query) {
  return new Promise((resolve, reject) => {
    try {
      processNaturalQuery(query, resolve);
    } catch (error) {
      reject(error);
    }
  });
}

function createAssistantRouter(options = {}) {
  const router = express.Router();
  const respond = async (request, response, query, mode) => {
    if (!query) {
      response.status(400).json({ error: 'Escribe una consulta para Lalo.' });
      return;
    }
    if (query.length > 1000) {
      response.status(413).json({ error: 'La consulta supera el límite de 1000 caracteres.' });
      return;
    }
    if (mode !== 'local' && mode !== 'internet') {
      response.status(400).json({ error: 'Elige el modo local o con Internet.' });
      return;
    }

    try {
      const localCommandResponse = await responderComandoLocal(query, options.localAssistant);
      if (localCommandResponse) {
        response.json({ response: localCommandResponse, mode: 'local-command' });
        return;
      }

      const result = mode === 'local'
        ? await processLocalQuery(query, options.localAssistant)
        : await queryNatural(query);
      response.json({ response: result, mode });
    } catch (error) {
      console.error(`Falló la consulta de Lalo (${mode}): ${error.message}`);
      response.status(500).json({ error: 'No se pudo completar la consulta de Lalo.' });
    }
  };
  router.post('/api/ai/query', (request, response) => {
    const query = typeof request.body?.q === 'string' ? request.body.q.trim() : '';
    const mode = request.body?.mode === undefined ? 'internet' : request.body.mode;
    return respond(request, response, query, mode);
  });
  router.get('/api/ai/query', (request, response) => {
    const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';
    if (!query) {
      response.json({ response: '¿Qué deseas hacer?' });
      return;
    }
    const mode = request.query.mode === undefined ? 'internet' : request.query.mode;
    return respond(request, response, query, mode);
  });
  return router;
}

module.exports = { createAssistantRouter };
