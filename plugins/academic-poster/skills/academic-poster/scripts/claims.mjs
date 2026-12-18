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
// Numbers as written: 1,234 and 1 234 are 1234; a leading minus or unicode minus counts.
const numbers = (s) => [...plain(s).replace(/(\d)[, ](?=\d{3}\b)/g, "$1").matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => m[0].replace(/^-0+(?=\d)/, "-").replace(/^0+(?=\d)/, ""));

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
    if (!fileCache.has(p)) fileCache.set(p, existsSync(p) && statSync(p).isFile() ? plain(readFileSync(p, "utf8")) : null);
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
        const missing = parts.filter((p) => !text.includes(p));
        if (missing.length) { add("FAIL", "QUOTE_NOT_IN_SOURCE", `${label}: the quote is not in ${src.file}: "${missing[0].slice(0, 90)}"`, { id: c.id }); counts.conflicting++; break; }
        const want = numbers(c.value), have = new Set(numbers(src.quote));
        const absent = want.filter((n) => !have.has(n) && !have.has(n.replace(/^-/, "")));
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
    const area = closest(n, (p) => hasClass(p, "panel") || hasClass(p, "masthead")) || bodyNode;
    const areaText = plain(textOf(area));
    for (const q of c.qualifiers || []) {
      const ok = areaText.includes(plain(q));
      qualifierItems.push({ state: ok ? "PASS" : "FAIL", id, qualifier: q });
      if (!ok) add("FAIL", "QUALIFIER_DROPPED", `${id}: "${q}" is missing from the ${hasClass(area, "masthead") ? "masthead" : "panel"} that shows it`, { id });
    }
  }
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
  console.log(`claims: ${counts.verified} verified · ${counts.derived} derived · ${counts.unverified} unverified · ${counts.conflicting} conflicting · ${counts.userModified} user-modified · ${counts.notVerified} source not checked`);
}
process.exit(fails.length ? 1 : unsettled.length ? 3 : 0);
