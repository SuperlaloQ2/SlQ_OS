const express = require('express');
const { processNaturalQuery } = require('./aiAssistant');
const notifier = require('./laloFriendlyNotifier');
const webBuilder = require('./slqWebBuilder');
const { infoSistema } = require('./infoSistema');

const json = express.json({ limit: '16kb' });
const URL_SEGURA = /^(https?:\/\/|#)/i;

module.exports = function montarLalo(app) {
  app.get('/api/estado', (_req, res) => {
    res.json(notifier.obtenerRespuestaAmigable('SISTEMA_SALUDABLE'));
  });

  app.get('/api/sistema', (_req, res) => {
    res.set('Cache-Control', 'no-store').json(infoSistema());
  });

  app.post('/api/optimizar', (_req, res) => {
    notifier.notificarEscritorio('Ajuste de velocidad', 'Solicitud de ajuste de velocidad recibida.');
    res.json(notifier.obtenerRespuestaAmigable('RAM_PURGE'));
  });

  app.post('/api/crear-portal', json, (req, res) => {
    const { titulo, elementos } = req.body || {};
    const lista = (Array.isArray(elementos) ? elementos : [])
      .filter((e) => e && typeof e.nombre === 'string' && typeof e.url === 'string' && URL_SEGURA.test(e.url))
      .slice(0, 20);
    const ruta = webBuilder.generarWebHTML5({
      titulo: typeof titulo === 'string' && titulo.trim() ? titulo.trim().slice(0, 100) : 'Mi Portal Personal',
      elementos: lista.length ? lista : [
        { nombre: 'Buscador', url: 'https://duckduckgo.com', icono: '🔍' },
        { nombre: 'Utilidades SlQ', url: '#', icono: '⚙️' }
      ]
    });
    notifier.notificarEscritorio('Portal Creado', 'He preparado tu nueva página web de accesos directos.');
    res.json({ exito: true, mensaje: 'Portal generado con éxito.', ruta });
  });

  app.post('/api/ai/query', json, (req, res) => {
    const consulta = typeof req.body?.q === 'string' ? req.body.q.trim() : '';
    if (!consulta) return res.status(400).json({ error: 'Escribe una consulta para Lalo.' });
    if (consulta.length > 1000) return res.status(413).json({ error: 'La consulta supera el límite de 1000 caracteres.' });
    processNaturalQuery(consulta, (respuesta) => res.json({ response: respuesta }));
  });
};
