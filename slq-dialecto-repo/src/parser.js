/**
 * src/parser.js — Analizador de archivos .slq.
 * Convierte un archivo de texto plano .slq en `{ meta, nodes }`.
 * Soporta metadatos, reutilización (`usar`), memoria (`evocar` / `recordar`),
 * bloques políglotas (`@sh`, `@v8`, `@py`, `@cpp`, `@java`, `@llm`, `@ollama`)
 * y compatibilidad con líneas sueltas `sh ` / `py ` o modo legacy.
 */

const fs = require('fs');
const path = require('path');

const BLOCK_HEADER_RE = /^@(sh|v8|py|cpp|java|llm|ollama)(?:\s*->\s*([a-zA-Z_][a-zA-Z0-9_]*))?\s*\{\s*$/;
const META_RE = /^(recuerdo|descripcion)\s+"((?:\\.|[^"\\])*)"\s*$/;
const TAGS_RE = /^etiquetas\s*\[([^\]]*)\]\s*$/;
const USE_RE = /^usar\s+"((?:\\.|[^"\\])*)"(?:\s+como\s+([a-zA-Z_][a-zA-Z0-9_]*))?\s*$/;
const REMEMBER_RE = /^recordar\s+"((?:\\.|[^"\\])*)"\s*<-\s*(.+)\s*$/;
const RECALL_RE = /^evocar\s+"((?:\\.|[^"\\])*)"\s*->\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*$/;
const INLINE_SH_RE = /^sh\s+(.+)$/;
const INLINE_PY_RE = /^py\s+(.+)$/;
const C_STYLE_RUNTIMES = new Set(['v8', 'cpp', 'java']);

function unescapeStr(str) {
  return str.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

function dedentLines(lines) {
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length === 0) return '';
  const minIndent = nonEmpty.reduce((min, line) => {
    const match = line.match(/^[ \t]*/);
    const len = match ? match[0].length : 0;
    return Math.min(min, len);
  }, Infinity);
  return lines
    .map((line) => (line.length >= minIndent ? line.slice(minIndent) : line))
    .join('\n')
    .trimEnd();
}

function findBlockEnd(lines, startLine, runtime, filePath) {
  let depth = 1;
  let quote = null;
  let escaped = false;
  let blockComment = false;
  const cStyleComments = C_STYLE_RUNTIMES.has(runtime);
  const hashComments = runtime === 'sh' || runtime === 'py';

  for (let lineIndex = startLine; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    let lineComment = false;

    for (let column = 0; column < line.length; column += 1) {
      const current = line[column];
      const next = line[column + 1];

      if (lineComment) break;
      if (blockComment) {
        if (current === '*' && next === '/') {
          blockComment = false;
          column += 1;
        }
        continue;
      }
      if (quote) {
        if (escaped) escaped = false;
        else if (current === '\\') escaped = true;
        else if (current === quote) quote = null;
        continue;
      }
      if (cStyleComments && current === '/' && next === '/') {
        lineComment = true;
        continue;
      }
      if (cStyleComments && current === '/' && next === '*') {
        blockComment = true;
        column += 1;
        continue;
      }
      if (hashComments && current === '#' &&
          (column === 0 || /\s/.test(line[column - 1]))) {
        lineComment = true;
        continue;
      }
      if (current === '"' || current === "'" || current === '`') {
        quote = current;
        continue;
      }
      if (current === '{') depth += 1;
      else if (current === '}') {
        depth -= 1;
        if (depth === 0) {
          if (line.slice(column + 1).trim()) {
            throw new Error(`Contenido inesperado después del bloque @${runtime} en línea ${lineIndex + 1}`);
          }
          return { lineIndex, column };
        }
      }
    }

  }

  throw new Error(`Bloque @${runtime} sin llave de cierre '}' en ${filePath || 'script.slq'}`);
}

function parseSlq(source, options = {}) {
  const legacyMode = options.legacyMode === true;
  const normalizedSource = String(source).replace(/\u00a0/g, ' ');
  const lines = normalizedSource.split(/\r?\n/);

  const meta = {
    recuerdo: null,
    descripcion: '',
    etiquetas: [],
    advertencias: []
  };
  const nodes = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      i += 1;
      continue;
    }

    const metaMatch = trimmed.match(META_RE);
    if (metaMatch) {
      meta[metaMatch[1]] = unescapeStr(metaMatch[2]);
      i += 1;
      continue;
    }

    const tagsMatch = trimmed.match(TAGS_RE);
    if (tagsMatch) {
      meta.etiquetas = tagsMatch[1]
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      i += 1;
      continue;
    }

    const useMatch = trimmed.match(USE_RE);
    if (useMatch) {
      const targetPath = unescapeStr(useMatch[1]);
      const alias = useMatch[2] || path.basename(targetPath, '.slq');
      nodes.push({ type: 'use', targetPath, alias, line: i + 1 });
      i += 1;
      continue;
    }

    const rememberMatch = trimmed.match(REMEMBER_RE);
    if (rememberMatch) {
      nodes.push({
        type: 'remember',
        key: unescapeStr(rememberMatch[1]),
        expr: rememberMatch[2].trim(),
        line: i + 1
      });
      i += 1;
      continue;
    }

    const recallMatch = trimmed.match(RECALL_RE);
    if (recallMatch) {
      nodes.push({
        type: 'recall',
        key: unescapeStr(recallMatch[1]),
        targetVar: recallMatch[2],
        line: i + 1
      });
      i += 1;
      continue;
    }

    const blockMatch = trimmed.match(BLOCK_HEADER_RE);
    if (blockMatch) {
      const runtime = blockMatch[1];
      const outputVar = blockMatch[2] || '_ultimo';
      const bodyStart = i + 1;
      const end = findBlockEnd(lines, bodyStart, runtime, options.filePath);
      const bodyLines = lines.slice(bodyStart, end.lineIndex);
      const finalBodyLine = lines[end.lineIndex].slice(0, end.column);
      if (finalBodyLine.trim()) bodyLines.push(finalBodyLine);

      nodes.push({
        type: 'block',
        runtime,
        outputVar,
        code: dedentLines(bodyLines),
        line: i + 1
      });
      i = end.lineIndex + 1;
      continue;
    }

    const inlineShMatch = trimmed.match(INLINE_SH_RE);
    if (inlineShMatch) {
      nodes.push({
        type: 'block',
        runtime: 'sh',
        outputVar: '_ultimo',
        code: inlineShMatch[1].trim(),
        legacyInline: true,
        line: i + 1
      });
      i += 1;
      continue;
    }

    const inlinePyMatch = trimmed.match(INLINE_PY_RE);
    if (inlinePyMatch) {
      nodes.push({
        type: 'block',
        runtime: 'py',
        outputVar: '_ultimo',
        code: inlinePyMatch[1].trim(),
        legacyInline: true,
        line: i + 1
      });
      i += 1;
      continue;
    }

    if (legacyMode) {
      meta.advertencias.push(`Línea ${i + 1} en modo legacy: ${trimmed}`);
      nodes.push({ type: 'legacy_line', raw: rawLine, trimmed, line: i + 1 });
      i += 1;
      continue;
    }

    throw new Error(`Sintaxis no reconocida en línea ${i + 1}: ${trimmed}`);
  }

  return { meta, nodes };
}

function parseSlqFile(filePath, options = {}) {
  const source = fs.readFileSync(filePath, 'utf8');
  return parseSlq(source, { ...options, filePath });
}

module.exports = { parseSlq, parseSlqFile };
