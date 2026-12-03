const { spawn } = require('child_process');

function openWebUrl(url, mensajeOk, callback) {
  let respondido = false;
  const responder = (m) => { if (!respondido) { respondido = true; callback(m); } };
  try {
    const hijo = spawn('xdg-open', [url], {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, DISPLAY: process.env.DISPLAY || ':0' }
    });
    hijo.on('error', () => responder('No pude abrir el navegador.'));
    hijo.on('spawn', () => responder(mensajeOk));
    hijo.unref();
  } catch (_e) {
    responder('No pude abrir el navegador.');
  }
}

module.exports = { openWebUrl };
