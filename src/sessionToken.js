// Autenticación por token de sesión: la web solo acepta a quien abre SlQ-OS
// desde su sesión de escritorio. El token se genera al arrancar el servidor
// y se guarda en un archivo privado del usuario.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const NOMBRE_COOKIE = 'slq_sesion';

function crearToken() {
  return crypto.randomBytes(32).toString('hex');
}

function guardarToken(token, archivo) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true, mode: 0o700 });
  fs.writeFileSync(archivo, `${token}\n`, { mode: 0o600 });
}

function iguales(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function leerCookie(request, nombre) {
  for (const parte of (request.headers.cookie || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nombre) return parte.slice(i + 1).trim();
  }
  return '';
}

function crearAutenticacionPorToken(token) {
  return (request, response, next) => {
    if (iguales(leerCookie(request, NOMBRE_COOKIE), token)) {
      next();
      return;
    }

    const url = new URL(request.originalUrl || request.url, 'http://127.0.0.1');
    const entrada = url.searchParams.get('entrar');
    if (entrada && iguales(entrada, token)) {
      url.searchParams.delete('entrar');
      const destino = `/${url.pathname.replace(/^\/+/, '')}${url.search}`;
      response.set('Set-Cookie', `${NOMBRE_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict`);
      response.set('Referrer-Policy', 'no-referrer');
      response.redirect(303, destino);
      return;
    }

    response
      .status(401)
      .type('text/plain; charset=utf-8')
      .send('Sesión no iniciada. Abre SlQ-OS desde el ícono del escritorio.');
  };
}

module.exports = { crearToken, guardarToken, crearAutenticacionPorToken, obtenerToken };
// Reutiliza el token de la sesión si ya existe: reiniciar el servidor no cierra la sesión del navegador.
function obtenerToken(archivo) {
  try {
    const actual = fs.readFileSync(archivo, 'utf8').trim();
    if (/^[a-f0-9]{64}$/.test(actual)) return actual;
  } catch (_e) { /* todavía no existe */ }
  const nuevo = crearToken();
  guardarToken(nuevo, archivo);
  return nuevo;
}
