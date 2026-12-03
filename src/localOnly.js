const HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

function hostnameDe(valor) {
  try { return new URL(valor.includes('://') ? valor : `http://${valor}`).hostname; }
  catch { return ''; }
}

module.exports = function localOnly(req, res, next) {
  if (!HOSTS.has(hostnameDe(req.headers.host || ''))) {
    return res.status(403).json({ error: 'Host no permitido.' });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origen = req.headers.origin;
    if (origen && !HOSTS.has(hostnameDe(origen))) {
      return res.status(403).json({ error: 'Origen no permitido.' });
    }
  }
  next();
};
