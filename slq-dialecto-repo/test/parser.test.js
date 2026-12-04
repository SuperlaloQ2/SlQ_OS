const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { parseSlq, parseSlqFile } = require('../src/parser');

const root = path.resolve(__dirname, '..');

function collectScripts(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectScripts(fullPath);
    return entry.isFile() && entry.name.endsWith('.slq') ? [fullPath] : [];
  });
}

test('all maintained examples and pieces parse without legacy fallback', () => {
  const files = [
    ...collectScripts(path.join(root, 'examples')),
    ...collectScripts(path.join(root, 'piezas'))
  ];

  assert.ok(files.length > 0);
  for (const filePath of files) {
    assert.doesNotThrow(() => parseSlqFile(filePath), filePath);
  }
});

test('No-IP status script does not compose the disabled UPnP piece', () => {
  const noIpPath = path.join(root, 'piezas', '10_noip_publicar_distro_web.slq');
  const upnpPath = path.join(root, 'piezas', '09_router_upnp_puerto80.slq');
  const noIp = parseSlqFile(noIpPath);
  const upnp = parseSlqFile(upnpPath);

  assert.equal(noIp.nodes.some((node) => node.type === 'use' && node.targetPath === '09_router_upnp_puerto80.slq'), false);
  const shellBlock = upnp.nodes.find((node) => node.type === 'block' && node.runtime === 'sh');
  assert.match(shellBlock.code, /UPNP_DESACTIVADO/);
  assert.doesNotMatch(shellBlock.code, /upnpc\s+-a/);
});

test('block braces inside strings and comments do not close the block', () => {
  const ast = parseSlq([
    '@v8 -> resultado {',
    '  const texto = "}";',
    '  // } no termina el bloque',
    '  return { anidado: { activo: true }, texto: `llave }` };',
    '}',
    '@sh -> shell {',
    '  echo "}"',
    '  # } tampoco termina el bloque',
    '}'
  ].join('\n'));

  assert.equal(ast.nodes.length, 2);
  assert.match(ast.nodes[0].code, /anidado: \{ activo: true \}/);
  assert.match(ast.nodes[1].code, /echo "\}"/);
});

test('rejects missing block delimiters and trailing content after a block', () => {
  assert.throws(() => parseSlq('@v8 {\n return 1;\n'), /sin llave de cierre/);
  assert.throws(() => parseSlq('@v8 {\n return 1;\n} texto'), /Contenido inesperado/);
});

test('unknown instructions fail by default instead of becoming ignored legacy nodes', () => {
  assert.throws(() => parseSlq('instruccion_desconocida'), /Sintaxis no reconocida/);
});
