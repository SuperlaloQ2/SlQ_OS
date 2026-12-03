const http = require('http');

const MODELO = process.env.SLQ_OLLAMA_MODEL || 'qwen2.5:1.5b';

function pedir(ruta, cuerpo, ms) {
  return new Promise((resolve, reject) => {
    const datos = cuerpo ? JSON.stringify(cuerpo) : null;
    const req = http.request({
      host: '127.0.0.1',
      port: 11434,
      path: ruta,
      method: datos ? 'POST' : 'GET',
      headers: datos
        ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(datos) }
        : {}
    }, (res) => {
      let texto = '';
      res.setEncoding('utf8');
      res.on('data', (trozo) => {
        texto += trozo;
        if (texto.length > 1e6) req.destroy(new Error('Respuesta demasiado grande'));
      });
      res.on('end', () => {
        try { resolve(JSON.parse(texto)); }
        catch (_e) { reject(new Error('Respuesta inválida de Ollama')); }
      });
    });
    req.setTimeout(ms, () => req.destroy(new Error('Ollama tardó demasiado')));
    req.on('error', reject);
    if (datos) req.write(datos);
    req.end();
  });
}

async function disponible() {
  try {
    const r = await pedir('/api/tags', null, 1500);
    return Array.isArray(r.models) && r.models.some((m) => m.name === MODELO || m.model === MODELO);
  } catch (_e) {
    return false;
  }
}

async function preguntar(texto, sistema) {
  const r = await pedir('/api/generate', {
    model: MODELO,
    prompt: texto,
    system: sistema,
    stream: false,
    keep_alive: '5m',
    options: { num_ctx: 1024, num_predict: 160, temperature: 0.2 }
  }, 55000);
  const respuesta = typeof r.response === 'string' ? r.response.trim() : '';
  if (!respuesta) throw new Error('Respuesta vacía');
  return respuesta;
}

module.exports = { disponible, preguntar, MODELO };
