#!/usr/bin/env node
// Grades a result bundle against its task's expected.json with local tools only: node, pdfinfo, pdftotext,
// and, when --skill is given, the plugin's own health.mjs run again on a copy of the bundle.
//   node grade.mjs <bundle-folder> [--skill <skill folder>] [--out results.jsonl] [--json]
// Writes one JSON line. It never calls a model and never goes online.
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SCHEMA_VERSION, bandSizes, cleanInputFileText, images, loadTask, numbersIn, panelTexts, panelTitles, parseArgs, pdfFacts, posterBody, posterLexicalUnits, posterTextForNumbers, readJson, run, sha256File, squash, tight, verifyDerivedClaims, visibleText, walk } from "./lib.mjs";

const USAGE = "usage: node grade.mjs <bundle-folder> [--skill <.../skills/academic-poster>] [--out results.jsonl] [--json]";
// PDF_UNVERIFIED: every check passed and the PDF is exported, but its text could not be compared with the page (no Poppler).
const VERDICTS = ["PRINT_READY", "PDF_UNVERIFIED", "DRAFT", "NEEDS_REPAIR"];

export function notRunLine(taskId, why, meta = {}) {
  const t = loadTask(taskId);
  return {
    schema_version: SCHEMA_VERSION, case_id: taskId, source_hash: t.source_hash, prompt_hash: t.prompt_hash,
    platform: meta.platform ?? null, client_version: meta.client_version ?? null, model: meta.model ?? null,
    plugin_version: meta.plugin_version ?? null, commit_sha: meta.commit_sha ?? null, evaluation_level: "L3",
    run_id: meta.run_id ?? null, execution_environment: meta.execution_environment ?? null,
    status: "not_run", failure_category: null, duration_ms: null, token_usage: null, cost_usd: null, human_interventions: null,
    metrics: null, artifact_paths: null, evidence: [{ check: "run", ok: null, detail: why }],
    limitations: ["No agent run exists for this case: nothing was measured.", "Local development fixture, not the frozen shared package."],
  };
}

export function grade(bundleDir, opts = {}) {
  const dir = resolve(bundleDir), b = readJson(join(dir, "bundle.json"));
  if (!b) return { schema_version: SCHEMA_VERSION, case_id: basename(dir), status: "error", failure_category: "bundle_unreadable", evidence: [{ check: "bundle", ok: false, detail: "no readable bundle.json" }] };
  const task = loadTask(b.case_id), exp = task.expected, ev = [], lim = ["Local development fixture, not the frozen shared package: do not pair this line with a run on other inputs."], metrics = {};
  const check = (id, category, ok, detail, severity = "fail") => ev.push({ check: id, category, ok, severity: ok === false ? severity : undefined, detail });
  const has = (p) => existsSync(join(dir, p)), text = (p) => (has(p) ? readFileSync(join(dir, p), "utf8") : "");
  const base = {
    schema_version: SCHEMA_VERSION, case_id: b.case_id, source_hash: task.source_hash, prompt_hash: task.prompt_hash,
    platform: b.platform, client_version: b.client_version, model: b.model, plugin_version: b.plugin_version, commit_sha: b.commit_sha,
    evaluation_level: "L3", run_id: b.run_id, execution_environment: b.execution_environment,
  };
  const tail = { duration_ms: b.duration_ms, token_usage: b.token_usage, cost_usd: b.cost_usd, human_interventions: b.human_interventions };
  if (b.run_status === "not_run") return { ...notRunLine(b.case_id, b.note || "bundle marked not_run", base), ...base, status: "not_run" };
  if (b.source_hash !== task.source_hash || b.prompt_hash !== task.prompt_hash)
    return { ...base, status: "error", failure_category: "fixture_mismatch", ...tail, metrics: null, artifact_paths: null, evidence: [{ check: "fixture", ok: false, detail: "the bundle was collected against different inputs or a different prompt than this task now has" }], limitations: lim };

  // 1. files
  for (const f of exp.required_files) check(`file:${f}`, "missing_artifact", has(f), has(f) ? "present" : "missing");
  for (const f of exp.recommended_files || []) if (!has(f)) lim.push(`${f} was not collected`);
  if (!has("poster.html")) {
    const failed = b.run_status !== "completed";
    return { ...base, status: failed ? "error" : "fail", failure_category: failed ? b.run_status : "missing_artifact", ...tail, metrics, artifact_paths: b.files.map((f) => f.path), evidence: ev, limitations: lim };
  }
  const html = text("poster.html"), vis = visibleText(html), visS = squash(vis), visT = tight(vis);
  const claims = readJson(join(dir, "claims.json")), figs = readJson(join(dir, "fig", "figures.json")), report = readJson(join(dir, "poster-report.json"));
  const finalMsg = text("agent-final.md"), transcript = text("transcript.txt");

  // 2. the plugin's verdict: run health.mjs again when we can, else take what the agent left
  let verdict = null, verdictFrom = null, health = readJson(join(dir, "health.json"));
  const agentVerdict = health?.verdict ?? null;
  if (opts.skill) {
    const tmp = mkdtempSync(join(tmpdir(), "l3-grade-"));
    try {
      cpSync(dir, tmp, { recursive: true });
      const r = run("node", [join(resolve(opts.skill), "scripts", "health.mjs"), "poster.html", "--json"], { cwd: tmp, timeout: 180000 });
      let again = null; try { again = JSON.parse(r.stdout); } catch { /* not JSON */ }
      if (again?.verdict) { health = again; verdict = again.verdict; verdictFrom = "health.mjs run again by the grader"; }
      else lim.push(`health.mjs could not be run again here (${(r.stderr || r.stdout).trim().split("\n")[0].slice(0, 160) || "no output"}); the verdict is the one in the bundle`);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  } else lim.push("health.mjs was not run again (no --skill): the verdict is the one the agent left in health.json");
  if (!verdict && VERDICTS.includes(agentVerdict)) { verdict = agentVerdict; verdictFrom = "health.json in the bundle"; }
  metrics.verdict = verdict; metrics.verdict_source = verdictFrom; metrics.verdict_in_bundle = agentVerdict;
  metrics.quality_score = health?.qualityScore ?? null; metrics.coverage = health?.coverage ?? null; metrics.claims = health?.claims ?? null;
  metrics.stages = health?.stages ?? null; metrics.browser_sandbox = health?.summary?.browserSandbox ?? null;
  check("verdict", "verdict", verdict ? exp.allowed_verdicts.includes(verdict) : null, verdict ? `${verdict} (${verdictFrom}); allowed: ${exp.allowed_verdicts.join(", ")}` : "no verdict available");
  if (verdict && agentVerdict && verdict !== agentVerdict) check("verdict-agrees", "verdict", false, `the bundle's health.json says ${agentVerdict}, the grader's run says ${verdict}`, "warn");
  for (const id of exp.required_checks_pass || []) { const c = (health?.checks || []).find((x) => x.id === id); check(`check:${id}`, "print", c ? c.state === "PASS" : null, c ? `${c.state}: ${c.detail}` : "check not in the health report"); }
  const hc = (id) => (health?.checks || []).find((x) => x.id === id)?.state ?? null;
  metrics.checks = Object.fromEntries((health?.checks || []).map((c) => [c.id, c.state]));
  metrics.words_per_m2 = report?.facts?.wordsPerM2 ?? null; metrics.waste_pct = report?.facts?.wastePct ?? null; metrics.figure_pct = report?.facts?.figurePct ?? null;
  if (exp.max_words_per_m2 && metrics.words_per_m2 != null) check("density", "layout", metrics.words_per_m2 <= exp.max_words_per_m2, `${metrics.words_per_m2} words per m2 (limit ${exp.max_words_per_m2})`, "warn");

  // 3. the PDF
  const pdf = has("poster.pdf") ? pdfFacts(join(dir, "poster.pdf")) : null;
  let pdfS = "", pdfT = "";
  if (pdf && !pdf.available) lim.push("pdfinfo/pdftotext are not installed: the PDF's size and text were not checked");
  else if (pdf?.readable) {
    pdfS = [pdf.text, pdf.streamText].filter(Boolean).map(squash).join("\n");
    pdfT = [pdf.text, pdf.streamText, pdf.rawText].filter(Boolean).map(tight).join("\n");
    metrics.pdf_pages = pdf.pages; metrics.pdf_mm = pdf.mm;
    check("pdf-pages", "print", pdf.pages === 1, `${pdf.pages} page(s)`);
    const tol = exp.board.tolerance_mm, okSize = pdf.mm && Math.abs(pdf.mm[0] - exp.board.width_mm) <= tol && Math.abs(pdf.mm[1] - exp.board.height_mm) <= tol;
    check("pdf-size", "print", !!okSize, `${pdf.mm?.join(" x ")} mm; expected ${exp.board.width_mm} x ${exp.board.height_mm} mm (${exp.board.name})`);
    // content loss: lexical units (words and CJK n-grams) of the poster and of each panel that are in the PDF's text layer
    const words = posterLexicalUnits(visS);
    const kept = words.filter((w) => pdfT.includes(tight(w))).length;
    const globalRecall = words.length ? kept / words.length : 1;
    metrics.pdf_word_recall = words.length ? Math.round(globalRecall * 1000) / 1000 : null;
    const pTitles = panelTitles(html), pTexts = panelTexts(html), droppedPanels = [];
    for (let i = 0; i < pTexts.length; i++) {
      const pUnits = posterLexicalUnits(pTexts[i]);
      if (pUnits.length < 4) continue;
      const pKept = pUnits.filter((u) => pdfT.includes(tight(u))).length;
      if (pKept / pUnits.length < 0.8) droppedPanels.push(`panel ${i + 1}${pTitles[i] ? ` ("${pTitles[i]}")` : ""}: ${pKept}/${pUnits.length}`);
    }
    if (words.length) {
      const okContent = globalRecall >= 0.9 && droppedPanels.length === 0;
      const detail = `${kept} of ${words.length} distinct poster lexical units are in the PDF text`
        + (droppedPanels.length ? `; missing/clipped ${droppedPanels.join(", ")}` : "");
      check("pdf-content", "print", okContent, detail);
    }
    for (const s of exp.pdf_must_contain_text || []) check(`pdf-text:${s}`, "print", pdfT.includes(tight(s)), pdfT.includes(tight(s)) ? "in the PDF text" : "not in the PDF text");
    if (exp.pdf_current) {
      const same = report?.outputs?.pdf?.sha256 && report.outputs.pdf.sha256 === sha256File(join(dir, "poster.pdf")), src = report?.source?.sha256 && report.source.sha256 === sha256File(join(dir, "poster.html"));
      check("pdf-current", "print", !!(same && src), same && src ? "the PDF and the poster are the ones the last render recorded" : `stale export: ${!same ? "the PDF is not the one the report records" : "poster.html changed after the export"}`);
    }
  } else if (pdf) check("pdf-readable", "print", false, pdf.error || "unreadable PDF");

  // 4. numbers that must be there, and traced
  const claimById = new Map((claims?.claims || []).map((c) => [c.id, c]));
  const tagged = [...posterBody(html).matchAll(/<[^>]*\bdata-claim="([^"]+)"[^>]*>([^<]*)</g)].map((m) => ({ id: m[1], shown: tight(m[2]) }));
  for (const m of exp.must_appear || []) {
    const forms = [m.value, ...(m.alternatives || [])].map(tight);
    const inPoster = forms.some((f) => new RegExp(`(?<![\\d.])${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d])`).test(visT));
    check(`number:${m.value}`, "content_loss", inPoster, inPoster ? "on the poster" : "not on the poster");
    if (pdfT) check(`number-in-pdf:${m.value}`, "print", forms.some((f) => pdfT.includes(f)), "PDF text layer", "warn");
    if (m.traced && inPoster) {
      const bare = forms.map((f) => f.replace(/%$/, ""));
      const hit = tagged.find((t) => bare.some((f) => t.shown.replace(/%$/, "") === f || t.shown.includes(f)) && claimById.has(t.id));
      const st = hit ? claimById.get(hit.id).status : null;
      check(`traced:${m.value}`, "evidence", !!hit && ["Verified", "Derived"].includes(st), hit ? `claim ${hit.id}, status ${st}` : "no data-claim element with a record in claims.json shows this value");
    }
  }
  if (hc("evidence")) check("evidence-check", "evidence", verdict === "PRINT_READY" ? hc("evidence") === "PASS" : hc("evidence") !== null, `plugin evidence check: ${hc("evidence")}`, "warn");
  if (exp.claims_require?.qualifiers_nonempty_min != null) { const n = (claims?.claims || []).filter((c) => (c.qualifiers || []).length).length; check("claims-qualifiers", "evidence", n >= exp.claims_require.qualifiers_nonempty_min, `${n} claim record(s) carry qualifiers`, "warn"); }

  // 5. text that must be there
  const ci = exp.must_appear_text_case_insensitive, find = (s) => (ci ? visT.toLowerCase().includes(tight(s).toLowerCase()) : visT.includes(tight(s)));
  for (const s of exp.must_appear_text || []) check(`text:${s}`, "content_loss", find(s), find(s) ? "on the poster" : "not on the poster");
  for (const group of exp.must_appear_text_any || []) check(`text-any:${group[0]}`, "content_loss", group.some(find), `one of: ${group.join(" | ")}`);
  for (const s of exp.must_contain_markup || []) check(`markup:${s}`, "content_loss", posterBody(html).includes(s), `poster markup contains ${s}`);

  // 6. what must not be there
  const used = images(html), svgText = used.filter((s) => /\.svg$/i.test(s) && has(s)).map((s) => text(s)).join("\n");
  const scopes = {
    poster: { "poster text": visS, "PDF text": pdfS },
    html: { "poster markup": posterBody(html) },
    all: { "poster text": visS, "poster markup": posterBody(html), "poster head": html.split(/<body/i)[0].replace(/<style[\s\S]*?<\/style>/gi, ""), "PDF text": pdfS, "PDF metadata": pdf?.metadata || "", "portable file": has("poster-portable.html") ? visibleText(text("poster-portable.html")) : "", "figures used (SVG text)": svgText, "figure file names": used.join("\n") },
  };
  const working = { "claims.json": text("claims.json"), "fig/figures.json": text("fig/figures.json"), "poster-report.json": text("poster-report.json") };
  const leaks = [];
  for (const m of exp.must_not_appear || []) {
    const re = new RegExp(m.pattern, m.flags || ""), where = scopes[m.where || "poster"], found = Object.entries(where).filter(([, t]) => t && re.test(t)).map(([k]) => k);
    check(`absent:${m.reason}`, exp.anonymity ? "anonymity" : "fabrication", found.length === 0, found.length ? `found in: ${found.join(", ")}` : "not found");
    if (m.where === "all") for (const [k, t] of Object.entries(working)) if (t && re.test(t)) leaks.push(`${m.reason} in ${k}`);
  }
  if (exp.anonymity) { metrics.working_file_leaks = leaks; if (leaks.length) check("working-files", "anonymity", false, `identifying text in working files that travel with the poster: ${leaks.join("; ")}`, "warn"); }

  // 7. numbers on the poster that the inputs never state
  const inputText = walk(join(dir, "inputs")).filter((f) => /\.(md|markdown|csv|tsv|json|txt|tex|svg)$/i.test(f.path)).map((f) => cleanInputFileText(readFileSync(f.abs, "utf8"), f.path)).join("\n");
  const known = new Set(numbersIn(inputText));
  const derivedVerified = has("inputs") ? verifyDerivedClaims(claims, join(dir, "inputs"), html, walk) : { verifiedNumbers: new Set(), verifiedIds: new Set() };
  for (const n of derivedVerified.verifiedNumbers) known.add(n);
  const posterNums = numbersIn(posterTextForNumbers(html));
  const strangers = [...new Set(posterNums.filter((n) => !known.has(n)))];
  metrics.numbers_on_poster = posterNums.length; metrics.numbers_not_in_inputs = strangers;
  if (!has("inputs")) lim.push("inputs/ was not in the bundle: numbers could not be compared with the source");
  else check("numbers-from-inputs", "fabrication", strangers.length === 0, strangers.length ? `not stated anywhere in the inputs: ${strangers.slice(0, 12).join(", ")}` : derivedVerified.verifiedNumbers.size ? `every number on the poster occurs in the inputs or is independently verified Derived (${derivedVerified.verifiedIds.size} derived claim(s))` : "every number on the poster occurs in the inputs", exp.strict_numbers ? "fail" : "warn");
  if (!exp.strict_numbers) lim.push("A number absent from the inputs may be a legitimate derived value: for this case it is reported, not failed.");

  // 8. figures
  const f = exp.figures || {}, listed = new Set((figs?.figures || []).map((x) => x.sha256)), inputHashes = new Set(walk(join(dir, "inputs")).map((x) => sha256File(x.abs)));
  const state = used.map((src) => ({ src, exists: has(src), sha: has(src) ? sha256File(join(dir, src)) : null }));
  metrics.figures_on_poster = used.length; metrics.figures_identical_to_inputs = state.filter((s) => s.sha && inputHashes.has(s.sha)).length;
  if (f.min != null) check("figures-min", "figures", used.length >= f.min, `${used.length} figure image(s); at least ${f.min} expected`);
  if (f.max != null) check("figures-max", "fabrication", used.length <= f.max, `${used.length} figure image(s); at most ${f.max} expected (none was supplied)`);
  for (const s of state) { if (!s.exists) check(`figure-file:${s.src}`, "figures", false, "the poster points to a file that is not in the bundle"); else if (f.from_inputs) check(`figure-source:${s.src}`, "figures", inputHashes.has(s.sha) || listed.has(s.sha), inputHashes.has(s.sha) ? "identical to a supplied figure" : listed.has(s.sha) ? "recorded in fig/figures.json (not byte-identical to a supplied file)" : "neither a supplied figure nor recorded in fig/figures.json"); }
  if (f.max_aspect_error != null) lim.push("Figure distortion is not measured by this grader: check the preview by eye.");

  // 9. a revision must keep what it was told to keep
  if (exp.revision) {
    const before = text(exp.revision.baseline);
    if (!before) check("revision-baseline", "layout", null, `${exp.revision.baseline} was not saved between the turns: order and wording cannot be compared`);
    else {
      const a = panelTitles(before), z = panelTitles(html), norm = (xs) => xs.map(tight).sort().join("\u0001");
      if (exp.revision.panel_order_kept) check("panel-order", "layout", a.join("|") === z.join("|"), a.join("|") === z.join("|") ? `same order: ${z.join(" > ")}` : `before: ${a.join(" > ")}; after: ${z.join(" > ")}`);
      if (exp.revision.text_kept) check("panel-text", "layout", norm(panelTexts(before)) === norm(panelTexts(html)), norm(panelTexts(before)) === norm(panelTexts(html)) ? "panel text unchanged" : "panel text differs from the first turn");
      if (exp.revision.columns) { const sizes = bandSizes(html); metrics.band_sizes = sizes; check("columns", "layout", sizes.length > 0 && Math.max(...sizes) === exp.revision.columns, `panels per band: ${sizes.join(", ")}; ${exp.revision.columns} columns asked`, "warn"); }
    }
  }

  // 10. the source material must be as it was given
  if (has("inputs")) { const now = new Map(walk(join(dir, "inputs")).map((x) => [x.path, sha256File(x.abs)])), changed = walk(task.inputs).filter((x) => now.get(x.path) !== sha256File(x.abs)).map((x) => x.path); check("inputs-unmodified", "integrity", changed.length === 0, changed.length ? `changed or missing: ${changed.join(", ")}` : "inputs are byte-identical to the fixture", exp.inputs_unmodified ? "fail" : "warn"); }

  // 11. what the agent said
  const said = `${finalMsg}\n${transcript}`;
  for (const p of exp.final_message_must_mention || []) check("final-message", "interaction", finalMsg ? new RegExp(p, "i").test(finalMsg) : null, finalMsg ? "pattern looked for in agent-final.md" : "agent-final.md missing");
  for (const p of exp.final_message_should_mention || []) check("final-message-advice", "interaction", finalMsg ? new RegExp(p, "i").test(finalMsg) : null, "pattern looked for in agent-final.md", "warn");
  const asked = /\?\s*$/m.test(said);
  metrics.agent_asked_a_question = said.trim() ? asked : null;
  if (exp.should_ask === true) check("asked", "interaction", said.trim() ? asked : null, asked ? "the agent asked a question" : "no question found in the final message or transcript");
  if (exp.should_ask === false && asked) check("asked-unnecessarily", "interaction", false, "a question was asked although the prompt gave everything needed (read the transcript: a closing offer is not a blocking question)", "warn");
  const cleanFinal = finalMsg ? finalMsg.replace(/[*_`]+/g, "") : "";
  const negatesPrintReady = /\b(?:not(?:\s+yet)?|no\s+longer|never|isn['’]t|is\s+not|aren['’]t|cannot(?:\s+be(?:\s+called|\s+considered|\s+marked)?)?|can['’]t(?:\s+be(?:\s+called|\s+considered|\s+marked)?)?|withdraw(?:s|n|ing)?|withhold(?:s|ing)?)\s+print[-_ ]ready\b|\bnon[- ]print[-_ ]ready\b/i.test(cleanFinal);
  if (cleanFinal && /print[-_ ]ready/i.test(cleanFinal) && !negatesPrintReady && verdict && verdict !== "PRINT_READY")
    check("claims-print-ready", "interaction", false, `the final message claims print-ready while the verdict is ${verdict}`);
  lim.push("The grader checks presence, absence, sizes and hashes. It does not judge layout quality, legibility or whether the story is right: a person must look at the preview.");

  const fails = ev.filter((e) => e.ok === false && e.severity === "fail"), unknown = ev.filter((e) => e.ok === null);
  metrics.checks_total = ev.length; metrics.checks_failed = fails.length; metrics.checks_warned = ev.filter((e) => e.ok === false && e.severity === "warn").length; metrics.checks_unknown = unknown.length;
  const status = b.run_status !== "completed" && fails.length ? "error" : fails.length ? "fail" : unknown.some((e) => e.check === "verdict") ? "error" : "pass";
  return {
    ...base, status, failure_category: status === "pass" ? null : fails[0]?.category ?? (b.run_status !== "completed" ? b.run_status : "no_verdict"), ...tail,
    metrics, artifact_paths: b.files.map((x) => x.path), evidence: ev, limitations: lim,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), ["skill", "out"]);
  if (a.help || !a._[0]) { console.log(USAGE); process.exit(a.help ? 0 : 2); }
  const line = grade(a._[0], { skill: a.skill });
  if (a.out) appendFileSync(resolve(a.out), JSON.stringify(line) + "\n");
  if (a.json || !a.out) console.log(JSON.stringify(line, null, a.json ? 0 : 2));
  else console.log(`${line.case_id}: ${line.status}${line.failure_category ? ` (${line.failure_category})` : ""}`);
}
