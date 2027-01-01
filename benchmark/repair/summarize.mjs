#!/usr/bin/env node
// The summary of a repair evaluation, written from its rows. run.mjs calls it at the end of a run. From the
// command line it puts the parts of one run together (the hosted workflow runs the evaluation in four parts):
//
//   node benchmark/repair/summarize.mjs <out-folder> <part-folder> [<part-folder> ...] [--run-id <id>] [--note "<text>"]
//
// Each part folder holds results.jsonl, summary.json and run.json as run.mjs wrote them. The parts must come from
// one plugin tree and one set of limits, and no edit may be in two of them; otherwise nothing is written.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MAIN_FOUR = ["AP-001-a", "AP-004-b", "AP-006-a", "AP-011-a"];

export function summarize({ outDir, rows, census, skipped, runId, commit, environment, limits, perCase, pluginVersion, parts = null, note = null }) {
  const spilled = rows.filter((r) => r.metrics?.edit?.spills_by_benchmark_measure), bySize = (s) => spilled.filter((r) => r.metrics.edit.size === s);
  const rate = (list, f) => `${list.filter(f).length} of ${list.length}`;
  const pct = (list, f) => (list.length ? `${(100 * list.filter(f).length / list.length).toFixed(0)}%` : "n/a");
  const table = (rs) => `| ${rate(rs, (r) => r.metrics.print_ready_with_layout_kept)} (${pct(rs, (r) => r.metrics.print_ready_with_layout_kept)}) | ${rate(rs, (r) => r.metrics.print_ready_after_repair)} (${pct(rs, (r) => r.metrics.print_ready_after_repair)}) | ${rs.filter((r) => r.metrics.outcome === "repaired").length} | ${rs.filter((r) => r.metrics.outcome === "refused").length} | ${rs.filter((r) => r.status === "fail").length} |`;
  const tot = (k) => Object.values(census).reduce((t, c) => t + c[k], 0);
  const repairedRows = rows.filter((r) => r.metrics?.outcome === "repaired" || r.metrics?.outcome === "repaired-with-violation");
  const max = (f) => (repairedRows.length ? Math.max(...repairedRows.map(f)) : null);
  // The same edits through the wider limit (--repair-limit lines), where the run made that comparison.
  const hasWide = rows.some((r) => r.metrics && "print_ready_after_repair_with_line_limit" in r.metrics);
  const onlyWide = spilled.filter((r) => !r.metrics.print_ready_after_repair && r.metrics.print_ready_after_repair_with_line_limit);
  const stats = (xs) => { const v = xs.filter((x) => typeof x === "number").sort((a, b) => a - b); return v.length ? { median: v[Math.floor((v.length - 1) / 2)], max: v[v.length - 1], n: v.length } : null; };
  const reasons = {};
  for (const r of rows.filter((x) => x.metrics?.outcome === "refused")) { const w = (r.metrics.repair.reported?.why || "no reason given").replace(/"[^"]*"/g, "a panel").replace(/\d+(\.\d+)?/g, "N"); reasons[w] = (reasons[w] || 0) + 1; }
  const mainFour = MAIN_FOUR.map((id) => rows.find((r) => r.case_id === id && r.scenario?.the_main_benchmarks_edit)).filter(Boolean);
  const fitting = rows.filter((r) => r.metrics?.outcome === "nothing-to-repair");
  const summary = {
    run_id: runId, commit, environment, limits, per_case: perCase, clean_cases: Object.keys(census).length + skipped.length, cases_skipped: skipped,
    census: { blocks: tot("blocks"), two_words_spill: tot("spill_two_words"), sentence_spill: tot("spill_sentence"), by_case: census },
    edits_run: rows.length, pass: rows.filter((r) => r.status === "pass").length, fail: rows.filter((r) => r.status === "fail").length, error: rows.filter((r) => r.status === "error").length,
    spilling_edits_run: spilled.length,
    print_ready_with_layout_kept: spilled.filter((r) => r.metrics.print_ready_with_layout_kept).length,
    print_ready_after_repair: spilled.filter((r) => r.metrics.print_ready_after_repair).length,
    ...(hasWide ? { with_line_limit: {
      print_ready_after_repair: spilled.filter((r) => r.metrics.print_ready_after_repair_with_line_limit).length,
      mended_only_by_the_line_limit: onlyWide.length,
      by_edit_size: Object.fromEntries(["two-words", "sentence"].map((sz) => [sz, bySize(sz).filter((r) => r.metrics.print_ready_after_repair_with_line_limit).length])),
      on_those_pages: onlyWide.length ? { boundary_move_pct_of_page: stats(onlyWide.map((r) => r.metrics.repair_with_line_limit.measured?.boundary_move_pct_of_page)), figure_height_loss_pct: stats(onlyWide.map((r) => r.metrics.repair_with_line_limit.measured?.figure_height_loss_pct_max)), lines_over: stats(onlyWide.map((r) => r.metrics.edit.lines_over)) } : null,
      on_pages_the_page_limit_mends: repairedRows.length ? { boundary_move_pct_of_page: stats(repairedRows.map((r) => r.metrics.measured?.boundary_move_pct_of_page)), figure_height_loss_pct: stats(repairedRows.map((r) => r.metrics.measured?.figure_height_loss_pct_max)) } : null,
      still_refused: spilled.filter((r) => !r.metrics.print_ready_after_repair_with_line_limit).length,
    } } : {}),
    by_edit_size: Object.fromEntries(["two-words", "sentence"].map((s) => [s, { spilling_edits_run: bySize(s).length, print_ready_with_layout_kept: bySize(s).filter((r) => r.metrics.print_ready_with_layout_kept).length, print_ready_after_repair: bySize(s).filter((r) => r.metrics.print_ready_after_repair).length, refused: bySize(s).filter((r) => r.metrics.outcome === "refused").length }])),
    outcomes: rows.reduce((o, r) => { const k = r.metrics?.outcome || r.status; o[k] = (o[k] || 0) + 1; return o; }, {}),
    measured_on_repaired_pages: { boundary_move_pct_of_page_max: max((r) => r.metrics.measured.boundary_move_pct_of_page), figure_height_loss_pct_max: max((r) => r.metrics.measured.figure_height_loss_pct_max), lines_over_max: max((r) => r.metrics.edit.lines_over ?? 0) },
    refusal_reasons: reasons, violations: rows.filter((r) => r.status === "fail").map((r) => ({ scenario: r.scenario_id, evidence: r.evidence })),
    ...(parts ? { parts } : {}), ...(note ? { note } : {}),
  };
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  const md = [`# Repair evaluation: run ${runId}`, "",
    `Plugin ${pluginVersion} at commit \`${(commit || "unknown").slice(0, 7)}\` · ${Object.keys(census).length} clean cases · ${environment.os}, Chromium ${environment.chromium}, sandbox ${environment.chromium_sandbox}.${parts ? ` Put together from ${parts.length} parts of one run.` : ""}`, "",
    ...(note ? [note, ""] : []),
    "This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.", "",
    "## How often an added line spills", "",
    `${tot("blocks")} paragraphs and list items in ${Object.keys(census).length} fitted posters. Two words added (" Checked twice."): the page no longer holds in ${tot("spill_two_words")}. A sentence added: ${tot("spill_sentence")}. (Measured with this benchmark's own page measure.)`, "",
    "## The two pass rates, on the edits that spill", "",
    `Of the spilling edits, ${spilled.length} were run through the plugin (all of them where a case has at most ${perCase} of a size; else ${perCase} spread over the page). The rates below are over these, not over every spilling edit.`, "",
    "| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |", "|---|---|---|---|---|---|",
    `| two words ${table(bySize("two-words"))}`, `| a sentence ${table(bySize("sentence"))}`, `| all ${table(spilled)}`, "",
    "\"Refused\" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.", "",
    "## Did every repair stay inside its limits", "",
    `Limits: at most ${limits.maxLines} lines over; a boundary moves at most ${limits.maxMovePctOfPage}% of the page height${hasWide ? "" : " (in runs made before the limit was split in two: or 2.1 lines of the text, whichever is more)"}; a figure loses at most ${limits.maxFigureLossPct}% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.`, "",
    repairedRows.length ? `On ${repairedRows.length} repaired pages, measured here: largest boundary move ${summary.measured_on_repaired_pages.boundary_move_pct_of_page_max}% of the page height; largest loss of a figure's height ${summary.measured_on_repaired_pages.figure_height_loss_pct_max}%; most lines over before the repair ${summary.measured_on_repaired_pages.lines_over_max}.` : "No page was repaired in this run.", "",
    `Rows where the plugin did not keep its word: **${summary.fail}**${summary.fail ? "" : " (none)"}.${summary.error ? ` Rows that could not be run: **${summary.error}**.` : ""}`, "",
    ...(summary.fail ? ["| Scenario | What |", "|---|---|", ...summary.violations.map((v) => `| ${v.scenario} | ${v.evidence.join("; ").replace(/\|/g, "/").slice(0, 300)} |`), ""] : []),
    ...(hasWide ? ["## The same edits with the wider limit", "",
      "`--repair` holds a boundary to 2% of the page height. `--repair --repair-limit lines` lets it move by 2% of the page height or 2.1 lines of the text, whichever is more. Every spilling edit the first limit did not mend was run again with the second; what the first mends the second mends too.", "",
      "| Edit | Print-ready after `--repair` | Print-ready after `--repair --repair-limit lines` | Mended only by the wider limit | Refused by both |", "|---|---|---|---|---|",
      ...[["two words", bySize("two-words")], ["a sentence", bySize("sentence")], ["all", spilled]].map(([name, rs]) => `| ${name} | ${rate(rs, (r) => r.metrics.print_ready_after_repair)} (${pct(rs, (r) => r.metrics.print_ready_after_repair)}) | ${rate(rs, (r) => r.metrics.print_ready_after_repair_with_line_limit)} (${pct(rs, (r) => r.metrics.print_ready_after_repair_with_line_limit)}) | ${rs.filter((r) => !r.metrics.print_ready_after_repair && r.metrics.print_ready_after_repair_with_line_limit).length} | ${rs.filter((r) => !r.metrics.print_ready_after_repair_with_line_limit).length} |`), "",
      onlyWide.length ? `What the wider limit does to the ${onlyWide.length} page(s) only it mends, measured here: a boundary moves by ${summary.with_line_limit.on_those_pages.boundary_move_pct_of_page?.median}% of the page height at the median and ${summary.with_line_limit.on_those_pages.boundary_move_pct_of_page?.max}% at most; the figure that gives the most loses ${summary.with_line_limit.on_those_pages.figure_height_loss_pct?.median}% of its height at the median and ${summary.with_line_limit.on_those_pages.figure_height_loss_pct?.max}% at most. On the ${repairedRows.length} page(s) the 2% limit mends: ${summary.with_line_limit.on_pages_the_page_limit_mends?.boundary_move_pct_of_page?.median}% and ${summary.with_line_limit.on_pages_the_page_limit_mends?.boundary_move_pct_of_page?.max}%; ${summary.with_line_limit.on_pages_the_page_limit_mends?.figure_height_loss_pct?.median}% and ${summary.with_line_limit.on_pages_the_page_limit_mends?.figure_height_loss_pct?.max}%. Type, columns, order and widths are unchanged under both limits, and the limit on a figure's height (${limits.maxFigureLossPct}%) is the same.` : "No edit was mended by the wider limit alone in this run.", "",
      ...(onlyWide.length ? ["| Edit | Board | Lines over | Boundary moved | Figure shorter by |", "|---|---|---|---|---|", ...onlyWide.map((r) => `| ${r.scenario_id} | ${r.scenario.board} | ${r.metrics.edit.lines_over} | ${r.metrics.repair_with_line_limit.measured?.boundary_move_pct_of_page}% of the page height | ${r.metrics.repair_with_line_limit.measured?.figure_height_loss_pct_max}% |`), ""] : [])] : []),
    "## Why repairs were refused", "", Object.keys(reasons).length ? ["| Reason (numbers and panel names folded) | Edits |", "|---|---|", ...Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`)].join("\n") : "None refused.", "",
    "## The four edit scenarios of the main benchmark", "",
    "In the main benchmark they are unchanged and still fail (`--layout keep` must refuse). The same edit with `--repair`:", "",
    "| Case | Layout kept | After `--repair` | Boundary moved | Figure shorter by |", "|---|---|---|---|---|",
    ...mainFour.map((r) => `| ${r.case_id} | ${r.metrics.keep.verdict} | ${r.metrics.repair.verdict} (${r.metrics.outcome}) | ${r.metrics.measured ? r.metrics.measured.boundary_move_pct_of_page + "% of the page height" : "-"} | ${r.metrics.measured ? r.metrics.measured.figure_height_loss_pct_max + "%" : "-"} |`), "",
    "## Edits that still fit", "",
    `${fitting.length} edits that did not spill were run with and without \`--repair\`: ${fitting.filter((r) => r.status === "pass").length} gave the same file both ways.`, "",
    skipped.length ? `Cases left out: ${skipped.map((s) => `${s.case_id} (${s.why})`).join("; ")}.` : "", ""];
  writeFileSync(join(outDir, "summary.md"), md.join("\n"));
  return summary;
}

/* ---------- command line: put parts together ---------- */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2), flag = (k) => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
  const runIdArg = flag("--run-id"), note = flag("--note");
  const [out, ...partDirs] = argv;
  const stop = (m) => { console.error(m); process.exit(2); };
  if (!out || !partDirs.length) stop("usage: node benchmark/repair/summarize.mjs <out-folder> <part-folder> [<part-folder> ...] [--run-id <id>] [--note \"<text>\"]");
  const read = (f) => JSON.parse(readFileSync(f, "utf8"));
  const parts = partDirs.map((d) => {
    for (const f of ["results.jsonl", "summary.json", "run.json"]) if (!existsSync(join(d, f))) stop(`${d}: no ${f}`);
    const run = read(join(d, "run.json")), sum = read(join(d, "summary.json"));
    return { dir: d, run, sum, rows: readFileSync(join(d, "results.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) };
  });
  const one = (what, f) => { const vs = [...new Set(parts.map(f))]; if (vs.length !== 1) stop(`the parts differ in ${what}: ${vs.join(" | ")}`); return vs[0]; };
  one("plugin tree", (p) => p.run.environment.plugin_tree_sha256); one("fixtures", (p) => p.run.environment.fixtures_sha256);
  one("limits", (p) => JSON.stringify(p.run.limits)); one("edits", (p) => JSON.stringify(p.run.edits));
  one("browser", (p) => `Chromium ${p.run.environment.chromium}, sandbox ${p.run.environment.chromium_sandbox}`);
  // Hosted parts can land on machines with different kernels; every one is named.
  const oses = [...new Set(parts.map((p) => p.run.environment.os))].join(" and ");
  const perCase = Number(one("--per-case", (p) => String(p.sum.per_case ?? (/--per-case (\d+)/.exec(p.run.command) || [0, 6])[1])));
  const rows = parts.flatMap((p) => p.rows), ids = new Set();
  for (const r of rows) { if (ids.has(r.scenario_id)) stop(`${r.scenario_id} is in two parts`); ids.add(r.scenario_id); }
  const census = {}; for (const p of parts) for (const [id, c] of Object.entries(p.sum.census.by_case)) { if (census[id]) stop(`case ${id} is in two parts`); census[id] = c; }
  rows.sort((a, b) => a.scenario_id.localeCompare(b.scenario_id));
  const first = parts[0].run, runId = runIdArg || first.run_id, outDir = resolve(out);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "results.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const partList = parts.map((p) => ({ command: p.run.command, edits_run: p.rows.length, cases: Object.keys(p.sum.census.by_case).length }));
  const summary = summarize({ outDir, rows, census, skipped: parts.flatMap((p) => p.sum.cases_skipped || []), runId, commit: first.git?.commit ?? null, environment: { ...first.environment, os: oses }, limits: first.limits, perCase, pluginVersion: rows[0]?.plugin_version ?? "unknown", parts: partList, note });
  writeFileSync(join(outDir, "run.json"), JSON.stringify({ ...first, environment: { ...first.environment, os: oses }, run_id: runId, command: null, parts: partList, ...(note ? { note } : {}) }, null, 2) + "\n");
  console.log(`${rows.length} edits from ${parts.length} parts: ${summary.pass} pass, ${summary.fail} fail, ${summary.error} error · spilling edits ${summary.spilling_edits_run}: print-ready with the layout kept ${summary.print_ready_with_layout_kept}, after repair ${summary.print_ready_after_repair} → ${out}`);
}
