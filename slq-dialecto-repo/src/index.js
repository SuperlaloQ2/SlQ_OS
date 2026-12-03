/**
 * src/index.js — Punto de entrada principal del módulo slq-dialect.
 */

const { parseSlq, parseSlqFile } = require('./parser');
const { runSlq } = require('./runner');
const { buildDictionary, suggestPiece, normalizeTokens } = require('./diccionario');

async function executeSlqFile(filePath, options = {}) {
  const ast = parseSlqFile(filePath, options);
  return runSlq(ast, { ...options, filePath });
}

module.exports = {
  executeSlqFile,
  parseSlq,
  parseSlqFile,
  runSlq,
  buildDictionary,
  suggestPiece,
  normalizeTokens
};
