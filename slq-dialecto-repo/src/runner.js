/**
 * src/runner.js — Motor de ejecución políglota y memoria persistente de Lalo.
 * Mantiene el contexto compartido `ctx` y persiste recuerdos en disco.
 * Si @llm/@ollama no está disponible o se ejecuta en hardware ligero,
 * ofrece un respaldo amigable para no frenar la ejecución.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { execFileSync, execSync } = require('child_process');

const RUNTIME_WARNINGS = {
  sh: '@sh ejecuta comandos Bash con los permisos de SlQ; puede leer o cambiar archivos, procesos y red.',
  v8: '@v8 ejecuta JavaScript con acceso a process y Node.js; no es un sandbox.',
  py: '@py ejecuta código Python en el sistema con los permisos de SlQ.',
  cpp: '@cpp compila y ejecuta código nativo con los permisos de SlQ.',
  java: '@java compila y ejecuta código Java con los permisos de SlQ.'
};

function warnBeforeRuntime(node, options) {
  const warning = RUNTIME_WARNINGS[node.runtime];
  if (!warning) return;

  const preview = node.code.trim().replace(/\s+/g, ' ').slice(0, 240);
  const suffix = node.code.trim().length > 240 ? '…' : '';
  const message = [
    `Advertencia SlQ, línea ${node.line || '?'}: ${warning}`,
    `Código a ejecutar: ${preview}${suffix}`,
    'La advertencia no analiza todos los efectos posibles.'
  ].join(' ');
  if (typeof options.onWarning === 'function') {
    options.onWarning(message, node);
  } else {
    console.warn(message);
  }
}

function getByPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function interpolateTemplate(template, ctx) {
  return template.replace(/\{\{\s*ctx\.([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, keyPath) => {
    const val = getByPath(ctx, keyPath);
    if (val === undefined || val === null) return '';
    return typeof val === 'object' ? JSON.stringify(val) : String(val);
  });
}

function evaluateExpr(expr, ctx) {
  const trimmed = expr.trim();
  if (trimmed.startsWith('ctx.')) {
    return getByPath(ctx, trimmed.slice(4));
  }
  const sandbox = { ctx };
  return vm.runInNewContext(trimmed, sandbox, { timeout: 1000 });
}

function loadMemoryStore(memoryFile) {
  if (!fs.existsSync(memoryFile)) {
    return { recuerdos: {}, historial: [] };
  }
  return JSON.parse(fs.readFileSync(memoryFile, 'utf8'));
}

function saveMemoryStore(memoryFile, store) {
  fs.mkdirSync(path.dirname(memoryFile), { recursive: true });
  fs.writeFileSync(memoryFile, JSON.stringify(store, null, 2), 'utf8');
}

function getCommandOptions(options) {
  const timeout = options.commandTimeoutMs ?? 30000;
  const maxBuffer = options.maxBufferBytes ?? 1024 * 1024;
  if (!Number.isInteger(timeout) || timeout < 1) {
    throw new TypeError('commandTimeoutMs debe ser un entero positivo.');
  }
  if (!Number.isInteger(maxBuffer) || maxBuffer < 1) {
    throw new TypeError('maxBufferBytes debe ser un entero positivo.');
  }
  return { timeout, maxBuffer };
}

function runV8Block(code, ctx) {
  const sandbox = {
    ctx,
    console,
    process,
    Buffer,
    setTimeout,
    clearTimeout
  };
  const wrapped = `(async () => {\n${code}\n})()`;
  return vm.runInNewContext(wrapped, sandbox, { timeout: 5000 });
}

function runWithTempFile(ext, content, commandBuilder) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slq-'));
  const filePath = path.join(tmpDir, `modulo${ext}`);
  fs.writeFileSync(filePath, content, 'utf8');
  try {
    return commandBuilder(filePath, tmpDir).trim();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function runLlmBlock(prompt, ctx, options = {}) {
  if (typeof options.llmHandler === 'function') {
    return options.llmHandler(prompt, ctx);
  }
  if (options.strictLlm !== true && process.env.SLQ_LIGHT_MODE === '1') {
    return `[Modo ligero activo] No se consultó ningún modelo. Solicitud pendiente: ${prompt.slice(0, 140)}`;
  }

  const model = options.ollamaModel || process.env.SLQ_OLLAMA_MODEL || 'qwen2.5:1.5b';
  const baseUrl = options.ollamaUrl || process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';

  try {
    const timeoutMs = options.llmTimeoutMs ?? 30000;
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1) {
      throw new TypeError('llmTimeoutMs debe ser un entero positivo.');
    }
    const ollamaBaseUrl = baseUrl.includes('://') ? baseUrl : `http://${baseUrl}`;
    const endpoint = new URL('/api/generate', ollamaBaseUrl);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: false }),
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (typeof data.response !== 'string' || !data.response.trim()) {
      throw new Error('Ollama devolvió una respuesta vacía.');
    }
    return data.response.trim();
  } catch (err) {
    if (options.strictLlm === true) {
      throw new Error(`Error consultando Ollama (${err.message})`);
    }
    return `[IA local no disponible: ${err.message}] No se generó una respuesta para: ${prompt.slice(0, 160)}`;
  }
}

async function runSlq(ast, options = {}) {
  const baseDir = options.filePath ? path.dirname(options.filePath) : process.cwd();
  const includeStack = options.includeStack || [];
  const currentFile = options.filePath ? path.resolve(options.filePath) : null;
  const memoryFile = options.memoryFile || path.join(process.cwd(), 'memory', 'lalo_recuerdos.json');
  const ctx = { ...(options.initialCtx || {}) };
  const store = loadMemoryStore(memoryFile);

  for (const node of ast.nodes) {
    if (node.type === 'use') {
      const resolved = path.resolve(baseDir, node.targetPath);
      if (includeStack.includes(resolved) || resolved === currentFile) {
        throw new Error(`Ciclo de composición detectado en ${resolved}`);
      }
      const { parseSlqFile } = require('./parser');
      const subAst = parseSlqFile(resolved, options);
      const subResult = await runSlq(subAst, {
        ...options,
        filePath: resolved,
        memoryFile,
        includeStack: [...includeStack, currentFile].filter(Boolean)
      });
      ctx[node.alias] = subResult.ctx;
      ctx._ultimo = subResult.ctx;
      continue;
    }

    if (node.type === 'recall') {
      ctx[node.targetVar] = store.recuerdos[node.key];
      ctx._ultimo = ctx[node.targetVar];
      continue;
    }

    if (node.type === 'remember') {
      const value = evaluateExpr(node.expr, ctx);
      store.recuerdos[node.key] = value;
      store.historial.push({
        timestamp: new Date().toISOString(),
        script: ast.meta.recuerdo || options.filePath || 'anonimo.slq',
        key: node.key,
        value
      });
      saveMemoryStore(memoryFile, store);
      ctx._ultimo = value;
      continue;
    }

    if (node.type === 'block') {
      warnBeforeRuntime(node, options);
      const renderedCode = interpolateTemplate(node.code, ctx);
      let result;

      switch (node.runtime) {
        case 'sh':
          result = execSync(renderedCode, {
            encoding: 'utf8',
            shell: '/bin/bash',
            ...getCommandOptions(options)
          }).trim();
          break;
        case 'v8':
          result = await runV8Block(renderedCode, ctx);
          break;
        case 'py':
          result = runWithTempFile('.py', renderedCode, (filePath) =>
            execFileSync('python3', [filePath], {
              encoding: 'utf8',
              ...getCommandOptions(options)
            })
          );
          break;
        case 'cpp':
          result = runWithTempFile('.cpp', renderedCode, (filePath, tmpDir) => {
            const binPath = path.join(tmpDir, 'modulo.bin');
            const commandOptions = getCommandOptions(options);
            execFileSync('g++', ['-O2', filePath, '-o', binPath], commandOptions);
            return execFileSync(binPath, [], { encoding: 'utf8', ...commandOptions });
          });
          break;
        case 'java':
          result = runWithTempFile('.java', renderedCode, (filePath, tmpDir) => {
            const classMatch = renderedCode.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
            const className = classMatch ? classMatch[1] : 'Main';
            const javaSrc = path.join(tmpDir, `${className}.java`);
            fs.renameSync(filePath, javaSrc);
            const commandOptions = getCommandOptions(options);
            execFileSync('javac', [javaSrc], commandOptions);
            return execFileSync('java', ['-cp', tmpDir, className], {
              encoding: 'utf8',
              ...commandOptions
            });
          });
          break;
        case 'llm':
        case 'ollama':
          result = await runLlmBlock(renderedCode, ctx, options);
          break;
        default:
          throw new Error(`Runtime no soportado: ${node.runtime}`);
      }

      ctx[node.outputVar] = result;
      ctx._ultimo = result;
      continue;
    }

    if (node.type === 'legacy_line') {
      throw new Error(`Instrucción legacy no soportada en línea ${node.line}: ${node.trimmed}`);
    }
    throw new Error(`Nodo no soportado${node.line ? ` en línea ${node.line}` : ''}: ${node.type}`);
  }

  return { meta: ast.meta, ctx };
}

module.exports = { runSlq };
