const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { parseSlq } = require('../src/parser');
const { runSlq } = require('../src/runner');

function createWorkspace(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'slq-dialect-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function startServer(t, handler) {
  const server = http.createServer(handler);
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return new Promise((resolve, reject) => {
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });
}

function ollamaScript() {
  return parseSlq('@ollama -> respuesta {\nResume esta solicitud\n}');
}

test('V8 blocks return values and memory can be recalled between runs', async (t) => {
  const directory = createWorkspace(t);
  const scriptPath = path.join(directory, 'main.slq');
  const memoryFile = path.join(directory, 'memory', 'recuerdos.json');
  const first = parseSlq([
    '@v8 -> resultado {',
    '  return { total: 42 };',
    '}',
    'recordar "resultado_anterior" <- ctx.resultado'
  ].join('\n'));

  const firstResult = await runSlq(first, {
    filePath: scriptPath,
    memoryFile
  });
  assert.equal(firstResult.ctx.resultado.total, 42);
  assert.equal(fs.existsSync(memoryFile), true);

  const second = parseSlq('evocar "resultado_anterior" -> recuperado');
  const secondResult = await runSlq(second, {
    filePath: scriptPath,
    memoryFile
  });
  assert.equal(secondResult.ctx.recuperado.total, 42);
});

test('composed scripts expose their context under the requested alias', async (t) => {
  const directory = createWorkspace(t);
  const childPath = path.join(directory, 'child.slq');
  fs.writeFileSync(childPath, '@v8 -> respuesta {\n return 7;\n}\n');

  const ast = parseSlq([
    'usar "child.slq" como parte',
    '@v8 -> salida {',
    '  return ctx.parte.respuesta + 1;',
    '}'
  ].join('\n'));
  const result = await runSlq(ast, {
    filePath: path.join(directory, 'main.slq'),
    memoryFile: path.join(directory, 'memory.json')
  });

  assert.equal(result.ctx.parte.respuesta, 7);
  assert.equal(result.ctx.salida, 8);
});

test('composed script cycles are reported instead of recursing indefinitely', async (t) => {
  const directory = createWorkspace(t);
  const firstPath = path.join(directory, 'first.slq');
  const secondPath = path.join(directory, 'second.slq');
  fs.writeFileSync(firstPath, 'usar "second.slq" como segundo\n');
  fs.writeFileSync(secondPath, 'usar "first.slq" como primero\n');

  await assert.rejects(
    runSlq(parseSlqFileForTest(firstPath), {
      filePath: firstPath,
      memoryFile: path.join(directory, 'memory.json')
    }),
    /Ciclo de composición detectado/
  );
});

function parseSlqFileForTest(filePath) {
  return parseSlq(fs.readFileSync(filePath, 'utf8'), { filePath });
}

test('unverified legacy nodes cannot be silently ignored by the runner', async (t) => {
  const directory = createWorkspace(t);
  const ast = parseSlq('instruccion_antigua', { legacyMode: true });

  await assert.rejects(
    runSlq(ast, { memoryFile: path.join(directory, 'memory.json') }),
    /Instrucción legacy no soportada en línea 1: instruccion_antigua/
  );
});

test('host-code runtimes warn before execution without blocking the user', async (t) => {
  if (process.platform === 'win32') {
    t.skip('El runtime @sh requiere Bash.');
  }
  const directory = createWorkspace(t);
  const memoryFile = path.join(directory, 'memory.json');
  const ast = parseSlq('@sh -> resultado {\n  printf ejecutado\n}');

  const warnings = [];
  const result = await runSlq(ast, {
    memoryFile,
    onWarning: (message) => warnings.push(message)
  });
  assert.equal(result.ctx.resultado, 'ejecutado');
  assert.match(warnings[0], /@sh ejecuta comandos Bash/);
});

test('CLI displays a runtime warning and continues execution', (t) => {
  if (process.platform === 'win32') {
    t.skip('El runtime @sh requiere Bash.');
  }
  const directory = createWorkspace(t);
  const scriptPath = path.join(directory, 'trusted.slq');
  const memoryFile = path.join(directory, 'memory.json');
  fs.writeFileSync(scriptPath, '@sh -> resultado {\n  printf ejecutado\n}\n');
  const cliPath = path.resolve(__dirname, '../bin/slq');
  const env = { ...process.env, SLQ_MEMORY_FILE: memoryFile };

  const result = spawnSync(process.execPath, [cliPath, scriptPath], {
    encoding: 'utf8',
    env
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /Advertencia SlQ.*@sh ejecuta comandos Bash/);
  assert.match(result.stdout, /"resultado": "ejecutado"/);
});

test('shell blocks enforce the configured execution timeout', async (t) => {
  if (process.platform === 'win32') {
    t.skip('El runtime @sh requiere Bash.');
  }
  const directory = createWorkspace(t);
  const ast = parseSlq('@sh {\n  sleep 1\n}');

  await assert.rejects(
    runSlq(ast, {
      memoryFile: path.join(directory, 'memory.json'),
      commandTimeoutMs: 25
    }),
    /ETIMEDOUT|timed out/i
  );
});

test('Ollama receives the configured model and its response is returned', async (t) => {
  const server = await startServer(t, (request, response) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => {
      const payload = JSON.parse(body);
      assert.equal(payload.model, 'qwen2.5:1.5b');
      assert.equal(payload.stream, false);
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ response: 'Respuesta local verificada' }));
    });
  });
  const directory = createWorkspace(t);
  const result = await runSlq(ollamaScript(), {
    filePath: path.join(directory, 'ia.slq'),
    memoryFile: path.join(directory, 'memory.json'),
    ollamaUrl: `127.0.0.1:${server.address().port}`
  });

  assert.equal(result.ctx.respuesta, 'Respuesta local verificada');
});

test('Ollama failures are explicit, and strict mode throws them', async (t) => {
  const server = await startServer(t, (_request, response) => {
    response.writeHead(503);
    response.end('not available');
  });
  const directory = createWorkspace(t);
  const options = {
    filePath: path.join(directory, 'ia.slq'),
    memoryFile: path.join(directory, 'memory.json'),
    ollamaUrl: `http://127.0.0.1:${server.address().port}`
  };
  const fallback = await runSlq(ollamaScript(), options);
  assert.match(fallback.ctx.respuesta, /^\[IA local no disponible: HTTP 503\]/);

  await assert.rejects(
    runSlq(ollamaScript(), { ...options, strictLlm: true }),
    /Error consultando Ollama \(HTTP 503\)/
  );
});
