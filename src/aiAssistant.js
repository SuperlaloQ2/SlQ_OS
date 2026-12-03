const os = require('os');
const { exec } = require('child_process');
const { GoogleGenAI } = require('@google/genai');
const { getApplicationEntries } = require('./applicationManager');
const { buscarApps } = require('./buscarApp');
const { openWebUrl } = require('./openUrl');
const { hayInternet } = require('./conexion');
const ollama = require('./ollamaLocal');
const { infoSistema } = require('./infoSistema');
const { estadoEquipo } = require('./estadoEquipo');
const enciclopedia = require('./enciclopedia');
const conLimite = require('./limiteLalo');

const apiKey = process.env.GEMINI_API_KEY || '';
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;
const PREFERIR_LOCAL = process.env.SLQ_PREFERIR_LOCAL === '1';
const IGNORAR_CARGA = process.env.SLQ_IGNORAR_CARGA === '1';

const PERSONALIDAD =
  'Eres Lalo, el asistente de SlQ-OS. Responde en español, de forma breve y amable ' +
  '(máximo 3 frases). Si no estás seguro de algo, di que no lo sabes en vez de inventar.';

const PREGUNTA_DEFINICION = new RegExp(
  '^(?:¿\\s*)?(?:qu[eé]\\s+(?:es|son|significa|significan|quiere decir)' +
  '|qui[eé]n(?:es)?\\s+(?:fue|fueron|es|era|eran|son)' +
  '|define|definici[oó]n\\s+de|significado\\s+de' +
  '|(?:h[aá]blame|cu[eé]ntame|dime)\\s+(?:sobre|de|acerca de))\\s+',
  'i'
);

function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

// "¿Qué es un catalejo?" -> "catalejo". Devuelve null si no es una pregunta de definición.
function extraerTermino(consulta) {
  let t = consulta.trim().toLowerCase();
  if (!PREGUNTA_DEFINICION.test(t)) return null;
  t = t.replace(PREGUNTA_DEFINICION, '');
  t = t.replace(/^(?:(?:el|la|los|las|un|una|unos|unas|lo|de|del)\s+)+/, '');
  t = t.replace(/[¿?¡!.\s]+$/g, '').trim();
  return t.length >= 2 && t.length <= 80 ? t : null;
}

function direccionesLocales() {
  const lista = [];
  for (const [nombre, direcciones] of Object.entries(os.networkInterfaces())) {
    for (const d of direcciones || []) {
      if ((d.family === 'IPv4' || d.family === 4) && !d.internal) lista.push(`${d.address} (${nombre})`);
    }
  }
  return lista;
}

async function abrirAplicacion(q, callback) {
  let apps = [];
  try { apps = await getApplicationEntries(); } catch (_e) { /* sin lista */ }
  const coincidencias = buscarApps(q, apps);
  if (!coincidencias.length) {
    callback('No encontré una aplicación con ese nombre. Puedes verlas todas en la página Aplicaciones.');
    return;
  }
  if (coincidencias.length > 1) {
    const nombres = coincidencias.slice(0, 5).map((a) => a.name).join(', ');
    const resto = coincidencias.length > 5 ? ` y ${coincidencias.length - 5} más` : '';
    callback(`Encontré varias: ${nombres}${resto}. Dime cuál quieres abrir.`);
    return;
  }
  const destino = coincidencias[0];
  exec(`export DISPLAY=${process.env.DISPLAY || ':0'}; ${destino.exec} &`, { env: process.env });
  callback(`Abriendo ${destino.name}.`);
}

async function conGemini(consulta) {
  const r = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: `${PERSONALIDAD}\n\nUsuario: ${consulta}`
  });
  return (r.text || '').trim();
}

async function responderConIA(consulta, callback, opciones = {}) {
  const conRed = await hayInternet();

  if (ai && conRed && !PREFERIR_LOCAL) {
    try {
      const texto = await conGemini(consulta);
      if (texto) { callback(texto); return; }
    } catch (error) {
      console.error('[Lalo] Gemini falló:', error.message);
    }
  }

  // Una definición que la enciclopedia no tiene no se responde de memoria: el modelo chico inventa.
  const noInventar = Boolean(opciones.esDefinicion && opciones.enciclopediaViva);
  const usarLocal = (!conRed || PREFERIR_LOCAL) && !noInventar;

  if (usarLocal && infoSistema().perfil !== 'minimo' && await ollama.disponible()) {
    if (!IGNORAR_CARGA && estadoEquipo().ocupado) {
      callback('El equipo está muy ocupado en este momento. Cierra algunos programas e inténtalo de nuevo.');
      return;
    }
    try {
      callback(`${await ollama.preguntar(consulta, PERSONALIDAD)} (IA local, sin verificar)`);
      return;
    } catch (error) {
      console.error('[Lalo] IA local falló:', error.message);
    }
  }

  if (conRed) {
    openWebUrl(`https://www.google.com/search?q=${encodeURIComponent(consulta)}`,
      `Buscando "${consulta}" en el navegador.`, callback);
    return;
  }
  if (noInventar) {
    callback(`No encontré «${opciones.termino}» en la enciclopedia local y no tengo conexión para buscarlo.`);
    return;
  }
  callback('No tengo conexión a internet ni una IA local disponible. ' +
    'Puedo decirte la hora, mostrar tu dirección IP o abrir aplicaciones.');
}

async function responderDefinicion(consulta, termino, callback) {
  let enciclopediaViva = false;
  try {
    const r = await enciclopedia.buscar(termino);
    enciclopediaViva = true;
    if (r.estado === 'ok') {
      callback(`${r.titulo}: ${r.resumen} (Fuente: Wikipedia, enciclopedia local)`);
      return;
    }
    if (r.estado === 'ambiguo') {
      callback(`«${r.titulo}» puede referirse a varias cosas. Prueba con una pregunta más específica.`);
      return;
    }
  } catch (error) {
    console.error('[Lalo] Enciclopedia no disponible:', error.message);
  }
  await responderConIA(consulta, callback, { esDefinicion: true, enciclopediaViva, termino });
}

async function processNaturalQuery(consulta, callback) {
  const q = normalizar(consulta);

  if (/^(dime |me puedes decir )?(que hora es|la hora|hora actual|hora)( ahora| ya| por favor)?\??$/.test(q)) {
    const ahora = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
    callback(`Son las ${ahora} horas.`);
    return;
  }

  if (/\b(mi ip|direccion ip|ip local)\b/.test(q)) {
    const lista = direccionesLocales();
    callback(lista.length
      ? `Tu dirección IP actual es ${lista.join(' y ')}.`
      : 'No tengo ninguna dirección de red activa en este momento.');
    return;
  }

  const termino = extraerTermino(consulta);
  if (termino) {
    await responderDefinicion(consulta, termino, callback);
    return;
  }

  if (/\b(clima|temperatura|pronostico)\b/.test(q)) {
    if (!await hayInternet()) {
      callback('Sin conexión no puedo consultar el clima.');
      return;
    }
    openWebUrl('https://www.meteored.cl/valparaiso-valparaiso-cl.html',
      'Abriendo el pronóstico del tiempo para Valparaíso.', callback);
    return;
  }

  if (/^(abre|abrir|inicia|iniciar|ejecuta|ejecutar|lanza|lanzar)\b/.test(q)) {
    await abrirAplicacion(q, callback);
    return;
  }

  await responderConIA(consulta, callback);
}

module.exports = {
  processNaturalQuery: conLimite(processNaturalQuery, 65000),
  extraerTermino
};
