const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { buildDictionary, suggestPiece, normalizeTokens } = require('../src/diccionario');

const root = path.resolve(__dirname, '..');
const directories = [path.join(root, 'piezas'), path.join(root, 'examples')];

test('token normalization handles accents, punctuation, and stopwords', () => {
  assert.deepEqual(normalizeTokens('¿Se apagó la conexión Wi-Fi?'), ['apago', 'conexion', 'wi', 'fi']);
});

test('dictionary indexes maintained pieces and suggestions are deterministic', () => {
  const pieces = buildDictionary(directories);
  assert.ok(pieces.length >= 10);
  assert.ok(pieces.every((piece) => piece.tokens.length > 0));

  const first = suggestPiece('diagnosticar wifi y encender red', directories);
  const second = suggestPiece('diagnosticar wifi y encender red', directories);
  assert.ok(first.sugerenciaPrincipal);
  assert.equal(first.sugerenciaPrincipal.nombreArchivo, second.sugerenciaPrincipal.nombreArchivo);
  assert.deepEqual(first.alternativas.map((piece) => piece.nombreArchivo),
    second.alternativas.map((piece) => piece.nombreArchivo));
});
