#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const JS_DIR = path.join(ROOT_DIR, "www", "js");
const HTML_FILE = path.join(ROOT_DIR, "www", "index.html");
const JAVA_PLUGIN_FILE = path.join(ROOT_DIR, "android-overlay", "ArtNetPlugin.java");
const ESP32_INO_FILE = path.join(ROOT_DIR, "esp32_artnet_node", "esp32_artnet_node.ino");
const EXTRA_FILES = [path.join(JS_DIR, "ency", "14-ai-helper.js")];
const DEFAULT_OUT = path.join(ROOT_DIR, "ZASKIA3D_CONTRACTS.md");

// ---------------------------------------------------------------------------
// 1. Tokenizer JS Ringan (sadar komentar, string, template literal, & regex)
// ---------------------------------------------------------------------------
const REGEX_PREV_KEYWORDS = new Set([
  "return", "case", "throw", "in", "of", "typeof",
  "void", "delete", "await", "yield", "else", "do", "new",
]);

function canStartRegex(lastSig) {
  if (!lastSig) return true;
  if (lastSig.type === "punct") {
    return ![")", "]", "++", "--"].includes(lastSig.value);
  }
  if (lastSig.type === "ident") return REGEX_PREV_KEYWORDS.has(lastSig.value);
  if (lastSig.type === "tpl_head" || lastSig.type === "tpl_mid") return true;
  return false;
}

function tokenize(src) {
  const tokens = [];
  const len = src.length;
  let i = 0;
  let line = 1;
  let lastSig = null;
  const braceStack = []; // 'code' | 'tpl'

  const pushTok = (type, value, startLine, start, end) => {
    const t = { type, value, line: startLine, start, end };
    tokens.push(t);
    if (type !== "comment") lastSig = t;
    return t;
  };

  function readTemplatePart(startIdx, startLine, isHead) {
    let j = startIdx;
    while (j < len) {
      const c = src[j];
      if (c === "\\") {
        if (src[j + 1] === "\n") line++;
        j += 2;
        continue;
      }
      if (c === "\n") {
        line++;
        j++;
        continue;
      }
      if (c === "`") {
        j++;
        pushTok(isHead ? "string" : "tpl_tail", src.slice(startIdx, j), startLine, startIdx, j);
        return j;
      }
      if (c === "$" && src[j + 1] === "{") {
        j += 2;
        braceStack.push("tpl");
        pushTok(isHead ? "tpl_head" : "tpl_mid", src.slice(startIdx, j), startLine, startIdx, j);
        return j;
      }
      j++;
    }
    pushTok("string", src.slice(startIdx, j), startLine, startIdx, j);
    return j;
  }

  while (i < len) {
    const ch = src[i];

    if (ch === " " || ch === "\t" || ch === "\r") {
      i++;
      continue;
    }
    if (ch === "\n") {
      line++;
      i++;
      continue;
    }

    const start = i;
    const startLine = line;

    // Komentar satu baris
    if (ch === "/" && src[i + 1] === "/") {
      i += 2;
      while (i < len && src[i] !== "\n") i++;
      pushTok("comment", src.slice(start, i), startLine, start, i);
      continue;
    }

    // Komentar multi-baris
    if (ch === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < len && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") line++;
        i++;
      }
      i = Math.min(len, i + 2);
      pushTok("comment", src.slice(start, i), startLine, start, i);
      continue;
    }

    // String biasa
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      while (i < len && src[i] !== quote) {
        if (src[i] === "\\") {
          if (src[i + 1] === "\n") line++;
          i += 2;
          continue;
        }
        if (src[i] === "\n") {
          line++;
          break;
        }
        i++;
      }
      if (i < len && src[i] === quote) i++;
      pushTok("string", src.slice(start, i), startLine, start, i);
      continue;
    }

    // Template literal
    if (ch === "`") {
      i = readTemplatePart(i + 1, startLine, true);
      continue;
    }

    // Regex literal
    if (ch === "/" && canStartRegex(lastSig)) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < len && src[j] !== "\n") {
        if (src[j] === "\\") {
          j += 2;
          continue;
        }
        if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
        else if (src[j] === "/" && !inClass) {
          j++;
          while (j < len && /[a-z]/i.test(src[j])) j++;
          closed = true;
          break;
        }
        j++;
      }
      if (closed) {
        i = j;
        pushTok("regex", src.slice(start, i), startLine, start, i);
        continue;
      }
    }

    // Identifier / keyword
    if (/[A-Za-z_$]/.test(ch)) {
      i++;
      while (i < len && /[A-Za-z0-9_$]/.test(src[i])) i++;
      pushTok("ident", src.slice(start, i), startLine, start, i);
      continue;
    }

    // Angka
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] || ""))) {
      i++;
      while (i < len && /[0-9a-fA-FxXoObBeE._]/.test(src[i])) i++;
      pushTok("number", src.slice(start, i), startLine, start, i);
      continue;
    }

    // Kurung kurawal
    if (ch === "{") {
      braceStack.push("code");
      i++;
      pushTok("punct", "{", startLine, start, i);
      continue;
    }
    if (ch === "}") {
      i++;
      const kind = braceStack.pop();
      if (kind === "tpl") {
        i = readTemplatePart(i, line, false);
        continue;
      }
      pushTok("punct", "}", startLine, start, i);
      continue;
    }

    // Operator multi-karakter
    const three = src.slice(i, i + 3);
    if (three === "..." || three === "===" || three === "!==" || three === "??=") {
      i += 3;
      pushTok("punct", three, startLine, start, i);
      continue;
    }
    const two = src.slice(i, i + 2);
    if (["=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=", "*=", "/="].includes(two)) {
      i += 2;
      pushTok("punct", two, startLine, start, i);
      continue;
    }

    i++;
    pushTok("punct", ch, startLine, start, i);
  }

  return { tokens, totalLines: line };
}

// ---------------------------------------------------------------------------
// 2. Helper Navigasi Token & Ekstraktor Skeleton Objek
// ---------------------------------------------------------------------------
function cleanCommentText(raw) {
  const lines = raw
    .replace(/^\/\*\*?|\*\/$/g, "")
    .replace(/^\/\//gm, "")
    .split("\n")
    .map((l) => l.replace(/^\s*\*\s?/, "").trim())
    .filter((l) => l && !/^[-=*_]{3,}$/.test(l) && !/^@region/i.test(l));
  if (!lines.length) return "";
  const first = lines[0].replace(/\s+/g, " ");
  return first.length > 95 ? first.slice(0, 92) + "..." : first;
}

function buildSigStream(tokens) {
  const sig = [];
  const regions = [];
  const guards = [];
  let pendingComment = null;
  let pendingCommentEndLine = -10;

  for (const t of tokens) {
    if (t.type === "comment") {
      const regMatch = t.value.match(/@region[:\s]+([A-Za-z0-9_\- /]+)/i);
      if (regMatch) {
        regions.push({ name: regMatch[1].trim(), line: t.line });
      }
      const guardMatch = t.value.match(/GUARD\s*:\s*([^\n]+)/i);
      if (guardMatch) {
        guards.push({ text: guardMatch[1].replace(/\*\/\s*$/, "").trim(), line: t.line });
      }
      const cleaned = cleanCommentText(t.value);
      if (cleaned) {
        pendingComment = cleaned;
        pendingCommentEndLine = t.line + (t.value.match(/\n/g) || []).length;
      }
      continue;
    }

    const doc =
      pendingComment && t.line - pendingCommentEndLine <= 1 ? pendingComment : "";
    pendingComment = null;
    sig.push({ ...t, doc });
  }

  return { sig, regions, guards };
}

function findMatching(sig, openIdx, openVal, closeVal) {
  let depth = 0;
  for (let i = openIdx; i < sig.length; i++) {
    const v = sig[i].value;
    if (sig[i].type === "punct" && v === openVal) depth++;
    else if (sig[i].type === "punct" && v === closeVal) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return sig.length - 1;
}

function formatParams(src, openParenTok, closeParenTok) {
  return src
    .slice(openParenTok.start + 1, closeParenTok.start)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const CONT_PREV = new Set(["=", ",", "+", "-", "*", "/", "%", "?", ":", "&&", "||", "??", ".", "?.", "=>"]);
const CONT_NEXT = new Set([".", "?.", "?", ":", "&&", "||", "??", ","]);

function findExprEnd(sig, startIdx) {
  let b = 0, p = 0, k = 0;
  let i = startIdx;
  while (i < sig.length) {
    const t = sig[i];
    if (t.type === "punct") {
      if (t.value === "{") b++;
      else if (t.value === "}") {
        if (b === 0) return i - 1;
        b--;
      } else if (t.value === "(") p++;
      else if (t.value === ")") {
        if (p === 0) return i - 1;
        p--;
      } else if (t.value === "[") k++;
      else if (t.value === "]") {
        if (k === 0) return i - 1;
        k--;
      } else if (b === 0 && p === 0 && k === 0 && (t.value === ";" || t.value === ",")) {
        return i - 1;
      }
    }
    if (i > startIdx && b === 0 && p === 0 && k === 0) {
      const prev = sig[i - 1];
      if (t.line > prev.line && !CONT_PREV.has(prev.value) && !CONT_NEXT.has(t.value)) {
        return i - 1;
      }
    }
    i++;
  }
  return sig.length - 1;
}

function summarizeArrayCallback(sig, startIdx, endIdx, maxKeys) {
  for (let k = startIdx; k < endIdx; k++) {
    if (sig[k].type === "ident" && /^(make|create|build)[A-Z]/.test(sig[k].value)) {
      return `Array<${sig[k].value}()>`;
    }
  }
  for (let k = startIdx; k < endIdx; k++) {
    if (sig[k].value === "return" && sig[k + 1]?.value === "{") {
      const keys = extractObjectKeysShallow(sig, k + 1, maxKeys === Infinity ? Infinity : 10);
      return keys.length ? `Array<{ ${keys.join(", ")} }>` : "Array<Object>";
    }
    if (sig[k].value === "=>" && sig[k + 1]?.value === "(" && sig[k + 2]?.value === "{") {
      const keys = extractObjectKeysShallow(sig, k + 2, maxKeys === Infinity ? Infinity : 10);
      return keys.length ? `Array<{ ${keys.join(", ")} }>` : "Array<Object>";
    }
  }
  return "Array<mapped>";
}

function summarizeValue(sig, idx, depth = 0, maxDepth = 2, maxKeys = 10) {
  const t = sig[idx];
  if (!t) return "unknown";

  if (t.type === "number") return "number";
  if (t.type === "string" || t.type === "tpl_head") return "string";
  if (t.type === "regex") return "RegExp";

  if (t.type === "ident") {
    if (t.value === "true" || t.value === "false") return "boolean";
    if (t.value === "null") return "null";
    if (t.value === "undefined") return "undefined";
    if (t.value === "Math" && sig[idx + 1]?.value === ".") return "number";

    // Array.from(..., fn)
    if (
      t.value === "Array" &&
      sig[idx + 1]?.value === "." &&
      sig[idx + 2]?.value === "from" &&
      sig[idx + 3]?.value === "("
    ) {
      const pEnd = findMatching(sig, idx + 3, "(", ")");
      return summarizeArrayCallback(sig, idx + 4, pEnd, maxKeys);
    }

    // new ClassName(...).fill(...) / .map(...)
    if (t.value === "new" && sig[idx + 1]?.type === "ident") {
      const cls = sig[idx + 1].value;
      if (cls === "Array" && sig[idx + 2]?.value === "(") {
        const pEnd = findMatching(sig, idx + 2, "(", ")");
        if (sig[pEnd + 1]?.value === "." && sig[pEnd + 2]?.type === "ident") {
          const m = sig[pEnd + 2].value;
          if (m === "map" && sig[pEnd + 3]?.value === "(") {
            const mEnd = findMatching(sig, pEnd + 3, "(", ")");
            return summarizeArrayCallback(sig, pEnd + 4, mEnd, maxKeys);
          }
          if (m === "fill" && sig[pEnd + 3]?.value === "(") {
            const fillArg = sig[pEnd + 4];
            if (fillArg?.type === "number") return "Array<number>";
            if (fillArg?.type === "string") return "Array<string>";
            if (fillArg?.value === "true" || fillArg?.value === "false") return "Array<boolean>";
          }
        }
      }
      return cls;
    }

    if (sig[idx + 1]?.value === "(") return `call:${t.value}()`;
    return t.value;
  }

  // Array literal [...] (termasuk chaining .map / .fill)
  if (t.type === "punct" && t.value === "[") {
    const closeIdx = findMatching(sig, idx, "[", "]");

    if (sig[closeIdx + 1]?.value === "." && sig[closeIdx + 2]?.type === "ident") {
      const method = sig[closeIdx + 2].value;
      if (method === "map" && sig[closeIdx + 3]?.value === "(") {
        const mapEnd = findMatching(sig, closeIdx + 3, "(", ")");
        return summarizeArrayCallback(sig, closeIdx + 4, mapEnd, maxKeys);
      }
      if (method === "fill" && sig[closeIdx + 3]?.value === "(") {
        const fillArg = sig[closeIdx + 4];
        if (fillArg?.type === "number") return "Array<number>";
        if (fillArg?.type === "string") return "Array<string>";
      }
    }

    if (closeIdx === idx + 1) return "Array<empty>";
    const first = sig[idx + 1];
    if (first.type === "punct" && first.value === "{") {
      if (depth >= maxDepth) return "Array<Object>";
      const keys = extractObjectKeysShallow(sig, idx + 1, maxKeys === Infinity ? Infinity : 8);
      return keys.length ? `Array<{ ${keys.join(", ")} }>` : "Array<Object>";
    }
    if (first.type === "ident" && sig[idx + 2]?.value === "(") {
      return `Array<${first.value}()>`;
    }
    if (first.type === "string") return "Array<string>";
    if (first.type === "number") return "Array<number>";
    return "Array";
  }

  // Object literal {...}
  if (t.type === "punct" && t.value === "{") {
    const closeIdx = findMatching(sig, idx, "{", "}");
    if (closeIdx === idx + 1) return "Object {}";
    if (depth >= maxDepth) {
      const keys = extractObjectKeysShallow(sig, idx, maxKeys === Infinity ? Infinity : 8);
      return keys.length ? `{ ${keys.join(", ")} }` : "Object";
    }
    return extractObjectSkeletonInline(sig, idx, depth + 1, maxDepth, maxKeys);
  }

  if (t.type === "punct" && (t.value === "-" || t.value === "+") && sig[idx + 1]?.type === "number") {
    return "number";
  }

  return "expr";
}

function extractObjectKeysShallow(sig, openBraceIdx, limit = 10) {
  const closeIdx = findMatching(sig, openBraceIdx, "{", "}");
  const keys = [];
  let i = openBraceIdx + 1;

  while (i < closeIdx) {
    const t = sig[i];
    if (t.type === "punct" && t.value === ",") {
      i++;
      continue;
    }
    if (t.type === "punct" && t.value === "...") {
      i = findExprEnd(sig, i + 1) + 1;
      continue;
    }
    let keyName = null;
    if (t.type === "ident" || t.type === "string" || t.type === "number") {
      keyName = t.value.replace(/^['"]|['"]$/g, "");
      i++;
    } else if (t.type === "punct" && t.value === "[") {
      const kEnd = findMatching(sig, i, "[", "]");
      keyName = "[computed]";
      i = kEnd + 1;
    } else {
      i++;
      continue;
    }

    if (keys.length < limit) keys.push(keyName);
    else if (keys.length === limit) keys.push("...");

    if (sig[i]?.value === ":") {
      i = findExprEnd(sig, i + 1) + 1;
    } else if (sig[i]?.value === "(") {
      const pEnd = findMatching(sig, i, "(", ")");
      if (sig[pEnd + 1]?.value === "{") {
        i = findMatching(sig, pEnd + 1, "{", "}") + 1;
      } else {
        i = pEnd + 1;
      }
    }
  }
  return keys;
}

function extractObjectSkeletonInline(sig, openBraceIdx, depth, maxDepth, maxKeys = 10) {
  const entries = extractObjectEntries(sig, openBraceIdx, depth, maxDepth, maxKeys);
  if (!entries.length) return "{}";
  const slice = maxKeys === Infinity ? entries : entries.slice(0, maxKeys);
  const shown = slice.map((e) => `${e.key}: ${e.type}`);
  if (maxKeys !== Infinity && entries.length > maxKeys) {
    shown.push(`...(+${entries.length - maxKeys})`);
  }
  return `{ ${shown.join(", ")} }`;
}

function extractObjectEntries(sig, openBraceIdx, depth = 0, maxDepth = 2, maxKeys = 10) {
  const closeIdx = findMatching(sig, openBraceIdx, "{", "}");
  const entries = [];
  let i = openBraceIdx + 1;

  while (i < closeIdx) {
    const t = sig[i];
    if (t.type === "punct" && t.value === ",") {
      i++;
      continue;
    }
    if (t.type === "punct" && t.value === "...") {
      i = findExprEnd(sig, i + 1) + 1;
      continue;
    }

    let keyName = null;
    if (t.type === "ident" || t.type === "string" || t.type === "number") {
      keyName = t.value.replace(/^['"]|['"]$/g, "");
      i++;
    } else if (t.type === "punct" && t.value === "[") {
      const kEnd = findMatching(sig, i, "[", "]");
      keyName = "[computed]";
      i = kEnd + 1;
    } else {
      i++;
      continue;
    }

    if (sig[i]?.value === ":") {
      const valIdx = i + 1;
      const valType = summarizeValue(sig, valIdx, depth, maxDepth, maxKeys);
      entries.push({ key: keyName, type: valType });
      i = findExprEnd(sig, valIdx) + 1;
    } else if (sig[i]?.value === "(") {
      entries.push({ key: keyName, type: "function" });
      const pEnd = findMatching(sig, i, "(", ")");
      if (sig[pEnd + 1]?.value === "{") {
        i = findMatching(sig, pEnd + 1, "{", "}") + 1;
      } else {
        i = pEnd + 1;
      }
    } else {
      entries.push({ key: keyName, type: "var" });
    }
  }
  return entries;
}

function extractFactoryReturnSchema(sig, bOpen, bClose) {
  let depth = 0;
  let fallbackBraceIdx = -1;

  for (let m = bOpen + 1; m < bClose; m++) {
    const v = sig[m].value;
    if (sig[m].type === "punct") {
      if (v === "{") {
        if (depth === 0 && fallbackBraceIdx === -1 && sig[m - 1]?.value === "=") {
          fallbackBraceIdx = m;
        }
        depth++;
      } else if (v === "}") {
        depth = Math.max(0, depth - 1);
      }
      continue;
    }

    if (depth === 0 && v === "return") {
      if (sig[m + 1]?.value === "{") {
        const entries = extractObjectEntries(sig, m + 1, 0, 2, Infinity);
        if (entries.length) return { line: sig[m + 1].line, entries };
      }
      if (
        sig[m + 1]?.value === "Object" &&
        sig[m + 2]?.value === "." &&
        sig[m + 3]?.value === "assign" &&
        sig[m + 4]?.value === "(" &&
        sig[m + 5]?.value === "{"
      ) {
        const entries = extractObjectEntries(sig, m + 5, 0, 2, Infinity);
        if (entries.length) return { line: sig[m + 5].line, entries };
      }
    }
  }

  if (fallbackBraceIdx !== -1) {
    const entries = extractObjectEntries(sig, fallbackBraceIdx, 0, 2, Infinity);
    if (entries.length >= 3) return { line: sig[fallbackBraceIdx].line, entries };
  }
  return null;
}

function detectAssignedFunction(sig, rhsIdx, src) {
  let j = rhsIdx;
  let isAsync = false;
  if (sig[j]?.type === "ident" && sig[j].value === "async") {
    isAsync = true;
    j++;
  }

  if (sig[j]?.type === "ident" && sig[j].value === "function") {
    j++;
    if (sig[j]?.value === "*") j++;
    if (sig[j]?.type === "ident") j++;
    if (sig[j]?.value === "(") {
      const pEnd = findMatching(sig, j, "(", ")");
      if (sig[pEnd + 1]?.value === "{") {
        const bEnd = findMatching(sig, pEnd + 1, "{", "}");
        return {
          isAsync,
          params: formatParams(src, sig[j], sig[pEnd]),
          endIdx: bEnd,
          endLine: sig[bEnd].line,
        };
      }
    }
  }

  if (sig[j]?.value === "(") {
    const pEnd = findMatching(sig, j, "(", ")");
    if (sig[pEnd + 1]?.value === "=>") {
      const bodyStart = pEnd + 2;
      const endIdx =
        sig[bodyStart]?.value === "{"
          ? findMatching(sig, bodyStart, "{", "}")
          : findExprEnd(sig, bodyStart);
      return {
        isAsync,
        params: formatParams(src, sig[j], sig[pEnd]),
        endIdx,
        endLine: sig[endIdx].line,
      };
    }
  }

  if (sig[j]?.type === "ident" && sig[j + 1]?.value === "=>") {
    const bodyStart = j + 2;
    const endIdx =
      sig[bodyStart]?.value === "{"
        ? findMatching(sig, bodyStart, "{", "}")
        : findExprEnd(sig, bodyStart);
    return {
      isAsync,
      params: sig[j].value,
      endIdx,
      endLine: sig[endIdx].line,
    };
  }

  return null;
}

// ---------------------------------------------------------------------------
// 3. Analyzer per File JS
// ---------------------------------------------------------------------------
const STATE_FINGERPRINT_KEYS = new Set([
  "fx", "stage", "cueBanks", "profileBank", "artnet", "trusses", "ptLimit",
]);

function analyzeFile(filePath) {
  const src = fs.readFileSync(filePath, "utf8");
  const { tokens, totalLines } = tokenize(src);
  const { sig, regions, guards } = buildSigStream(tokens);

  const functions = [];
  const globals = [];
  const storageKeys = [];
  const factorySchemas = {};
  let stateSchema = null;

  const isStateFile = /^01[a-z]?-/i.test(path.basename(filePath));
  let bDepth = 0, pDepth = 0, kDepth = 0;

  for (let i = 0; i < sig.length; i++) {
    const t = sig[i];

    // Cek window.foo = ... (mendukung modul plugin IIFE)
    if (
      bDepth <= 2 && pDepth === 0 && kDepth === 0 &&
      t.type === "ident" && t.value === "window" &&
      sig[i + 1]?.value === "." &&
      sig[i + 2]?.type === "ident" &&
      sig[i + 3]?.value === "="
    ) {
      const name = `window.${sig[i + 2].value}`;
      const fnInfo = detectAssignedFunction(sig, i + 4, src);
      if (fnInfo) {
        functions.push({
          name,
          isAsync: fnInfo.isAsync,
          params: fnInfo.params,
          startLine: t.line,
          endLine: fnInfo.endLine,
          doc: t.doc,
        });
      }
    }

    if (bDepth === 0 && pDepth === 0 && kDepth === 0) {
      // A. Top-level [async] function nama(...) { ... }
      const isAsyncFn =
        t.type === "ident" && t.value === "async" &&
        sig[i + 1]?.type === "ident" && sig[i + 1].value === "function";
      const isPlainFn = t.type === "ident" && t.value === "function";

      if (isAsyncFn || isPlainFn) {
        let j = isAsyncFn ? i + 2 : i + 1;
        if (sig[j]?.value === "*") j++;
        if (sig[j]?.type === "ident" && sig[j + 1]?.value === "(") {
          const name = sig[j].value;
          const pOpen = j + 1;
          const pClose = findMatching(sig, pOpen, "(", ")");
          if (sig[pClose + 1]?.value === "{") {
            const bOpen = pClose + 1;
            const bClose = findMatching(sig, bOpen, "{", "}");
            functions.push({
              name,
              isAsync: isAsyncFn,
              params: formatParams(src, sig[pOpen], sig[pClose]),
              startLine: t.line,
              endLine: sig[bClose].line,
              doc: t.doc,
            });

            if (isStateFile && /^(makeDefault|createDefault)/.test(name)) {
              const fSchema = extractFactoryReturnSchema(sig, bOpen, bClose);
              if (fSchema) {
                factorySchemas[name] = {
                  source: `${path.basename(filePath)}:${name}() [L${fSchema.line}]`,
                  entries: fSchema.entries,
                };
              }
            }

            if (!stateSchema && isStateFile) {
              for (let m = bOpen + 1; m < bClose; m++) {
                if (sig[m].value === "return" && sig[m + 1]?.value === "{") {
                  const entries = extractObjectEntries(sig, m + 1, 0, 3, Infinity);
                  const hits = entries.filter((e) => STATE_FINGERPRINT_KEYS.has(e.key)).length;
                  if (hits >= 3) {
                    stateSchema = {
                      source: `${path.basename(filePath)}:${name}() [L${sig[m + 1].line}]`,
                      entries,
                    };
                    break;
                  }
                }
              }
            }

            i = bClose;
            continue;
          }
        }
      }

      // B. Top-level const / let / var
      if (t.type === "ident" && (t.value === "const" || t.value === "let" || t.value === "var")) {
        const kind = t.value;
        let j = i + 1;
        while (j < sig.length) {
          if (sig[j]?.type !== "ident") break;
          const varName = sig[j].value;
          const varLine = sig[j].line;
          const varDoc = j === i + 1 ? t.doc : sig[j].doc;
          j++;

          if (sig[j]?.value === "=") {
            const rhsIdx = j + 1;
            const fnInfo = detectAssignedFunction(sig, rhsIdx, src);
            if (fnInfo) {
              functions.push({
                name: varName,
                isAsync: fnInfo.isAsync,
                params: fnInfo.params,
                startLine: varLine,
                endLine: fnInfo.endLine,
                doc: varDoc,
              });
              j = fnInfo.endIdx + 1;
            } else {
              // Deteksi konstanta localStorage key
              if (/(KEY|STORAGE)$/.test(varName) && sig[rhsIdx]?.type === "string") {
                storageKeys.push({
                  constName: varName,
                  keyVal: sig[rhsIdx].value.replace(/^['"]|['"]$/g, ""),
                  file: path.basename(filePath),
                  line: varLine,
                });
              }

              // Cek deklarasi objek `state` utama (ekstrak penuh tanpa dipotong)
              const isMainStateDecl =
                !stateSchema &&
                isStateFile &&
                sig[rhsIdx]?.value === "{" &&
                (varName === "state" || /default.?state/i.test(varName));

              if (isMainStateDecl) {
                const entries = extractObjectEntries(sig, rhsIdx, 0, 3, Infinity);
                const hits = entries.filter((e) => STATE_FINGERPRINT_KEYS.has(e.key)).length;
                if (hits >= 3) {
                  stateSchema = {
                    source: `${path.basename(filePath)}:${varName} [L${varLine}]`,
                    entries,
                  };
                  globals.push({ kind, name: varName, type: "lihat Bagian 1", line: varLine });
                  j = findExprEnd(sig, rhsIdx) + 1;
                  if (sig[j]?.value === ",") { j++; continue; }
                  if (sig[j]?.value === ";") { j++; }
                  break;
                }
              }

              const valType = summarizeValue(sig, rhsIdx, 0, 1, 10);
              globals.push({ kind, name: varName, type: valType, line: varLine });
              j = findExprEnd(sig, rhsIdx) + 1;
            }
          } else {
            globals.push({ kind, name: varName, type: "uninit", line: varLine });
          }

          if (sig[j]?.value === ",") {
            j++;
            continue;
          }
          if (sig[j]?.value === ";") {
            j++;
          }
          break;
        }
        i = j - 1;
        continue;
      }
    }

    if (t.type === "punct") {
      if (t.value === "{") bDepth++;
      else if (t.value === "}") bDepth = Math.max(0, bDepth - 1);
      else if (t.value === "(") pDepth++;
      else if (t.value === ")") pDepth = Math.max(0, pDepth - 1);
      else if (t.value === "[") kDepth++;
      else if (t.value === "]") kDepth = Math.max(0, kDepth - 1);
    }
  }

  return {
    relPath: path.relative(ROOT_DIR, filePath).replace(/\\/g, "/"),
    fileName: path.basename(filePath),
    totalLines,
    globals,
    functions,
    regions,
    guards,
    storageKeys,
    stateSchema,
    factorySchemas,
  };
}

// ---------------------------------------------------------------------------
// 4. Scanner Tambahan: DOM HTML, Android Java Plugin, & Firmware ESP32
// ---------------------------------------------------------------------------
function scanHtmlDom() {
  if (!fs.existsSync(HTML_FILE)) return null;
  const raw = fs.readFileSync(HTML_FILE, "utf8");
  const lines = raw.split(/\r?\n/);

  const sections = [];
  const allIds = [];
  let currentSec = { id: "header-viewport", startLine: 1, endLine: lines.length, ids: [] };
  sections.push(currentSec);

  const idRegex = /\bid\s*=\s*["']([^"']+)["']/g;
  const secStartRegex = /\bid\s*=\s*["'](panel-[a-z0-9_-]+|[a-z0-9_-]*Modal|encyOverlay|stage3DOverlayHost|toastHost)["']/i;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = i + 1;

    const secM = ln.match(secStartRegex);
    if (secM) {
      currentSec.endLine = lineNo - 1;
      currentSec = { id: secM[1], startLine: lineNo, endLine: lines.length, ids: [] };
      sections.push(currentSec);
    }

    let m;
    idRegex.lastIndex = 0;
    while ((m = idRegex.exec(ln)) !== null) {
      allIds.push({ id: m[1], line: lineNo, section: currentSec.id });
      currentSec.ids.push(m[1]);
    }
  }

  return { totalLines: lines.length, totalIds: allIds.length, sections, allIds, lines };
}

function scanJavaPlugin() {
  if (!fs.existsSync(JAVA_PLUGIN_FILE)) return null;
  const src = fs.readFileSync(JAVA_PLUGIN_FILE, "utf8");
  const lines = src.split(/\r?\n/);
  const methods = [];

  for (let i = 0; i < lines.length; i++) {
    if (/@PluginMethod\b/.test(lines[i])) {
      for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
        const m = lines[j].match(/\bpublic\s+void\s+([A-Za-z0-9_]+)\s*\(/);
        if (m) {
          methods.push({ name: m[1], line: j + 1 });
          break;
        }
      }
    }
  }
  return {
    relPath: path.relative(ROOT_DIR, JAVA_PLUGIN_FILE).replace(/\\/g, "/"),
    totalLines: lines.length,
    methods,
  };
}

function scanEsp32Firmware() {
  if (!fs.existsSync(ESP32_INO_FILE)) return null;
  const src = fs.readFileSync(ESP32_INO_FILE, "utf8");
  const lines = src.split(/\r?\n/);
  const headers = new Set();
  const hdrRegex = /"(Art-Net|Z3D[A-Z0-9!_]{3,8})"/g;
  let m;
  while ((m = hdrRegex.exec(src)) !== null) headers.add(m[1]);

  return {
    relPath: path.relative(ROOT_DIR, ESP32_INO_FILE).replace(/\\/g, "/"),
    totalLines: lines.length,
    headers: Array.from(headers),
  };
}

// ---------------------------------------------------------------------------
// 5. Penemuan File & Formatter Markdown Kontrak
// ---------------------------------------------------------------------------
function collectTargetFiles() {
  if (!fs.existsSync(JS_DIR)) {
    console.error(`[ERROR] Direktori tidak ditemukan: ${JS_DIR}`);
    process.exit(1);
  }
  const coreFiles = fs
    .readdirSync(JS_DIR)
    .filter((f) => f.endsWith(".js"))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => path.join(JS_DIR, f));

  for (const extra of EXTRA_FILES) {
    if (fs.existsSync(extra)) coreFiles.push(extra);
  }
  return coreFiles;
}

function buildContractsMarkdown(results, domInfo, javaInfo, espInfo, opts = {}) {
  const full = Boolean(opts.full);
  const listOnly = Boolean(opts.listOnly);
  const totalSrcLines = results.reduce((s, r) => s + r.totalLines, 0);
  const totalFns = results.reduce((s, r) => s + r.functions.length, 0);
  const stateMod = results.find((r) => r.stateSchema);
  const stateSchema = stateMod?.stateSchema;
  const factorySchemas = Object.assign({}, ...results.map((r) => r.factorySchemas || {}));
  const allGuards = results.flatMap((r) =>
    r.guards.map((g) => ({ file: r.fileName, line: g.line, text: g.text }))
  );
  const allStorageKeys = results.flatMap((r) => r.storageKeys);

  const out = [];
  if (!listOnly) {
    out.push(
      full
        ? "# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (FULL ARCHIVE)"
        : "# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (CORE LIGHTWEIGHT INDEX)"
    );
    out.push("");
    out.push(
      `> **Generated:** ${new Date().toISOString()} | **Scanned:** ${results.length} file JS (${totalSrcLines.toLocaleString("en-US")} baris, ${totalFns} fungsi)` +
        (domInfo ? ` + \`index.html\` (${domInfo.totalLines} baris, ${domInfo.totalIds} ID)` : "")
    );
    out.push(
      "> **Aturan AI:** File ini memuat kontrak inti (Bagian 0–2 + Indeks Modul). Tarik detail fungsi/DOM/pemanggil on-demand lewat `node scripts/gen-contracts.js` (`--list`, `--find`, `--fn`, `--dom`, `--callers`) atau `graphify` (`query`, `explain`, `path`, `outline`, `callers`)."
    );
    out.push("");

    // Bagian 0: Guard Hardware/Logika (jika ada // GUARD: di kode)
    if (allGuards.length) {
      out.push("## 0. Hardware & Safety Guards (`// GUARD:`)");
      out.push("");
      for (const g of allGuards) {
        out.push(`- \`${g.file}:L${g.line}\` — ${g.text}`);
      }
      out.push("");
    }

    // Bagian 1: Skema State Utama (tanpa pemotongan properti)
    out.push("## 1. Skema Objek `state` Utama");
    out.push("");
    if (stateSchema) {
      out.push(`Sumber terdeteksi: \`${stateSchema.source}\``);
      out.push("");
      out.push("```text");
      for (const e of stateSchema.entries) {
        out.push(`state.${e.key}: ${e.type}`);
      }
      out.push("```");

      const priorityFactories = [
        "makeDefaultFixture",
        "makeDefaultStage",
        "makeDefaultChase",
        "makeDefaultPalettes",
        "makeDefaultAiTuning",
        "makeDefaultMibCfg",
      ];
      const extraReferenced = [];
      const stateText = stateSchema.entries.map((e) => e.type).join(" ");
      for (const fname of Object.keys(factorySchemas)) {
        if (!priorityFactories.includes(fname) && stateText.includes(fname)) {
          extraReferenced.push(fname);
        }
      }
      const orderedFactories = [...priorityFactories, ...extraReferenced].filter((n) => factorySchemas[n]);

      if (orderedFactories.length) {
        out.push("");
        out.push(`### Sub-Skema Factory (\`${stateMod ? stateMod.fileName : "01-state.js"}\`)`);
        out.push("");
        out.push("```text");
        for (const fname of orderedFactories) {
          const fsObj = factorySchemas[fname];
          const fields = fsObj.entries.map((e) => `${e.key}: ${e.type}`).join(", ");
          out.push(`${fname}() -> { ${fields} }`);
        }
        out.push("```");
      }
    } else {
      out.push("_Skema objek `state` literal tidak terdeteksi otomatis di modul `01*`._");
    }
    out.push("");

    // Bagian 2: Ringkasan Infrastruktur (DOM Panels, Android Native, ESP32, localStorage)
    out.push("## 2. Kontrak DOM, Native Android, ESP32 & Storage");
    out.push("");
    if (allStorageKeys.length) {
      const keyList = allStorageKeys.map((k) => `\`${k.constName}="${k.keyVal}"\``).join(", ");
      out.push(`- **localStorage Keys (${allStorageKeys.length}):** ${keyList}`);
    }
    if (javaInfo) {
      const mList = javaInfo.methods.map((m) => `\`${m.name}\``).join(", ");
      out.push(`- **Android Native \`window.Capacitor.Plugins.ArtNet\` (\`${javaInfo.relPath}\`, ${javaInfo.methods.length} methods):** ${mList}`);
    }
    if (espInfo) {
      const hList = espInfo.headers.map((h) => `\`${h}\``).join(", ");
      out.push(`- **ESP32 UDP 6454 (\`${espInfo.relPath}\`, ${espInfo.totalLines} baris):** Headers ${hList || "(lihat .ino)"}`);
    }
    if (domInfo) {
      out.push(`- **Peta Seksi \`www/index.html\` (${domInfo.totalLines} baris, ${domInfo.totalIds} ID — gunakan \`--dom <nama>\` untuk cek ID detail):**`);
      for (const sec of domInfo.sections) {
        out.push(`  - \`#${sec.id}\` \`[L${sec.startLine}-L${sec.endLine}]\` (${sec.ids.length} ID)`);
      }
    }
    out.push("");
  }

  // Bagian 3: Indeks Modul JS Ringkas (default) atau Katalog Lengkap (--full / --list)
  if (!full) {
    out.push("## 3. Indeks Modul JS (Ringkas — Detail Fungsi On-Demand)");
    out.push("");
    out.push("| File | Baris | Fungsi | Regions (`@region`) |");
    out.push("|---|---:|---:|---|");
    for (const r of results) {
      const regStr = r.regions.length
        ? r.regions.map((rg) => `\`${rg.name}\``).join(", ")
        : "—";
      out.push(`| \`${r.relPath}\` | ${r.totalLines} | ${r.functions.length} | ${regStr} |`);
    }
    out.push("");
  } else {
    out.push("## 3. Kontrak Global & Fungsi Publik per Modul JS");
    out.push("");

    for (const r of results) {
      out.push(`### \`${r.relPath}\` (${r.totalLines} baris)`);

      if (r.regions.length) {
        const regStr = r.regions.map((rg) => `\`${rg.name}\` (L${rg.line})`).join(" · ");
        out.push(`- **Regions:** ${regStr}`);
      }

      if (r.globals.length) {
        const globStr = r.globals.map((g) => `\`${g.name}\` (${g.type})`).join(", ");
        out.push(`- **Globals (${r.globals.length}):** ${globStr}`);
      }

      if (r.functions.length) {
        out.push(`- **Functions (${r.functions.length}):**`);
        for (const fn of r.functions) {
          const asyncPrefix = fn.isAsync ? "async " : "";
          const docPart = fn.doc ? ` — ${fn.doc}` : "";
          out.push(`  - \`${asyncPrefix}${fn.name}(${fn.params})\` \`[L${fn.startLine}-L${fn.endLine}]\`${docPart}`);
        }
      }
      out.push("");
    }
  }

  return out.join("\n");
}

// ---------------------------------------------------------------------------
// 6. CLI Commands: --fn, --dom, --list, --find, --callers, --full, default build
// ---------------------------------------------------------------------------
function printFindMatches(results, query) {
  const qLower = query.toLowerCase();
  const exact = [];
  const partial = [];

  for (const r of results) {
    for (const fn of r.functions) {
      const nameLower = fn.name.toLowerCase();
      const docLower = (fn.doc || "").toLowerCase();
      if (nameLower === qLower) {
        const asyncPrefix = fn.isAsync ? "async " : "";
        const docPart = fn.doc ? ` — ${fn.doc}` : "";
        exact.push(`${r.relPath}:L${fn.startLine}-L${fn.endLine} — ${asyncPrefix}${fn.name}(${fn.params})${docPart}`);
      } else if (nameLower.includes(qLower) || docLower.includes(qLower)) {
        const asyncPrefix = fn.isAsync ? "async " : "";
        const docPart = fn.doc ? ` — ${fn.doc}` : "";
        partial.push(`${r.relPath}:L${fn.startLine}-L${fn.endLine} — ${asyncPrefix}${fn.name}(${fn.params})${docPart}`);
      }
    }
    for (const g of r.globals) {
      const nameLower = g.name.toLowerCase();
      const typeLower = (g.type || "").toLowerCase();
      if (nameLower === qLower) {
        exact.push(`${r.relPath}:L${g.line} — [global] ${g.kind} ${g.name} (${g.type})`);
      } else if (nameLower.includes(qLower) || typeLower.includes(qLower)) {
        partial.push(`${r.relPath}:L${g.line} — [global] ${g.kind} ${g.name} (${g.type})`);
      }
    }
  }

  const all = [...exact, ...partial];
  if (!all.length) {
    console.error(`Simbol/dokumen cocok untuk "${query}" tidak ditemukan.`);
    process.exit(1);
  }

  const MAX_RESULTS = 60;
  for (const line of all.slice(0, MAX_RESULTS)) {
    console.log(line);
  }
  if (all.length > MAX_RESULTS) {
    console.log(`... (+${all.length - MAX_RESULTS} hasil lainnya tidak ditampilkan; persempit kata kunci)`);
  }
}

function printCallers(files, symbol) {
  const hits = [];
  const fileSet = new Set();

  for (const filePath of files) {
    const src = fs.readFileSync(filePath, "utf8");
    if (!src.includes(symbol)) continue;
    const relPath = path.relative(ROOT_DIR, filePath).replace(/\\/g, "/");
    const rawLines = src.split(/\r?\n/);
    const { tokens } = tokenize(src);
    const { sig } = buildSigStream(tokens);
    const seenLines = new Set();

    for (let i = 0; i < sig.length - 1; i++) {
      const t = sig[i];
      if (t.type !== "ident" || t.value !== symbol) continue;
      if (sig[i + 1].type !== "punct" || sig[i + 1].value !== "(") continue;

      // Abaikan definisi `function simbol(` / `function* simbol(`
      const prev = sig[i - 1];
      const prev2 = sig[i - 2];
      if (prev?.type === "ident" && prev.value === "function") continue;
      if (prev?.value === "*" && prev2?.type === "ident" && prev2.value === "function") continue;

      if (seenLines.has(t.line)) continue;
      const lineText = (rawLines[t.line - 1] || "").trim();
      if (!lineText || /^(?:\/\/|\/\*|\*)/.test(lineText)) continue;

      seenLines.add(t.line);
      fileSet.add(relPath);
      hits.push(`${relPath}:${t.line}: ${lineText}`);
    }
  }

  if (!hits.length) {
    console.log(`Tidak ditemukan pemanggilan "${symbol}(" di ${files.length} file JS.`);
    return;
  }

  for (const h of hits) {
    console.log(h);
  }
  console.log(`\nTotal: ${hits.length} pemanggilan di ${fileSet.size} file untuk "${symbol}(".`);
}

function printFunctionSnippet(results, query) {
  const qLower = query.toLowerCase();
  const exact = [];
  const partial = [];

  for (const r of results) {
    for (const fn of r.functions) {
      if (fn.name.toLowerCase() === qLower) exact.push({ file: r, fn });
      else if (fn.name.toLowerCase().includes(qLower)) partial.push({ file: r, fn });
    }
  }

  const matches = exact.length ? exact : partial;
  if (!matches.length) {
    console.error(`Fungsi "${query}" tidak ditemukan.`);
    process.exit(1);
  }

  if (!exact.length && matches.length > 5) {
    console.log(`Ditemukan ${matches.length} kecocokan parsial untuk "${query}":`);
    for (const m of matches) {
      console.log(`- ${m.fn.name}(${m.fn.params})  ->  ${m.file.relPath} [L${m.fn.startLine}-L${m.fn.endLine}]`);
    }
    return;
  }

  for (const m of matches) {
    const absPath = path.join(ROOT_DIR, m.file.relPath);
    const lines = fs.readFileSync(absPath, "utf8").split(/\r?\n/);
    const startIdx = Math.max(0, m.fn.startLine - 4); // ikutkan komentar GUARD/doc di atas fungsi
    const slice = lines.slice(startIdx, m.fn.endLine);
    console.log(`// === ${m.file.relPath} [L${startIdx + 1}-L${m.fn.endLine}] ===`);
    console.log(slice.join("\n"));
    console.log("");
  }
}

function printDomSection(domInfo, query) {
  if (!domInfo) {
    console.error("www/index.html tidak ditemukan.");
    process.exit(1);
  }
  const q = query.replace(/^#/, "").toLowerCase();
  const secMatches = domInfo.sections.filter((s) => s.id.toLowerCase().includes(q));

  if (secMatches.length) {
    for (const sec of secMatches) {
      console.log(`=== #${sec.id} [www/index.html L${sec.startLine}-L${sec.endLine}] (${sec.ids.length} ID) ===`);
      console.log(sec.ids.map((id) => `#${id}`).join(", "));
      console.log("");
    }
    return;
  }

  const idMatches = domInfo.allIds.filter((item) => item.id.toLowerCase().includes(q));
  if (!idMatches.length) {
    console.error(`ID/seksi DOM "${query}" tidak ditemukan di www/index.html.`);
    process.exit(1);
  }
  console.log(`Ditemukan ${idMatches.length} ID cocok untuk "${query}":`);
  for (const item of idMatches.slice(0, 60)) {
    console.log(`- #${item.id}  (seksi #${item.section}, L${item.line})`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const domInfo = scanHtmlDom();

  const domIdx = args.indexOf("--dom");
  if (domIdx !== -1 && args[domIdx + 1]) {
    printDomSection(domInfo, args[domIdx + 1]);
    return;
  }

  const files = collectTargetFiles();

  const callersIdx = args.indexOf("--callers");
  if (callersIdx !== -1 && args[callersIdx + 1]) {
    printCallers(files, args[callersIdx + 1]);
    return;
  }

  const results = files.map(analyzeFile);

  const findIdx = args.indexOf("--find");
  if (findIdx !== -1 && args[findIdx + 1]) {
    printFindMatches(results, args[findIdx + 1]);
    return;
  }

  const fnIdx = args.indexOf("--fn");
  if (fnIdx !== -1 && args[fnIdx + 1]) {
    printFunctionSnippet(results, args[fnIdx + 1]);
    return;
  }

  const listIdx = args.indexOf("--list");
  if (listIdx !== -1 && args[listIdx + 1]) {
    const filter = args[listIdx + 1].toLowerCase();
    const filtered = results.filter((r) => r.relPath.toLowerCase().includes(filter));
    console.log(buildContractsMarkdown(filtered, null, null, null, { full: true, listOnly: true }));
    return;
  }

  const javaInfo = scanJavaPlugin();
  const espInfo = scanEsp32Firmware();
  const isFull = args.includes("--full");

  const outIdx = args.indexOf("--out");
  const outPath =
    outIdx !== -1 && args[outIdx + 1]
      ? path.resolve(process.cwd(), args[outIdx + 1])
      : DEFAULT_OUT;

  const md = buildContractsMarkdown(results, domInfo, javaInfo, espInfo, { full: isFull });
  fs.writeFileSync(outPath, md, "utf8");

  const outLines = md.split("\n").length;
  const totalSrcLines = results.reduce((s, r) => s + r.totalLines, 0);
  const totalFns = results.reduce((s, r) => s + r.functions.length, 0);
  const ratio = ((1 - outLines / Math.max(1, totalSrcLines)) * 100).toFixed(1);

  console.log(`[OK] Kontrak${isFull ? " lengkap (--full)" : " inti"} dibuat: ${path.relative(ROOT_DIR, outPath)}`);
  console.log(`     Sumber : ${results.length} file JS (${totalSrcLines} baris, ${totalFns} fungsi)` + (domInfo ? ` + index.html (${domInfo.totalIds} ID)` : ""));
  console.log(`     Output : ${outLines} baris (hemat ~${ratio}% volume teks dibanding baca semua JS)`);
}

main();
