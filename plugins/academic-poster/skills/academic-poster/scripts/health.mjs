#!/usr/bin/env node
// The full check: layout and print (render.mjs), evidence (claims.mjs) and figure provenance (figures.mjs).
// Reports a quality score and the verification coverage separately, and the verdict:
// PRINT_READY only when nothing failed, every check ran, every claim is settled and the PDF's text was compared
// with the page. PDF_UNVERIFIED when all of that holds except the last: the files are exported and may be used,
// but nobody has checked that the PDF carries what the page shows (Poppler is missing, or pdftotext failed).
//
//   node health.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--manifest fig/figures.json] [--json]
//
// Exit: 0 PRINT_READY · 1 NEEDS_REPAIR · 2 usage error · 3 DRAFT or PDF_UNVERIFIED
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { SCRIPT_DIR, mmToPt, parseArgs, pdfPages, pdfTextLoss, PDF_TEXT_HELP, printChecks, sha256File, pictureHash, finish, smallLettering } from "./lib.mjs";

const USAGE = "usage: node health.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--manifest fig/figures.json] [--report <poster-report.json>] [--anonymous '<name>; <institution>; ...'] [--chrome <path>] [--json]\n  --report  the report render.mjs wrote, when it is not beside the poster (render.mjs --out <folder>)";
const args = parseArgs(process.argv.slice(2), ["claims", "sources", "manifest", "chrome", "report", "anonymous"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const poster = args.positional[0];
if (!poster || !existsSync(poster)) { console.error(USAGE); process.exit(2); }
// --anonymous must say what to look for. A check that searched for nothing would pass every poster, so an empty
// value, a list file that is not there, or the next flag taken as the value is a usage error, never a PASS.
let anonTerms = null;
if (process.argv.slice(2).some((a) => a === "--anonymous" || a.startsWith("--anonymous="))) {
  const stop = (m) => { console.error(`--anonymous: ${m}\n  give the names, institutions, lab, grant numbers and repository that would identify the authors:\n  --anonymous '<name>; <institution>; ...'   or   --anonymous @terms.txt  (one term a line)\n${USAGE}`); process.exit(2); };
  const given = args.get("anonymous");
  if (given === undefined || given === null || !String(given).trim()) stop("no terms were given");
  if (String(given).startsWith("--")) stop(`"${given}" is a flag, not a list of terms (the terms must follow --anonymous)`);
  let raw;
  if (String(given).startsWith("@")) {
    const file = String(given).slice(1);
    try { raw = readFileSync(file, "utf8").split(/\r?\n/); } catch { stop(`the list of terms could not be read: ${file}`); }
  } else raw = String(given).split(";");
  // A term must hold at least two letters or digits: "--", "..." or "·" would be found in every poster or in none,
  // and either way say nothing about who wrote it.
  const usable = (t) => (t.normalize("NFKC").match(/[\p{L}\p{N}]/gu) || []).length >= 2;
  const dropped = raw.map((t) => t.trim()).filter((t) => t && !usable(t));
  anonTerms = [...new Set(raw.map((t) => t.trim()).filter(usable))];
  if (!anonTerms.length) stop(`no term with two or more letters or digits was given${dropped.length ? ` (${dropped.map((t) => `"${t}"`).join(", ")} cannot be searched for)` : ""}, so nothing would be searched for`);
  if (dropped.length) console.error(`--anonymous: left out, because it has fewer than two letters or digits: ${dropped.map((t) => `"${t}"`).join(", ")}`);
}

const runJson = (script, argv) => {
  const r = spawnSync(process.execPath, [join(SCRIPT_DIR, script), ...argv, "--json"], { encoding: "utf8", maxBuffer: 1 << 26 });
  try { return { code: r.status, out: JSON.parse(r.stdout) }; }
  catch { return { code: r.status, out: null, err: (r.stderr || r.stdout || "").trim().split("\n").slice(-2).join(" ") }; }
};

// Render into a scratch folder with the layout kept, so the check changes nothing.
const render = runJson("render.mjs", [poster, "--layout", "keep", "--dry-run", "--no-png", ...(args.get("chrome") ? ["--chrome", args.get("chrome")] : [])]);
const claims = runJson("claims.mjs", [poster, ...(args.get("claims") ? ["--claims", args.get("claims")] : []), ...(args.get("sources") ? ["--sources", args.get("sources")] : [])]);
const figs = runJson("figures.mjs", ["--check", poster, ...(args.get("manifest") ? ["--manifest", args.get("manifest")] : [])]);

const checks = new Map();
const put = (id, state, detail) => checks.set(id, { id, state, detail });
if (render.out) { for (const c of render.out.checks) if (!["evidence", "qr", "print-size"].includes(c.id)) put(c.id, c.state, c.detail); }
else for (const id of ["overflow", "images", "figure-size", "fonts", "math-font", "placeholders", "active-content", "whitespace", "alignment", "density", "type", "figures", "colours", "resolution", "key-finding", "contrast"]) put(id, "NOT_VERIFIED", `render.mjs failed: ${render.err || "no output"}`);
// A wall of text. With the layout kept, a page that holds far too many words only shows as an overflow, which sends
// the author to the layout. Whether it is a wall is settled by trying: fit the page again in a dry run (nothing is
// written), and if it then fits only with type under the board's floor, density fails here as well. A page that is
// a line over and fits at readable type once laid out again stays an overflow and nothing more.
if (render.out?.facts?.wordsPerM2 > 1500 && checks.get("overflow")?.state === "FAIL" && checks.get("density")?.state !== "FAIL") {
  const refit = runJson("render.mjs", [poster, "--dry-run", "--no-png", "--no-pdf", ...(args.get("chrome") ? ["--chrome", args.get("chrome")] : [])]);
  const d = refit.out?.checks?.find((c) => c.id === "density");
  if (d?.state === "FAIL") put("density", "FAIL", `${d.detail} (measured by fitting the page again in a dry run: no layout holds this text at readable type)`);
}

// The PDF that will be printed is the file render.mjs exported, not a fresh render made for this check. It
// counts only if it is still the file that was exported and the poster has not changed since.
const posterAbs = resolve(poster), stemName = posterAbs.replace(/\.html?$/i, "");
// The report sits beside the poster unless render.mjs was given --out; then --report names it. The files a
// report lists are named relative to the report itself.
const reportFile = args.get("report") ? resolve(args.get("report")) : `${stemName}-report.json`;
const lastReport = (() => { try { return JSON.parse(readFileSync(reportFile, "utf8")); } catch { return null; } })();
const delivered = lastReport?.outputs?.pdf && { ...lastReport.outputs.pdf, path: resolve(dirname(reportFile), lastReport.outputs.pdf.path) };
const shortName = (p) => relative(dirname(posterAbs), p).split("\\").join("/");
const stages = { HTML_VALIDATED: false, PDF_EXPORTED: false, PDF_VERIFIED: false };
let textCompared = null, textWhy = null;
{
  let state = "NOT_VERIFIED", detail;
  if (args.get("report") && !lastReport) detail = `no report at ${args.get("report")}`;
  else if (!delivered || !existsSync(delivered.path)) detail = `no exported PDF: run render.mjs to export it, then run this check again${args.get("report") ? "" : " (if render.mjs was given --out, pass --report <folder>/<name>-report.json)"}`;
  else {
    stages.PDF_EXPORTED = true;
    if (sha256File(delivered.path) !== delivered.sha256) detail = `${shortName(delivered.path)} is not the file render.mjs exported (it changed afterwards): export it again`;
    else if (lastReport.source?.sha256 !== sha256File(posterAbs)) detail = "the poster changed after the PDF was exported: run render.mjs again";
    else if ((lastReport.source?.images || []).some((i) => i.sha256 && pictureHash(dirname(posterAbs), i.src) !== i.sha256))
      detail = `a picture changed after the PDF was exported (${(lastReport.source.images || []).filter((i) => i.sha256 && pictureHash(dirname(posterAbs), i.src) !== i.sha256).map((i) => i.src).join(", ")}): the PDF still shows the old one, so run render.mjs again`;
    else {
      const b = lastReport.board, { count, sizePt } = pdfPages(delivered.path);
      const want = b.bleedMm ? b.sheetIn.map((v) => v * 72) : b.mm.map(mmToPt);
      const tol = b.bleedMm ? 1.5 : /in$/i.test(b.name) ? 0.75 : mmToPt(0.2) + 0.75;
      const ok = count === 1 && sizePt && Math.abs(sizePt[0] - want[0]) <= tol && Math.abs(sizePt[1] - want[1]) <= tol;
      // The delivered PDF must carry the text the poster shows now.
      const loss = pdfTextLoss(delivered.path, render.out?.pageText || []);
      state = ok && !loss.unreadable && !loss.lost.length ? "PASS" : "FAIL"; stages.PDF_VERIFIED = ok && !loss.unreadable && !loss.lost.length && loss.ran;
      detail = `${shortName(delivered.path)}: ${count} page${count === 1 ? "" : "s"}, ${sizePt ? sizePt.map((v) => ((v / 72) * 25.4).toFixed(1)).join(" × ") : "?"} mm; board ${b.mm.join(" × ")} mm${b.bleedMm ? ` + ${b.bleedMm} mm bleed each side` : ""}`
        + (loss.unreadable ? `; ${loss.why}` : loss.lost.length ? `; ${loss.lost.length} block(s) of text on the page are not in the PDF (${loss.lost.slice(0, 3).map((t) => `"${t}"`).join("; ")}): ${PDF_TEXT_HELP}` : loss.ran ? "; the page's text is in the PDF" : `; the PDF's text was NOT compared with the page: ${loss.why}`);
      textCompared = loss.ran; textWhy = loss.why || null;
    }
  }
  put("print-size", state, detail);
}
const qr = render.out?.checks.find((c) => c.id === "qr");
if (claims.out) for (const c of claims.out.checks) put(c.id, c.state, c.detail);
else { const st = claims.code === 3 ? "NOT_VERIFIED" : "FAIL"; put("evidence", st, `claims.mjs failed: ${claims.err}`); put("qualifiers", st, "claims.mjs failed"); }
if (figs.out) put("figure-provenance", figs.out.state, figs.out.detail);
else put("figure-provenance", figs.code === 3 ? "NOT_VERIFIED" : "FAIL", `figures.mjs failed: ${figs.err}`);

// Lettering inside figures cropped from a PDF: about 7 pt in the paper, scaled by how large the crop prints.
{
  const mPath = args.get("manifest") ? resolve(args.get("manifest")) : join(dirname(resolve(poster)), "fig", "figures.json");
  let manifest = null; try { manifest = JSON.parse(readFileSync(mPath, "utf8")); } catch {}
  const fs = checks.get("figure-size");
  if (manifest && fs && fs.state === "PASS" && Array.isArray(render.out?.figures)) {
    const small = smallLettering(resolve(poster), render.out.figures, mPath);
    if (small.length) put("figure-size", "ADVICE", `figure lettering likely under 12 pt in print: ${small.join(", ")} (print the figure larger, or redraw it from its numbers)`);
  }
}

// Weights from references/checks.md. Checks with state "N/A" (such as math-font when the poster has no <math>)
// stay in the report and are excluded from the applicable denominator.
const WEIGHTS = {
  evidence: 20, qualifiers: 8, overflow: 10, images: 4, "figure-size": 4, "figure-provenance": 4, "print-size": 6, fonts: 4, "math-font": 2,
  "active-content": 4, placeholders: 4, whitespace: 4, alignment: 4, density: 4, type: 6, contrast: 10, "key-finding": 4, figures: 1.5, colours: 1, resolution: 1.5,
};
const VALUE = { PASS: 1, ADVICE: 0.5, FAIL: 0 };
const list = Object.keys(WEIGHTS).map((id) => checks.get(id) || { id, state: "NOT_VERIFIED", detail: "not run" });
const applicable = list.filter((c) => c.state !== "N/A");
const ran = applicable.filter((c) => c.state !== "NOT_VERIFIED");
const wRan = ran.reduce((t, c) => t + WEIGHTS[c.id], 0);
const qualityScore = wRan ? Math.round((100 * ran.reduce((t, c) => t + WEIGHTS[c.id] * VALUE[c.state], 0)) / wRan) : null;
const coverage = applicable.length ? +(ran.length / applicable.length).toFixed(3) : 1;
// Anonymous submission, checked only when asked for with --anonymous.
let anonymity = null;
if (anonTerms) {
  const terms = anonTerms;
  const html = readFileSync(poster, "utf8");
  const refs = { amp: "&", nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", shy: "\u00ad", ndash: "–", mdash: "—", zwnj: "\u200c", zwj: "\u200d" };
  const decode = (t) => t.replace(/&#x([0-9a-f]+);?|&#(\d+);?|&(\w+);/gi, (m, hex, dec, name) => { try { return hex || dec ? String.fromCodePoint(hex ? parseInt(hex, 16) : +dec) : refs[name.toLowerCase()] ?? m; } catch { return m; } });
  const comments = [...html.matchAll(/<!--([\s\S]*?)-->/g)].map((m) => m[1]).join(" \n ");
  const decodeCss = (css) => css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex) => { try { const cp = parseInt(hex, 16); return cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : " "; } catch { return " "; } })
    .replace(/(?:"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)')(?:\s*(?:"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'))+/g,
      (run) => [...run.matchAll(/"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'/g)].map((m) => m[1] ?? m[2] ?? "").join(""))
    .replace(/["']/g, "");
  const styles = decodeCss([...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join(" \n "));
  const pageHtml = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, " ");
  // Quote-aware tag reader so ">" inside quoted attributes (e.g. data-note="p > 0.05") never truncates a tag.
  const TAG_RE = /<\/?[a-zA-Z][\w:-]*(?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>/g;
  const stripTags = (s, rep) => decode(s.replace(TAG_RE, rep));
  const attrs = [...pageHtml.matchAll(TAG_RE)].filter((m) => !m[0].startsWith("</")).flatMap((tag) => [...tag[0].matchAll(/[\s"'\/]([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)].map((m) => decode(m[2] ?? m[3] ?? m[4] ?? ""))).join(" \n ");
  // The text with tags taken out three ways: as gaps, as nothing (a word cut by a tag), and with <sup> notes removed ("Dekun<sup>1</sup> Sun").
  const visible = stripTags(pageHtml, " "), joinedText = stripTags(pageHtml, "");
  const noSupText = stripTags(pageHtml.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, ""), " ");
  const places = [["the poster's text", visible], ["a link, picture name, label or other attribute", attrs]];
  let incompletePdf = false;
  if (delivered && existsSync(delivered.path)) {
    const r1 = spawnSync("pdftotext", [delivered.path, "-"], { encoding: "utf8", maxBuffer: 1 << 26 }), r2 = spawnSync("pdfinfo", [delivered.path], { encoding: "utf8" });
    incompletePdf = r1.status !== 0 || r2.status !== 0;
    if (r1.status === 0) places.push(["the exported PDF's text", r1.stdout]);
    if (r2.status === 0) places.push(["the exported PDF's document properties", r2.stdout.split("\n").filter((l) => /^(Title|Author|Subject|Keywords|Creator):/.test(l)).join(" \n ")]);
  }
  const ALIKE = { "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ј": "j", "ѕ": "s", "һ": "h", "ԁ": "d", "к": "k", "м": "m", "т": "t", "в": "b", "н": "h", "ο": "o", "α": "a", "ν": "v", "ι": "i", "κ": "k", "ρ": "p", "τ": "t", "υ": "u", "ı": "i", "ɡ": "g" };
  const squash = (t) => t.normalize("NFKC").replace(/[\u2018\u2019\u02BC\u02B9\u2032\u0060\u00B4]/g, "'").replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, "-").replace(/\p{Cf}/gu, "").toLowerCase().replace(/[а-яѐ-џԁοανικρτυıɡ]/g, (ch) => ALIKE[ch] ?? ch).replace(/\s+/g, " ");
  const searched = [...places, ["the poster's text", joinedText], ["the poster's text", noSupText], ["an HTML comment", comments], ["a style sheet", styles]].map(([where, text]) => [where, squash(text)]);
  const found = [], advice = [];
  for (const term of terms) for (const [where, text] of searched) if (text.includes(squash(term).trim())) { found.push(`"${term}" in ${where}`); break; }
  const all = places.map(([, t]) => t).join(" \n ");
  const email = all.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/); if (email) found.push(`an e-mail address (${email[0]})`);
  const repo = all.match(/\b(?:github\.com|gitlab\.com|bitbucket\.org|huggingface\.co|orcid\.org)\/[\w.-]+/i); if (repo) found.push(`an address that names an account (${repo[0]})`);
  if (/\bclass\s*=\s*(?:"[^"]*\bqr\b[^"]*"|'[^']*\bqr\b[^']*'|qr(?=[/\s>]))/i.test(pageHtml)) found.push("a QR code (it leads to a page that can identify the authors)");
  // Check every element carrying class "byline", regardless of tag, attribute order, extra classes, or multiplicity.
  const ANON_ANCHOR = /\b(?:anonymous|anonymi[sz]ed|double[- ]blind|blind\s+(?:peer\s+)?review|under\s+(?:peer\s+)?review|withheld|(?:paper|submission|manuscript)\s*(?:id|no\.?|number|#)\s*:?\s*\d+)\b/i;
  const ANON_ONLY = /^(?:(?:anonymous|anonymi[sz]ed|authors?|author\(s\)|names?|affiliations?|institutions?|and|withheld|omitted|redacted|submitted|submission|under|for|in|double[- ]blind|single[- ]blind|blind|peer|review|(?:(?:paper|submission|manuscript)\s*(?:id|no\.?|number|#)?\s*:?\s*\d+))[\s·,|;:/()–—-]*)+$/i;
  const allTags = [...pageHtml.matchAll(TAG_RE)];
  for (let ti = 0; ti < allTags.length; ti++) {
    const openTag = allTags[ti][0];
    if (openTag.startsWith("</") || openTag.endsWith("/>")) continue;
    if (!/\bclass\s*=\s*(?:"[^"]*\bbyline\b[^"]*"|'[^']*\bbyline\b[^']*'|byline(?=[\s/>]))/i.test(openTag)) continue;
    const tag = openTag.match(/^<([a-zA-Z][\w:-]*)/)?.[1]?.toLowerCase();
    if (!tag) continue;
    const contentStart = allTags[ti].index + openTag.length;
    let depth = 1, contentEnd = pageHtml.length;
    for (let tj = ti + 1; tj < allTags.length; tj++) {
      const tStr = allTags[tj][0], tName = tStr.match(/^<\/?([a-zA-Z][\w:-]*)/)?.[1]?.toLowerCase();
      if (tName !== tag) continue;
      if (tStr.startsWith("</")) { depth--; if (depth === 0) { contentEnd = allTags[tj].index; break; } }
      else if (!tStr.endsWith("/>")) depth++;
    }
    const bylineClean = stripTags(pageHtml.slice(contentStart, contentEnd), " ").replace(/\s+/g, " ").trim();
    if (bylineClean && (!ANON_ANCHOR.test(bylineClean) || !ANON_ONLY.test(bylineClean))) {
      found.push(`an author line ("${bylineClean.slice(0, 60)}")`);
      break;
    }
  }
  for (const [re, what] of [[/acknowledg/i, "an acknowledgement"], [/\b(?:funded|supported) by\b|\bgrant\s+(?:no\.?|number|#)?\s*[\w-]*\d/i, "a funding statement or grant number"], [/\b(?:our|my) (?:previous|prior|earlier|recent) (?:work|paper|study)\b|\bwe (?:previously|earlier) (?:showed|proposed|introduced)\b/i, "a self-citation in the first person"]]) { const m = visible.match(re); if (m) advice.push(`${what} ("${visible.slice(Math.max(0, m.index - 20), m.index + 50).replace(/\s+/g, " ").trim()}")`); }
  if (incompletePdf) found.push("PDF anonymity check incomplete: verify pdftotext and pdfinfo, then rerun");
  anonymity = { id: "anonymity", state: found.length ? "FAIL" : advice.length ? "ADVICE" : "PASS", terms: terms.length,
    detail: found.length ? `anonymity check failed: ${found.join("; ")}${advice.length ? `; also check ${advice.join("; ")}` : ""}`
      : advice.length ? `none of the ${terms.length} term(s) given was found; check by eye: ${advice.join("; ")}`
        : `none of the ${terms.length} term(s) given, and no e-mail address, account address, QR code or author line, was found${delivered && existsSync(delivered.path) ? " in the poster or its PDF" : " in the poster (no exported PDF to search)"}. Searched: the poster's text, every attribute (links, picture names, alt, title, aria-label), comments and style sheets${delivered && existsSync(delivered.path) ? ", the PDF's text and properties" : ""}; case, spacing, tags, invisible characters and look-alike letters are ignored. Terms are matched as given: add surnames alone, initials and short forms. Pictures are not read: look at each figure for names, logos and watermarks` };
}
const counts = claims.out?.counts || null;
const unsettled = counts ? counts.unverified + counts.conflicting + counts.userModified + counts.notVerified : null;
const failed = [...applicable, ...(anonymity ? [anonymity] : []), ...(qr?.state === "FAIL" ? [qr] : [])].filter((c) => c.state === "FAIL");
// Everything passed and ran, but the exported PDF's text could not be compared with the page: not print-ready.
const verdict = failed.length ? "NEEDS_REPAIR" : coverage === 1 && unsettled === 0 ? (textCompared === false ? "PDF_UNVERIFIED" : "PRINT_READY") : "DRAFT";
const unverifiedCount = applicable.length - ran.length;
const why = verdict === "PRINT_READY" ? "every hard gate passed, every check ran, every claim is settled and the PDF's text was compared with the page"
  : verdict === "PDF_UNVERIFIED" ? `every check passed and the PDF is exported, but its text was not compared with the page (${textWhy}). Install Poppler (pdftotext) and run health.mjs again; until then open the PDF beside the preview and compare every panel and caption yourself`
  : failed.length ? `${failed.length} check(s) failed: ${failed.map((c) => c.id).join(", ")}` + (failed.some((c) => c.id === "overflow") ? ` — Do not print: ${(render.out?.facts?.overflow || []).map((o) => `"${o.panel}" is ${o.px}px too tall${o.lines ? ` (about ${Math.max(1, Math.round(o.lines))} line${Math.round(o.lines) > 1 ? "s" : ""} of its text)` : ""}`).join("; ") || "content overflows or overlaps"}. Ways out: (1) cut that much text there, then render.mjs --layout keep (nothing else on the page changes); (2) render.mjs with no --layout (the page is fitted again: boundaries and type size can move a little, panels keep their order); (3) render.mjs --layout rows on a copy (your columns stay; the type can come out smaller). Then run health.mjs again.` : "")
    : `${unverifiedCount ? `${unverifiedCount} check(s) could not run (${applicable.filter((c) => c.state === "NOT_VERIFIED").map((c) => c.id).join(", ")})` : ""}${unsettled ? `${unverifiedCount ? "; " : ""}${unsettled} claim(s) not settled` : ""}`;

stages.HTML_VALIDATED = !!render.out && applicable.filter((c) => c.id !== "print-size").every((c) => c.state === "PASS" || c.state === "ADVICE") && qr?.state !== "FAIL";
const report = {
  verdict, why,
  stages,
  deliverable: stages.PDF_VERIFIED ? { pdf: shortName(delivered.path), sha256: delivered.sha256 } : null,
  qualityScore, coverage,
  warning: coverage < 1 ? `Coverage is ${Math.round(coverage * 100)}%: the quality score covers only the checks that ran. This poster is not verified.`
    : textCompared === false ? `PDF_UNVERIFIED: the PDF's text was not compared with the page (${textWhy}). Every other check ran. This is not PRINT_READY: open the PDF and look at every panel and caption before printing.` : null,
  pdfTextCompared: textCompared,
  board: render.out?.board || null,
  claims: counts,
  checks: list,
  // Checks outside the required set. They do not count towards coverage, so they are shown on their own.
  ...(anonymity ? { anonymity } : {}),
  optional: { qr: qr || { id: "qr", state: "NOT_VERIFIED", detail: "no QR code found on the poster, or the page was not rendered" } },
  qr: qr || null,
  // How the checks were run, apart from what they found.
  run: { browser: render.out?.browser ?? null, browserSandbox: render.out?.browserSandbox ?? null, exportedWithSandbox: lastReport?.browserSandbox ?? null },
  summary: {
    requiredChecks: `${ran.length}/${applicable.length}`,
    numericEvidence: counts ? `${counts.verified + counts.derived}/${counts.verified + counts.derived + unsettled}` : "not checked",
    figureProvenance: checks.get("figure-provenance")?.state ?? "NOT_VERIFIED",
    pdfDimensions: stages.PDF_VERIFIED ? "verified" : "not verified",
    qrDecoding: qr ? (qr.state === "PASS" ? "verified" : qr.state === "FAIL" ? "failed" : "not verified") : "no QR code checked",
    browserSandbox: render.out?.browserSandbox === true ? "on" : render.out?.browserSandbox === false ? "off (allowed by ACADEMIC_POSTER_ALLOW_UNSANDBOXED)" : "not started",
  },
};
if (args.has("json")) console.log(JSON.stringify(report, null, 2));
else {
  if (report.warning) console.log(`! ${report.warning}`);
  console.log(`${verdict} · quality ${qualityScore ?? "n/a"}/100 · required checks ${ran.length}/${applicable.length} ran (coverage ${Math.round(coverage * 100)}%)`);
  printChecks(list);
  if (anonymity) console.log(`${anonymity.state === "PASS" ? "✓" : anonymity.state === "FAIL" ? "✗" : "!"} anonymity (asked for): ${anonymity.detail}`);
  console.log(`optional, not part of coverage: QR decoding ${report.summary.qrDecoding}${qr ? ` (${qr.detail})` : ""}`);
  console.log(`browser sandbox: ${report.summary.browserSandbox}${report.run.browser ? ` (${report.run.browser})` : ""}`);
  if (counts) console.log(`claims: ${counts.verified} verified · ${counts.derived} derived · ${counts.unverified} unverified · ${counts.conflicting} conflicting · ${counts.userModified} user-modified · ${counts.notVerified} source not checked`);
  console.log(`stages: ${Object.entries(stages).map(([k, v]) => `${v ? "✓" : "·"} ${k}`).join("  ")}${report.deliverable ? `\n   final PDF: ${report.deliverable.pdf}` : ""}`);
  if (claims.out?.humanReview?.length) console.log(`confirm by hand: the unit, baseline and conditions of ${claims.out.humanReview.length} claim(s) (listed in claims.mjs --json, humanReview)`);
  console.log(`→ ${why}`);
}
await finish(verdict === "PRINT_READY" ? 0 : verdict === "NEEDS_REPAIR" ? 1 : 3);
