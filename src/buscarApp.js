const VACIAS = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'al', 'por', 'favor',
  'programa', 'aplicacion', 'app', 'ya', 'ahora', 'mi', 'tiro', 'porfa', 'que', 'con']);
const GENERICAS = new Set(['org', 'com', 'net', 'io', 'desktop']);

function normalizar(texto) {
  return String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function palabras(texto) {
  return normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean);
}

function distancia(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  let previa = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    for (let j = 1; j <= b.length; j++) {
      actual[j] = Math.min(
        previa[j] + 1,
        actual[j - 1] + 1,
        previa[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previa = actual;
  }
  return previa[b.length];
}

function puntuar(tokens, pegado, app) {
  const delApp = [...new Set([
    ...palabras(app.name || ''),
    ...palabras((app.id || '').replace(/\.desktop$/i, ''))
  ])].filter((p) => !GENERICAS.has(p));

  let puntos = 0;
  for (const t of tokens) {
    if (delApp.includes(t)) puntos += 3;
    else if (t.length >= 4 && delApp.some((p) => p.startsWith(t))) puntos += 2;
  }
  if (pegado.length >= 5 && delApp.some((p) => p.length >= 5 && distancia(pegado, p) <= 1)) puntos += 3;
  if (normalizar(app.name || '').trim() === tokens.join(' ')) puntos += 2;
  return puntos;
}

function buscarApps(consulta, apps) {
  const sinVerbo = normalizar(consulta)
    .replace(/^(abre|abrir|inicia|iniciar|ejecuta|ejecutar|lanza|lanzar)\s+/, '');
  const tokens = palabras(sinVerbo).filter((t) => t.length >= 3 && !VACIAS.has(t));
  if (!tokens.length) return [];
  const pegado = tokens.join('');
  const puntuadas = apps
    .map((app) => ({ app, puntos: puntuar(tokens, pegado, app) }))
    .filter((x) => x.puntos >= 2);
  if (!puntuadas.length) return [];
  const mejor = Math.max(...puntuadas.map((x) => x.puntos));
  return puntuadas.filter((x) => x.puntos === mejor).map((x) => x.app);
}

module.exports = { buscarApps };