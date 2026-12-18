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
import { dirname, join, resolve } from "node:path";
import { SCRIPT_DIR, parseArgs, printChecks } from "./lib.mjs";

const USAGE = "usage: node health.mjs <poster.html> [--claims claims.json] [--sources <folder>] [--manifest fig/figures.json] [--chrome <path>] [--json]";
const args = parseArgs(process.argv.slice(2), ["claims", "sources", "manifest", "chrome"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const poster = args.positional[0];
if (!poster || !existsSync(poster)) { console.error(USAGE); process.exit(2); }

const runJson = (script, argv) => {
  const r = spawnSync(process.execPath, [join(SCRIPT_DIR, script), ...argv, "--json"], { encoding: "utf8", maxBuffer: 1 << 26 });
  try { return { code: r.status, out: JSON.parse(r.stdout) }; }
  catch { return { code: r.status, out: null, err: (r.stderr || r.stdout || "").trim().split("\n").slice(-2).join(" ") }; }
};

// Render into a scratch folder with the layout kept, so the check changes nothing.
const scratch = mkdtempSync(join(tmpdir(), "academic-poster-health-"));
const render = runJson("render.mjs", [poster, "--layout", "keep", "--dry-run", "--no-png", "--out", scratch, ...(args.get("chrome") ? ["--chrome", args.get("chrome")] : [])]);
rmSync(scratch, { recursive: true, force: true });
const claims = runJson("claims.mjs", [poster, ...(args.get("claims") ? ["--claims", args.get("claims")] : []), ...(args.get("sources") ? ["--sources", args.get("sources")] : [])]);
const figs = runJson("figures.mjs", ["--check", poster, ...(args.get("manifest") ? ["--manifest", args.get("manifest")] : [])]);

const checks = new Map();
const put = (id, state, detail) => checks.set(id, { id, state, detail });
if (render.out) { for (const c of render.out.checks) if (!["evidence", "qr"].includes(c.id)) put(c.id, c.state, c.detail); }
else for (const id of ["overflow", "images", "figure-size", "fonts", "print-size", "whitespace", "alignment", "density", "type", "figures", "colours", "resolution", "key-finding", "contrast"]) put(id, "NOT_VERIFIED", `render.mjs failed: ${render.err || "no output"}`);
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
    const base = dirname(mPath);
    const byFile = new Map((manifest.figures || []).map((f) => [resolve(base, f.file), f]));
    const small = [];
    for (const x of render.out.figures) {
      const f = byFile.get(resolve(dirname(resolve(poster)), x.src));
      const dpi = f?.origin?.page != null ? f.origin.dpi ?? manifest.dpi : null; // only crops from a PDF page have a paper size
      if (!dpi || !x.ppi) continue;
      const pt = 7 * dpi / x.ppi;
      if (pt < 12) small.push(`${x.src} ≈${pt.toFixed(0)} pt`);
    }
    if (small.length) put("figure-size", "ADVICE", `figure lettering likely under 12 pt in print: ${small.join(", ")} (paper figures use about 7 pt; print them larger or redraw from the numbers)`);
  }
}

// Weights from references/checks.md; they sum to 100.
const WEIGHTS = {
  evidence: 20, qualifiers: 8, overflow: 10, images: 4, "figure-size": 4, "figure-provenance": 4, "print-size": 6, fonts: 4,
  whitespace: 4, alignment: 4, density: 6, type: 8, contrast: 10, "key-finding": 4, figures: 1.5, colours: 1, resolution: 1.5,
};
const VALUE = { PASS: 1, ADVICE: 0.5, FAIL: 0 };
const list = Object.keys(WEIGHTS).map((id) => checks.get(id) || { id, state: "NOT_VERIFIED", detail: "not run" });
const ran = list.filter((c) => c.state !== "NOT_VERIFIED");
const wRan = ran.reduce((t, c) => t + WEIGHTS[c.id], 0);
const qualityScore = wRan ? Math.round((100 * ran.reduce((t, c) => t + WEIGHTS[c.id] * VALUE[c.state], 0)) / wRan) : null;
const coverage = +(ran.length / list.length).toFixed(3);
const counts = claims.out?.counts || null;
const unsettled = counts ? counts.unverified + counts.conflicting + counts.userModified + counts.notVerified : null;
const failed = list.filter((c) => c.state === "FAIL");
const verdict = failed.length ? "NEEDS_REPAIR" : coverage === 1 && unsettled === 0 ? "PRINT_READY" : "DRAFT";
const why = verdict === "PRINT_READY" ? "every hard gate passed, every check ran and every claim is settled"
  : failed.length ? `${failed.length} check(s) failed: ${failed.map((c) => c.id).join(", ")}`
    : `${list.length - ran.length ? `${list.length - ran.length} check(s) could not run (${list.filter((c) => c.state === "NOT_VERIFIED").map((c) => c.id).join(", ")})` : ""}${unsettled ? `${list.length - ran.length ? "; " : ""}${unsettled} claim(s) not settled` : ""}`;

const report = {
  verdict, why,
  qualityScore, coverage,
  warning: coverage < 1 ? `Coverage is ${Math.round(coverage * 100)}%: the quality score covers only the checks that ran. This poster is not verified.` : null,
  board: render.out?.board || null,
  claims: counts,
  checks: list,
  qr: qr || null,
};
if (args.has("json")) console.log(JSON.stringify(report, null, 2));
else {
  if (report.warning) console.log(`! ${report.warning}`);
  console.log(`${verdict} · quality ${qualityScore ?? "n/a"}/100 · coverage ${Math.round(coverage * 100)}% (${ran.length}/${list.length} checks ran)`);
  printChecks(list);
  if (qr) printChecks([qr]);
  if (counts) console.log(`claims: ${counts.verified} verified · ${counts.derived} derived · ${counts.unverified} unverified · ${counts.conflicting} conflicting · ${counts.userModified} user-modified · ${counts.notVerified} source not checked`);
  console.log(`→ ${why}`);
}
process.exit(verdict === "PRINT_READY" ? 0 : verdict === "NEEDS_REPAIR" ? 1 : 3);
