// Consulta la enciclopedia local servida por kiwix-serve y devuelve el comienzo del artículo.
const BASE = (process.env.SLQ_KIWIX_URL || 'http://127.0.0.1:8081').replace(/\/+$/, '');
let libroCache = { nombre: '', t: 0 };

async function pedirTexto(ruta, ms = 4000) {
  const respuesta = await fetch(`${BASE}${ruta}`, {
    signal: AbortSignal.timeout(ms),
    redirect: 'follow'
  });
  if (!respuesta.ok) throw new Error(`Kiwix respondió ${respuesta.status}`);
  return respuesta.text();
}

// Nombre del libro tal como lo conoce kiwix-serve (cambia con la fecha del archivo).
async function nombreDelLibro() {
  if (process.env.SLQ_ENCICLOPEDIA) return process.env.SLQ_ENCICLOPEDIA;
  if (libroCache.nombre && Date.now() - libroCache.t < 60000) return libroCache.nombre;
  const catalogo = await pedirTexto('/catalog/v2/entries');
  const m = catalogo.match(/\/content\/([A-Za-z0-9_.-]+)/);
  if (!m) throw new Error('No encontré ningún libro en Kiwix');
  libroCache = { nombre: m[1], t: Date.now() };
  return m[1];
}

function decodificar(texto) {
  return texto
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

function limpiarHtml(fragmento) {
  return decodificar(
    fragmento
      .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, '')
      .replace(/<style\b[\s\S]*?<\/style>/gi, '')
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, '')
  ).replace(/\s+/g, ' ').trim();
}

// Toma los primeros párrafos reales del artículo, sin fichas laterales ni referencias.
function extraerResumen(html) {
  const inicio = html.search(/<body\b/i);
  const cuerpo = inicio >= 0 ? html.slice(inicio) : html;
  const sinTablas = cuerpo.replace(/<table\b[\s\S]*?<\/table>/gi, '');
  const parrafos = sinTablas.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
  const textos = [];
  for (const parrafo of parrafos.slice(0, 8)) {
    const texto = limpiarHtml(parrafo);
    if (texto.length < 40) continue;
    textos.push(texto);
    if (textos.join(' ').length >= 200 || textos.length >= 3) break;
  }
  return textos.join(' ');
}

function acortar(texto, max = 500) {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max);
  const punto = corte.lastIndexOf('. ');
  return punto > 150 ? corte.slice(0, punto + 1) : `${corte.replace(/\s+\S*$/, '')}…`;
}

function normalizarTitulo(texto) {
  return String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

async function buscar(termino) {
  const libro = await nombreDelLibro();
  const sugerencias = JSON.parse(await pedirTexto(
    `/suggest?content=${encodeURIComponent(libro)}&term=${encodeURIComponent(termino)}&count=5`
  ));
  const candidatos = sugerencias.filter((s) => s.kind === 'path' && s.path);
  if (!candidatos.length) return { estado: 'no_encontrado' };

  const exacto = candidatos.find((s) => normalizarTitulo(s.value) === normalizarTitulo(termino));
  const elegido = exacto || candidatos[0];
  const ruta = elegido.path.split('/').map(encodeURIComponent).join('/');
  const html = await pedirTexto(`/content/${encodeURIComponent(libro)}/${ruta}`, 6000);

  const resumen = extraerResumen(html);
  if (!resumen) return { estado: 'sin_texto', titulo: elegido.value };
  if (/puede referirse a|pueden referirse a|desambiguaci/i.test(resumen)) {
    return { estado: 'ambiguo', titulo: elegido.value };
  }
  return { estado: 'ok', titulo: elegido.value, resumen: acortar(resumen) };
}

module.exports = { buscar, extraerResumen, acortar };
