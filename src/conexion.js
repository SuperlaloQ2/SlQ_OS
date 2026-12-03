const net = require('net');

const HOST = process.env.SLQ_NET_CHECK_HOST || '1.1.1.1';
const PUERTO = Number(process.env.SLQ_NET_CHECK_PORT) || 443;
let ultimo = { t: 0, ok: false };

// Solo abre una conexión TCP breve; no envía datos.
function hayInternet(vigenciaMs = 10000) {
  if (Date.now() - ultimo.t < vigenciaMs) return Promise.resolve(ultimo.ok);
  return new Promise((resolve) => {
    const socket = net.connect({ host: HOST, port: PUERTO });
    const fin = (ok) => {
      socket.destroy();
      ultimo = { t: Date.now(), ok };
      resolve(ok);
    };
    socket.setTimeout(1500);
    socket.once('connect', () => fin(true));
    socket.once('timeout', () => fin(false));
    socket.once('error', () => fin(false));
  });
}

module.exports = { hayInternet };
