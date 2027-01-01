#!/usr/bin/env node
// Read a results.jsonl and write summary.json and summary.md beside it.
//
//   node benchmark/summarize.mjs benchmark/results/<run_id>/results.jsonl
//
// Works on any results file that follows benchmark/schema/result.schema.json, including L3 lines written by a
// platform run: lines are grouped by platform and level, so local-script and agent results can sit in one file.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const file = process.argv[2];
if (!file || !existsSync(file)) { console.error("usage: node summarize.mjs <results.jsonl>"); process.exit(2); }
const lines = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const run = (() => { try { return JSON.parse(readFileSync(join(dirname(file), "run.json"), "utf8")); } catch { return null; } })();

const tally = (rows, key) => { const out = {}; for (const r of rows) { const k = key(r) ?? "(none)"; out[k] ||= { total: 0, pass: 0, fail: 0, error: 0, skipped: 0, not_run: 0 }; out[k].total++; out[k][r.status] = (out[k][r.status] || 0) + 1; } return out; };
const count = (rows, key) => { const out = {}; for (const r of rows) { const k = key(r); if (k == null) continue; out[k] = (out[k] || 0) + 1; } return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1])); };
const failed = lines.filter((r) => r.status === "fail" || r.status === "error");
const renders = lines.filter((r) => r.scenario?.kind === "render");
const stab = lines.filter((r) => r.scenario?.kind === "stability");
const edits = lines.filter((r) => r.scenario?.kind === "edit");
const mut = lines.filter((r) => r.scenario?.kind === "claims-mutation");

/* must-fail cases */
const mustFail = renders.filter((r) => r.expected?.verdict === "needs_repair" || r.expected?.verdict === "not_print_ready");
const mustFailWrong = mustFail.filter((r) => r.status !== "pass");
const harnessMust = renders.filter((r) => r.expected?.harness_fails);

/* plugin says pass, independent check disagrees */
const hard = [], soft = {};
for (const r of renders) {
  for (const h of r.metrics?.disagreements?.hard || []) hard.push({ scenario: r.scenario_id, case_id: r.case_id, board: r.scenario.board, layout: r.scenario.layout, kind: h.kind, check: h.check, plugin: typeof h.plugin === "string" ? h.plugin.slice(0, 200) : h.plugin, measured: String(h.measured).slice(0, 400), plugin_verdict: r.metrics.plugin?.verdict, counted: !["needs_repair", "not_print_ready"].includes(r.expected?.verdict) });
  for (const x of r.metrics?.disagreements?.soft || []) { soft[x.kind] ||= { scenarios: 0, cases: new Set(), example: null }; soft[x.kind].scenarios++; soft[x.kind].cases.add(r.case_id); soft[x.kind].example ||= { scenario: r.scenario_id, plugin: String(x.plugin).slice(0, 200), measured: String(x.measured).slice(0, 300) }; }
}
const softOut = Object.fromEntries(Object.entries(soft).sort((a, b) => b[1].scenarios - a[1].scenarios).map(([k, v]) => [k, { scenarios: v.scenarios, cases: [...v.cases].sort(), example: v.example }]));
const falsePass = hard.filter((h) => h.counted && h.plugin_verdict === "PRINT_READY");

/* layout quality over the renders that were expected to be print-ready */
const expectedGood = renders.filter((r) => r.expected?.verdict === "print_ready" && r.metrics?.plugin);
// Quality figures describe delivered posters only: scenarios the plugin itself called PRINT_READY.
const good = expectedGood.filter((r) => r.metrics.plugin.verdict === "PRINT_READY");
const inspected = renders.filter((r) => r.metrics?.layout_kept_order != null);
const num = (xs) => xs.filter((x) => typeof x === "number" && isFinite(x));
const stats = (xs) => { const v = num(xs).sort((a, b) => a - b); if (!v.length) return null; const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))]; return { n: v.length, min: v[0], median: q(0.5), p90: q(0.9), max: v.at(-1), mean: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) }; };
const quality = {
  print_ready: good.length, of: expectedGood.length,
  whitespace_advice_given: good.filter((r) => r.metrics.plugin.advice.includes("whitespace")).length,
  plugin_quality_score: stats(good.map((r) => r.metrics.plugin.quality_score)), plugin_waste_pct: stats(good.map((r) => r.metrics.plugin.waste_pct)),
  measured_largest_blank_in_a_panel_pct_of_page: stats(good.map((r) => r.metrics.measured?.largest_blank_in_a_panel_pct_of_page)),
  measured_figure_letterbox_pct_of_page: stats(good.map((r) => r.metrics.measured?.figure_letterbox_pct_of_page)),
  measured_body_pt: stats(good.map((r) => r.metrics.measured?.type_body_pt)), measured_min_figure_height_pct: stats(good.map((r) => r.metrics.measured?.figure_min_height_pct)),
  measured_min_figure_lettering_pt: stats(good.map((r) => r.metrics.measured?.figure_min_lettering_pt)),
  type_scale: stats(good.map((r) => r.metrics.plugin.layout?.scale)), pdf_text_recall: stats(good.map((r) => r.metrics.measured?.pdf?.text_recall)), pdf_visual_diff_cells_pct: stats(good.map((r) => r.metrics.measured?.pdf?.visual_diff_cells_pct)),
  pdf_size_error_mm_max: stats(good.map((r) => (r.metrics.measured?.pdf?.size_error_mm ? Math.max(...r.metrics.measured.pdf.size_error_mm.map(Math.abs)) : null))),
  with_cramped_text: good.filter((r) => (r.metrics.measured?.cramped_text_blocks || 0) > 0).length, with_blank_over_4pct: good.filter((r) => (r.metrics.measured?.largest_blank_in_a_panel_pct_of_page || 0) >= 4).length,
  order_kept: inspected.filter((r) => r.metrics.layout_kept_order === true).length, order_inspected: inspected.length, order_changed: renders.filter((r) => r.metrics?.layout_kept_order === false).map((r) => r.scenario_id),
  best_chose: count(renders.filter((r) => r.scenario.layout === "best"), (r) => r.metrics?.plugin?.layout?.chosen),
};

const stability = { inputs: stab.length, identical_3_runs: stab.filter((r) => r.metrics?.identical_layout_3_runs).length, identical_html_3_runs: stab.filter((r) => r.metrics?.identical_html_3_runs).length,
  rerun_on_own_output_identical: stab.filter((r) => r.metrics?.rerun_identical).length, default_layout_settles: stab.filter((r) => r.metrics?.default_layout_settles).length,
  default_layout_changes_a_best_page: stab.filter((r) => { const d = r.metrics?.default_layout_after_best; return d && (d.tracks > 0.005 || d.scale > 0.005 || d.regrid); }).length,
  unstable: stab.filter((r) => r.status !== "pass").map((r) => ({ scenario: r.scenario_id, why: r.evidence?.[0]?.slice(0, 300) })) };
const editing = { scenarios: edits.length, pass: edits.filter((r) => r.status === "pass").length, save_without_edit_identical: edits.filter((r) => r.metrics?.save_without_edit_identical).length,
  text_edits: edits.filter((r) => r.metrics?.edit === "text").length, text_edits_overflowing_kept_layout: edits.filter((r) => r.failure_category === "edit-overflows-fitted-layout").length, refused_with_layout_kept: edits.filter((r) => r.metrics?.keep_refused).length, refusals_well_made: edits.filter((r) => r.metrics?.keep_refused && r.metrics?.refusal_well_made !== false).length, recovered_by_laying_out_again: edits.filter((r) => r.metrics?.verdict_after_laying_out_again?.verdict === "PRINT_READY").length,
  number_edits: edits.filter((r) => /number/.test(r.metrics?.edit || "")).length, number_edits_refused: edits.filter((r) => /number/.test(r.metrics?.edit || "") && r.metrics?.verdict_after_new_render === "NEEDS_REPAIR").length, stat_edits_marked: edits.filter((r) => r.metrics?.edit === "stat-number" && r.metrics?.claim_marked_edited).length, inline_edits_marked: edits.filter((r) => r.metrics?.edit === "inline-number" && r.metrics?.claim_marked_edited).length, max_panel_shift_px: Math.max(0, ...num(edits.map((r) => r.metrics?.shift?.panels_px))), failures: edits.filter((r) => r.status !== "pass").map((r) => ({ scenario: r.scenario_id, why: r.evidence?.[0]?.slice(0, 300) })) };
const mutation = { cases: mut.length, mutants: mut.reduce((t, r) => t + (r.metrics?.mutants || 0), 0), caught: mut.reduce((t, r) => t + (r.metrics?.caught || 0), 0), survived: mut.flatMap((r) => (r.metrics?.survived || []).map((x) => ({ case_id: r.case_id, kind: x.kind, id: x.id }))) };

const summary = {
  benchmark: lines[0]?.benchmark || "Academic Poster Cross-Platform Benchmark", schema_version: lines[0]?.schema_version, run_id: lines[0]?.run_id, plugin_version: lines[0]?.plugin_version, commit_sha: lines[0]?.commit_sha,
  wall_seconds: run ? Math.round(run.wall_ms / 1000) : null, merged_reruns: run?.merged?.map((m) => ({ at: m.at, note: m.note, scenarios: m.replaced.length, wall_seconds: Math.round((m.wall_ms || 0) / 1000) })) || [], environment: run?.environment || lines[0]?.execution_environment || null,
  scenarios: lines.length, base_cases: new Set(lines.map((r) => r.case_id).filter(Boolean)).size, rendered_scenarios: lines.filter((r) => r.evaluation_level === "L2").length,
  totals: tally(lines, () => "all").all, by_platform: tally(lines, (r) => r.platform), by_level: tally(lines, (r) => r.evaluation_level), by_kind: tally(lines, (r) => r.scenario?.kind), by_category: tally(lines.filter((r) => r.task_category), (r) => `${r.task_category} ${r.task_category_name}`),
  by_board: tally(renders, (r) => r.scenario.board), by_how_the_board_was_set: tally(renders, (r) => r.scenario.board_set_by), by_layout: tally(renders, (r) => r.scenario.layout), by_failure_category: count(failed, (r) => r.failure_category),
  must_fail: { scenarios: mustFail.length, caught: mustFail.length - mustFailWrong.length, wrongly_passed: mustFailWrong.map((r) => ({ scenario: r.scenario_id, category: r.failure_category, plugin_verdict: r.metrics?.plugin?.verdict, why: r.evidence?.[0]?.slice(0, 300) })) },
  harness_only_defects: { scenarios: harnessMust.length, caught_by_benchmark: harnessMust.filter((r) => r.status === "pass").length, plugin_print_ready: harnessMust.filter((r) => r.metrics?.plugin?.verdict === "PRINT_READY").length },
  plugin_pass_but_measured_wrong: { scenarios: new Set(falsePass.map((h) => h.scenario)).size, cases: [...new Set(falsePass.map((h) => h.case_id))].sort(), by_kind: count(falsePass, (h) => h.kind), list: falsePass },
  other_hard_disagreements: hard.filter((h) => h.counted && h.plugin_verdict !== "PRINT_READY"),
  advisory_disagreements: softOut, layout_quality: quality, stability, editing, mutation,
  failures: failed.map((r) => ({ scenario: r.scenario_id, level: r.evaluation_level, status: r.status, category: r.failure_category, why: (r.evidence?.[0] || "").slice(0, 400), artifacts: r.artifact_paths })),
};
writeFileSync(join(dirname(file), "summary.json"), JSON.stringify(summary, null, 2) + "\n");

/* ---------- Markdown ---------- */
const row = (cells) => `| ${cells.join(" | ")} |`;
const table = (head, rows) => [row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n");
const tl = (t) => Object.entries(t).map(([k, v]) => [k, v.total, v.pass, v.fail, v.error, v.skipped || 0]);
const md = [];
md.push(`# ${summary.benchmark}: run ${summary.run_id}`, "");
md.push(`Schema ${summary.schema_version} · plugin ${summary.plugin_version} at commit \`${(summary.commit_sha || "").slice(0, 7)}\`${summary.environment?.plugin_worktree_dirty ? " (working tree had uncommitted changes to the plugin)" : ""} · ${summary.scenarios} scenarios from ${summary.base_cases} base cases · ${summary.rendered_scenarios} rendered (L2)${summary.wall_seconds ? ` · ${Math.floor(summary.wall_seconds / 60)} min ${summary.wall_seconds % 60} s wall time` : ""}.`, "");
if (summary.environment) md.push(`Environment: ${summary.environment.os}, Node ${summary.environment.node}, Chromium ${summary.environment.chromium || "?"} (Playwright ${summary.environment.playwright || "?"}), Poppler ${summary.environment.poppler || "?"}, ${summary.environment.cpus} CPUs, ${summary.environment.workers} workers, plugin browser sandbox ${summary.environment.chromium_sandbox}.`, "");
if (run?.merged?.length) md.push(`Merged after the main run: ${run.merged.map((m) => `${m.replaced.length} scenario(s) re-run (${m.note || "no note"}; ${Math.round((m.wall_ms || 0) / 1000)} s)`).join("; ")}. Their result lines say so under \`limitations\`.`, "");
md.push(`**Totals:** ${summary.totals.pass} pass · ${summary.totals.fail} fail · ${summary.totals.error} error · ${summary.totals.skipped || 0} skipped.`, "");
md.push("A scenario passes when the plugin did what the case expects (a clean poster is PRINT_READY, a planted defect is refused by the named check, a draft stays a draft) and the benchmark's own measurements of the written files agree with the plugin's report. A fail is a finding about the plugin, never a reason to change the case.", "");
md.push("## By level", "", table(["Level", "Scenarios", "Pass", "Fail", "Error", "Skipped"], tl(summary.by_level)), "");
md.push("## By kind of scenario", "", table(["Kind", "Scenarios", "Pass", "Fail", "Error", "Skipped"], tl(summary.by_kind)), "");
md.push("## By task category", "", table(["Category", "Scenarios", "Pass", "Fail", "Error", "Skipped"], tl(summary.by_category)), "");
md.push("## Rendered scenarios by board", "", table(["Board", "Scenarios", "Pass", "Fail", "Error", "Skipped"], tl(summary.by_board)), "");
md.push("## Rendered scenarios by how the board was set", "", "`native`: the fixture's own board. `attribute`: another board written to `data-board` in the file. `size-option`: another board passed as `render.mjs --size`.", "", table(["Board set by", "Scenarios", "Pass", "Fail", "Error", "Skipped"], tl(summary.by_how_the_board_was_set)), "");
md.push("## Rendered scenarios by layout", "", table(["Layout", "Scenarios", "Pass", "Fail", "Error", "Skipped"], tl(summary.by_layout)), "");
md.push("## Failures by category", "", Object.keys(summary.by_failure_category).length ? table(["Failure category", "Scenarios"], Object.entries(summary.by_failure_category)) : "None.", "");
// Two separate questions about a planted defect: was the poster kept from passing, and did the report name the
// expected problem. And two separate errors on a page: passed though the benchmark measures a fault (false pass),
// refused though the case is clean and the benchmark measures none (false reject).
const pv = (r) => r.metrics?.plugin?.verdict, pf = (r) => r.metrics?.plugin?.failing || [], rf = (r) => r.metrics?.plugin?.render_failing || [];
const expFail = (r) => r.expected?.failing || [];
summary.must_fail_detail = {
  scenarios: mustFail.length,
  blocked: mustFail.filter((r) => pv(r) && pv(r) !== "PRINT_READY").length,
  named_by_health: mustFail.filter((r) => expFail(r).length && expFail(r).every((id) => pf(r).includes(id))).length,
  named_only_by_export_step: mustFail.filter((r) => expFail(r).length && !expFail(r).every((id) => pf(r).includes(id)) && expFail(r).every((id) => pf(r).includes(id) || rf(r).includes(id))).length,
  not_named: mustFail.filter((r) => expFail(r).length && !expFail(r).every((id) => pf(r).includes(id) || rf(r).includes(id))).map((r) => r.scenario_id),
};
const clean = renders.filter((r) => r.expected?.verdict === "print_ready");
summary.error_rates = {
  clean_render_scenarios: clean.length,
  // Refused outright, or left a draft because the export step failed a check: either way a clean case did not pass.
  false_reject: clean.filter((r) => pv(r) && pv(r) !== "PRINT_READY").map((r) => ({ scenario: r.scenario_id, verdict: pv(r), failing: [...new Set([...pf(r), ...rf(r)])] })),
  false_pass: [...new Set(falsePass.map((h) => h.scenario))],
  false_pass_by_kind: falsePass.reduce((o, h) => (o[h.kind] = (o[h.kind] || 0) + 1, o), {}),
  planted_defect_passed: mustFail.filter((r) => pv(r) === "PRINT_READY").map((r) => r.scenario_id),
};
md.push("## False pass and false reject, counted apart", "",
  `Clean cases rendered: ${clean.length}. **False reject** (a clean case the plugin refused): ${summary.error_rates.false_reject.length}. **False pass** (the plugin passed a page on which the benchmark measures a fault): ${summary.error_rates.false_pass.length} scenario(s)${summary.error_rates.false_pass.length ? ` (${Object.entries(summary.error_rates.false_pass_by_kind).map(([k, v]) => `${k}: ${v}`).join(", ")})` : ""}. Planted defects that passed as print-ready: ${summary.error_rates.planted_defect_passed.length}.`, "",
  `Planted defects, two questions: kept from passing in ${summary.must_fail_detail.blocked} of ${mustFail.length}; the expected check named by health.mjs in ${summary.must_fail_detail.named_by_health}, named only by the export step in ${summary.must_fail_detail.named_only_by_export_step}, not named in ${summary.must_fail_detail.not_named.length}.`, "");
md.push("## Planted defects (must-fail cases)", "", `${summary.must_fail.caught} of ${summary.must_fail.scenarios} rendered scenarios with a planted defect were refused by the expected check.`, "");
if (summary.must_fail.wrongly_passed.length) md.push(table(["Scenario", "Plugin verdict", "What happened"], summary.must_fail.wrongly_passed.map((x) => [x.scenario, x.plugin_verdict, x.why])), "");
md.push(`Defects the benchmark's own check is expected to catch (\`harness_fails\` in the case): ${summary.harness_only_defects.caught_by_benchmark} of ${summary.harness_only_defects.scenarios} scenarios caught. The plugin said PRINT_READY in ${summary.harness_only_defects.plugin_print_ready} of them: those are defects no plugin check covers.`, "");
md.push("## Plugin says pass, independent check disagrees", "", `${summary.plugin_pass_but_measured_wrong.scenarios} scenario(s), ${summary.plugin_pass_but_measured_wrong.cases.length} base case(s): ${summary.plugin_pass_but_measured_wrong.cases.join(", ") || "none"}.`, "");
if (falsePass.length) md.push(table(["Kind", "Scenarios"], Object.entries(summary.plugin_pass_but_measured_wrong.by_kind)), "", table(["Scenario", "Kind", "Measured"], falsePass.slice(0, 40).map((h) => [h.scenario, h.kind, h.measured.replace(/\|/g, "/").slice(0, 260)])), falsePass.length > 40 ? `\n(${falsePass.length - 40} more in summary.json)` : "", "");
md.push("### Advisory disagreements", "", "Not failures: advice the plugin did not give (or gave wrongly), and numbers where the two measurements differ.", "", Object.keys(softOut).length ? table(["Kind", "Scenarios", "Base cases", "Example"], Object.entries(softOut).map(([k, v]) => [k, v.scenarios, v.cases.length, `${v.example.scenario}: ${v.example.measured.replace(/\|/g, "/").slice(0, 200)}`])) : "None.", "");
md.push("## Layout quality of the posters the plugin called print-ready", "", `${quality.print_ready} of the ${quality.of} rendered scenarios whose case expects a print-ready poster were PRINT_READY. The figures below are for those ${quality.print_ready}. The plugin gave its whitespace advice in ${quality.whitespace_advice_given} of them.`, "", table(["Measure", "n", "min", "median", "p90", "max"], Object.entries(quality).filter(([, v]) => v && typeof v === "object" && "median" in v).map(([k, v]) => [k, v.n, v.min, v.median, v.p90, v.max])), "",
  `Scenarios with a blank rectangle of 4% of the page or more inside one panel: ${quality.with_blank_over_4pct}. With text set under 16 characters a line over four or more lines: ${quality.with_cramped_text}. Panel order kept in ${quality.order_kept} of ${quality.order_inspected} rendered pages that could be inspected${quality.order_changed.length ? ` (changed in: ${quality.order_changed.join(", ")})` : ""}.`, "", `Layout chosen by \`--preset best\`: ${Object.entries(quality.best_chose).map(([k, v]) => `${k} ${v}`).join(", ")}.`, "");
md.push("## Repeated runs", "", `${stability.inputs} inputs. Same layout in three runs from the same input: ${stability.identical_3_runs}/${stability.inputs} (byte-identical poster.html: ${stability.identical_html_3_runs}/${stability.inputs}). Unchanged when \`--preset best\` is run again on its own output, twice: ${stability.rerun_on_own_output_identical}/${stability.inputs}. Default layout (no preset) changes a page that \`best\` had just laid out: ${stability.default_layout_changes_a_best_page}/${stability.inputs}; repeated default runs settle (tracks within 0.5% of the page): ${stability.default_layout_settles}/${stability.inputs}.`, "");
if (stability.unstable.length) md.push(table(["Scenario", "What changed"], stability.unstable.map((x) => [x.scenario, x.why])), "");
md.push("## Editing in the browser", "", `${editing.pass} of ${editing.scenarios} editing scenarios passed. Largest movement of any panel after an edit: ${editing.max_panel_shift_px} px. In every scenario the saved file differed from the opened one in the edited element only (none for a save with no edit); it was byte-identical apart from the edit in ${editing.save_without_edit_identical} of ${editing.scenarios} (render.mjs leaves empty \`style=""\` attributes on images, which the browser drops when it saves).`, "",
  `Text edits (two words added to a bullet): ${editing.text_edits_overflowing_kept_layout} of ${editing.text_edits} overflowed their panel when rendered with the layout kept; laying out again made ${editing.recovered_by_laying_out_again} of those print-ready. Those scenarios fail: the page is not print-ready after the edit. Counted apart from that, \`--layout keep\` refused ${editing.refused_with_layout_kept} edited page(s), and ${editing.refusals_well_made} of the refusals kept their word (exit 1, NEEDS_REPAIR, the failed check named, the poster and the earlier PDF untouched, a new layout mends the page). Number edits: ${editing.number_edits_refused} of ${editing.number_edits} refused by the evidence check after a new render; the edited-by-hand mark was set on ${editing.stat_edits_marked} headline numbers and on ${editing.inline_edits_marked} numbers inside running text.`, "");
if (editing.failures.length) md.push(table(["Scenario", "Why"], editing.failures.map((x) => [x.scenario, x.why])), "");
md.push("## Evidence check under mutation", "", `${mutation.caught} of ${mutation.mutants} single-edit mutants of ${mutation.cases} passing posters were caught by claims.mjs.`, "");
if (mutation.survived.length) md.push(table(["Case", "Mutant", "Claim"], mutation.survived.map((x) => [x.case_id, x.kind, x.id || ""])), "");
md.push("## Every failed or errored scenario", "", failed.length ? table(["Scenario", "Level", "Category", "Why"], summary.failures.map((f) => [f.scenario, f.level, f.category, f.why.replace(/\|/g, "/").replace(/\n/g, " ").slice(0, 300)])) : "None.", "");
writeFileSync(join(dirname(file), "summary.md"), md.join("\n"));
console.log(`summary: ${join(dirname(file), "summary.md")}`);
writeFileSync(join(dirname(file), "summary.json"), JSON.stringify(summary, null, 2) + "\n");
