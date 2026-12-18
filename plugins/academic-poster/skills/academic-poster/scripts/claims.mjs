#!/usr/bin/env node
// Check every number on a poster against claims.json, and every Verified claim against its source file.
//
//   node claims.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--json]
//
// The status written in claims.json is a claim about the evidence; this script tests it. A Verified quote must be
// in its source file (ignoring Markdown emphasis, table pipes and line breaks) and must contain the value. A source
// that cannot be opened is NOT_VERIFIED, never a pass.
// Exit: 0 pass · 1 a check failed · 2 usage error · 3 nothing failed but something could not be verified.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { parseArgs } from "./lib.mjs";

const USAGE = "usage: node claims.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--json]";
const args = parseArgs(process.argv.slice(2), ["claims", "sources"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const posterPath = args.positional[0];
if (!posterPath || !existsSync(posterPath)) { console.error(USAGE); process.exit(2); }
const posterDir = dirname(resolve(posterPath));
const claimsPath = resolve(args.get("claims") || [join(posterDir, "claims.json"), join(posterDir, "..", "claims.json")].find(existsSync) || join(posterDir, "claims.json"));

/* ---------- A small HTML reader: elements, attributes and text, enough for the template ---------- */
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
function parseHtml(src) {
  const root = { tag: "#root", attrs: {}, children: [], parent: null };
  let cur = root;
  const re = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+)/g;
  for (const m of src.matchAll(re)) {
    if (m[0].startsWith("<!--") || m[1]) continue;
    if (m[4] !== undefined) { cur.children.push({ text: m[4] }); continue; }
    const tag = m[2].toLowerCase();
    if (m[0].startsWith("</")) {
      let n = cur; while (n && n.tag !== tag) n = n.parent;
      if (n && n.parent) cur = n.parent;
      continue;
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
const textOf = (n) => (n.text !== undefined ? decode(n.text) : n.children.map(textOf).join(n.tag === "li" || n.tag === "p" || n.tag === "br" ? " " : ""));
const hasClass = (n, c) => (n.attrs?.class || "").split(/\s+/).includes(c);
function* walk(n) { yield n; for (const c of n.children || []) if (c.tag) yield* walk(c); }
const closest = (n, pred) => { for (let p = n; p; p = p.parent) if (p.tag && pred(p)) return p; return null; };

/* ---------- Normalising text and numbers ---------- */
// Same text for matching: no Markdown emphasis, no table pipes or bullets, one kind of dash and minus, single spaces.
const plain = (s) => String(s)
  .replace(/[\u2212\u2012\u2013\u2014]/g, "-").replace(/[\u00a0\u2009\u202f\u2007]/g, " ")
  .replace(/[*_`]/g, "").replace(/\|/g, " ").replace(/^\s*[-+>#]+\s+/gm, " ")
  .replace(/\$([^$]*)\$/g, "$1").replace(/\\(?:rightarrow|to)\b/g, "→")
  .replace(/\s+/g, " ").trim().toLowerCase();
// Numbers as written. 1,234 is 1234 (commas or thin spaces only, so table cells "1.76 312.0" stay apart).
// A minus counts only when it is not a hyphen inside a name: "GPT-4" and "rank-256" are 4 and 256.
// Number words (one … twenty, thirty … ninety, hundred) count as numbers, so "nine" never matches "eight".
const WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, twice: 2, thrice: 3, half: 0.5, single: 1, double: 2, triple: 3 };
const WORD_RE = new RegExp(`\\b(${Object.keys(WORDS).join("|")})\\b`, "g");
function numberTokens(raw) {
  const s = plain(String(raw).replace(/(\d)[\u2009\u202f](?=\d{3}\b)/g, "$1")).replace(/(?<![\d.])(\d{1,3})((?:,\d{3})+)(?![\d])/g, (_, a, b) => a + b.replace(/,/g, ""));
  const out = [];
  for (const m of s.matchAll(/(-?)(\d+(?:\.\d+)?)/g)) {
    const before = s[m.index - 1] || " ", after = s[m.index + m[0].length] || " ";
    if (/[\d.]/.test(before)) continue; // the tail of something else, e.g. a version 1.2.3
    const minus = m[1] && !/[\p{L}\d)\]]/u.test(before);
    const num = m[2].replace(/^0+(?=\d)/, "");
    const named = /[\p{L}@#_]/u.test(before); // GPT-4, L2, x86, rank-256, hit@50
    out.push({ value: (minus ? "-" : "") + num, index: m.index, length: m[0].length, named: !!named, unitAfter: after });
  }
  for (const m of s.matchAll(WORD_RE)) out.push({ value: String(WORDS[m[1]]), index: m.index, length: m[0].length, named: false, word: true });
  return { text: s, tokens: out };
}
const numbers = (s) => numberTokens(s).tokens.map((t) => t.value);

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

const counts = { verified: 0, derived: 0, unverified: 0, conflicting: 0, userModified: 0, notVerified: 0 };
const qualifierItems = [];

if (ledger) {
  const claims = Array.isArray(ledger.claims) ? ledger.claims : [];
  const byId = new Map();
  const sourceRoot = args.get("sources") ? resolve(args.get("sources"))
    : ledger.sources?.root ? (isAbsolute(ledger.sources.root) ? ledger.sources.root : resolve(dirname(claimsPath), ledger.sources.root)) : null;
  const rootOk = sourceRoot && existsSync(sourceRoot) && statSync(sourceRoot).isDirectory();
  const fileCache = new Map();
  const readSource = (rel) => {
    if (!rootOk) return null;
    const p = resolve(sourceRoot, rel);
    if (!p.startsWith(resolve(sourceRoot))) return null;
    if (!fileCache.has(p)) {
      const raw = existsSync(p) && statSync(p).isFile() ? readFileSync(p, "utf8") : null;
      // A word broken across lines ("evalu-\nation") matches either way.
      fileCache.set(p, raw === null ? null : [plain(raw), plain(raw.replace(/(\p{L})-[ \t]*\r?\n\s*(?=\p{L})/gu, "$1"))]);
    }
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
          add("NOT_VERIFIED", "SOURCE_UNAVAILABLE", `${label}: cannot open ${src.file}${rootOk ? "" : sourceRoot ? ` (no folder ${sourceRoot})` : " (no sources root: set sources.root in claims.json or pass --sources)"}`, { id: c.id });
          counts.notVerified++; break;
        }
        const parts = String(src.quote).split(/\.\.\.|…/).map(plain).filter((p) => p.length > 0);
        // Parts of a quote split with ... must appear in order, within a short stretch of the source.
        // (PDF text can interleave figure labels, so every occurrence of the first part is tried.)
        const inOrder = (t) => {
          if (!t.includes(parts[0])) return parts[0];
          let worst = parts[parts.length - 1];
          for (let start = t.indexOf(parts[0]); start >= 0; start = t.indexOf(parts[0], start + 1)) {
            let at = start + parts[0].length, ok = true;
            for (const p of parts.slice(1)) { const i = t.indexOf(p, at); if (i < 0 || i - start > 3000) { ok = false; worst = p; break; } at = i + p.length; }
            if (ok) return null;
          }
          return worst;
        };
        const miss = text.map(inOrder);
        if (miss.every((m) => m !== null)) { add("FAIL", "QUOTE_NOT_IN_SOURCE", `${label}: the quote is not in ${src.file}${parts.length > 1 ? " (in this order, close together)" : ""}: "${miss[0].slice(0, 90)}"`, { id: c.id }); counts.conflicting++; break; }
        const want = numbers(c.value), haveList = numbers(src.quote), have = new Set(haveList);
        // A value may be the quoted number rounded to fewer decimals (45.837 shown as 45.8).
        const rounds = (n) => { const d = (n.split(".")[1] || "").length; return haveList.some((h) => (h.split(".")[1] || "").length > d && Math.abs(+(+h).toFixed(d) - +n) < 1e-9); };
        const absent = want.filter((n) => !have.has(n) && !have.has(n.replace(/^-/, "")) && !rounds(n) && !rounds(n.replace(/^-/, "")));
        // For a table row, source.cell (1-based, counting non-empty cells split by | or 2+ spaces) pins the column.
        if (!absent.length && Number.isInteger(src.cell)) {
          const cells = String(src.quote).split(/\s*\|\s*|\s{2,}/).map((x) => x.trim()).filter(Boolean);
          const cell = cells[src.cell - 1];
          const inCell = cell != null && (() => { const h = numbers(cell); return want.every((n) => h.includes(n) || h.includes(n.replace(/^-/, "")) || h.some((x) => (x.split(".")[1] || "").length > (n.split(".")[1] || "").length && Math.abs(+(+x).toFixed((n.split(".")[1] || "").length) - +n) < 1e-9)); })();
          if (!inCell) { add("FAIL", "WRONG_CELL", `${label}: cell ${src.cell} of the quoted row is "${cell ?? "missing"}", not ${c.value}`, { id: c.id }); counts.conflicting++; break; }
        }
        if (absent.length) { add("FAIL", "VALUE_NOT_IN_QUOTE", `${label}: ${absent.join(", ")} is not in its quote from ${src.file}`, { id: c.id }); counts.conflicting++; break; }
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
  // Derived claims: the formula must reproduce the value from settled inputs.
  const numOf = (c) => { const n = numbers(c.value); return n.length === 1 ? +n[0] : NaN; };
  let pending = claims.filter((c) => c.status === "Derived");
  for (let pass = 0; pass < 5 && pending.length; pass++) {
    const next = [];
    for (const c of pending) {
      const d = c.derived || {}, label = `${c.id} (${c.value})`;
      const from = Array.isArray(d.from) ? d.from : [];
      if (!from.length || !d.formula) { add("FAIL", "DERIVED_SPEC", `${label} needs derived.from and derived.formula`, { id: c.id }); counts.conflicting++; continue; }
      if (from.some((id) => byId.get(id)?.status === "Derived" && !settled.has(id))) { next.push(c); continue; }
      const bad = from.filter((id) => !["Verified", "Derived"].includes(settled.get(id)));
      if (bad.length) { add(bad.some((id) => !byId.has(id)) ? "FAIL" : "NOT_VERIFIED", "DERIVED_INPUT", `${label} depends on ${bad.join(", ")}, which ${bad.length > 1 ? "are" : "is"} not verified`, { id: c.id }); counts.notVerified++; continue; }
      let expr = String(d.formula);
      for (const id of [...from].sort((a, b) => b.length - a.length)) expr = expr.split(id).join(`(${numOf(byId.get(id))})`);
      if (!/^[\d\s.+\-*/()eE]+$/.test(expr)) { add("FAIL", "DERIVED_FORMULA", `${label}: formula may use + - * / ( ), numbers and claim ids only`, { id: c.id }); counts.conflicting++; continue; }
      let got; try { got = Function(`"use strict"; return (${expr});`)(); } catch { got = NaN; }
      const decimals = Number.isInteger(d.decimals) ? d.decimals : (String(numbers(c.value)[0] || "").split(".")[1] || "").length;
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
    if ("data-edited" in n.attrs && n.attrs["data-edited"] === "true") add("NOT_VERIFIED", "EDITED_ON_POSTER", `${id} was edited in the browser: "${shown}"; re-check it and update claims.json`, { id });
    if (!plain(shown).includes(plain(c.value))) add("FAIL", "SHOWN_DIFFERS", `${id}: the poster shows "${shown}", the record says "${c.value}"`, { id });
    // A qualifier must sit with its number: the same sentence block, list item, stat card or table row
    // (a table's caption and header row count for every row).
    const NEAR = new Set(["p", "li", "tr", "figcaption", "caption", "dd", "h1", "h2", "h3", "blockquote"]);
    const block = closest(n, (p) => NEAR.has(p.tag) || ["stat", "callout", "note", "lede"].some((k) => hasClass(p, k))) || closest(n, (p) => hasClass(p, "panel") || hasClass(p, "masthead")) || bodyNode;
    let nearText = textOf(block);
    if (block.tag === "tr") { const table = closest(block, (p) => p.tag === "table"); if (table) nearText += " " + [...walk(table)].filter((x) => x.tag === "caption" || x.tag === "thead" || x.tag === "th").map(textOf).join(" "); const fig = table && closest(table, (p) => p.tag === "figure"); if (fig) nearText += " " + [...walk(fig)].filter((x) => x.tag === "figcaption").map(textOf).join(" "); }
    // A table or a group of stat cards also takes the sentence right before it, which frames all of it.
    const group = closest(n, (p) => p.tag === "table" || hasClass(p, "stats"));
    if (group?.parent) { const sibs = group.parent.children.filter((x) => x.tag); const prev = sibs[sibs.indexOf(group) - 1]; if (prev && !hasClass(prev, "stats") && prev.tag !== "table") nearText += " " + textOf(prev); }
    // So does the panel's lead sentence (.lede), which frames the whole panel.
    const panel = closest(n, (p) => hasClass(p, "panel"));
    if (panel) nearText += " " + [...walk(panel)].filter((x) => hasClass(x, "lede")).map(textOf).join(" ");
    nearText = plain(nearText);
    for (const q of c.qualifiers || []) {
      const ok = nearText.includes(plain(q));
      qualifierItems.push({ state: ok ? "PASS" : "FAIL", id, qualifier: q });
      if (!ok) add("FAIL", "QUALIFIER_DROPPED", `${id}: "${q}" is not beside "${shown}" (same sentence, list item, card or table row, or the panel's lead sentence)`, { id });
    }
  }
}

// Every other number in the poster's visible text must be the value of some claim. Exempt: panel numbers,
// figure and table labels ("Fig. 3", "Table 2"), names with digits (GPT-4, L2, 3D), maths, and anything inside
// an element marked data-noclaim (use it only for numbers that are not findings: dates, section numbers).
if (ledger) {
  const claimValues = new Set((ledger.claims || []).flatMap((c) => numbers(c.value || "")));
  const SKIP_TAGS = new Set(["script", "style", "math", "svg", "img", "title", "head", "template", "noscript"]);
  const skip = (n) => (n.tag && SKIP_TAGS.has(n.tag)) || n.tag === "sub" || (n.tag === "sup" && textOf(n).trim().length <= 3 && closest(n, (p) => hasClass(p, "masthead") || hasClass(p, "authors"))) || (n.attrs && ("data-claim" in n.attrs || "data-noclaim" in n.attrs || hasClass(n, "num") || hasClass(n, "toolbar") || hasClass(n, "qr") || (n.attrs["aria-hidden"] === "true")));
  const LABEL = /(?:§|\b(?:arxiv|doi|isbn)\s*:?|\b(?:fig(?:ure)?s?|tab(?:le)?s?|eq(?:uation)?s?|sec(?:tion)?s?|§|app(?:endix)?|alg(?:orithm)?|thm|theorem|lemma|corollary|prop(?:osition)?|def(?:inition)?|step|stage|level|track|panel|phase|part|round|ref|chapter|line|row|col(?:umn)?|version)\.?)\s*$/;
  const untraced = [];
  const visit = (n) => {
    if (n.text !== undefined) {
      const { text, tokens } = numberTokens(decode(n.text));
      for (const t of tokens) {
        if (t.named || t.word) continue;
        if (/^\p{L}/u.test(t.unitAfter) && !/^[x×]\b/i.test(t.unitAfter + text.slice(t.index + t.length + 1, t.index + t.length + 2))) continue; // 3D, 27B, 4o are names; 2x counts
        const lead = text.slice(Math.max(0, t.index - 14), t.index);
        if (LABEL.test(lead)) continue;
        if (/^(1[89]|20)\d\d$/.test(t.value) && !/[%x×]/.test(t.unitAfter)) continue; // a year
        const v = t.value.replace(/^-/, "");
        if (claimValues.has(t.value) || claimValues.has(v)) continue;
        untraced.push({ value: t.value, context: text.slice(Math.max(0, t.index - 30), t.index + t.length + 20).trim() });
      }
      return;
    }
    if (skip(n)) return;
    for (const c of n.children || []) visit(c);
  };
  visit(bodyNode);
  for (const u of untraced) add("FAIL", "UNTRACED_NUMBER", `"${u.value}" has no claim: …${u.context}… (add it to claims.json and wrap it in data-claim, or mark a non-finding data-noclaim)`);
  if (untraced.length) counts.untraced = untraced.length;
}

for (const n of statValues) {
  const inner = [n, ...[...walk(n)].slice(1)].some((x) => x.attrs && "data-claim" in x.attrs);
  if (!inner) add("FAIL", "UNTRACED_NUMBER", `headline number "${textOf(n).trim()}" has no data-claim`);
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
const out = { claimsFile: existsSync(claimsPath) ? claimsPath : null, checks: [evidence, qualifiers], counts, bound: bound.length, items };
if (args.has("json")) console.log(JSON.stringify(out, null, 2));
else {
  for (const c of out.checks) console.log(`${c.state === "PASS" ? "✓" : c.state === "FAIL" ? "✗" : "?"} ${c.id}: ${c.detail}`);
  for (const i of items.filter((i) => i.state !== "PASS")) console.log(`   ${i.state === "FAIL" ? "✗" : "?"} [${i.code}] ${i.message}`);
  console.log(`claims: ${counts.verified} verified · ${counts.derived} derived · ${counts.unverified} unverified · ${counts.conflicting} conflicting · ${counts.userModified} user-modified · ${counts.notVerified} source not checked${counts.untraced ? ` · ${counts.untraced} untraced number(s)` : ""}`);
}
process.exit(fails.length ? 1 : unsettled.length ? 3 : 0);
