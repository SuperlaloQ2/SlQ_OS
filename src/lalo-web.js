#!/usr/bin/env node
const os = require('os');
const path = require('path');
const { createWebServer } = require('./web/server');
const { getWebCredentials, getWebCredentialsFromFile } = require('./web/auth');
const { obtenerToken, crearAutenticacionPorToken } = require('./sessionToken');
const montarLalo = require('./laloRutas');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '127.0.0.1';
const raiz = process.env.SLQ_ROOT ? path.resolve(process.env.SLQ_ROOT) : path.resolve(__dirname, '..');
// SLQ_AUTH=token -> acceso por token de sesión (la ISO). Por defecto: usuario y contraseña.
const MODO = process.env.SLQ_AUTH === 'token' ? 'token' : 'basic';

function cargarCredenciales() {
  if (process.env.SLQ_WEB_USER) return getWebCredentials();
  const archivo = process.env.SLQ_WEB_AUTH_FILE ||
    path.join(os.homedir(), '.config', 'slq-os', 'web-auth.env');
  try {
    return getWebCredentialsFromFile(archivo);
  } catch (_e) {
    console.error(`[SlQ-OS] No hay credenciales válidas en ${archivo}.`);
    console.error('Créalas con: ./scripts/crear-credenciales.sh');
    process.exit(1);
  }
}

const opciones = { extend: montarLalo };

if (MODO === 'token') {
  let token;
  const base = process.env.XDG_RUNTIME_DIR || path.join(os.tmpdir(), `slq-os-${os.userInfo().uid}`);
  const archivo = process.env.SLQ_TOKEN_FILE || path.join(base, 'slq-os', 'token');
  token = obtenerToken(archivo);
  opciones.authMiddleware = crearAutenticacionPorToken(token);
  console.log(`[SlQ-OS] Acceso por sesión. Token en ${archivo}`);
} else {
  opciones.credentials = cargarCredenciales();
}

const servidor = createWebServer(raiz, opciones);
servidor.listen(PORT, HOST, () => {
  console.log(`[SlQ-OS] Lalo operando en http://${HOST}:${PORT} (acceso: ${MODO})`);
});