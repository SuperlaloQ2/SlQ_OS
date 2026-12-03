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
    return `[Modo ligero activo] Nota registrada sin LLM pesado: ${prompt.slice(0, 140)}`;
  }

  const model = options.ollamaModel || process.env.SLQ_OLLAMA_MODEL || 'llama3.2';
  const baseUrl = options.ollamaUrl || process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';

  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: false })
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return (data.response || '').trim();
  } catch (err) {
    if (options.strictLlm === true) {
      throw new Error(`Error consultando Ollama (${err.message})`);
    }
    return `[Respaldo local sin Ollama activo] Contexto resumido: ${prompt.slice(0, 160)}`;
  }
}

async function runSlq(ast, options = {}) {
  const baseDir = options.filePath ? path.dirname(options.filePath) : process.cwd();
  const memoryFile = options.memoryFile || path.join(process.cwd(), 'memory', 'lalo_recuerdos.json');
  const ctx = { ...(options.initialCtx || {}) };
  const store = loadMemoryStore(memoryFile);

  for (const node of ast.nodes) {
    if (node.type === 'use') {
      const resolved = path.resolve(baseDir, node.targetPath);
      const { parseSlqFile } = require('./parser');
      const subAst = parseSlqFile(resolved, options);
      const subResult = await runSlq(subAst, { ...options, filePath: resolved, memoryFile });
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
      const renderedCode = interpolateTemplate(node.code, ctx);
      let result;

      switch (node.runtime) {
        case 'sh':
          result = execSync(renderedCode, { encoding: 'utf8', shell: '/bin/bash' }).trim();
          break;
        case 'v8':
          result = await runV8Block(renderedCode, ctx);
          break;
        case 'py':
          result = runWithTempFile('.py', renderedCode, (filePath) =>
            execFileSync('python3', [filePath], { encoding: 'utf8' })
          );
          break;
        case 'cpp':
          result = runWithTempFile('.cpp', renderedCode, (filePath, tmpDir) => {
            const binPath = path.join(tmpDir, 'modulo.bin');
            execFileSync('g++', ['-O2', filePath, '-o', binPath]);
            return execFileSync(binPath, [], { encoding: 'utf8' });
          });
          break;
        case 'java':
          result = runWithTempFile('.java', renderedCode, (filePath, tmpDir) => {
            const classMatch = renderedCode.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
            const className = classMatch ? classMatch[1] : 'Main';
            const javaSrc = path.join(tmpDir, `${className}.java`);
            fs.renameSync(filePath, javaSrc);
            execFileSync('javac', [javaSrc]);
            return execFileSync('java', ['-cp', tmpDir, className], { encoding: 'utf8' });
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
    }
  }

  return { meta: ast.meta, ctx };
}

module.exports = { runSlq };
