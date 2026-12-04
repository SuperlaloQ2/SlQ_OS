const notifier = require('./laloFriendlyNotifier');
const { infoSistema } = require('./infoSistema');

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

};
