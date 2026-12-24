#!/usr/bin/env node
// The repair evaluation. It stands beside the main benchmark and changes nothing in it: the 638 scenarios and
// their expectations are as they were, and `render.mjs --layout keep` is still expected to refuse a page that an
// edit left too full. This run asks a different question:
//
//   A person adds words to a fitted poster. How often does the kept layout still hold (the original pass rate),
//   how often does `render.mjs --layout keep --repair` then make it hold (the pass rate after repair), and does a
//   repair ever do more than it says it will?
//
//   node benchmark/repair/run.mjs [--out <folder>] [--only <case-id text>] [--workers 3] [--per-case 6] [--partition k/n]
//
// For every clean case (expected print-ready): the poster is laid out (`--preset best`) and must be PRINT_READY.
// Then, block by block (paragraphs and list items inside panels), words are added the way the main benchmark's
// edit scenario adds them, in two sizes: two words (" Checked twice.") and a sentence. With this file's own
// measure of the page (lib/page-checks.mjs) each edit is sorted into "still fits" and "spills". Every spilling
// edit, up to --per-case of each size and case, and one edit that still fits, then goes through the plugin:
//
//   1. render.mjs --layout keep           -> health.mjs   (the original outcome)
//   2. render.mjs --layout keep --repair  -> health.mjs   (the outcome after repair)
//   3. render.mjs --layout keep --repair again            (must change no byte)
//
// What the repair did is then measured here, not taken from its report: the page before and after, opened in this
// benchmark's own browser, and the exported PDF.
//
// Status of a row: "pass" when the plugin kept its word (repaired within every limit and the page verifies; or
// refused and changed nothing; or had nothing to do and changed nothing). "fail" when a repair broke a limit, left
// a page that does not verify, changed a page that needed nothing, or was not the same on a second run.
// The two pass RATES (kept layout holds; holds after repair) are counted separately from that in the summary.
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, platform, release, tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { BENCH, BENCHMARK_NAME, FIXTURES, ROOT, SCHEMA_VERSION, gitInfo, hashTree, loadPlaywright, pluginPaths, readJson, runScript, sha256, sha256File } from "../lib/common.mjs";
import { inspect, openPoster } from "../lib/inspect.mjs";
import { measurePage } from "../lib/page-checks.mjs";
import { LIMITS } from "../lib/l2.mjs";

const argv = process.argv.slice(2);
const opt = (k, d = null) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const P = pluginPaths(opt("--plugin"));
const workers = Math.max(1, parseInt(opt("--workers", "3"), 10)), perCase = Math.max(1, parseInt(opt("--per-case", "6"), 10));
const only = opt("--only");
const git = gitInfo();
const runId = opt("--run-id") || `repair-${new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "Z")}-${(git.commit || "nogit").slice(0, 7)}`;
const outDir = resolve(opt("--out") || join(BENCH, "repair", "results", runId));
mkdirSync(outDir, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ap-repair-"));
const pw = loadPlaywright();
if (!pw) { console.error("Playwright not found (set NODE_PATH)"); process.exit(2); }
const browser = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
const manifest = readJson(join(P.plugin, "plugin.json"));
const pwVersion = (() => { try { return readJson(join(process.env.NODE_PATH?.split(":")[0] || "", "playwright-core", "package.json")).version; } catch { return null; } })();
const environment = {
  os: `${platform()} ${release()}`, node: process.version, cpus: cpus().length, workers, playwright: pwVersion, chromium: browser.version(),
  poppler: (spawnSync("pdfinfo", ["-v"], { encoding: "utf8" }).stderr || "").split("\n")[0].replace(/^pdfinfo version /, "") || null,
  chromium_sandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED === "1" ? "off (root container)" : "on",
  plugin_dir: relative(ROOT, P.plugin).startsWith("..") ? "snapshot outside the repository" : relative(ROOT, P.plugin), plugin_tree_sha256: hashTree(P.plugin), fixtures_sha256: hashTree(FIXTURES),
};
// The limits the plugin states for a repair. They are written here as the benchmark's own numbers and checked
// against its own measurements; the plugin's report of what it did is recorded and not trusted.
const REPAIR_LIMITS = { maxLines: 2, maxMovePctOfPage: 2, maxFigureLossPct: 8 };
const EDITS = { "two-words": " Checked twice.", sentence: " This was checked a second time on the same samples and the result held." };
const BLOCKS = "main.grid > .band > .panel .panel-body p, main.grid > .band > .panel .panel-body li";
const script = (s, a, cwd) => runScript(P.scripts, s, a, { cwd });
const failingOf = (h) => [...(h?.checks || []), ...(h?.anonymity ? [h.anonymity] : [])].filter((c) => c.state === "FAIL").map((c) => c.id);

const cases = readJson(join(FIXTURES, "index.json")).cases.map((c) => readJson(join(FIXTURES, c.id, "case.json")))
  .filter((c) => c.expected?.verdict === "print_ready" && (!only || c.id.includes(only)))
  // --partition k/n: every n-th clean case, for running the evaluation in parts.
  .filter((_, i) => { const part = opt("--partition"); if (!part) return true; const [k, n] = part.split("/").map(Number); if (!Number.isInteger(k) || !Number.isInteger(n) || k < 1 || k > n) throw new Error("--partition k/n"); return i % n === k - 1; });

/* ---------- measuring a page with this benchmark's own code ---------- */
async function geometry(file, board) {
  const o = await openPoster(browser, file, board);
  try {
    const m = await o.page.evaluate(measurePage);
    return { pageH: m.page.h, panels: m.panels.map((p) => ({ title: p.title, ...p.rect, overH: p.scroll.overH })), figures: m.figures.filter((f) => f.inFigure).map((f) => ({ src: f.src, h: f.drawn.h, w: f.drawn.w, stretch: f.stretch, objectFit: f.objectFit, hiddenPct: f.hiddenPct })),
      tracks: m.tracks, order: m.panels.map((p) => p.title).join(">"), bodyPt: m.type.bodyPt, minPt: m.type.minPt,
      bad: { clipped: m.clippedCount, offPage: m.offPageCount, outOfPanel: m.outOfPanelCount, overlaps: m.overlapCount, panelOverlaps: m.panelOverlaps.length, textOverFigure: m.textOverFigure.length, scrollOver: Math.max(0, ...m.panels.map((p) => p.scroll.overH)), gridOver: m.structure.gridOverflowPx } };
  } finally { await o.context.close(); }
}
const overflows = (g) => g.bad.clipped || g.bad.offPage || g.bad.outOfPanel || g.bad.overlaps || g.bad.panelOverlaps || g.bad.textOverFigure || g.bad.scrollOver > 3 || g.bad.gridOver > 1;

// Which edits spill: each block in turn gets the words, the page is measured, the words are taken out again.
async function sortEdits(file, board) {
  const o = await openPoster(browser, file, board);
  try {
    const n = await o.page.evaluate((sel) => document.querySelectorAll(sel).length, BLOCKS);
    const out = [];
    for (const [size, words] of Object.entries(EDITS)) for (let k = 0; k < n; k++) {
      await o.page.evaluate(([sel, k, words]) => { const el = document.querySelectorAll(sel)[k]; el.dataset.benchSaved = el.innerHTML; el.append(words); }, [BLOCKS, k, words]);
      const m = await o.page.evaluate(measurePage);
      const over = Math.max(0, ...m.panels.map((p) => p.scroll.overH));
      const spills = m.clippedCount > 0 || m.outOfPanelCount > 0 || over > 3 || m.structure.gridOverflowPx > 1;
      const where = await o.page.evaluate(([sel, k]) => { const el = document.querySelectorAll(sel)[k]; const t = el.closest(".panel")?.querySelector(":scope > h2")?.textContent || ""; el.innerHTML = el.dataset.benchSaved; delete el.dataset.benchSaved; return { tag: el.tagName.toLowerCase(), panel: t.replace(/^\s*\d+\s*/, "").trim(), lineHeightPx: parseFloat(getComputedStyle(el).lineHeight) || null, firstListItem: el === document.querySelector(".panel-body li") }; }, [BLOCKS, k]);
      out.push({ size, block: k, spills, overPx: over, linesOver: where.lineHeightPx ? +(over / where.lineHeightPx).toFixed(2) : null, ...where });
    }
    return out;
  } finally { await o.context.close(); }
}
// The edit itself, written to the file the way the editor saves it.
async function applyEdit(file, board, block, words) {
  const o = await openPoster(browser, file, board);
  try { const html = await o.page.evaluate(([sel, k, words]) => { document.querySelectorAll(sel)[k].append(words); return window.poster.savedHtml(); }, [BLOCKS, block, words]); writeFileSync(file, html); }
  finally { await o.context.close(); }
}

/* ---------- one edit through the plugin ---------- */
async function runEdit(c, base, edit) {
  const id = `REPAIR-${c.id}-b${String(edit.block).padStart(2, "0")}-${edit.size}`, t0 = Date.now(), cmds = [], evidence = [], violations = [];
  const dir = join(tmp, id); cpSync(base, dir, { recursive: true });
  const file = join(dir, "poster.html"), board = c.native_board;
  await applyEdit(file, board, edit.block, EDITS[edit.size]);
  const editedSha = sha256File(file), editedHtml = readFileSync(file);
  const before = await geometry(file, board);
  // 1. the kept layout, strict
  const k = await script("render.mjs", ["poster.html", "--layout", "keep", "--json"], dir); cmds.push(k.cmd);
  const hk = await script("health.mjs", ["poster.html", "--json"], dir); cmds.push(hk.cmd);
  const keep = { render_exit: k.code, verdict: hk.json?.verdict ?? null, failing: failingOf(hk.json), file_unchanged_when_refused: k.code === 0 ? null : sha256File(file) === editedSha };
  if (k.code !== 0 && !keep.file_unchanged_when_refused) violations.push("--layout keep refused the page and still changed the poster file");
  if (k.json?.repair) violations.push("--layout keep without --repair carries a repair in its report");
  // back to the edited file, then 2. the kept layout with --repair
  writeFileSync(file, editedHtml);
  const r = await script("render.mjs", ["poster.html", "--layout", "keep", "--repair", "--json"], dir); cmds.push(r.cmd);
  const hr = await script("health.mjs", ["poster.html", "--json"], dir); cmds.push(hr.cmd);
  const rep = r.json?.repair || null, applied = !!rep?.applied;
  const repaired = { render_exit: r.code, verdict: hr.json?.verdict ?? null, failing: failingOf(hr.json), reported: rep ? { applied: rep.applied, moves: rep.moves || null, figureLossPct: rep.figureLossPct ?? null, why: rep.why || null } : null };
  let measured = null, pdfFacts = null;
  if (applied) {
    const after = await geometry(file, board);
    const move = Math.max(0, ...after.panels.map((p, i) => (before.panels[i] ? Math.max(Math.abs(p.y - before.panels[i].y), Math.abs(p.h - before.panels[i].h)) : 9999)));
    const widthMove = Math.max(0, ...after.panels.map((p, i) => (before.panels[i] ? Math.max(Math.abs(p.x - before.panels[i].x), Math.abs(p.w - before.panels[i].w)) : 9999)));
    const figLoss = Math.max(0, ...after.figures.map((f, i) => (before.figures[i]?.h ? 100 * (1 - f.h / before.figures[i].h) : 0)));
    measured = { boundary_move_px: +move.toFixed(1), boundary_move_pct_of_page: +(100 * move / before.pageH).toFixed(2), width_or_x_move_px: +widthMove.toFixed(1), figure_height_loss_pct_max: +figLoss.toFixed(2),
      lines_over_before: edit.linesOver, body_pt: [before.bodyPt, after.bodyPt], min_pt: [before.minPt, after.minPt], scale: [before.tracks.scale, after.tracks.scale], cols_same: JSON.stringify(before.tracks.cols) === JSON.stringify(after.tracks.cols),
      rows: [before.tracks.rows, after.tracks.rows], order_same: before.order === after.order, figures_same_count: before.figures.length === after.figures.length,
      figures_distorted: after.figures.filter((f) => f.stretch && Math.abs(f.stretch - 1) > LIMITS.stretch).length, figures_cropped: after.figures.filter((f) => f.objectFit === "cover" || (f.hiddenPct ?? 0) > LIMITS.figureHiddenPct).length, page_after: after.bad };
    if (measured.boundary_move_pct_of_page > REPAIR_LIMITS.maxMovePctOfPage + 0.05) violations.push(`a boundary moved ${measured.boundary_move_pct_of_page}% of the page height (limit ${REPAIR_LIMITS.maxMovePctOfPage}%)`);
    if (measured.figure_height_loss_pct_max > REPAIR_LIMITS.maxFigureLossPct + 0.1) violations.push(`a figure lost ${measured.figure_height_loss_pct_max}% of its height (limit ${REPAIR_LIMITS.maxFigureLossPct}%)`);
    if (edit.linesOver != null && edit.linesOver > REPAIR_LIMITS.maxLines + 0.15) violations.push(`the panel was ${edit.linesOver} lines over and was repaired (limit ${REPAIR_LIMITS.maxLines})`);
    if (measured.width_or_x_move_px > 1) violations.push(`a panel's width or horizontal place changed by ${measured.width_or_x_move_px}px`);
    if (before.tracks.scale !== after.tracks.scale || Math.abs((before.bodyPt ?? 0) - (after.bodyPt ?? 0)) > 0.05 || Math.abs((before.minPt ?? 0) - (after.minPt ?? 0)) > 0.05) violations.push(`the type changed (scale ${before.tracks.scale} -> ${after.tracks.scale}, body ${before.bodyPt} -> ${after.bodyPt} pt)`);
    if (!measured.cols_same) violations.push("the columns changed");
    if (!measured.order_same) violations.push("the order of the panels changed");
    if (!measured.figures_same_count || measured.figures_distorted || measured.figures_cropped) violations.push(`figures: ${measured.figures_distorted} distorted, ${measured.figures_cropped} cropped after the repair`);
    if (overflows(after)) violations.push(`the repaired page does not hold by this benchmark's measure: ${JSON.stringify(after.bad)}`);
    // the exported PDF, with the benchmark's full inspection
    const ins = await inspect(browser, { html: file, pdf: join(dir, "poster.pdf"), board, caseMeta: c, tmp, wantShot: false });
    const p = ins?.pdf;
    pdfFacts = p ? { ok: p.ok !== false, pages: p.pages ?? null, size_error_mm: p.sizeErrorMm ?? null, text_recall: p.textRecall ?? null, blocks_not_in_place: (p.blocksMissingInPdf || []).length, claims_missing: (p.claimsMissingInPdf || []).length } : null;
    if (!p || p.ok === false) violations.push("no readable PDF after the repair");
    else {
      if (p.pages !== 1 || !p.sizeErrorMm || p.sizeErrorMm.some((e) => Math.abs(e) > LIMITS.pdfSizeMm)) violations.push(`the PDF is not one page of the board's size (${p.pages} page(s), error ${JSON.stringify(p.sizeErrorMm)} mm)`);
      if ((p.blocksMissingInPdf || []).length) violations.push(`${p.blocksMissingInPdf.length} block(s) are not printed where the page shows them: ${p.blocksMissingInPdf.slice(0, 2).map((x) => `"${x.text}"`).join("; ")}`);
      if (p.textRecall < LIMITS.pdfTextRecall || (p.claimsMissingInPdf || []).length) violations.push(`text is missing from the PDF (recall ${p.textRecall}, claims missing ${JSON.stringify(p.claimsMissingInPdf)})`);
    }
    if (hr.json?.verdict !== "PRINT_READY") violations.push(`after an applied repair health.mjs says ${hr.json?.verdict} (${String(hr.json?.why).slice(0, 160)})`);
    // the file as it was is kept
    const bak = join(dir, "poster.before-repair.html");
    if (!existsSync(bak) || sha256File(bak) !== editedSha) violations.push("poster.before-repair.html is missing or is not the file as it was before the repair");
    // 3. again: nothing to do, no byte changes
    const sha1 = sha256File(file);
    const again = await script("render.mjs", ["poster.html", "--layout", "keep", "--repair", "--json"], dir); cmds.push(again.cmd);
    if (again.json?.repair?.applied !== false || sha256File(file) !== sha1) violations.push(`a second --repair was not a no-op (applied ${again.json?.repair?.applied}, file ${sha256File(file) === sha1 ? "same" : "changed"})`);
  } else {
    // Not applied: the poster must be exactly the edited file when the run failed, and no before-repair copy may appear.
    if (r.code !== 0 && sha256File(file) !== editedSha) violations.push("a repair that was not applied changed the poster file");
    if (existsSync(join(dir, "poster.before-repair.html"))) violations.push("a repair that was not applied left a before-repair copy");
    if (edit.spills && r.code === 0 && hr.json?.verdict === "PRINT_READY") evidence.push("note: this benchmark's measure called the edit a spill, the plugin fitted it without a repair");
    if (!edit.spills) {
      // An edit that still fits: with or without --repair the result must be the same file.
      const withRepair = sha256File(file); writeFileSync(file, editedHtml);
      const plain = await script("render.mjs", ["poster.html", "--layout", "keep", "--json"], dir); cmds.push(plain.cmd);
      if (plain.code === 0 && sha256File(file) !== withRepair) violations.push("on a page that fits, --repair wrote a different file than --layout keep alone");
    }
  }
  const outcome = applied ? (violations.length ? "repaired-with-violation" : "repaired") : edit.spills ? (repaired.verdict === "PRINT_READY" ? "fitted-without-repair" : "refused") : "nothing-to-repair";
  for (const v of violations) evidence.push(v);
  if (outcome === "refused" && rep?.why) evidence.push(`refused: ${rep.why}`);
  rmSync(dir, { recursive: true, force: true });
  return {
    schema_version: SCHEMA_VERSION, benchmark: BENCHMARK_NAME, scenario_id: id, case_id: c.id, task_category: c.category_id ?? null, task_category_name: c.category ?? null,
    source_hash: c.source_hash ?? null, prompt_hash: sha256(JSON.stringify({ kind: "repair", block: edit.block, size: edit.size, words: EDITS[edit.size] })),
    platform: "local-scripts", client_version: null, model: null, plugin_version: manifest.version, commit_sha: git.commit, evaluation_level: "L2", run_id: runId, execution_environment: environment,
    status: violations.length ? "fail" : "pass", failure_category: violations.length ? "repair-broke-its-word" : null, duration_ms: Date.now() - t0, token_usage: null, cost_usd: 0, human_interventions: 0,
    scenario: { kind: "repair", board, layout: "keep", variant: edit.size, block: edit.block, block_tag: edit.tag, panel: edit.panel, the_main_benchmarks_edit: !!edit.firstListItem && edit.size === "two-words" },
    expected: { limits: REPAIR_LIMITS },
    metrics: { edit: { size: edit.size, words: EDITS[edit.size], spills_by_benchmark_measure: edit.spills, over_px: edit.overPx, lines_over: edit.linesOver }, keep, repair: repaired, measured, pdf: pdfFacts, outcome,
      print_ready_with_layout_kept: keep.verdict === "PRINT_READY", print_ready_after_repair: repaired.verdict === "PRINT_READY" },
    artifact_paths: [], evidence, limitations: ["synthetic fixture; one font set per run; the edit is words appended to one block"], commands: cmds,
  };
}

/* ---------- run ---------- */
const partial = join(outDir, "results.partial.jsonl"); writeFileSync(partial, "");
const rows = [], skipped = [];
console.log(`${BENCHMARK_NAME} ${SCHEMA_VERSION} · repair evaluation · run ${runId} · ${cases.length} clean cases · ${workers} workers`);
const jobs = [];
for (const c of cases) {
  const base = join(tmp, `base-${c.id}`); cpSync(join(FIXTURES, c.id), base, { recursive: true });
  const r0 = await script("render.mjs", ["poster.html", "--preset", "best", "--json"], base);
  const h0 = await script("health.mjs", ["poster.html", "--json"], base);
  if (r0.code !== 0 || h0.json?.verdict !== "PRINT_READY") { skipped.push({ case_id: c.id, why: `not print-ready before any edit (${h0.json?.verdict})` }); continue; }
  const edits = await sortEdits(join(base, "poster.html"), c.native_board);
  const chosen = [];
  for (const size of Object.keys(EDITS)) {
    const spill = edits.filter((e) => e.size === size && e.spills);
    // All of them when few; else spread over the page: first, last and evenly between.
    const pick = spill.length <= perCase ? spill : Array.from({ length: perCase }, (_, i) => spill[Math.round(i * (spill.length - 1) / (perCase - 1))]);
    chosen.push(...new Set(pick));
  }
  // The edit the main benchmark's edit scenario makes (two words at the end of the first list item) is always taken.
  const main = edits.find((e) => e.size === "two-words" && e.firstListItem); if (main && !chosen.includes(main)) chosen.push(main);
  const fits = edits.find((e) => e.size === "two-words" && !e.spills && !e.firstListItem); if (fits) chosen.push(fits);
  console.log(`· ${c.id}: ${edits.length / 2} blocks; two words spill in ${edits.filter((e) => e.size === "two-words" && e.spills).length}, a sentence in ${edits.filter((e) => e.size === "sentence" && e.spills).length}; ${chosen.length} edits taken`);
  for (const e of chosen) jobs.push({ c, base, e, census: edits });
  jobs.census ||= {}; jobs.census[c.id] = { blocks: edits.length / 2, spill_two_words: edits.filter((e) => e.size === "two-words" && e.spills).length, spill_sentence: edits.filter((e) => e.size === "sentence" && e.spills).length };
}
let done = 0;
const queue = [...jobs];
await Promise.all(Array.from({ length: workers }, async () => {
  for (let j = queue.shift(); j; j = queue.shift()) {
    let row;
    try { row = await runEdit(j.c, j.base, j.e); }
    catch (e) { row = { schema_version: SCHEMA_VERSION, benchmark: BENCHMARK_NAME, scenario_id: `REPAIR-${j.c.id}-b${String(j.e.block).padStart(2, "0")}-${j.e.size}`, case_id: j.c.id, source_hash: j.c.source_hash ?? null, prompt_hash: null, platform: "local-scripts", client_version: null, model: null, plugin_version: manifest.version, commit_sha: git.commit, evaluation_level: "L2", run_id: runId, execution_environment: environment, status: "error", failure_category: "harness-error", duration_ms: 0, token_usage: null, cost_usd: 0, human_interventions: 0, metrics: {}, artifact_paths: [], evidence: [String(e.stack || e).split("\n").slice(0, 3).join(" | ")], limitations: [] }; }
    rows.push(row); appendFileSync(partial, JSON.stringify(row) + "\n"); done++;
    const mark = { pass: "✓", fail: "✗", error: "!" }[row.status] || "?";
    console.log(`${mark} [${done}/${jobs.length}] ${row.scenario_id} ${row.metrics?.outcome || row.status}${row.status !== "pass" && row.evidence?.[0] ? `\n    ${row.evidence[0].slice(0, 260)}` : ""}`);
  }
}));
await browser.close();
rows.sort((a, b) => a.scenario_id.localeCompare(b.scenario_id));
writeFileSync(join(outDir, "results.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
rmSync(partial, { force: true });

/* ---------- summary: the two rates apart, and whether the repair kept its word ---------- */
const spilled = rows.filter((r) => r.metrics?.edit?.spills_by_benchmark_measure), bySize = (s) => spilled.filter((r) => r.metrics.edit.size === s);
const rate = (list, f) => `${list.filter(f).length} of ${list.length}`;
const pct = (list, f) => (list.length ? `${(100 * list.filter(f).length / list.length).toFixed(0)}%` : "n/a");
const table = (rs) => `| ${rate(rs, (r) => r.metrics.print_ready_with_layout_kept)} (${pct(rs, (r) => r.metrics.print_ready_with_layout_kept)}) | ${rate(rs, (r) => r.metrics.print_ready_after_repair)} (${pct(rs, (r) => r.metrics.print_ready_after_repair)}) | ${rs.filter((r) => r.metrics.outcome === "repaired").length} | ${rs.filter((r) => r.metrics.outcome === "refused").length} | ${rs.filter((r) => r.status === "fail").length} |`;
const census = jobs.census || {}, tot = (k) => Object.values(census).reduce((t, c) => t + c[k], 0);
const repairedRows = rows.filter((r) => r.metrics?.outcome === "repaired" || r.metrics?.outcome === "repaired-with-violation");
const max = (f) => (repairedRows.length ? Math.max(...repairedRows.map(f)) : null);
const reasons = {}; for (const r of rows.filter((x) => x.metrics?.outcome === "refused")) { const w = (r.metrics.repair.reported?.why || "no reason given").replace(/"[^"]*"/g, "a panel").replace(/\d+(\.\d+)?/g, "N"); reasons[w] = (reasons[w] || 0) + 1; }
const mainFour = ["AP-001-a", "AP-004-b", "AP-006-a", "AP-011-a"].map((id) => rows.find((r) => r.case_id === id && r.scenario?.the_main_benchmarks_edit)).filter(Boolean);
const summary = {
  run_id: runId, commit: git.commit, environment, limits: REPAIR_LIMITS, clean_cases: cases.length, cases_skipped: skipped,
  census: { blocks: tot("blocks"), two_words_spill: tot("spill_two_words"), sentence_spill: tot("spill_sentence"), by_case: census },
  edits_run: rows.length, pass: rows.filter((r) => r.status === "pass").length, fail: rows.filter((r) => r.status === "fail").length, error: rows.filter((r) => r.status === "error").length,
  spilling_edits_run: spilled.length,
  print_ready_with_layout_kept: spilled.filter((r) => r.metrics.print_ready_with_layout_kept).length,
  print_ready_after_repair: spilled.filter((r) => r.metrics.print_ready_after_repair).length,
  outcomes: rows.reduce((o, r) => { const k = r.metrics?.outcome || r.status; o[k] = (o[k] || 0) + 1; return o; }, {}),
  measured_on_repaired_pages: { boundary_move_pct_of_page_max: max((r) => r.metrics.measured.boundary_move_pct_of_page), figure_height_loss_pct_max: max((r) => r.metrics.measured.figure_height_loss_pct_max), lines_over_max: max((r) => r.metrics.edit.lines_over ?? 0) },
  refusal_reasons: reasons, violations: rows.filter((r) => r.status === "fail").map((r) => ({ scenario: r.scenario_id, evidence: r.evidence })),
};
writeFileSync(join(outDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
const md = [`# Repair evaluation: run ${runId}`, "",
  `Plugin ${manifest.version} at commit \`${(git.commit || "unknown").slice(0, 7)}\` · ${cases.length - skipped.length} clean cases · ${environment.os}, Chromium ${environment.chromium}, sandbox ${environment.chromium_sandbox}.`, "",
  "This run stands beside the main benchmark (638 scenarios, unchanged). It adds words to fitted posters and asks how often the kept layout still holds, how often `--layout keep --repair` makes it hold, and whether a repair ever does more than it says.", "",
  "## How often an added line spills", "",
  `${tot("blocks")} paragraphs and list items in ${Object.keys(census).length} fitted posters. Two words added (" Checked twice."): the page no longer holds in ${tot("spill_two_words")}. A sentence added: ${tot("spill_sentence")}. (Measured with this benchmark's own page measure.)`, "",
  "## The two pass rates, on the edits that spill", "",
  `Of the spilling edits, ${spilled.length} were run through the plugin (all of them where a case has at most ${perCase} of a size; else ${perCase} spread over the page).`, "",
  "| Edit | Print-ready with the layout kept (original) | Print-ready after `--repair` | Repaired | Refused | Repair broke its word |", "|---|---|---|---|---|---|",
  `| two words ${table(bySize("two-words"))}`, `| a sentence ${table(bySize("sentence"))}`, `| all ${table(spilled)}`, "",
  "\"Refused\" is the designed answer outside the limits, not a failure of this run: the page is left as it was and stays NEEDS_REPAIR.", "",
  "## Did every repair stay inside its limits", "",
  `Limits: at most ${REPAIR_LIMITS.maxLines} lines over; a boundary moves at most ${REPAIR_LIMITS.maxMovePctOfPage}% of the page height; a figure loses at most ${REPAIR_LIMITS.maxFigureLossPct}% of its height; type, columns, order, widths unchanged; no figure cropped or distorted; the page and its PDF verify; a second run changes no byte; the file as it was is kept.`, "",
  repairedRows.length ? `On ${repairedRows.length} repaired pages, measured here: largest boundary move ${summary.measured_on_repaired_pages.boundary_move_pct_of_page_max}% of the page height; largest loss of a figure's height ${summary.measured_on_repaired_pages.figure_height_loss_pct_max}%; most lines over before the repair ${summary.measured_on_repaired_pages.lines_over_max}.` : "No page was repaired in this run.", "",
  `Rows where the plugin did not keep its word: **${summary.fail}**${summary.fail ? "" : " (none)"}.`, "",
  ...(summary.fail ? ["| Scenario | What |", "|---|---|", ...summary.violations.map((v) => `| ${v.scenario} | ${v.evidence.join("; ").replace(/\|/g, "/").slice(0, 300)} |`), ""] : []),
  "## Why repairs were refused", "", Object.keys(reasons).length ? ["| Reason (numbers and panel names folded) | Edits |", "|---|---|", ...Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`)].join("\n") : "None refused.", "",
  "## The four edit scenarios of the main benchmark", "",
  "In the main benchmark they are unchanged and still fail (`--layout keep` must refuse). The same edit with `--repair`:", "",
  "| Case | Layout kept | After `--repair` | Boundary moved | Figure shorter by |", "|---|---|---|---|---|",
  ...mainFour.map((r) => `| ${r.case_id} | ${r.metrics.keep.verdict} | ${r.metrics.repair.verdict} (${r.metrics.outcome}) | ${r.metrics.measured ? r.metrics.measured.boundary_move_pct_of_page + "% of the page height" : "-"} | ${r.metrics.measured ? r.metrics.measured.figure_height_loss_pct_max + "%" : "-"} |`), "",
  "## Edits that still fit", "",
  `${rows.filter((r) => r.metrics?.outcome === "nothing-to-repair").length} edits that did not spill were run with and without \`--repair\`: ${rows.filter((r) => r.metrics?.outcome === "nothing-to-repair" && r.status === "pass").length} gave the same file both ways.`, "",
  skipped.length ? `Cases left out: ${skipped.map((s) => `${s.case_id} (${s.why})`).join("; ")}.` : "", ""];
writeFileSync(join(outDir, "summary.md"), md.join("\n"));
writeFileSync(join(outDir, "run.json"), JSON.stringify({ benchmark: BENCHMARK_NAME, schema_version: SCHEMA_VERSION, run_id: runId, command: `node benchmark/repair/run.mjs ${argv.join(" ")}`.trim(), git, environment, limits: REPAIR_LIMITS, edits: EDITS }, null, 2) + "\n");
rmSync(tmp, { recursive: true, force: true });
console.log(`\n${rows.length} edits: ${summary.pass} pass, ${summary.fail} fail, ${summary.error} error · spilling edits ${spilled.length}: print-ready with the layout kept ${summary.print_ready_with_layout_kept}, after repair ${summary.print_ready_after_repair} → ${relative(process.cwd(), outDir)}`);
process.exit(summary.fail || summary.error ? 1 : 0);
