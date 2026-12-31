// Independent verifier for Derived claims in L3 bundles. Node 18+, no dependencies.
// Never trusts claims.mjs output or health.json: checks formula structure, raw inputs/ grounding,
// and exact half-ULP arithmetic directly from the bundle's inputs/ files.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

const SUP_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUP_ALL_RE = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g;
const MULTI_SUP_AFTER_LETTER_RE = /(?<=\p{L})([⁰¹²³⁴⁵⁶⁷⁸⁹]{2,})/gu;
const MINUS_RE = /[\u2212\u2012\u2013\u2014\u2011\uFF0D]/g;

// Allowed pure unit-conversion / percentage / complement / small-count constants in formulas
// when a literal constant is not itself present in inputs/.
const STANDARD_FORMULA_CONSTANTS = new Set([
  0.0001, 0.001, 0.01, 0.1, 0.5,
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12,
  24, 60, 100, 365, 1000, 1024, 3600,
  1e4, 1e6, 1e9,
]);

// Replace unquoted CSV delimiter commas with spaces while preserving commas inside "..." fields.
export function stripCsvDelimiters(csv) {
  let out = "", inQuotes = false;
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (ch === '"') {
      if (inQuotes && csv[i + 1] === '"') { out += '""'; i++; continue; }
      inQuotes = !inQuotes;
      out += " ";
    } else if (ch === "," && !inQuotes) {
      out += " ";
    } else {
      out += ch;
    }
  }
  return out;
}

// Normalize Unicode superscript digits without fusing multi-affiliation superscripts (e.g. Vega¹⁴ -> Vega 1 4).
export function normalizeSuperscripts(text) {
  return String(text)
    .replace(MULTI_SUP_AFTER_LETTER_RE, (_, run) => " " + [...run].map((c) => String(SUP_DIGITS.indexOf(c))).join(" "))
    .replace(SUP_ALL_RE, (m) => " " + m.normalize("NFKD").replace(MINUS_RE, "-"));
}

export function cleanInputFileText(raw, filePath = "") {
  let s = String(raw);
  if (/\.svg$/i.test(filePath)) {
    s = s.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ");
  } else {
    if (/\.csv$/i.test(filePath)) s = stripCsvDelimiters(s);
    s = s.replace(/<!--[\s\S]*?-->/g, " ").replace(/<\/?[A-Za-z][^>]*>/g, " ");
  }
  return normalizeSuperscripts(s);
}

function normalizeNumericSurface(raw) {
  return String(raw)
    .normalize("NFC")
    .replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .replace(/\uFF05/g, "%")
    .replace(/\uFF0E/g, ".")
    .replace(/\uFF0C/g, ",")
    .replace(/(\d)[\u2009\u202f](?=\d{3}\b)/g, "$1")
    .replace(MINUS_RE, "-");
}

function canonicalSigned(signChar, bodyStr) {
  const cleanBody = bodyStr.replace(/,/g, "");
  const val = Number((signChar === "-" ? "-" : "") + cleanBody);
  if (!Number.isFinite(val)) return null;
  const isNeg = val < 0;
  const unsigned = cleanBody.replace(/^0+(?=\d)/, "");
  return {
    value: val,
    canonical: val === 0 ? unsigned : (isNeg ? "-" : "") + unsigned,
    unsigned,
  };
}

// Extract signed literal numeric tokens from normalized input or quote text.
export function signedNumberTokens(text) {
  const s = normalizeNumericSurface(text);
  const out = [];
  const re = /(?<![A-Za-z\d.#)\]])([+-]?)([1-9]\d{0,2}(?:,\d{3})+(?!\d)|\d+)(?:\.(\d+))?(?:([eE][+-]?\d+))?/g;
  for (const m of s.matchAll(re)) {
    const sign = m[1] || "";
    const body = m[2] + (m[3] !== undefined ? `.${m[3]}` : "") + (m[4] || "");
    const c = canonicalSigned(sign, body);
    if (c) out.push(c);
  }
  return out;
}

// Parse a claim.value field strictly as a single signed numeric scalar.
export function parseSingleSignedNumber(raw) {
  if (raw == null || typeof raw === "boolean") return null;
  const s = normalizeNumericSurface(String(raw)).trim();
  const m = s.match(/^([+-]?)([1-9]\d{0,2}(?:,\d{3})+(?!\d)|\d+)(?:\.(\d+))?(?:([eE]([+-]?\d+)))?\s*%?$/);
  if (!m) return null;
  const sign = m[1] || "";
  const frac = m[3] || "";
  const expPart = m[4] || "";
  const expVal = m[5] !== undefined ? Number(m[5]) : 0;
  const c = canonicalSigned(sign, m[2] + (m[3] !== undefined ? `.${frac}` : "") + expPart);
  if (!c) return null;
  const decimals = Math.max(0, frac.length - expVal);
  return { ...c, decimals };
}

function normalizeQuoteSurface(s, isCsv = false) {
  let t = isCsv ? stripCsvDelimiters(String(s)) : String(s);
  t = normalizeSuperscripts(t);
  return normalizeNumericSurface(t)
    .replace(/\\([%&_#$])/g, "$1")
    .replace(/[\u00a0\u2009\u202f\u2007]/g, " ")
    .replace(/≤/g, "<=").replace(/≥/g, ">=")
    .replace(/[*_`]/g, "")
    .replace(/\|/g, " ")
    .replace(/^\s*[-+>#]+\s+/gm, " ")
    .replace(/\$([^$]*)\$/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function quoteExistsInSource(quoteStr, sourceStr, isCsv = false) {
  const parts = String(quoteStr).split(/\.\.\.|…/).map((p) => normalizeQuoteSurface(p, isCsv)).filter(Boolean);
  if (!parts.length) return false;
  const variants = [
    normalizeQuoteSurface(sourceStr, isCsv),
    normalizeQuoteSurface(String(sourceStr).replace(/(\p{L})-[ \t]*\r?\n\s*(?=\p{L})/gu, "$1"), isCsv),
  ];
  return variants.some((hay) => {
    for (let start = hay.indexOf(parts[0]); start >= 0; start = hay.indexOf(parts[0], start + 1)) {
      let at = start + parts[0].length, ok = true;
      for (const p of parts.slice(1)) {
        const idx = hay.indexOf(p, at);
        if (idx < 0 || idx - start > 3000) { ok = false; break; }
        at = idx + p.length;
      }
      if (ok) return true;
    }
    return false;
  });
}

// ---- Zero-eval recursive-descent arithmetic parser ----
export function parseFormulaAst(formula, fromIds) {
  if (typeof formula !== "string" || !formula.trim()) return { error: "empty formula" };
  if (!Array.isArray(fromIds) || fromIds.length === 0) return { error: "derived.from must be a non-empty array" };
  const uniqueIds = [];
  const seen = new Set();
  for (const id of fromIds) {
    if (typeof id !== "string" || !/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(id)) return { error: `invalid claim id in derived.from: ${String(id)}` };
    if (!seen.has(id)) { seen.add(id); uniqueIds.push(id); }
  }

  // Bind declared claim IDs longest-first on identifier boundaries so hyphenated IDs (e.g. F-B-modern)
  // and prefix IDs (C1 vs C10) never collide.
  const slotToId = [];
  const refCounts = new Map(uniqueIds.map((id) => [id, 0]));
  let bound = formula;
  for (const id of [...uniqueIds].sort((a, b) => b.length - a.length)) {
    const slot = slotToId.length;
    slotToId.push(id);
    const esc = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![A-Za-z0-9_])${esc}(?![A-Za-z0-9_])`, "g");
    bound = bound.replace(re, () => {
      refCounts.set(id, refCounts.get(id) + 1);
      return ` __VAR${slot}__ `;
    });
  }
  const unreferenced = uniqueIds.filter((id) => refCounts.get(id) === 0);
  if (unreferenced.length) return { error: `formula does not reference derived.from id(s): ${unreferenced.join(", ")}` };

  // Tokenize bound arithmetic string.
  const tokens = [];
  const literals = [];
  let i = 0;
  while (i < bound.length) {
    const ch = bound[i];
    if (/\s/.test(ch)) { i++; continue; }
    if ("+-*/()".includes(ch)) { tokens.push({ type: "op", value: ch }); i++; continue; }
    const vm = bound.slice(i).match(/^__VAR(\d+)__/);
    if (vm) {
      tokens.push({ type: "var", id: slotToId[Number(vm[1])] });
      i += vm[0].length;
      continue;
    }
    const nm = bound.slice(i).match(/^(?:\d+(?:\.\d+)?)(?:[eE][+-]?\d+)?/);
    if (nm) {
      const val = Number(nm[0]);
      if (!Number.isFinite(val)) return { error: `non-finite numeric literal: ${nm[0]}` };
      tokens.push({ type: "num", value: val, raw: nm[0] });
      literals.push({ value: val, raw: nm[0] });
      i += nm[0].length;
      continue;
    }
    return { error: `disallowed token in formula near "${bound.slice(i, i + 20)}"` };
  }
  if (!tokens.length) return { error: "formula has no tokens" };

  let pos = 0;
  const peek = () => tokens[pos] || null;
  const eat = () => tokens[pos++];

  function parseExpr() {
    let node = parseTerm();
    if (!node) return null;
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = eat().value;
      const right = parseTerm();
      if (!right) return null;
      node = { kind: "bin", op, left: node, right };
    }
    return node;
  }
  function parseTerm() {
    let node = parseUnary();
    if (!node) return null;
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = eat().value;
      const right = parseUnary();
      if (!right) return null;
      node = { kind: "bin", op, left: node, right };
    }
    return node;
  }
  function parseUnary() {
    if (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = eat().value;
      const arg = parseUnary();
      return arg ? { kind: "un", op, arg } : null;
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const t = peek();
    if (!t) return null;
    if (t.type === "num") { eat(); return { kind: "num", value: t.value }; }
    if (t.type === "var") { eat(); return { kind: "var", id: t.id }; }
    if (t.type === "op" && t.value === "(") {
      eat();
      const inner = parseExpr();
      if (!inner || peek()?.type !== "op" || peek().value !== ")") return null;
      eat();
      return inner;
    }
    return null;
  }

  const ast = parseExpr();
  if (!ast || pos !== tokens.length) return { error: "malformed arithmetic expression" };
  return { ast, uniqueIds, literals };
}

export function evalAst(node, env) {
  if (node.kind === "num") return node.value;
  if (node.kind === "var") return Object.hasOwn(env, node.id) ? env[node.id] : NaN;
  if (node.kind === "un") {
    const v = evalAst(node.arg, env);
    return node.op === "-" ? -v : +v;
  }
  if (node.kind === "bin") {
    const l = evalAst(node.left, env), r = evalAst(node.right, env);
    if (!Number.isFinite(l) || !Number.isFinite(r)) return NaN;
    if (node.op === "+") return l + r;
    if (node.op === "-") return l - r;
    if (node.op === "*") return l * r;
    if (node.op === "/") return r === 0 ? NaN : l / r;
  }
  return NaN;
}

// Reject algebraic dummy-variable constant smuggling such as "99.9 + 0 * C1" or "C1 - C1 + 99.9".
function dependsOnAllVariables(ast, ids) {
  const probes = [
    (idx) => 1.137 + idx * 1.156 + (idx % 2) * 0.313,
    (idx) => 7.319 - idx * 0.871 + (idx % 3) * 0.419,
  ];
  return ids.every((targetId) =>
    probes.some((probeFn) => {
      const baseEnv = {};
      ids.forEach((id, idx) => { baseEnv[id] = probeFn(idx + 1); });
      const y0 = evalAst(ast, baseEnv);
      const y1 = evalAst(ast, { ...baseEnv, [targetId]: baseEnv[targetId] + 1.731 });
      return Number.isFinite(y0) && Number.isFinite(y1) && Math.abs(y1 - y0) > 1e-10;
    })
  );
}

// Resolve a candidate source file strictly inside inputsDir (blocking ../ and symlink escapes).
function resolveInsideInputs(inputsDir, relFile) {
  if (!relFile || typeof relFile !== "string") return null;
  let rootReal;
  try { rootReal = realpathSync(inputsDir); } catch { return null; }
  const cleaned = relFile.replace(/^inputs[\\/]/, "");
  for (const candidate of [resolve(inputsDir, relFile), resolve(inputsDir, cleaned)]) {
    try {
      if (!existsSync(candidate) || !statSync(candidate).isFile()) continue;
      const real = realpathSync(candidate);
      const rel = relative(rootReal, real);
      if (rel && !rel.startsWith("..") && !isAbsolute(rel)) return real;
    } catch { /* ignore */ }
  }
  return null;
}

export function verifyDerivedClaims(claimsObj, inputsDir, posterHtml = "", walkFn = null) {
  const verifiedIds = new Set();
  const verifiedNumbers = new Set();
  const details = new Map();
  if (!claimsObj || !Array.isArray(claimsObj.claims) || !inputsDir || !existsSync(inputsDir)) {
    return { verifiedIds, verifiedNumbers, details };
  }

  // Index all raw inputs/ files and collect their signed & unsigned literal numbers.
  const fileRecords = new Map(); // realpath -> { raw, cleaned, isCsv, signedSet, tokens }
  const globalSigned = new Set();
  const globalUnsigned = new Set();
  const files = walkFn ? walkFn(inputsDir) : [];
  for (const f of files) {
    if (!/\.(md|markdown|csv|tsv|json|txt|tex|svg)$/i.test(f.path)) continue;
    let real;
    try { real = realpathSync(f.abs); } catch { continue; }
    const raw = readFileSync(real, "utf8");
    if (/^\s*<!--\s*UNCHECKED\b/.test(raw)) continue;
    const isCsv = /\.csv$/i.test(f.path);
    const cleaned = cleanInputFileText(raw, f.path);
    const tokens = signedNumberTokens(cleaned);
    const signedSet = new Set(tokens.map((t) => t.canonical));
    for (const t of tokens) { globalSigned.add(t.canonical); globalUnsigned.add(t.unsigned); }
    fileRecords.set(real, { raw, cleaned, isCsv, signedSet, tokens });
  }

  // Build claim map and taint any duplicated IDs.
  const byId = new Map();
  const duplicateIds = new Set();
  for (const c of claimsObj.claims) {
    if (!c || typeof c.id !== "string" || !c.id) continue;
    if (byId.has(c.id)) duplicateIds.add(c.id);
    else byId.set(c.id, c);
  }

  // Optional check: if posterHtml binds data-claim="ID", verify the displayed scalar agrees with claim.value.
  const posterShownById = new Map();
  if (posterHtml) {
    for (const m of posterHtml.matchAll(/<[^>]*\bdata-claim="([^"]+)"[^>]*>([\s\S]*?)<\/[a-zA-Z][\w:-]*>/g)) {
      const id = m[1], inner = m[2].replace(/<[^>]+>/g, "").replace(/&minus;/gi, "-").replace(/&#8722;|&#x2212;/gi, "-").trim();
      if (!posterShownById.has(id)) posterShownById.set(id, []);
      posterShownById.get(id).push(inner);
    }
  }

  const baseCache = new Map(); // id -> { ok, value?, reason }
  function verifyBaseClaim(id) {
    if (baseCache.has(id)) return baseCache.get(id);
    if (duplicateIds.has(id)) { const r = { ok: false, reason: `duplicate claim id ${id}` }; baseCache.set(id, r); return r; }
    const c = byId.get(id);
    if (!c || c.status !== "Verified") {
      const r = { ok: false, reason: `${id} is not a Verified base claim` };
      baseCache.set(id, r); return r;
    }
    const parsed = parseSingleSignedNumber(c.value);
    if (!parsed) {
      const r = { ok: false, reason: `${id} value "${c.value}" is not a single finite number` };
      baseCache.set(id, r); return r;
    }

    const tokenMatches = (tok, allowRounded) => {
      if (tok.canonical === parsed.canonical) return true;
      if (allowRounded && (tok.value < 0) === (parsed.value < 0)) {
        return Math.abs(Number(tok.value.toFixed(parsed.decimals)) - parsed.value) < 1e-9;
      }
      return false;
    };

    const src = c.source;
    if (src && typeof src === "object" && src.file) {
      const real = resolveInsideInputs(inputsDir, src.file);
      if (!real) {
        const r = { ok: false, reason: `${id} source file "${src.file}" not found inside inputs/` };
        baseCache.set(id, r); return r;
      }
      let rec = fileRecords.get(real);
      if (!rec) {
        const raw = readFileSync(real, "utf8");
        if (/^\s*<!--\s*UNCHECKED\b/.test(raw)) {
          const r = { ok: false, reason: `${id} source file "${src.file}" is marked UNCHECKED` };
          baseCache.set(id, r); return r;
        }
        const isCsv = /\.csv$/i.test(real);
        const cleaned = cleanInputFileText(raw, real);
        const tokens = signedNumberTokens(cleaned);
        rec = { raw, cleaned, isCsv, signedSet: new Set(tokens.map((t) => t.canonical)), tokens };
        fileRecords.set(real, rec);
      }
      const allowRounded = src.rounded === true;
      if (!rec.tokens.some((t) => tokenMatches(t, allowRounded))) {
        const r = { ok: false, reason: `${id} literal value ${parsed.canonical} does not occur in inputs/${src.file}` };
        baseCache.set(id, r); return r;
      }
      if (src.quote) {
        if (!quoteExistsInSource(src.quote, rec.raw, rec.isCsv)) {
          const r = { ok: false, reason: `${id} quote does not occur in inputs/${src.file}` };
          baseCache.set(id, r); return r;
        }
        const quoteCleaned = rec.isCsv ? stripCsvDelimiters(String(src.quote)) : String(src.quote);
        const quoteTokens = signedNumberTokens(normalizeSuperscripts(quoteCleaned));
        if (!quoteTokens.some((t) => tokenMatches(t, allowRounded))) {
          const r = { ok: false, reason: `${id} value ${parsed.canonical} does not occur in its source quote` };
          baseCache.set(id, r); return r;
        }
      }
    } else if (!globalSigned.has(parsed.canonical)) {
      const r = { ok: false, reason: `${id} literal value ${parsed.canonical} does not occur anywhere in inputs/` };
      baseCache.set(id, r); return r;
    }

    const r = { ok: true, value: parsed.value, reason: "verified in raw inputs/" };
    baseCache.set(id, r);
    return r;
  }

  const derivedCache = new Map(); // id -> { ok, value?, unsigned?, reason }
  const visiting = new Set();

  function verifyOneDerived(id, depth = 0) {
    if (derivedCache.has(id)) return derivedCache.get(id);
    if (duplicateIds.has(id)) { const r = { ok: false, reason: `duplicate claim id ${id}` }; derivedCache.set(id, r); return r; }
    if (depth > 8 || visiting.has(id)) { return { ok: false, reason: `cyclic or overly deep derived chain at ${id}` }; }
    const c = byId.get(id);
    if (!c || c.status !== "Derived") {
      const r = { ok: false, reason: `${id} is not Derived` };
      derivedCache.set(id, r); return r;
    }
    const want = parseSingleSignedNumber(c.value);
    if (!want) {
      const r = { ok: false, reason: `${id} value "${c.value}" is not a single finite number` };
      derivedCache.set(id, r); return r;
    }
    const d = c.derived;
    if (!d || typeof d !== "object") {
      const r = { ok: false, reason: `${id} missing derived specification` };
      derivedCache.set(id, r); return r;
    }
    if (d.decimals !== undefined && (!Number.isInteger(d.decimals) || d.decimals < 0 || d.decimals > 8)) {
      const r = { ok: false, reason: `${id} invalid derived.decimals: ${String(d.decimals)}` };
      derivedCache.set(id, r); return r;
    }

    // (a) Check derived.from and derived.formula structure + non-degenerate variable reference.
    const parsedFormula = parseFormulaAst(d.formula, d.from);
    if (parsedFormula.error) {
      const r = { ok: false, reason: `${id}: ${parsedFormula.error}` };
      derivedCache.set(id, r); return r;
    }
    for (const lit of parsedFormula.literals) {
      const canonLit = canonicalSigned("", lit.raw);
      const allowedConst = STANDARD_FORMULA_CONSTANTS.has(lit.value)
        || lit.value === parsedFormula.uniqueIds.length
        || (canonLit && globalUnsigned.has(canonLit.unsigned));
      if (!allowedConst) {
        const r = { ok: false, reason: `${id}: ungrounded literal constant ${lit.raw} in formula` };
        derivedCache.set(id, r); return r;
      }
    }
    if (!dependsOnAllVariables(parsedFormula.ast, parsedFormula.uniqueIds)) {
      const r = { ok: false, reason: `${id}: formula is algebraically independent of one or more derived.from ids` };
      derivedCache.set(id, r); return r;
    }

    // (b) Verify every dependency in derived.from against raw inputs/ (directly or recursively).
    visiting.add(id);
    const env = {};
    for (const depId of parsedFormula.uniqueIds) {
      const dep = byId.get(depId);
      if (!dep) {
        visiting.delete(id);
        const r = { ok: false, reason: `${id} references unknown claim ${depId}` };
        derivedCache.set(id, r); return r;
      }
      const depRes = dep.status === "Derived" ? verifyOneDerived(depId, depth + 1) : verifyBaseClaim(depId);
      if (!depRes.ok) {
        visiting.delete(id);
        const r = { ok: false, reason: `${id} depends on unverified ${depId} (${depRes.reason})` };
        derivedCache.set(id, r); return r;
      }
      env[depId] = depRes.value;
    }
    visiting.delete(id);

    // (c) Evaluate arithmetic expression safely and verify against claim.value within decimals / half-ULP.
    const got = evalAst(parsedFormula.ast, env);
    if (!Number.isFinite(got)) {
      const r = { ok: false, reason: `${id}: formula evaluated to non-finite value` };
      derivedCache.set(id, r); return r;
    }
    if (want.value !== 0 && (got < 0) !== (want.value < 0)) {
      const r = { ok: false, reason: `${id}: formula sign (${got}) disagrees with claim value (${c.value})` };
      derivedCache.set(id, r); return r;
    }
    const effDecimals = Math.max(d.decimals ?? want.decimals, want.decimals);
    const tol = 0.5 * 10 ** (-effDecimals) + 1e-11;
    if (Math.abs(got - want.value) > tol) {
      const r = { ok: false, reason: `${id}: formula gives ${got}, which does not round to ${c.value} at ${effDecimals} decimals` };
      derivedCache.set(id, r); return r;
    }
    const hasMaterialEffect = parsedFormula.uniqueIds.every((depId) => {
      const v = env[depId];
      const candidates = v === 0 ? [1, -1, 10 * tol] : [0, v * 2, v * 0.5, -v];
      return candidates.some((alt) => {
        const yAlt = evalAst(parsedFormula.ast, { ...env, [depId]: alt });
        return Number.isFinite(yAlt) && Math.abs(yAlt - got) > tol;
      });
    });
    if (!hasMaterialEffect) {
      const r = { ok: false, reason: `${id}: one or more derived.from inputs has only sub-ULP (<=${tol}) effect on the rounded value` };
      derivedCache.set(id, r); return r;
    }

    // If shown on poster via data-claim, ensure the poster shows the same signed scalar.
    for (const shown of posterShownById.get(id) || []) {
      const p = parseSingleSignedNumber(shown);
      if (!p || p.canonical !== want.canonical) {
        const r = { ok: false, reason: `${id}: poster displays "${shown}" which disagrees with claim value "${c.value}"` };
        derivedCache.set(id, r); return r;
      }
    }

    const r = { ok: true, value: want.value, unsigned: want.unsigned, reason: "verified independently against raw inputs/" };
    derivedCache.set(id, r);
    return r;
  }

  for (const c of claimsObj.claims) {
    if (!c || c.status !== "Derived" || !c.id) continue;
    const res = verifyOneDerived(c.id, 0);
    details.set(c.id, res);
    if (res.ok) {
      verifiedIds.add(c.id);
      verifiedNumbers.add(res.unsigned);
    }
  }
  return { verifiedIds, verifiedNumbers, details };
}
