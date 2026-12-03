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

function parseSlq(source, options = {}) {
  const legacyMode = options.legacyMode !== false;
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
      let depth = 1;
      const bodyLines = [];
      i += 1;

      while (i < lines.length && depth > 0) {
        const current = lines[i];
        for (const ch of current) {
          if (ch === '{') depth += 1;
          else if (ch === '}') {
            depth -= 1;
            if (depth === 0) break;
          }
        }
        if (depth > 0) {
          bodyLines.push(current);
          i += 1;
        } else {
          const closeIdx = current.lastIndexOf('}');
          const beforeClose = current.slice(0, closeIdx);
          if (beforeClose.trim()) bodyLines.push(beforeClose);
        }
      }

      if (depth !== 0) {
        throw new Error(`Bloque @${runtime} sin llave de cierre '}' en ${options.filePath || 'script.slq'}`);
      }

      nodes.push({
        type: 'block',
        runtime,
        outputVar,
        code: dedentLines(bodyLines)
      });
      i += 1;
      continue;
    }

    const inlineShMatch = trimmed.match(INLINE_SH_RE);
    if (inlineShMatch) {
      nodes.push({
        type: 'block',
        runtime: 'sh',
        outputVar: '_ultimo',
        code: inlineShMatch[1].trim(),
        legacyInline: true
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
        legacyInline: true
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
