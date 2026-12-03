const BLOQUEADOS = /^\/(auth|server|apiRoutes|appRoutes|applicationManager|iconResolver)\.js$/i;
const SENSIBLES = /\.(txt|json|env|log|bak|key|pem)$/i;

module.exports = function staticGuard(req, res, next) {
  const ruta = decodeURIComponent(req.path);
  if (BLOQUEADOS.test(ruta) || SENSIBLES.test(ruta)) {
    return res.status(404).end();
  }
  next();
};
