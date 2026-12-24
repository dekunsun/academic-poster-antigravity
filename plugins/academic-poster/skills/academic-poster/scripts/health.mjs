#!/usr/bin/env node
// The full check: layout and print (render.mjs), evidence (claims.mjs) and figure provenance (figures.mjs).
// Reports a quality score and the verification coverage separately, and the verdict:
// PRINT_READY only when nothing failed, every check ran and every claim is settled.
//
//   node health.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--manifest fig/figures.json] [--json]
//
// Exit: 0 PRINT_READY · 1 NEEDS_REPAIR · 2 usage error · 3 DRAFT
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { SCRIPT_DIR, mmToPt, parseArgs, pdfPages, printChecks, sha256File, finish, smallLettering } from "./lib.mjs";

const USAGE = "usage: node health.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--manifest fig/figures.json] [--report <poster-report.json>] [--anonymous '<name>; <institution>; ...'] [--chrome <path>] [--json]\n  --report  the report render.mjs wrote, when it is not beside the poster (render.mjs --out <folder>)";
const args = parseArgs(process.argv.slice(2), ["claims", "sources", "manifest", "chrome", "report", "anonymous"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const poster = args.positional[0];
if (!poster || !existsSync(poster)) { console.error(USAGE); process.exit(2); }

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
else for (const id of ["overflow", "images", "figure-size", "fonts", "placeholders", "active-content", "whitespace", "alignment", "density", "type", "figures", "colours", "resolution", "key-finding", "contrast"]) put(id, "NOT_VERIFIED", `render.mjs failed: ${render.err || "no output"}`);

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
{
  let state = "NOT_VERIFIED", detail;
  if (args.get("report") && !lastReport) detail = `no report at ${args.get("report")}`;
  else if (!delivered || !existsSync(delivered.path)) detail = `no exported PDF: run render.mjs to export it, then run this check again${args.get("report") ? "" : " (if render.mjs was given --out, pass --report <folder>/<name>-report.json)"}`;
  else {
    stages.PDF_EXPORTED = true;
    if (sha256File(delivered.path) !== delivered.sha256) detail = `${shortName(delivered.path)} is not the file render.mjs exported (it changed afterwards): export it again`;
    else if (lastReport.source?.sha256 !== sha256File(posterAbs)) detail = "the poster changed after the PDF was exported: run render.mjs again";
    else if ((lastReport.source?.images || []).some((i) => { const f = resolve(dirname(posterAbs), decodeURIComponent(String(i.src).split(/[?#]/)[0])); return i.sha256 && (!existsSync(f) || sha256File(f) !== i.sha256); }))
      detail = `a picture changed after the PDF was exported (${(lastReport.source.images || []).filter((i) => { const f = resolve(dirname(posterAbs), decodeURIComponent(String(i.src).split(/[?#]/)[0])); return i.sha256 && (!existsSync(f) || sha256File(f) !== i.sha256); }).map((i) => i.src).join(", ")}): the PDF still shows the old one, so run render.mjs again`;
    else {
      const b = lastReport.board, { count, sizePt } = pdfPages(delivered.path);
      const want = b.bleedMm ? b.sheetIn.map((v) => v * 72) : b.mm.map(mmToPt);
      const tol = b.bleedMm ? 1.5 : /in$/i.test(b.name) ? 0.75 : mmToPt(0.2) + 0.75;
      const ok = count === 1 && sizePt && Math.abs(sizePt[0] - want[0]) <= tol && Math.abs(sizePt[1] - want[1]) <= tol;
      state = ok ? "PASS" : "FAIL"; stages.PDF_VERIFIED = ok;
      detail = `${shortName(delivered.path)}: ${count} page${count === 1 ? "" : "s"}, ${sizePt ? sizePt.map((v) => ((v / 72) * 25.4).toFixed(1)).join(" × ") : "?"} mm; board ${b.mm.join(" × ")} mm${b.bleedMm ? ` + ${b.bleedMm} mm bleed each side` : ""}`;
    }
  }
  put("print-size", state, detail);
}
const qr = render.out?.checks.find((c) => c.id === "qr");
if (claims.out) for (const c of claims.out.checks) put(c.id, c.state, c.detail);
else { put("evidence", "NOT_VERIFIED", `claims.mjs failed: ${claims.err}`); put("qualifiers", "NOT_VERIFIED", "claims.mjs failed"); }
if (figs.out) put("figure-provenance", figs.out.state, figs.out.detail);
else put("figure-provenance", "NOT_VERIFIED", `figures.mjs failed: ${figs.err}`);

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

// Weights from references/checks.md; they sum to 100.
const WEIGHTS = {
  evidence: 20, qualifiers: 8, overflow: 10, images: 4, "figure-size": 4, "figure-provenance": 4, "print-size": 6, fonts: 4,
  "active-content": 4, placeholders: 4, whitespace: 4, alignment: 4, density: 4, type: 6, contrast: 10, "key-finding": 4, figures: 1.5, colours: 1, resolution: 1.5,
};
const VALUE = { PASS: 1, ADVICE: 0.5, FAIL: 0 };
const list = Object.keys(WEIGHTS).map((id) => checks.get(id) || { id, state: "NOT_VERIFIED", detail: "not run" });
const ran = list.filter((c) => c.state !== "NOT_VERIFIED");
const wRan = ran.reduce((t, c) => t + WEIGHTS[c.id], 0);
const qualityScore = wRan ? Math.round((100 * ran.reduce((t, c) => t + WEIGHTS[c.id] * VALUE[c.state], 0)) / wRan) : null;
const coverage = +(ran.length / list.length).toFixed(3);
// Anonymous submission, checked only when asked for with --anonymous. The terms are what would identify the
// authors (names, institutions, lab, grant numbers, repository), separated by semicolons, or @file with one a line.
// The poster's text, link targets, picture names and alternative text are searched, and the exported PDF's text
// and document properties when there is one. Patterns that identify by themselves are searched too.
let anonymity = null;
if (args.get("anonymous") !== undefined && args.get("anonymous") !== null) {
  const given = String(args.get("anonymous") || "");
  const terms = (given.startsWith("@") && existsSync(given.slice(1)) ? readFileSync(given.slice(1), "utf8").split(/\r?\n/) : given.split(";")).map((t) => t.trim()).filter((t) => t.length >= 2);
  const html = readFileSync(poster, "utf8");
  const pageHtml = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ");
  const attrs = [...pageHtml.matchAll(/\b(?:href|src|alt|title|content|data-[\w-]+)\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(" \n ");
  const visible = pageHtml.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ");
  const places = [["the poster's text", visible], ["a link, picture name or alternative text", attrs]];
  if (delivered && existsSync(delivered.path)) {
    const r1 = spawnSync("pdftotext", [delivered.path, "-"], { encoding: "utf8", maxBuffer: 1 << 26 }), r2 = spawnSync("pdfinfo", [delivered.path], { encoding: "utf8" });
    if (r1.status === 0) places.push(["the exported PDF's text", r1.stdout]);
    if (r2.status === 0) places.push(["the exported PDF's document properties", r2.stdout.split("\n").filter((l) => /^(Title|Author|Subject|Keywords|Creator):/.test(l)).join(" \n ")]);
  }
  const squash = (t) => t.normalize("NFC").toLowerCase().replace(/\s+/g, " ");
  const found = [], advice = [];
  for (const term of terms) for (const [where, text] of places) if (squash(text).includes(squash(term))) { found.push(`"${term}" in ${where}`); break; }
  const all = places.map(([, t]) => t).join(" \n ");
  const email = all.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/); if (email) found.push(`an e-mail address (${email[0]})`);
  const repo = all.match(/\b(?:github\.com|gitlab\.com|bitbucket\.org|huggingface\.co|orcid\.org)\/[\w.-]+/i); if (repo) found.push(`an address that names an account (${repo[0]})`);
  if (/class="[^"]*\bqr\b/.test(pageHtml)) found.push("a QR code (it leads to a page that can identify the authors)");
  const byline = (pageHtml.match(/<p class="byline"[^>]*>([\s\S]*?)<\/p>/) || [])[1];
  if (byline && !/anonym|under review|double.blind|submission\s*#?\d*/i.test(byline.replace(/<[^>]+>/g, " ")) && byline.replace(/<[^>]+>/g, "").trim()) found.push(`an author line ("${byline.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)}")`);
  for (const [re, what] of [[/acknowledg/i, "an acknowledgement"], [/\b(?:funded|supported) by\b|\bgrant\s+(?:no\.?|number|#)?\s*[\w-]*\d/i, "a funding statement or grant number"], [/\b(?:our|my) (?:previous|prior|earlier|recent) (?:work|paper|study)\b|\bwe (?:previously|earlier) (?:showed|proposed|introduced)\b/i, "a self-citation in the first person"]]) { const m = visible.match(re); if (m) advice.push(`${what} ("${visible.slice(Math.max(0, m.index - 20), m.index + 50).replace(/\s+/g, " ").trim()}")`); }
  anonymity = { id: "anonymity", state: found.length ? "FAIL" : advice.length ? "ADVICE" : "PASS", terms: terms.length,
    detail: found.length ? `identifying content: ${found.join("; ")}${advice.length ? `; also check ${advice.join("; ")}` : ""}`
      : advice.length ? `none of the ${terms.length} term(s) given was found; check by eye: ${advice.join("; ")}`
        : `none of the ${terms.length} term(s) given, and no e-mail address, account address, QR code or author line, was found${delivered && existsSync(delivered.path) ? " in the poster or its PDF" : " in the poster (no exported PDF to search)"}. Pictures are not read: look at each figure for names, logos and watermarks` };
}
const counts = claims.out?.counts || null;
const unsettled = counts ? counts.unverified + counts.conflicting + counts.userModified + counts.notVerified : null;
const failed = [...list, ...(anonymity ? [anonymity] : [])].filter((c) => c.state === "FAIL");
const verdict = failed.length ? "NEEDS_REPAIR" : coverage === 1 && unsettled === 0 ? "PRINT_READY" : "DRAFT";
const why = verdict === "PRINT_READY" ? "every hard gate passed, every check ran and every claim is settled"
  : failed.length ? `${failed.length} check(s) failed: ${failed.map((c) => c.id).join(", ")}`
    : `${list.length - ran.length ? `${list.length - ran.length} check(s) could not run (${list.filter((c) => c.state === "NOT_VERIFIED").map((c) => c.id).join(", ")})` : ""}${unsettled ? `${list.length - ran.length ? "; " : ""}${unsettled} claim(s) not settled` : ""}`;

stages.HTML_VALIDATED = !!render.out && list.filter((c) => c.id !== "print-size").every((c) => c.state === "PASS" || c.state === "ADVICE");
const report = {
  verdict, why,
  stages,
  deliverable: stages.PDF_VERIFIED ? { pdf: shortName(delivered.path), sha256: delivered.sha256 } : null,
  qualityScore, coverage,
  warning: coverage < 1 ? `Coverage is ${Math.round(coverage * 100)}%: the quality score covers only the checks that ran. This poster is not verified.` : null,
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
    requiredChecks: `${ran.length}/${list.length}`,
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
  console.log(`${verdict} · quality ${qualityScore ?? "n/a"}/100 · required checks ${ran.length}/${list.length} ran (coverage ${Math.round(coverage * 100)}%)`);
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
