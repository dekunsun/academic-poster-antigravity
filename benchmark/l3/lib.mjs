// Shared helpers for the L3 package. Node 18+, no dependencies.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

export const L3_DIR = dirname(fileURLToPath(import.meta.url));
export const TASKS_DIR = join(L3_DIR, "tasks");
export const SCHEMA_VERSION = "1.0";
export const TURN_SEPARATOR = /\n\s*---turn---\s*\n/;

export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
export const sha256File = (f) => sha256(readFileSync(f));
export const readJson = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };

export function walk(dir, base = dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const f = join(dir, name), st = statSync(f);
    if (st.isDirectory()) walk(f, base, out);
    else out.push({ path: relative(base, f).split(sep).join("/"), abs: f, size: st.size });
  }
  return out;
}
// One hash for a folder: paths and contents, in sorted order.
export function hashDir(dir) {
  const h = createHash("sha256");
  for (const f of walk(dir)) { h.update(f.path + "\0"); h.update(readFileSync(f.abs)); h.update("\0"); }
  return h.digest("hex");
}
export function listTasks(only) {
  const ids = readdirSync(TASKS_DIR).filter((n) => /^AP-\d{3}$/.test(n)).sort();
  return only ? ids.filter((id) => only.includes(id)) : ids;
}
export function loadTask(id) {
  const dir = join(TASKS_DIR, id), promptText = readFileSync(join(dir, "prompt.md"), "utf8");
  return {
    id, dir, inputs: join(dir, "inputs"), expected: readJson(join(dir, "expected.json")),
    turns: promptText.split(TURN_SEPARATOR).map((s) => s.trim()).filter(Boolean),
    prompt_hash: sha256(promptText), source_hash: hashDir(join(dir, "inputs")),
  };
}
export function parseArgs(argv, valued) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) { const k = a.slice(2); if (valued.includes(k)) out[k] = argv[++i]; else out[k] = true; }
    else out._.push(a);
  }
  return out;
}
export const num = (v) => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

// ---- text handling ----
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", minus: "−", times: "×", deg: "°", plusmn: "±", ndash: "–", mdash: "—", le: "≤", ge: "≥" };
export const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m));
// The poster as a reader sees it: the <article class="poster"> without scripts, styles and panel numbers.
export function posterBody(html) {
  const m = html.match(/<article[^>]*class="[^"]*\bposter\b[^"]*"[\s\S]*?<\/article>/i);
  return (m ? m[0] : html.replace(/^[\s\S]*?<body/i, "<body")).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
}
export { cleanInputFileText, normalizeSuperscripts, stripCsvDelimiters, verifyDerivedClaims } from "./derived.mjs";

const CJK_SEQ_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]{2,}/gu;
const CJK_ANY_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu;

export function visibleText(html) {
  return decode(posterBody(html).replace(/<span[^>]*class="[^"]*\bnum\b[^"]*"[^>]*>[^<]*<\/span>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
// Visible poster text for input-number grounding: strips pure affiliation superscripts inside .byline/.authors only,
// never in body panels, lead findings, tables or captions.
export function posterTextForNumbers(html) {
  const body = posterBody(html).replace(
    /<(p|div)\b([^>]*\bclass="[^"]*\b(?:byline|authors|affiliations)\b[^"]*"[^>]*)>([\s\S]*?)<\/\1>/gi,
    (_, tag, attrs, inner) => `<${tag}${attrs}>${inner.replace(/<sup\b[^>]*>[\s\d,*†‡§¶#–-]{1,15}<\/sup>/gi, " ")}</${tag}>`
  );
  return decode(body.replace(/<span[^>]*class="[^"]*\bnum\b[^"]*"[^>]*>[^<]*<\/span>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
export const squash = (s) => String(s).normalize("NFC").replace(/[\u2212\u2013\u2012]/g, "-").replace(/\s+/g, " ");
export const tight = (s) => squash(s).replace(/\s+/g, "");
// Numbers in running text: digits, valid 3-digit grouping commas, a decimal part. Sign and % are dropped for set comparison.
export function numbersIn(text) {
  const out = [];
  for (const m of squash(text).matchAll(/(?<![A-Za-z\d.#])(?:[1-9]\d{0,2}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?/g)) out.push(m[0].replace(/,/g, ""));
  return out;
}
// Distinct lexical units for PDF content-recall checks: >=4-char non-CJK words plus 3-char CJK n-grams (or 2-char runs).
export function posterLexicalUnits(text) {
  const s = squash(text);
  const units = new Set();
  for (const raw of s.replace(CJK_ANY_RE, " ").split(/\s+/)) {
    const w = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (w.length >= 4) units.add(w);
  }
  for (const m of s.matchAll(CJK_SEQ_RE)) {
    const chars = [...m[0]];
    if (chars.length <= 3) units.add(chars.join(""));
    else for (let i = 0; i <= chars.length - 3; i++) units.add(chars.slice(i, i + 3).join(""));
  }
  return [...units];
}
export function panelTitles(html) {
  return [...posterBody(html).matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => decode(m[1].replace(/<span[^>]*class="[^"]*\bnum\b[^"]*"[^>]*>[^<]*<\/span>/gi, "").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim());
}
export function panelTexts(html) {
  return [...posterBody(html).matchAll(/<section[^>]*class="[^"]*\bpanel\b[^"]*"[^>]*>([\s\S]*?)<\/section>/gi)].map((m) => decode(m[1].replace(/<span[^>]*class="[^"]*\bnum\b[^"]*"[^>]*>[^<]*<\/span>/gi, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim());
}
export function images(html) {
  const body = posterBody(html), qr = [...body.matchAll(/<figure[^>]*class="[^"]*\bqr\b[^"]*"[\s\S]*?<\/figure>/gi)].map((m) => m[0]).join(" ");
  return [...body.matchAll(/<img[^>]*\bsrc="([^"]+)"/gi)].map((m) => decodeURIComponent(m[1].split(/[?#]/)[0])).filter((src) => !qr.includes(`"${src}"`));
}
export function bandSizes(html) {
  return [...posterBody(html).matchAll(/<div[^>]*class="[^"]*\bband\b[^"]*"[^>]*>([\s\S]*?)(?=<div[^>]*class="[^"]*\bband\b|<\/main>)/gi)].map((m) => (m[1].match(/<section[^>]*class="[^"]*\bpanel\b/gi) || []).length);
}
export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...opts });
  return { ok: r.status === 0, status: r.status, stdout: r.stdout || "", stderr: r.stderr || "", missing: r.error?.code === "ENOENT" };
}
export function pdfFacts(pdf) {
  const info = run("pdfinfo", [pdf]);
  if (info.missing) return { available: false };
  if (!info.ok) return { available: true, readable: false, error: info.stderr.trim().slice(0, 200) };
  const size = info.stdout.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/), pages = info.stdout.match(/Pages:\s+(\d+)/);
  const layout = run("pdftotext", ["-layout", pdf, "-"]);
  const stream = run("pdftotext", [pdf, "-"]);
  const raw = run("pdftotext", ["-raw", pdf, "-"]);
  if (!layout.ok && !stream.ok && !raw.ok) {
    return { available: true, readable: false, error: (layout.stderr || stream.stderr || raw.stderr).trim().slice(0, 200) || "pdftotext failed" };
  }
  return {
    available: true, readable: true, pages: pages ? Number(pages[1]) : null,
    mm: size ? [Number(size[1]), Number(size[2])].map((pt) => Math.round((pt / 72) * 25.4 * 10) / 10) : null,
    metadata: info.stdout,
    text: layout.ok ? layout.stdout : (stream.ok ? stream.stdout : raw.stdout),
    streamText: stream.ok ? stream.stdout : null,
    rawText: raw.ok ? raw.stdout : null,
  };
}
