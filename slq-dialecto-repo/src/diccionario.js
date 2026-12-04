/**
 * src/diccionario.js — Diccionario de piezas .slq para Lalo.
 * Indexa scripts .slq y sugiere cuál ejecutar según palabras clave.
 */

const fs = require('fs');
const path = require('path');
const { parseSlqFile } = require('./parser');

const STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'al', 'a', 'en', 'y', 'o',
  'que', 'se', 'me', 'mi', 'mis', 'por', 'para', 'con', 'sin', 'sobre', 'quiero',
  'puedes', 'dime', 'haz', 'ejecuta', 'ejecutar', 'script', 'como', 'esta', 'esto'
]);

function normalizeTokens(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function collectSlqFiles(dirs) {
  const results = [];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'chroot' || entry.name === '.git') continue;
        results.push(...collectSlqFiles([full]));
      } else if (entry.isFile() && entry.name.endsWith('.slq')) {
        results.push(full);
      }
    }
  }
  return results;
}

function buildDictionary(dirs) {
  const files = collectSlqFiles(dirs);
  const piezas = [];

  for (const filePath of files) {
    try {
      const ast = parseSlqFile(filePath);
      const nombre = ast.meta.recuerdo || path.basename(filePath, '.slq');
      const descripcion = ast.meta.descripcion || 'Pieza operativa .slq';
      const etiquetas = ast.meta.etiquetas || [];
      const tokens = Array.from(
        new Set([
          ...normalizeTokens(nombre.replace(/_/g, ' ')),
          ...normalizeTokens(descripcion),
          ...etiquetas.flatMap((t) => normalizeTokens(t)),
          ...normalizeTokens(path.basename(filePath, '.slq').replace(/_/g, ' '))
        ])
      );

      piezas.push({
        id: nombre,
        archivo: filePath,
        nombreArchivo: path.basename(filePath),
        descripcion,
        etiquetas,
        tokens,
        bloques: ast.nodes.filter((n) => n.type === 'block').map((b) => b.runtime)
      });
    } catch (err) {
      piezas.push({
        id: path.basename(filePath, '.slq'),
        archivo: filePath,
        nombreArchivo: path.basename(filePath),
        descripcion: `[Pendiente de revisar: ${err.message}]`,
        etiquetas: ['revisar'],
        tokens: normalizeTokens(path.basename(filePath, '.slq').replace(/_/g, ' ')),
        bloques: []
      });
    }
  }

  return piezas;
}

function suggestPiece(query, dirs) {
  const queryTokens = normalizeTokens(query);
  const piezas = buildDictionary(dirs);

  const ranked = piezas
    .map((pieza) => {
      let score = 0;
      for (const qt of queryTokens) {
        if (pieza.etiquetas.some((e) => normalizeTokens(e).includes(qt))) score += 4;
        if (normalizeTokens(pieza.id.replace(/_/g, ' ')).includes(qt)) score += 3;
        if (pieza.tokens.includes(qt)) score += 2;
        else if (pieza.tokens.some((pt) => pt.startsWith(qt) || qt.startsWith(pt))) score += 1;
      }
      return { pieza, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.pieza.nombreArchivo.localeCompare(b.pieza.nombreArchivo));

  const mejor = ranked[0] ? ranked[0].pieza : null;
  const respuestaLalo = mejor
    ? `¿Quieres ejecutar el script ${mejor.nombreArchivo}? (${mejor.descripcion})`
    : 'No encontré una pieza .slq exacta para esa petición todavía, pero puedo crear una nueva contigo.';

  return {
    consulta: query,
    tokensDetectados: queryTokens,
    respuestaLalo,
    sugerenciaPrincipal: mejor,
    alternativas: ranked.slice(1, 4).map((r) => r.pieza)
  };
}

module.exports = { buildDictionary, suggestPiece, normalizeTokens };
