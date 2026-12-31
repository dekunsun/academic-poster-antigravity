#!/usr/bin/env node
// Check every number on a poster against claims.json, and every Verified claim against its source file.
//
//   node claims.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--json]
//
// The status written in claims.json is a claim about the evidence; this script tests it. A Verified quote must be
// in its source file (ignoring Markdown emphasis, table pipes and line breaks) and must contain the value. A source
// that cannot be opened is NOT_VERIFIED, never a pass.
// Exit: 0 pass · 1 a check failed · 2 usage error · 3 nothing failed but something could not be verified.
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { parseArgs, finish, unlinked } from "./lib.mjs";

const USAGE = "usage: node claims.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--accept-edits] [--json]";
const args = parseArgs(process.argv.slice(2), ["claims", "sources"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const posterPath = args.positional[0];
if (!posterPath || !existsSync(posterPath)) { console.error(USAGE); process.exit(2); }
const posterDir = dirname(resolve(posterPath));
const claimsPath = resolve(args.get("claims") || [join(posterDir, "claims.json"), join(posterDir, "..", "claims.json")].find(existsSync) || join(posterDir, "claims.json"));

/* ---------- A small HTML reader: elements, attributes and text, enough for the template ---------- */
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const CLOSES_P = new Set(["address", "article", "aside", "blockquote", "div", "dl", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "main", "nav", "ol", "p", "pre", "section", "table", "ul"]);
function parseHtml(src) {
  const root = { tag: "#root", attrs: {}, children: [], parent: null };
  let cur = root;
  const re = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+)/g;
  for (const m of src.matchAll(re)) {
    if (m[0].startsWith("<!--") || m[1]) continue;
    if (m[4] !== undefined) { cur.children.push({ text: m[4], parent: cur }); continue; }
    const tag = m[2].toLowerCase();
    if (m[0].startsWith("</")) {
      let n = cur; while (n && n.tag !== tag) n = n.parent;
      if (n && n.parent) cur = n.parent;
      continue;
    }
    if (CLOSES_P.has(tag)) {
      let n = cur;
      while (n && n.parent && n.tag !== "p" && !CLOSES_P.has(n.tag)) n = n.parent;
      if (n && n.tag === "p" && n.parent) cur = n.parent;
    }
    if (tag === "li" && cur.tag === "li" && cur.parent) cur = cur.parent;
    if ((tag === "td" || tag === "th") && (cur.tag === "td" || cur.tag === "th") && cur.parent) cur = cur.parent;
    if (tag === "tr") {
      if ((cur.tag === "td" || cur.tag === "th") && cur.parent) cur = cur.parent;
      if (cur.tag === "tr" && cur.parent) cur = cur.parent;
    }
    const attrs = {};
    for (const a of (m[3] || "").matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? "";
    const el = { tag, attrs, children: [], parent: cur };
    cur.children.push(el);
    if (!VOID.has(tag) && !m[0].endsWith("/>")) cur = el;
  }
  return root;
}
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const textOf = (n) => (n.text !== undefined ? decode(n.text) : (n.tag === "sup" ? "^" : "") + n.children.map(textOf).join(n.tag === "li" || n.tag === "p" || n.tag === "br" ? " " : ""));
const isHiddenNode = (n) => !!(n.tag && n.attrs && ("hidden" in n.attrs || /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![.\d])|font-size\s*:\s*0(?![.\d]))/i.test(n.attrs.style || "")));
const visibleTextOf = (n) => (n.text !== undefined ? decode(n.text) : isHiddenNode(n) ? "" : (n.tag === "sup" ? "^" : "") + n.children.map(visibleTextOf).join(n.tag === "li" || n.tag === "p" || n.tag === "br" ? " " : ""));
const hasClass = (n, c) => (n.attrs?.class || "").split(/\s+/).includes(c);
function* walk(n) { yield n; for (const c of n.children || []) if (c.tag) yield* walk(c); }
const closest = (n, pred) => { for (let p = n; p; p = p.parent) if (p.tag && pred(p)) return p; return null; };

/* ---------- Normalising text and numbers ---------- */
// Same text for matching: no Markdown emphasis, no table pipes or bullets, one kind of dash and minus, single spaces.
// Composed first: a PDF's text can give "Å" as A plus a combining ring, which must equal the one-character form.
// Full-width digits and signs (９５％, －) are the same digits; vulgar fractions (½, ¾) become ASCII ratios; "∼" and "≃" say "about", as "≈" does.
const plainCased = (s) => String(s)
  .replace(/[\u00BC-\u00BE\u2150-\u215E]/g, (c) => " " + c.normalize("NFKC").replace(/\u2044/g, "/") + " ")
  .normalize("NFC")
  .replace(/[\uFF10-\uFF19]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\uFF05/g, "%").replace(/\uFF0E/g, ".").replace(/\uFF0C/g, ",").replace(/\uFF0B/g, "+")
  .replace(/[\u223C\u2243\u2245\u2248]/g, "≈")
  // TeX writes a literal percent, ampersand, underscore, hash and dollar with a backslash before it.
  .replace(/\\([%&_#$])/g, "$1")
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (m) => "^" + [...m].map((ch) => "0123456789+-"["⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻".indexOf(ch)]).join(""))
  .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, "-").replace(/[\u00a0\u2009\u202f\u2007]/g, " ").replace(/≤/g, "<=").replace(/≥/g, ">=")
  .replace(/[*_`]/g, "").replace(/\|/g, " ").replace(/^\s*[-+>#]+\s+/gm, " ")
  .replace(/\$([^$]*)\$/g, "$1").replace(/\\(?:rightarrow|to)\b/g, "→")
  .replace(/\s+/g, " ").trim();
const plain = (s) => plainCased(s).toLowerCase();
// Numbers as written. 1,234 is 1234 (commas or thin spaces only, so table cells "1.76 312.0" stay apart).
// A minus counts only when it is not a hyphen inside a name: "ResNet-50" and "rank-256" are 50 and 256.
// Number words (one … twenty, thirty … ninety, hundred) count as numbers, so "nine" never matches "eight".
const WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, twice: 2, thrice: 3, half: 0.5, single: 1, double: 2, triple: 3 };
const WORD_RE = new RegExp(`\\b(${Object.keys(WORDS).join("|")})\\b`, "g");
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
// Units joined to a number: the same rules as the Claude and Codex edition of this plugin.
// A unit written straight after the digits: 500ms, 3.2GHz, 40mAh. Case counts (mM is not mm). Left out because they
// are also names: G, T, A, B, M, D, F, S, C, N, J (5G, 3T, 2A, 7B, 3D, 16S), k, d, m, pm and in. For K see isKelvin.
const UNIT_AFTER = new RegExp("^(?:" + [
  "[fpnµμum]?s|secs?|mins?|hrs?|h|yrs?", "[fnµμumck]m", "[pnµμumk]?g", "[pnµμumk]?mol", "[pnµμum]M", "[nµμumd]?[Ll]", "[kM]?Da",
  "[kMGT]?Hz", "[mkMG]?eV", "[mkMGh]?Pa", "[nµμumk]?V", "[nµμumkMG]?W", "[mkMGT]?Wh", "[nµμumk]A", "m?Ah", "[mkM]J", "k?cal", "[mkM]N", "[mµμun]T", "[mµμ]K", "[mkM]?[ΩΩ]",
  "[kKMGTP]i?B", "[kMG]bp?", "bp|bps|[kMGT]bps", "dB[mi]?", "pp[mbt]?", "rpm|fps|mph|dpi|ppi|px", "wt%|at%|vol%", "lbs?|oz|ft",
  "st|nd|rd|th|fold",
].join("|") + ")(?![\\p{L}\\d]|[_@#])", "u");
// 300K is a temperature, 4K a screen and "ImageNet 21K" a name. A joined K counts beside a word for temperature, and
// otherwise from two digits (or a decimal) on, unless a capitalised name stands before it.
const KELVIN_NEAR = /[温溫]度|[低高室常][温溫]|退火|冷却|冷卻|temperature|cryogenic|cooled|heated|annealed|kelvin/i;
const START_WORD = /(?:^|[^\p{L}])(?:At|From|To|In|Near|Below|Above|Between|Around|About|Only|Over|Under)\s$/u;
const isKelvin = (t) => /^K(?![\p{LC}\d_@#])/u.test(t.tail)
  && (KELVIN_NEAR.test(t.lead + " " + t.tail) || (/^-?(?:\d{2,}|\d+\.\d+)$/.test(t.value) && (!/\p{Lu}[\p{LC}\d-]*\s$/u.test(t.lead) || START_WORD.test(t.lead))));
// The same before Chinese, Japanese or Korean text, where the unit ends at the script change.
const hasUnit = (tail) => UNIT_AFTER.test(tail.replace(/[^\P{L}\p{LC}]/gu, " "));
function numberTokens(raw) {
  const cased0 = plainCased(String(raw).replace(/(\d)[\u2009\u202f](?=\d{3}\b)/g, "$1")).replace(/(?<![\d.])(\d{1,3})((?:,\d{3})+)(?![\d])/g, (_, a, b) => a + b.replace(/,/g, ""));
  const s = cased0.toLowerCase(), cased = s.length === cased0.length ? cased0 : s; // case tells mM from mm and K from k
  const out = [];
  // A number (including leading decimals such as .87 or -.63), with an exponent if it has one: 1e-3, 2 × 10^-3, 10^-3.
  for (const m of s.matchAll(/(-?)(\d+(?:\.\d+)?|\.\d+)(?:e(?=[+-]?\d)([+-]?\d+)|\s?[x×]\s?10\^([+-]?\d+)|\^([+-]?\d+))?/g)) {
    const before = s[m.index - 1] || " ", after = s[m.index + m[0].length] || " ";
    const leadingDot = m[2].startsWith(".");
    if (leadingDot) {
      // Skip ".2" in "Fig.2", "p.12", "1.2.3" or "...87"; keep ".87", "p < .001", "r = -.63", "(.94)".
      if (/[\p{L}\d.^@#_]/u.test(before)) continue;
    } else {
      // A dash straight after a digit joins a range (7-27, 99-100%): the second number is a number in its own
      // right, not the tail of the first. Without the dash, a digit, dot or caret before it means it is the tail
      // of something else: a version 1.2.3, an exponent.
      const range = m[1] && /\d/.test(before);
      if (!range && /[\d.^]/.test(before)) continue;
    }
    const minus = m[1] && !/[\p{L}\d)\]]/u.test(before);
    let num = (leadingDot ? "0" + m[2] : m[2]).replace(/^0+(?=\d)/, "");
    const exp = m[3] ?? m[4];
    if (exp !== undefined) num += "e" + String(+exp); else if (m[5] !== undefined) num += "^" + String(+m[5]);
    // ResNet-50, L2, x86, rank-256, hit@50, ViT-B/16 are names. A Chinese, Japanese or Korean character before a
    // number is ordinary text, not part of a name: 准确率达到95% holds a number like any other.
    const named = !leadingDot && ((/[\p{L}@#_]/u.test(before) && !CJK.test(before)) || (before === "/" && /\p{L}/u.test(s[m.index - 2] || "") && !CJK.test(s[m.index - 2] || "")));
    // What qualifies the number: a comparison sign before it, a percent sign or a unit word after it.
    const lead = s.slice(Math.max(0, m.index - 3), m.index);
    const cmp = (lead.match(/(<=|>=|<|>|≈|~)\s?$/) || [])[1] || "";
    const tail = s.slice(m.index + m[0].length, m.index + m[0].length + 14);
    const pct = /^\s?%/.test(tail);
    // The word after a number is its unit, unless it only joins it to what follows ("48, 64 and 96 frames").
    const word = (tail.match(/^\s?([\p{L}µ°][\p{L}µ°/]{0,11})/u) || [])[1] || "";
    const unit = pct ? "%" : /^(and|or|to|of|in|on|at|by|for|with|vs|versus|the|a|an|is|are|was|were|as|from|than|but)$/.test(word) ? "" : word;
    out.push({ value: (minus ? "-" : "") + num, index: m.index, length: m[0].length, named: !!named, unitAfter: after, lead: cased.slice(Math.max(0, m.index - 24), m.index), tail: cased.slice(m.index + m[0].length, m.index + m[0].length + 24), cmp, pct, unit });
  }
  for (const m of s.matchAll(WORD_RE)) out.push({ value: String(WORDS[m[1]]), index: m.index, length: m[0].length, named: false, word: true, cmp: "", pct: false, unit: "" });
  return { text: s, tokens: out };
}
const numbers = (s) => numberTokens(s).tokens.map((t) => t.value);
// The cells of the one Markdown table row that holds the quote, or null: not a .md file, no such row, or rows
// that differ (then the quote alone decides, as for any other source).
function pipeRow(file, quote, raw) {
  if (!raw || !/\.(md|markdown)$/i.test(file) || /\.\.\.|…/.test(quote)) return null;
  const want = plain(quote);
  const rows = raw.split(/\r?\n/).filter((l) => /^\s*\|.*\|\s*$/.test(l) && !/^[\s|:-]+$/.test(l) && want && plain(l).includes(want));
  if (!rows.length || new Set(rows.map((l) => l.trim())).size > 1) return null;
  return rows[0].trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((x) => x.trim().replace(/\\\|/g, "|"));
}

/* ---------- Load ---------- */
const html = readFileSync(posterPath, "utf8");
const doc = parseHtml(html);
const bodyNode = [...walk(doc)].find((n) => n.tag === "body") || doc;
const bound = [...walk(bodyNode)].filter((n) => n.attrs && "data-claim" in n.attrs);
const statValues = [...walk(bodyNode)].filter((n) => hasClass(n, "stat-value"));

const items = [];   // one row per claim or problem
const add = (state, code, message, extra = {}) => items.push({ state, code, message, ...extra });

let ledger = null;
if (!existsSync(claimsPath)) {
  add("FAIL", "NO_CLAIMS_FILE", `no claims.json at ${relative(process.cwd(), claimsPath)}: list every number with its source before layout`);
} else {
  try { ledger = JSON.parse(readFileSync(claimsPath, "utf8")); }
  catch (e) { console.error(`claims.json is not valid JSON: ${e.message}`); process.exit(2); }
}

const accepted = []; // ids whose hand-edit mark may be cleared
const counts = { verified: 0, derived: 0, unverified: 0, conflicting: 0, userModified: 0, notVerified: 0 };
const qualifierItems = [];

if (ledger) {
  const claims = Array.isArray(ledger.claims) ? ledger.claims : [];
  const byId = new Map();
  const sourceRoot = args.get("sources") ? resolve(args.get("sources"))
    : ledger.sources?.root ? (isAbsolute(ledger.sources.root) ? ledger.sources.root : resolve(dirname(claimsPath), ledger.sources.root)) : null;
  // claims.json may come from someone else: a root it names must lie inside its own folder. Anything wider
  // has to be chosen by the person running the check, with --sources.
  const declaredOutside = !args.get("sources") && sourceRoot && (() => { const rel = relative(dirname(claimsPath), sourceRoot); return rel.startsWith("..") || isAbsolute(rel); })();
  const rootOk = !declaredOutside && sourceRoot && existsSync(sourceRoot) && statSync(sourceRoot).isDirectory();
  const fileCache = new Map(), rawText = new Map(), pdfErrors = new Map();
  const readSource = (rel) => {
    if (!rootOk) return null;
    // The file must be inside the sources folder after resolving symbolic links: "../source2/x" and a link
    // pointing outside are both treated as unreadable.
    let p;
    try { p = realpathSync(resolve(sourceRoot, rel)); } catch { return null; }
    const inside = relative(realpathSync(sourceRoot), p);
    if (inside === "" || inside.startsWith("..") || isAbsolute(inside)) return null;
    if (!fileCache.has(p)) {
      // A PDF is read through pdftotext, so a claim can cite the paper itself and not a text copy that nobody
      // checked against it. Without Poppler the source counts as unreadable.
      let raw = null;
      if (statSync(p).isFile()) {
        if (/\.pdf$/i.test(p)) {
          try { raw = execFileSync("pdftotext", ["-layout", p, "-"], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }); }
          catch (e) { raw = null; pdfErrors.set(rel, e.code === "ENOENT" ? "pdftotext (Poppler) is not installed" : String(e.stderr || e.message || "pdftotext failed").trim().split("\n")[0].slice(0, 120)); }
        }
        else raw = readFileSync(p, "utf8");
      }
      // A word broken across lines ("evalu-\nation") matches either way.
      fileCache.set(p, raw === null ? null : [plain(raw), plain(raw.replace(/(\p{L})-[ \t]*\r?\n\s*(?=\p{L})/gu, "$1"))]);
    }
    rawText.set(rel, fileCache.get(p) && !/\.pdf$/i.test(p) ? readFileSync(p, "utf8") : null);
    return fileCache.get(p);
  };

  for (const c of claims) {
    if (!c.id || !c.value || !c.status) { add("FAIL", "MALFORMED", `a claim needs id, value and status: ${JSON.stringify(c).slice(0, 80)}`); continue; }
    if (byId.has(c.id)) add("FAIL", "DUPLICATE_ID", `claim id ${c.id} appears twice`, { id: c.id });
    byId.set(c.id, c);
  }

  // Evidence for each claim, as the source shows it, not as the record says.
  const settled = new Map(); // id → "Verified" | "Derived" | other
  for (const c of claims) {
    if (!c.id || !c.value) continue;
    const label = `${c.id} (${c.value}${c.unit ? ` ${c.unit}` : ""})`;
    switch (c.status) {
      case "Verified": {
        const src = c.source || {};
        if (!src.file || !src.quote) { add("FAIL", "NO_SOURCE", `${label} is Verified but has no source file or quote`, { id: c.id }); counts.conflicting++; break; }
        const text = readSource(src.file);
        if (text === null) {
          const pdfWhy = pdfErrors.get(src.file);
          add("NOT_VERIFIED", "SOURCE_UNAVAILABLE", `${label}: cannot open ${src.file}${pdfWhy ? ` (${pdfWhy})` : rootOk ? "" : declaredOutside ? " (claims.json points outside its own folder: pass --sources <folder> to allow it)" : sourceRoot ? ` (no folder ${sourceRoot})` : " (no sources root: set sources.root in claims.json or pass --sources)"}`, { id: c.id });
          counts.notVerified++; break;
        }
        // A table file that tables.mjs was unsure of starts with a marker; it is a guess until someone has compared
        // it with the page and taken the marker out.
        if (/^\s*<!--\s*UNCHECKED\b/.test(rawText.get(src.file) || "")) {
          add("NOT_VERIFIED", "SOURCE_UNCHECKED", `${label}: ${src.file} is marked UNCHECKED: compare every row with the page it names, correct it, then delete its first line`, { id: c.id });
          counts.notVerified++; break;
        }
        const parts = String(src.quote).split(/\.\.\.|…/).map(plain).filter((p) => p.length > 0);
        if (!parts.length) { add("FAIL", "NO_SOURCE", `${label} has an empty quote`, { id: c.id }); counts.conflicting++; break; }
        // Parts of a quote split with ... must appear in order, within a short stretch of the source.
        // (PDF text can interleave figure labels, so every occurrence of the first part is tried.)
        const inOrder = (t) => {
          if (!t.includes(parts[0])) return parts[0];
          let worst = parts[parts.length - 1];
          for (let start = t.indexOf(parts[0]); start >= 0; start = t.indexOf(parts[0], start + 1)) {
            let at = start + parts[0].length, ok = true;
            for (const p of parts.slice(1)) { const i = t.indexOf(p, at); if (i < 0 || i - start > 600) { ok = false; worst = p; break; } at = i + p.length; }
            if (ok) return null;
          }
          return worst;
        };
        const miss = text.map(inOrder);
        if (miss.every((m) => m !== null)) { add("FAIL", "QUOTE_NOT_IN_SOURCE", `${label}: the quote is not in ${src.file}${parts.length > 1 ? " (in this order, close together)" : ""}: "${miss[0].slice(0, 90)}"`, { id: c.id }); counts.conflicting++; break; }
        // Every number of the value must be in the quote as a single token with matching digits, sign, exponent,
        // comparison sign, percent sign and unit word. Rounding is accepted only when "rounded": true is in source.
        const want = numberTokens(c.value).tokens, have = numberTokens(src.quote).tokens;
        const dec = (v) => (v.split("e")[0].split(".")[1] || "").length;
        const roundsTo = (q, w) => src.rounded === true && !/[e^]/.test(q + w) && dec(q) > dec(w) && Math.abs(+(+q).toFixed(dec(w)) - +w) < 1e-9 && (+q < 0) === (+w < 0);
        const problems = [];
        const matchIn = (tokens) => {
          for (const w of want) {
            const same = tokens.filter((q) => q.value === w.value || roundsTo(q.value, w.value));
            if (!same.length) {
              const flipped = tokens.some((q) => q.value.replace(/^-/, "") === w.value.replace(/^-/, ""));
              const near = tokens.some((q) => !/[e^]/.test(q.value + w.value) && dec(q.value) > dec(w.value) && Math.abs(+(+q.value).toFixed(dec(w.value)) - +w.value) < 1e-9);
              problems.push(["VALUE_NOT_IN_QUOTE", `${w.value} is not in its quote from ${src.file}${flipped ? " (the quote has it with the other sign)" : near ? ' (the quote has a longer number: record "rounded": true in source if rounding is intended)' : ""}`]);
              continue;
            }
            const fullMatch = same.some((q) => q.cmp === w.cmp && q.pct === w.pct && (!w.unit || w.unit === "%" || q.unit === w.unit));
            if (!fullMatch) {
              if (!same.some((q) => q.cmp === w.cmp)) problems.push(["COMPARATOR_DIFFERS", `${w.cmp || "no sign"} before ${w.value}, but the quote has ${[...new Set(same.map((q) => q.cmp || "no sign"))].join(" or ")}`]);
              else if (!same.some((q) => q.cmp === w.cmp && q.pct === w.pct)) problems.push(["UNIT_DIFFERS", `${w.value}${w.pct ? "%" : ""} is ${w.pct ? "a percentage" : "not a percentage"} here, but ${w.pct ? "not " : ""}in the quote`]);
              else problems.push(["UNIT_DIFFERS", `"${w.cmp ? w.cmp + " " : ""}${w.value} ${w.unit}" is not in the quote (the quote has ${[...new Set(same.map((q) => `"${q.cmp ? q.cmp + " " : ""}${q.value}${q.pct ? "%" : q.unit ? " " + q.unit : ""}"`))].join(" or ")})`]);
            }
          }
        };
        // For a table row, source.cell (1-based, counting non-empty cells split by | or 2+ spaces) pins the column.
        if (Number.isInteger(src.cell)) {
          if (/\.\.\.|…/.test(src.quote)) {
            problems.push(["WRONG_CELL", "quote the whole table row without '...' when using source.cell"]);
          } else {
            const cells = pipeRow(src.file, src.quote, rawText.get(src.file)) || String(src.quote).split(/\s*\|\s*|\s{2,}/).map((x) => x.trim()).filter(Boolean);
            const cell = cells[src.cell - 1];
            matchIn(have);
            if (!problems.length) {
              const before = problems.length;
              if (cell == null) problems.push(["WRONG_CELL", `cell ${src.cell} of the quoted row is missing`]);
              else { const inCell = numberTokens(cell).tokens; const saved = problems.length; matchIn(inCell); if (problems.length > saved) { problems.length = before; problems.push(["WRONG_CELL", `cell ${src.cell} of the quoted row is "${cell}", not ${c.value}`]); } }
            }
          }
        } else matchIn(have);
        if (problems.length) { add("FAIL", problems[0][0], `${label}: ${problems[0][1]}`, { id: c.id }); counts.conflicting++; break; }
        settled.set(c.id, "Verified"); counts.verified++;
        add("PASS", "VERIFIED", `${label} ← ${src.file}${src.locator ? `, ${src.locator}` : ""}`, { id: c.id });
        break;
      }
      case "Derived": break; // after all Verified claims are known
      case "Unverified": counts.unverified++; add("NOT_VERIFIED", "UNVERIFIED", `${label} is Unverified: it may appear on a draft, not on a print-ready poster`, { id: c.id }); break;
      case "Conflicting": counts.conflicting++; add("FAIL", "CONFLICTING", `${label} is marked Conflicting: fix the poster or the record`, { id: c.id }); break;
      case "User-modified": counts.userModified++; add("NOT_VERIFIED", "USER_MODIFIED", `${label} was edited by hand: re-check it against the source`, { id: c.id }); break;
      default: add("FAIL", "BAD_STATUS", `${label}: unknown status "${c.status}"`, { id: c.id });
    }
  }
  // Derived claims: the formula must use only numbers/operators/claim ids, reference every id in derived.from, and reproduce the value.
  const numOf = (c) => { const n = numbers(c.value); return n.length === 1 ? +n[0] : NaN; };
  let pending = claims.filter((c) => c.status === "Derived");
  for (let pass = 0; pass < 5 && pending.length; pass++) {
    const next = [];
    for (const c of pending) {
      const d = c.derived || {}, label = `${c.id} (${c.value})`;
      const from = Array.isArray(d.from) ? d.from.filter((x) => typeof x === "string" && x.trim()) : [];
      if (!from.length || !d.formula) { add("FAIL", "DERIVED_SPEC", `${label} needs derived.from and derived.formula`, { id: c.id }); counts.conflicting++; continue; }
      const rawFormula = String(d.formula);
      let syntaxProbe = rawFormula;
      for (const id of [...from].sort((a, b) => b.length - a.length)) syntaxProbe = syntaxProbe.split(id).join("(1)");
      if (!/^[\d\s.+\-*/()eE]+$/.test(syntaxProbe)) { add("FAIL", "DERIVED_FORMULA", `${label}: formula may use + - * / ( ), numbers and claim ids only`, { id: c.id }); counts.conflicting++; continue; }
      const unusedFrom = from.filter((id) => !new RegExp(`(?<![A-Za-z0-9_])${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_])`).test(rawFormula));
      if (unusedFrom.length) { add("FAIL", "DERIVED_SPEC", `${label}: derived.formula must reference every claim in derived.from (unused: ${unusedFrom.join(", ")})`, { id: c.id }); counts.conflicting++; continue; }
      const shownDecimals = (String(numbers(c.value)[0] || "").split(".")[1] || "").length;
      if (d.decimals !== undefined && (!Number.isInteger(d.decimals) || d.decimals < 0 || d.decimals > 6 || d.decimals < shownDecimals)) {
        add("FAIL", "DERIVED_SPEC", `${label}: derived.decimals must be an integer in ${shownDecimals}..6 (got ${JSON.stringify(d.decimals)})`, { id: c.id });
        counts.conflicting++; continue;
      }
      if (from.some((id) => byId.get(id)?.status === "Derived" && !settled.has(id))) { next.push(c); continue; }
      const bad = from.filter((id) => !["Verified", "Derived"].includes(settled.get(id)));
      if (bad.length) { add(bad.some((id) => !byId.has(id)) ? "FAIL" : "NOT_VERIFIED", "DERIVED_INPUT", `${label} depends on ${bad.join(", ")}, which ${bad.length > 1 ? "are" : "is"} not verified`, { id: c.id }); counts.notVerified++; continue; }
      let expr = rawFormula;
      for (const id of [...from].sort((a, b) => b.length - a.length)) expr = expr.split(id).join(`(${numOf(byId.get(id))})`);
      if (!/^[\d\s.+\-*/()eE]+$/.test(expr)) { add("FAIL", "DERIVED_FORMULA", `${label}: formula may use + - * / ( ), numbers and claim ids only`, { id: c.id }); counts.conflicting++; continue; }
      let got; try { got = Function(`"use strict"; return (${expr});`)(); } catch { got = NaN; }
      const decimals = d.decimals !== undefined ? d.decimals : shownDecimals;
      const want = numOf(c);
      if (!Number.isFinite(got) || !Number.isFinite(want) || Math.abs(+got.toFixed(decimals) - want) > 10 ** -decimals / 2 + 1e-9) {
        add("FAIL", "DERIVED_MISMATCH", `${label}: ${d.formula} gives ${Number.isFinite(got) ? +got.toFixed(decimals + 2) : "nothing"}, not ${c.value}`, { id: c.id }); counts.conflicting++; continue;
      }
      settled.set(c.id, "Derived"); counts.derived++;
      add("PASS", "DERIVED", `${label} = ${d.formula}`, { id: c.id });
    }
    pending = next;
  }
  for (const c of pending) { add("FAIL", "DERIVED_CYCLE", `${c.id}: derived inputs never settle (a cycle?)`, { id: c.id }); counts.conflicting++; }

  // The poster: every bound number shows its record's value, and keeps its qualifiers nearby.
  for (const n of bound) {
    const id = n.attrs["data-claim"], c = byId.get(id), shown = textOf(n).trim();
    if (!c) { add("FAIL", "UNKNOWN_ID", `the poster shows "${shown}" as ${id}, which is not in claims.json`, { id }); continue; }
    const squash = (t) => plain(t).replace(/\s+/g, "").replace(/^\+/, "");
    // Check signs, comparators, percent signs or compact magnitude suffixes placed immediately outside <span data-claim>.
    const sibs = n.parent?.children || [], idx = sibs.indexOf(n);
    const inlineSibText = (s) => (s.tag && (hasClass(s, "stat-label") || hasClass(s, "stat-kicker"))) ? "" : textOf(s);
    const beforeSibText = idx > 0 ? sibs.slice(0, idx).map(inlineSibText).join("") : "";
    const afterSibText = idx >= 0 ? sibs.slice(idx + 1).map(inlineSibText).join("") : "";
    const recUnit = String(c.unit || "").trim();
    const outerCmp = /[<>≤≥≈~]\s*$/.test(beforeSibText) && !/^[<>≤≥≈~]/.test(String(c.value).trim()) && !/[<>≤≥≈~]/.test(String(c.source?.quote || ""));
    const outerMinus = /(?:^|[\s([{:;,=])[-−\u2010-\u2013\uFE63\uFF0D]$/.test(beforeSibText) && !/^[-−\u2010-\u2013\uFE63\uFF0D]/.test(String(c.value).trim());
    const outerPct = /^\s*%/.test(afterSibText) && !String(c.value).includes("%") && !/%|percent|\bpct\b|百分/i.test(recUnit) && !String(c.source?.quote || "").includes("%");
    const outerMult = /^[KMBGT](?![\p{L}\d])/u.test(afterSibText) && !/[KMBGT]\s*$/i.test(String(c.value)) && !new RegExp(`\\b${afterSibText[0]}\\b`).test(recUnit);
    if (squash(shown) !== squash(c.value) || outerCmp || outerMinus || outerPct || outerMult) {
      const whyOuter = outerMinus ? " (a minus sign stands right before the data-claim span)"
        : outerCmp ? " (a comparison sign stands right before the data-claim span)"
          : outerPct ? " (a '%' sign stands right after the data-claim span)"
            : outerMult ? ` (a magnitude suffix "${afterSibText[0]}" stands right after the data-claim span)` : "";
      add("FAIL", "SHOWN_DIFFERS", `${id}: the poster shows "${shown}"${whyOuter}, the record says "${c.value}"`, { id });
    }
    // A qualifier must sit visibly with its number (hidden elements excluded, negated qualifiers rejected).
    const NEAR = new Set(["p", "li", "tr", "figcaption", "caption", "dd", "h1", "h2", "h3", "blockquote"]);
    const block = closest(n, (p) => NEAR.has(p.tag) || ["stat", "callout", "note", "lede"].some((k) => hasClass(p, k))) || closest(n, (p) => hasClass(p, "panel") || hasClass(p, "masthead")) || bodyNode;
    let nearText = visibleTextOf(block);
    if (block.tag === "tr") { const table = closest(block, (p) => p.tag === "table"); if (table) nearText += " " + [...walk(table)].filter((x) => x.tag === "caption" || x.tag === "thead" || x.tag === "th").map(visibleTextOf).join(" "); const fig = table && closest(table, (p) => p.tag === "figure"); if (fig) nearText += " " + [...walk(fig)].filter((x) => x.tag === "figcaption").map(visibleTextOf).join(" "); }
    const group = closest(n, (p) => p.tag === "table" || hasClass(p, "stats"));
    if (group?.parent) { const gSibs = group.parent.children.filter((x) => x.tag); const prev = gSibs[gSibs.indexOf(group) - 1]; if (prev && !hasClass(prev, "stats") && prev.tag !== "table") nearText += " " + visibleTextOf(prev); }
    const panel = closest(n, (p) => hasClass(p, "panel"));
    if (panel) nearText += " " + [...walk(panel)].filter((x) => hasClass(x, "lede")).map(visibleTextOf).join(" ");
    nearText = plain(nearText);
    for (const q of c.qualifiers || []) {
      const pq = plain(q);
      const escQ = pq.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const negated = pq && new RegExp(`\\b(?:not|no|never|neither|nor|without)\\s+(?:[\\w-]+\\s+){0,2}${escQ}`).test(nearText);
      const ok = !!(pq && nearText.includes(pq) && !negated);
      qualifierItems.push({ state: ok ? "PASS" : "FAIL", id, qualifier: q });
      if (!ok) add("FAIL", "QUALIFIER_DROPPED", `${id}: "${q}" is ${negated ? "negated" : "not"} beside "${shown}" (same sentence, list item, card or table row, or the panel's lead sentence)`, { id });
    }
    if ("data-edited" in n.attrs && n.attrs["data-edited"] === "true") {
      // A hand edit stays flagged until claims.json agrees with it and every check on this id passes.
      const idHasProblem = items.some((i) => i.id === id && i.state !== "PASS");
      const agrees = ["Verified", "Derived"].includes(settled.get(id)) && !idHasProblem && squash(shown) === squash(c.value);
      if (agrees && args.has("accept-edits")) accepted.push(id);
      else add("NOT_VERIFIED", "EDITED_ON_POSTER", `${id} was edited in the browser: "${shown}"; ${agrees ? "it now matches its verified record: run again with --accept-edits to clear the mark" : "update claims.json so its record and source quote support the new value"}`, { id });
    }
  }
}

// Every other number in the poster's visible text is untraced, also when it happens to equal the value of some
// claim: "16 seeds" is not covered by a claim about 16 pages. A number repeated from a claim carries that claim's
// id again. Exempt: panel index numbers in <h2>, figure/table/section identifiers ("Fig. 3", "Fig. 3.2", "Table 2"),
// names with digits (ResNet-50, L2, 3D), small formula indices in <math>, and non-findings marked data-noclaim.
if (ledger) {
  const SKIP_TAGS = new Set(["script", "style", "img", "title", "head", "template", "noscript", "defs", "desc"]);
  const isPanelIndex = (n) => hasClass(n, "num") && n.parent?.tag === "h2" && /^\d{1,3}$/.test(textOf(n).trim());
  const isShortSubscript = (n) => n.tag === "sub" && !("data-claim" in (n.attrs || {})) && /^[a-zA-Z]?\d{1,2}$/.test(textOf(n).trim());
  const isAuthorSup = (n) => n.tag === "sup" && /^\^?[\d,\s*†‡§¶#]{1,9}$/.test(textOf(n).trim()) && closest(n, (p) => hasClass(p, "masthead") || hasClass(p, "authors"));
  const skip = (n) => (n.tag && SKIP_TAGS.has(n.tag)) || isShortSubscript(n) || isAuthorSup(n) || isPanelIndex(n) || (n.attrs && ("data-claim" in n.attrs || "data-noclaim" in n.attrs));
  // Dotted item/section IDs (Fig. 3.2, Theorem 4.1) vs integer-only trial/layer/seed IDs (never "per layer 12.4 ms" or "across trials 0.994").
  const DOTTED_LABEL = /(?:§§?|\b(?:fig(?:ure)?s?|tab(?:le)?s?|eq(?:uation)?s?|sec(?:tion)?s?|app(?:endix|endices)?|alg(?:orithm)?s?|thm|theorems?|lemmas?|corollar(?:y|ies)|prop(?:osition)?s?|def(?:inition)?s?|chapters?|versions?)\.?)\s*$/;
  const INT_LABEL = /\b(?:steps?|stages?|levels?|tracks?|panels?|phases?|parts?|rounds?|refs?|lines?|rows?|col(?:umn)?s?|assumptions?|remarks?|exp(?:eriment)?|setting|task|layer|block|seed|fold|run|trial)\.?\s*$/;
  const CITATION_LABEL = /\b(?:arxiv|doi|isbn)\s*:?\s*$/i;
  const RATE_PREFIX = /\b(?:per|each|every)\s+\w+\s*$/i;
  const COUNTED_NOUN = /^\s*(?:tokens?|samples?|patients?|subjects?|participants?|images?|frames?|epochs?|steps?|runs?|trials?|cells?|genes?|species|records?|items?|rows?|columns?|pages?|words?|events?|sites?|nodes?|edges?|params?|parameters?|layers?|dims?|dimensions?|features?|classes|clusters?|queries|pairs?|shots?|iters?|iterations?|batches?|hours?|mins?|minutes?|secs?|seconds?|days?|bytes?)\b/i;
  const isPlainIdToken = (t) => !t.pct && !t.cmp && !/^-/.test(t.value) && !/[e^]/.test(t.value) && !hasUnit(t.tail) && !hasUnit(t.tail.trimStart()) && !isKelvin(t);
  const isDottedIdNum = (v) => /^(?:0|[1-9]\d*(?:\.[1-9]\d*)*)$/.test(v);
  const isIntIdNum = (v) => /^\d+$/.test(v);
  const untraced = [];
  const checkTokenList = (rawStr, inMathNode = null, inMnNode = null) => {
    const { text, tokens } = numberTokens(rawStr);
    for (const t of tokens) {
      if (t.named || t.word) continue;
      if (inMathNode) {
        const mathText = textOf(inMathNode);
        const smallFormulaConst = (t.value === "0" || t.value === "1" || t.value === "2") && !t.pct && !mathText.includes("%");
        const baseTenPower = t.value === "10" && inMnNode && closest(inMnNode, (p) => p.tag === "msup" || p.tag === "msub" || p.tag === "msubsup");
        if (smallFormulaConst || baseTenPower) continue;
      }
      if (/^\p{L}/u.test(t.unitAfter) && !CJK.test(t.unitAfter) && !hasUnit(t.tail) && !isKelvin(t) && !/^[x×]\b/i.test(t.unitAfter + text.slice(t.index + t.length + 1, t.index + t.length + 2))) continue; // 3D, 27B, 4o are names; 2x and 500ms count
      const tokenStart = t.index + (text[t.index] === "-" && !t.value.startsWith("-") ? 1 : 0);
      const lead = text.slice(Math.max(0, tokenStart - 18), tokenStart);
      const lead24 = text.slice(Math.max(0, tokenStart - 24), tokenStart);
      if (CITATION_LABEL.test(lead)) continue;
      if (isPlainIdToken(t) && DOTTED_LABEL.test(lead) && isDottedIdNum(t.value)) continue;
      if (isPlainIdToken(t) && INT_LABEL.test(lead) && isIntIdNum(t.value) && !RATE_PREFIX.test(lead24)) continue;
      // The later numbers of a label that names several: "Tables 2-5", "Figs. 3 and 4", "Sections 1, 2 and 4".
      // Never after a clause comma following a singular label ("In Table 1, 99.4%") or after an already-closed "and" list ("In Tables 1 and 2, 91.3").
      if (isPlainIdToken(t) && isDottedIdNum(t.value)) {
        const run = text.slice(Math.max(0, tokenStart - 48), tokenStart).match(/^(.*?)((?:\d+(?:\.\d+)*[a-z]?\s*,\s*)*(?:\d+(?:\.\d+)*[a-z]?\s*(?:,\s*(?:and\b|&)|\band\b|&|\bto\b|-)\s*|\d+(?:\.\d+)*[a-z]?\s*,\s*))$/s);
        if (run && /(?:§§?|\b(?:fig(?:ure)?s?|tab(?:le)?s?|eq(?:uation)?s?|sec(?:tion)?s?|app(?:endix|endices)?|alg(?:orithm)?s?|theorems|lemmas|propositions|corollaries|definitions|assumptions|steps|stages|levels|panels|rows|lines|refs)\.?)\s*$/.test(run[1])) {
          const trailingCommaOnly = /,\s*$/.test(run[2]) && !/,\s*(?:and\b|&)\s*$/.test(run[2]);
          const pluralHead = /(?:§§|s\.?|endices|ries)\s*$/.test(run[1]);
          if (!trailingCommaOnly || pluralHead) continue;
        }
      }
      // A year (1800–2099), unless written with a thousands separator, comparator, %, unit, Kelvin, or counted noun ("2048 tokens", "1850 patients").
      if (/^(1[89]|20)\d\d$/.test(t.value) && !t.cmp && !/[%x×]/.test(t.unitAfter) && !hasUnit(t.tail) && !hasUnit(t.tail.trimStart()) && !isKelvin(t) && !COUNTED_NOUN.test(t.tail) && !new RegExp(`(?<!\\d)${t.value[0]}[,\u2009\u202f]${t.value.slice(1)}(?!\\d)`).test(rawStr)) continue;
      untraced.push({ value: t.value, context: text.slice(Math.max(0, t.index - 30), t.index + t.length + 20).trim() });
    }
  };
  const visit = (n) => {
    if (n.text !== undefined) {
      const svgHost = closest(n, (p) => p.tag === "svg");
      if (svgHost && !closest(n, (p) => p.tag === "text" || p.tag === "tspan")) return;
      const mathHost = closest(n, (p) => p.tag === "math");
      if (mathHost) {
        const mnHost = closest(n, (p) => p.tag === "mn");
        if (!mnHost) return;
        checkTokenList(decode(n.text), mathHost, mnHost);
        return;
      }
      checkTokenList(decode(n.text), null, null);
      return;
    }
    if (skip(n)) return;
    for (const c of n.children || []) visit(c);
  };
  visit(bodyNode);
  // Also scan custom <style> blocks (excluding the template's own poster-style and poster-page) for CSS content: numbers.
  for (const sm of html.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi)) {
    if (/\bid\s*=\s*["']?poster-(?:style|page)\b/i.test(sm[1])) continue;
    for (const cm of sm[2].matchAll(/\bcontent\s*:\s*([^;}]+)/gi)) {
      const str = [...cm[1].matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'/g)].map((x) => x[1] ?? x[2] ?? "").join("");
      if (str) checkTokenList(str, null);
    }
  }
  for (const u of untraced) add("FAIL", "UNTRACED_NUMBER", `"${u.value}" has no claim: …${u.context}… (wrap it in data-claim with its claim's id, adding the claim to claims.json if it is new; or mark a non-finding data-noclaim)`);
  if (untraced.length) counts.untraced = untraced.length;
}

for (const n of statValues) {
  const inner = [n, ...[...walk(n)].slice(1)].some((x) => x.attrs && "data-claim" in x.attrs);
  if (!inner) add("FAIL", "UNTRACED_NUMBER", `headline number "${textOf(n).trim()}" has no data-claim`);
}

if (accepted.length && !items.some((i) => i.state === "FAIL")) {
  // Remove the mark only on the opening tags of the accepted claims, when the whole ledger and poster pass.
  let out = html;
  for (const id of new Set(accepted)) {
    const esc = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`<[^<>]*\\bdata-claim\\s*=\\s*(?:"${esc}"|'${esc}'|${esc}(?=[\\s/>]))[^<>]*>`, "g"), (tag) =>
      tag.replace(/\s+data-edited(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/gi, "")
        .replace(/\s+data-original(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/gi, ""));
  }
  if (out !== html) writeFileSync(unlinked(posterPath), out);
}
const fails = items.filter((i) => i.state === "FAIL");
const evidenceFails = fails.filter((i) => i.code !== "QUALIFIER_DROPPED");
const unsettled = items.filter((i) => i.state === "NOT_VERIFIED");
const evidence = {
  id: "evidence",
  state: evidenceFails.length ? "FAIL" : unsettled.length ? "NOT_VERIFIED" : "PASS",
  detail: evidenceFails.length ? `${evidenceFails.length} problem(s): ${evidenceFails.slice(0, 3).map((i) => i.message).join("; ")}`
    : unsettled.length ? `${unsettled.length} claim(s) not settled: ${unsettled.slice(0, 3).map((i) => i.message).join("; ")}`
      : `${counts.verified} verified against their sources, ${counts.derived} derived; ${bound.length} numbers on the poster match`,
};
const qualifiers = {
  id: "qualifiers",
  state: !ledger ? "NOT_VERIFIED" : qualifierItems.some((q) => q.state === "FAIL") ? "FAIL" : "PASS",
  detail: !ledger ? "no claims.json" : qualifierItems.length ? `${qualifierItems.filter((q) => q.state === "PASS").length} of ${qualifierItems.length} qualifiers kept beside their numbers` : "no qualifiers recorded",
};
// What no script can judge: whether each number's unit, baseline and conditions are the ones the poster states.
const humanReview = (ledger?.claims || []).filter((c) => c.id && (c.conditions || c.unit)).map((c) => ({ id: c.id, value: c.value, unit: c.unit || "", conditions: c.conditions || "" }));
const out = { humanReview, claimsFile: existsSync(claimsPath) ? claimsPath : null, checks: [evidence, qualifiers], counts, bound: bound.length, acceptedEdits: [...new Set(accepted)], items };
if (args.has("json")) console.log(JSON.stringify(out, null, 2));
else {
  for (const c of out.checks) console.log(`${c.state === "PASS" ? "✓" : c.state === "FAIL" ? "✗" : "?"} ${c.id}: ${c.detail}`);
  for (const i of items.filter((i) => i.state !== "PASS")) console.log(`   ${i.state === "FAIL" ? "✗" : "?"} [${i.code}] ${i.message}`);
  console.log(`claims: ${counts.verified} verified · ${counts.derived} derived · ${counts.unverified} unverified · ${counts.conflicting} conflicting · ${counts.userModified} user-modified · ${counts.notVerified} source not checked${counts.untraced ? ` · ${counts.untraced} untraced number(s)` : ""}`);
}
await finish(fails.length ? 1 : unsettled.length ? 3 : 0);
