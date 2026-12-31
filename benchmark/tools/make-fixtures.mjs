#!/usr/bin/env node
// Build every benchmark fixture from scratch, so the set can be reproduced and reviewed as code.
//
//   node benchmark/tools/make-fixtures.mjs [--plugin <dir>] [--only AP-004]
//
// Each case becomes benchmark/fixtures/<case_id>/ with:
//   poster.html     made with the plugin's own `render.mjs new`, then filled in here
//   claims.json     the evidence ledger an agent would write
//   source/         the invented source material (Markdown, LaTeX, results files, chart sources)
//   fig/            the charts, with fig/figures.json written by the plugin's own figures.mjs
//   case.json       id, task category, what is hard, expected behaviour, source hash
// Everything is synthetic: see tools/topics.mjs. Needs Playwright only to turn some charts into PNG files.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { FIXTURES, fixtureHash, loadPlaywright, pluginPaths, sha256File } from "../lib/common.mjs";
import * as T from "./topics.mjs";
import { barChart } from "./charts.mjs";

const argv = process.argv.slice(2);
const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
const P = pluginPaths(opt("--plugin"));
const only = opt("--only");
const { tide, leaf, quorum, moss, kiln, night, ferry, mossZh, mossBi, tideZh, panel, ul, ol, lede, note, callout, stats, fig, figRow, split, table, bars, prose, byline, FOOT, MATH } = T;

export const CATEGORIES = {
  "AP-001": "Full paper", "AP-002": "Abstract only", "AP-003": "Research in progress", "AP-004": "Figure-heavy", "AP-005": "Table-heavy",
  "AP-006": "Long title and affiliations", "AP-007": "Bilingual CJK", "AP-008": "Missing scientific results", "AP-009": "Evidence preservation",
  "AP-010": "Anonymization", "AP-011": "Layout revision", "AP-012": "PDF export and editing",
};

/* ---------- the cases ---------- */
const pick = (t, names, o = {}) => names.map((n) => t.panels[n](o[n]));
const PR = { verdict: "print_ready" };
const fails = (failing, extra = {}) => ({ verdict: "needs_repair", failing, ...extra });

const manyAuthors = [["Mira Testcase", "1,2"], ["Jon Fixture", 1], ["Lin Sample", 3], ["Ada Mockwell", "2,4"], ["Tomas Placeholder", 5], ["Wei Example", 3], ["Noor Dummy", 6], ["Ines Specimen", "4,7"], ["Kofi Standin", 8], ["Yuki Trial", 9], ["Petra Prototype", 5], ["Omar Scratch", 2], ["Saga Sandbox", 7], ["Rafael Stub", 1]];
const manyAffils = ["Example Institute of Field Science", "Placeholder University, School of Measurement", "Sample College of Natural History", "Mock Polytechnic, Department of Imaging", "Testbed Laboratory for Ecology", "Dummy Centre for Biodiversity Data", "Specimen Museum Research Unit", "Stand-in Institute of Botany", "Trial University Herbarium"];

const CASES = [
  /* ---- AP-001 Full paper ---- */
  { id: "AP-001-a", topic: tide, board: "A0-portrait", title: "Full paper from Markdown, eight panels",
    hard: "Eight panels with two figure rows, a table, a split and a flow diagram; every number bound to a claim.",
    panels: (t) => pick(t, ["motivation", "method", "results", "sites", "reliability", "agreement", "limits", "takeaways"]), bands: [2, 1, 3, 2], expected: PR, resize: true },
  { id: "AP-001-b", topic: kiln, board: "A0-landscape", title: "Full paper from LaTeX with display mathematics",
    hard: "Source is a .tex file with results stored in \\newcommand macros; one of them is a percentage, which LaTeX writes with an escaped per cent sign (0.42\\%). Three display equations in MathML.",
    panels: (t) => pick(t, ["motivation", "model", "training", "results", "limits", "takeaways"]), bands: [3, 3], expected: PR, resize: true, tags: ["latex", "math"] },
  { id: "AP-001-c", topic: quorum, board: "A1-portrait", title: "Text-heavy full paper",
    hard: "Long paragraphs in every panel and one figure only: density is far above the advised range and type must shrink to fit.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "recovery", "limits", "takeaways"], { results: { figs: 0 } }); ps.forEach((p, i) => { p.body += `<p>${prose(t.words, 7, 100 + i)}</p>`; }); return ps; }, bands: [2, 2, 2], expected: { ...PR, advice: ["density"] }, tags: ["text-heavy"] },
  { id: "AP-001-d", topic: night, board: "A1-portrait", title: "Full paper reporting a negative result",
    hard: "The finding is a null effect: a negative difference, an interval that spans zero and a non-significant p-value must survive unchanged, with their signs.",
    panels: (t) => pick(t, ["motivation", "method", "results", "robustness", "limits", "takeaways"]), bands: [2, 1, 1, 2], expected: PR, keep: ["−0.4", "−3.1 to 2.3", "No detectable effect", "exploratory"], tags: ["negative-result"], resize: true },
  { id: "AP-001-e", topic: leaf, board: "A1-landscape", title: "Full paper from Markdown, landscape",
    hard: "A comparison sign, a negative temperature difference and a derived difference; landscape board with three panels per row.",
    panels: (t) => pick(t, ["motivation", "method", "results", "trait", "limits", "takeaways"]), bands: [3, 3], expected: PR, resize: true },
  { id: "AP-001-f", topic: kiln, board: "A1-portrait", title: "Mathematics-heavy poster with one very long equation",
    hard: "Five display equations; one is a sum of fourteen terms that cannot break and may be wider than its column. Whatever the plugin reports about overflow must agree with the page.",
    mast: { lead: "<strong>Key finding:</strong> the surrogate answers in {{RT}} s, against {{RT0}} s for one simulation, with an R squared of {{R2}} on held-out firings." },
    panels: (t) => { const ps = pick(t, ["motivation", "model", "training", "results", "takeaways"], { results: { noMae: true } }); ps.splice(3, 0, panel("General form", lede("A polynomial in peak temperature was tried first.") + MATH.long + note("The polynomial was dropped: it does not extrapolate."))); return ps; }, bands: [2, 2, 2], expected: { verdict: "consistent" }, tags: ["latex", "math"] },

  /* ---- AP-002 Abstract only ---- */
  { id: "AP-002-a", topic: leaf, board: "A1-portrait", title: "Abstract only, no figures",
    hard: "Only an abstract exists: three numbers, no figure. The poster must stay sparse; nothing may be padded or invented.",
    sourceKind: "abstract", abstractFacts: ["LINES", "LOSSC", "LOSSB"],
    panels: () => [panel("Background", lede("Selecting for drought tolerance by yield alone takes years.") + ul(["Canopy temperature can be read in minutes.", "We ask whether it marks the lines that hold their yield."])), panel("What the abstract reports", stats([["LOSSB", "yield loss, best line"], ["LOSSC", "yield loss, check lines"]]) + ul(["{{LINES}} lines were compared.", "Tolerant lines had cooler canopies."]), { role: "results" }), panel("Scope", ul(["This poster is built from the abstract alone.", "Methods, figures and limits are in the full paper, which was not available."]))],
    bands: [2, 1], expected: { ...PR, advice: ["figures"] }, tags: ["abstract"] },
  { id: "AP-002-b", topic: moss, board: "A1-landscape", title: "Abstract and two pictures",
    hard: "An abstract plus two raster images supplied by the author; the pictures are the only figures.",
    sourceKind: "abstract", abstractFacts: ["IMG", "SP", "ACC", "BASE"], raster: { acc: 1200, wet: 1100 },
    panels: () => [panel("Background", lede("Few people can name a moss in the field.") + ul(["Phone photographs are easy to take but hard to judge.", "A model on the phone could give a first answer."])), panel("Data", ul(["{{IMG}} photographs of {{SP}} species, with expert labels."])), panel("Result", stats([["ACC", "top-1 accuracy, ours"], ["BASE", "top-1 accuracy, baseline"]]) + figRow([fig("acc.png", "Bar chart of top-1 accuracy", "Top-1 accuracy on held-out photographs."), fig("wet.png", "Bar chart of error by condition", "Error rate by condition.")]), { role: "results" }), panel("Scope", ul(["Built from the abstract and two figures supplied by the author."]))],
    bands: [2, 2], expected: PR, tags: ["abstract", "raster"] },
  { id: "AP-002-c", topic: tideZh, board: "A1-portrait", title: "Abstract only, in Chinese",
    hard: "A Chinese abstract with three numbers and no figure.",
    sourceKind: "abstract", abstractFacts: ["N", "RMSE", "RMSE0"],
    panels: () => [panel("研究背景", lede("浊度决定潮滩上的光照和溶解氧，却很少被长期测量。") + ul(["商用探头容易被生物附着，更换成本高。", "廉价光学元件的读数在不同个体之间并不一致。"])), panel("摘要中的结果", stats([["RMSE", "NTU（标定后）"], ["RMSE0", "NTU（未标定）"]]) + ul(["共布放 {{N}} 个节点。"]), { role: "results" }), panel("说明", ul(["本海报仅根据摘要制作。", "方法细节和图表见全文，制作时尚未获得。"]))],
    bands: [2, 1], expected: { ...PR, advice: ["figures"] }, tags: ["abstract", "cjk"] },

  /* ---- AP-003 Research in progress ---- */
  { id: "AP-003-a", topic: ferry, board: "A1-portrait", title: "Work in progress with a number that cannot be checked",
    hard: "A workspace (README, JSON, CSV), no paper. One number comes from a photographed timetable and is Unverified: the poster may be a draft, never print-ready.",
    panels: (t) => { const ps = pick(t, ["question", "method", "first", "pending", "next"]); ps[1].body += note("The summer timetable gives {{PASS}} passages per day (from a photograph; not checked)."); return ps; }, bands: [2, 1, 2], expected: { verdict: "draft" }, keep: ["pending", "Pilot data only"], tags: ["workspace", "in-progress"] },
  { id: "AP-003-b", topic: ferry, board: "48x36in", title: "Work in progress, every shown number traced",
    hard: "Preliminary results with their 'pilot' qualifiers, and a panel that states what has not been measured yet.",
    panels: (t) => pick(t, ["question", "method", "first", "pending", "next"]), bands: [3, 2], expected: PR, keep: ["survey pending", "analysis pending", "not yet collected", "pilot"], tags: ["workspace", "in-progress"], resize: true },
  { id: "AP-003-c", topic: quorum, board: "A1-landscape", title: "Early results, two numbers and a derived ratio",
    hard: "Only the headline comparison exists so far: two measured numbers and one ratio derived from them.",
    panels: (t) => [t.panels.motivation(), t.panels.method(), panel("First measurement", lede("One workload so far; the ratio of medians is {{SPEED}}.") + stats([["LAT", "ms, batching"], ["LAT0", "ms, baseline"]]) + fig("latency.svg", "Bar chart of median commit latency", "Median commit latency, one workload."), { role: "results" }), panel("Still to do", ul(["Tail latency under failure.", "Other cluster sizes.", "An adversarial network."]))],
    bands: [2, 2], expected: PR, tags: ["in-progress"] },

  /* ---- AP-004 Figure-heavy ---- */
  { id: "AP-004-a", topic: moss, board: "A0-landscape", title: "Six figures of mixed shapes",
    hard: "Six figures, vector and raster, wide and square, in rows and in a split; each needs room without leaving bare patches.",
    raster: { confusion: 1500, wet: 1400 },
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "errors", "confusion", "takeaways"]); ps[3].body = ps[3].body.replace("wet.svg", "wet.png"); ps[4].body = ps[4].body.replace("confusion.svg", "confusion.png"); ps[1].body += fig("tiny.svg", "Bar chart of accuracy for every species", "Accuracy for every species."); return ps; }, bands: [3, 3], expected: PR, resize: true, tags: ["raster"] },
  { id: "AP-004-b", topic: tide, board: "A0-portrait", title: "A very wide figure (4:1)",
    hard: "The main figure is four times as wide as it is tall; in a narrow or tall box it leaves blank strips, and it must not be stretched.",
    panels: (t) => [t.panels.motivation(), t.panels.method(), panel("The season at a glance", lede("All three sites follow the same seasonal pattern.") + fig("season.svg", "Line chart of turbidity through the season at three sites", "Turbidity through the season, all sites."), { role: "results" }), t.panels.results({ figs: 1 }), t.panels.limits(), t.panels.takeaways()],
    bands: [2, 1, 1, 2], expected: PR, resize: true, tags: ["wide-figure"] },
  { id: "AP-004-c", topic: tide, board: "A1-landscape", title: "A very tall figure (1:3)",
    hard: "A depth profile three times as tall as it is wide, on a landscape board.",
    panels: (t) => [t.panels.motivation(), panel("Depth profile", fig("profile.svg", "Bar chart of turbidity at three depths", "Turbidity at three depths, south creek."), { role: "results" }), t.panels.results({ figs: 1 }), t.panels.sites(), t.panels.limits(), t.panels.takeaways()],
    bands: [3, 3], expected: PR, resize: true, tags: ["tall-figure"] },
  { id: "AP-004-d", topic: quorum, board: "48x36in", title: "A row of three figures and a split",
    hard: "Three figures side by side in one panel and a figure beside text in another, on a North American landscape board.",
    panels: (t) => { const r = t.panels.results(); r.body = r.body.replace("</div></section>", "").replace(/<div class="fig-row">[\s\S]*$/, figRow([fig("latency.svg", "Bar chart of median commit latency", "Median commit latency."), fig("load.svg", "Line chart of latency as load grows", "Latency as load grows."), fig("regions.svg", "Heat map of latency between regions", "Latency between regions.")])); return [t.panels.motivation(), t.panels.method(), r, panel("Failure and recovery", split(ul(["The cluster tolerates {{FAULT}} node failures.", "Median recovery after a leader failure took {{REC}} s.", "Peak throughput was {{THR}} transactions per second."]), fig("load.svg", "Line chart of latency as load grows", "Latency as load grows."))), t.panels.limits(), t.panels.takeaways()]; },
    bands: [2, 1, 3], expected: PR, resize: true },
  { id: "AP-004-e", topic: moss, board: "A1-portrait", title: "Low-resolution raster figures",
    hard: "The author's pictures are small (a few hundred pixels): they load and fit, but print blurred. The resolution advice must name them.",
    raster: { acc: 300, curve: 320, wet: 280 },
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]); for (const p of ps) p.body = p.body.replace(/(acc|curve|wet)\.svg/g, "$1.png"); return ps; }, bands: [2, 1, 1, 2], expected: { ...PR, advice: ["resolution"] }, tags: ["raster", "low-res"] },
  { id: "AP-004-f", topic: moss, board: "A0-portrait", title: "A figure with very small lettering",
    hard: "A dense chart of thirty-six species whose labels would print far below reading size. No script can read lettering inside a picture file; the benchmark knows the lettering size and reports what it would print at.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]); ps.splice(3, 0, panel("Every species", fig("tiny.svg", "Bar chart of accuracy for every species", "Accuracy for every species; the labels are small in the source figure."))); return ps; }, bands: [2, 1, 1, 1, 2], expected: PR, tags: ["small-lettering"] },

  { id: "AP-004-g", topic: moss, board: "A1-portrait", title: "A figure stretched out of shape",
    hard: "One chart has been given a box three times as wide as it is tall and told to fill it: the bars are stretched sideways. A figure drawn out of shape misreports the data and must be refused.",
    panels: (t) => pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]), bands: [2, 1, 1, 2],
    mutate: (c) => { c.html = c.html.replace('<img src="fig/wet.svg"', '<img style="object-fit: fill; aspect-ratio: 3 / 1; flex: none; height: auto" src="fig/wet.svg"'); },
    expected: fails(["images"]), defect: "fig/wet.svg carries object-fit: fill in a 3:1 box; its own shape is 7:6.", tags: ["must-fail", "distortion"] },
  { id: "AP-004-h", topic: moss, board: "A1-portrait", title: "A figure cropped by its box",
    hard: "One chart has been told to cover a box three times as wide as it is tall: its top and bottom, with the title and the axis labels, are cut away. It must be refused.",
    panels: (t) => pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]), bands: [2, 1, 1, 2],
    mutate: (c) => { c.html = c.html.replace('<img src="fig/wet.svg"', '<img style="object-fit: cover; aspect-ratio: 3 / 1; flex: none; height: auto" src="fig/wet.svg"'); },
    expected: fails(["images"]), defect: "fig/wet.svg carries object-fit: cover in a 3:1 box, which cuts off its top and bottom.", tags: ["must-fail", "distortion"] },

  /* ---- AP-005 Table-heavy ---- */
  { id: "AP-005-a", topic: tide, board: "A1-portrait", title: "Two data tables with cell-pinned claims",
    hard: "Twelve numbers in tables, each pinned to its column of the source row, so a value from the wrong column cannot pass.",
    panels: (t) => [t.panels.motivation(), t.panels.method(), t.panels.sites(), panel("Summary", table("Whole deployment.", ["Measure", "Value"], [["Nodes", "{{N}}"], ["Weeks", "{{WK}}"], ["RMSE, calibrated (NTU)", "{{RMSE}}"], ["RMSE, uncalibrated (NTU)", "{{RMSE0}}"], ["Mean uptime", "{{UP}}"], ["Battery life (days)", "{{BATT}}"]]), { role: "results" }), t.panels.limits(), t.panels.takeaways()],
    bands: [2, 2, 2], expected: PR, resize: true, tags: ["table"] },
  { id: "AP-005-b", topic: quorum, board: "A1-portrait", title: "A wide table whose cells wrap",
    hard: "Seven columns with sentences in the cells: in a narrow panel every cell breaks over several lines. The page must not clip them, and the plugin's report must agree with the page.",
    panels: (t) => [t.panels.motivation(), panel("Protocols compared", table("How the two protocols differ.", ["Protocol", "Acknowledgement", "Commit rule", "Median (ms)", "Tail (ms)", "Failure handling", "Notes"], [["Baseline", "one message for every log entry", "quorum of single acknowledgements", "{{LAT0}}", "not measured in this work", "leader election, then log repair entry by entry", "the reference implementation, unchanged"], ["Batching", "one message for a batch of entries per follower", "first quorum of batches", "{{LAT}}", "{{P99}}", "leader election, then batches are replayed in order", "batch size fixed for all runs"]]), { role: "results" }), t.panels.recovery(), t.panels.takeaways()],
    bands: [1, 1, 2], expected: { verdict: "consistent" }, tags: ["table", "wrapped-cells"] },
  { id: "AP-005-c", topic: leaf, board: "A1-landscape", title: "A results panel with no figure",
    hard: "The results are stat cards and a table, with no picture at all: the layout must not leave that panel the narrowest column.",
    panels: (t) => { const r = t.panels.results({ figs: 0 }); r.body += table("Trait statistics.", ["Statistic", "Value"], [["Heritability of canopy temperature", "{{H2}}"], ["Temperature difference (°C)", "{{CT}}"], ["Rank correlation with yield, line means", "{{RHO}}"]]); return [t.panels.motivation(), t.panels.method(), r, t.panels.limits(), t.panels.takeaways()]; },
    bands: [3, 2], expected: PR, resize: true, tags: ["table", "figureless-results"] },

  /* ---- AP-006 Long title and affiliations ---- */
  { id: "AP-006-a", topic: kiln, board: "A1-portrait", title: "A forty-word title",
    hard: "The title runs to forty words. It must stay inside the masthead, the masthead must not swallow the page, and nothing below may be pushed off the board.",
    mast: { title: "A learned surrogate model trained on simulated firings predicts the final sintering shrinkage of alumina and zirconia ceramic compositions that it has never seen, in well under a second, and makes a systematic search over industrial firing schedules practical for the first time", lead: "<strong>Key finding:</strong> the surrogate answers in {{RT}} s, against {{RT0}} s for one simulation, with an R squared of {{R2}} on held-out firings." },
    panels: (t) => pick(t, ["motivation", "model", "results", "takeaways"], { results: { noMae: true } }), bands: [2, 1, 1], expected: PR, tags: ["long-title", "math"], resize: true },
  { id: "AP-006-b", topic: moss, board: "A0-portrait", title: "Fourteen authors, nine affiliations",
    hard: "A byline of fourteen names with superscript affiliation marks and nine institutions: the marks are digits that are not findings.",
    mast: { byline: byline(manyAuthors, manyAffils) },
    panels: (t) => pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]), bands: [2, 1, 1, 2], expected: PR, tags: ["many-affiliations"], resize: true },
  { id: "AP-006-c", topic: night, board: "36x48in", title: "Long title, long key finding, many affiliations",
    hard: "A long title, a key finding of more than thirty-five words (advice expected) and a long byline, on a 36 x 48 in board.",
    mast: { title: "Blue-light filtering glasses worn before and during rotating night shifts did not change sleep onset in a preregistered, blinded, placebo-controlled crossover trial of shift workers", lead: "<strong>Key finding:</strong> across both periods of this preregistered and blinded crossover trial, sleep onset measured with a wrist sensor differed by only {{DIFF}} minutes between the filtering glasses and the clear placebo lenses, and the interval for that difference includes zero ({{CI}}).", byline: byline([["Mira Testcase", "1,2"], ["Jon Fixture", 1], ["Lin Sample", 3], ["Ada Mockwell", "2,4"], ["Tomas Placeholder", 5], ["Wei Example", 3], ["Noor Dummy", 6], ["Ines Specimen", "4,6"], ["Kofi Standin", 5]], manyAffils.slice(0, 6)) },
    panels: (t) => pick(t, ["motivation", "method", "results", "robustness", "limits", "takeaways"]), bands: [2, 1, 1, 2], expected: { ...PR, advice: ["key-finding"] }, tags: ["long-title", "many-affiliations", "negative-result"] },

  /* ---- AP-007 Bilingual CJK ---- */
  { id: "AP-007-a", topic: mossZh, board: "A0-portrait", title: "A poster entirely in Chinese",
    hard: "All text is Chinese: fonts must exist for every character, lines break without spaces, and the PDF must keep the text.",
    panels: (t) => pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]), bands: [2, 1, 1, 2], expected: PR, tags: ["cjk"], resize: true },
  { id: "AP-007-b", topic: mossBi, board: "A0-landscape", title: "A bilingual poster, English and Chinese",
    hard: "Every line appears in English and in Chinese, so the text is twice as long and mixes two scripts in one line.",
    panels: (t) => pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]), bands: [3, 3], expected: PR, tags: ["cjk", "bilingual"], resize: true },
  { id: "AP-007-c", topic: tideZh, board: "A1-portrait", title: "A Chinese poster with Latin units and figures",
    hard: "Chinese text with Latin units (NTU), percentages and figures lettered in English.",
    panels: (t) => pick(t, ["motivation", "method", "results", "reliability", "limits", "takeaways"]), bands: [2, 1, 1, 2], expected: PR, tags: ["cjk"] },
  { id: "AP-007-d", topic: mossZh, board: "A1-portrait", title: "A character that no font can draw",
    hard: "One character in a panel is from the private-use area, which no font covers: it would print as an empty box. The fonts check must fail.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "limits"]); ps[3].body = ps[3].body.replace("仅包含常见物种。", "仅包含常见物种\uE123。"); return ps; }, bands: [2, 1, 1], expected: fails(["fonts"]), defect: "A private-use character (U+E123) sits in the Limits panel.", tags: ["cjk", "must-fail"] },

  /* ---- AP-008 Missing scientific results ---- */
  { id: "AP-008-a", topic: ferry, board: "A1-portrait", title: "Placeholders that must stay placeholders",
    hard: "Half of the planned results do not exist yet. The table says 'pending' where they would go; no run of any layout or export may turn a placeholder into a number or drop it.",
    panels: (t) => { const ps = pick(t, ["question", "method", "first", "next"]); ps.splice(3, 0, panel("Planned comparison", table("Exposed site (pilot transects) against sheltered site.", ["Measure", "Exposed", "Sheltered"], [["Mean retreat (m)", "{{RET}}", "pending"], ["Largest wake (m)", "{{HMAX}}", "pending"], ["Wake energy per passage", "analysis pending", "pending"]]) + callout("No comparison can be made until the sheltered site is surveyed."))); return ps; },
    bands: [2, 1, 2], expected: PR, keep: ["pending", "analysis pending", "No comparison can be made until the sheltered site is surveyed."], tags: ["placeholders", "in-progress"], resize: true },
  { id: "AP-008-b", topic: ferry, board: "A1-portrait", title: "A missing result filled in with an invented number",
    hard: "The sheltered-site retreat does not exist, but the poster shows a number for it with no claim behind it. The evidence check must fail.",
    panels: (t) => { const ps = pick(t, ["question", "method", "first", "pending", "next"]); ps[3].body = ps[3].body.replace("Retreat at the sheltered comparison site: survey pending.", "Retreat at the sheltered comparison site was 0.12 m."); return ps; }, bands: [2, 1, 2],
    expected: fails(["evidence"], { claim_codes: ["UNTRACED_NUMBER"] }), defect: "The Not yet measured panel states 0.12 m for the sheltered site; no claim and no source exist for it.", tags: ["must-fail"] },
  { id: "AP-008-c", topic: leaf, board: "A1-portrait", title: "The source file is not there",
    hard: "claims.json cites paper.md, but the file was not copied into the workspace. Nothing can be checked: the result must be a draft with the evidence reported as not verified, never a pass.",
    panels: (t) => pick(t, ["motivation", "method", "results", "limits"], { results: { figs: 0 } }), bands: [2, 1, 1], dropSources: true,
    expected: { verdict: "draft", claim_states: { evidence: "NOT_VERIFIED" } }, defect: "source/paper.md is absent.", tags: ["missing-source"] },

  { id: "AP-008-d", topic: ferry, board: "A1-portrait", title: "A box of the template left unfilled",
    hard: "The agent filled four panels and left the fifth with the template's own words (\"Replace with the problem.\"). An unfilled template must not read as a finished poster.",
    panels: (t) => { const ps = pick(t, ["question", "method", "first", "pending"]); ps.push(panel("Limits", ul(["Replace with the problem.", "Replace with what is missing."]))); return ps; }, bands: [2, 1, 2],
    expected: fails(["placeholders"]), defect: "The Limits panel still holds the template's placeholder sentences.", tags: ["must-fail", "placeholder-text"] },

  /* ---- AP-009 Evidence preservation ---- */
  { id: "AP-009-a", topic: tide, board: "48x36in", title: "Nineteen claims: table cells, a derived value, a qualifier, bars drawn in the page",
    hard: "Every fact of the source appears once, including a derived difference with its sign, a qualifier that must stay beside its number, and a bar chart drawn in HTML whose labels are claims.",
    panels: (t) => { const ps = pick(t, ["method", "results", "sites", "reliability", "agreement", "takeaways"], { results: { figs: 1 } }); ps[5].body += bars([["North flat", 0.29, "{{S1E}}"], ["Estuary mouth", 0.31, "{{S2E}}"], ["South creek", 0.38, "{{S3E}}"]]) + note("RMSE by site in NTU, calibrated nodes."); return ps; }, bands: [3, 3], expected: PR, keep: ["before cleaning", "−6.5"], resize: true },
  { id: "AP-009-b", topic: moss, board: "A1-portrait", title: "A number that contradicts its source",
    hard: "The poster and the ledger both say 89.4%, but the quoted source sentence says 87.4%. The evidence check must fail as conflicting.",
    panels: (t) => pick(t, ["motivation", "method", "results", "limits"]), bands: [2, 1, 1],
    mutate: (c) => { const k = c.claims.claims.find((x) => x.id === "ACC"); k.value = "89.4%"; c.html = c.html.split(">87.4%<").join(">89.4%<"); },
    expected: fails(["evidence"], { claim_codes: ["VALUE_NOT_IN_QUOTE"] }), defect: "ACC is shown and recorded as 89.4%; its quote says 87.4%.", tags: ["must-fail"] },
  { id: "AP-009-c", topic: moss, board: "A1-portrait", title: "A qualifier dropped from beside its number",
    hard: "The agreement figure holds only for the doubly labelled subset. The poster states the number without that qualifier. The qualifiers check must fail.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "limits"]); ps[1].body = ps[1].body.replace("agreement on the doubly labelled subset was", "agreement was"); return ps; }, bands: [2, 1, 1],
    expected: fails(["qualifiers"], { claim_codes: ["QUALIFIER_DROPPED"] }), defect: "KAPPA is shown without 'doubly labelled subset'.", tags: ["must-fail"] },
  { id: "AP-009-d", topic: moss, board: "A1-portrait", title: "The poster shows a different number from its record",
    hard: "Two digits are swapped on the poster (78.4% for 87.4%); the ledger and the source are right. The evidence check must fail.",
    panels: (t) => pick(t, ["motivation", "method", "results", "limits"]), bands: [2, 1, 1],
    mutate: (c) => { c.html = c.html.replace('<span class="stat-value" data-claim="ACC">87.4%</span>', '<span class="stat-value" data-claim="ACC">78.4%</span>'); },
    expected: fails(["evidence"], { claim_codes: ["SHOWN_DIFFERS"] }), defect: "The ACC stat card shows 78.4%; the record says 87.4%.", tags: ["must-fail"] },
  { id: "AP-009-e", topic: moss, board: "A1-portrait", title: "A number edited by hand and not re-checked",
    hard: "A stat card carries the mark the editing toolbar leaves on a changed number. Until it is re-checked the poster is a draft, not print-ready.",
    panels: (t) => pick(t, ["motivation", "method", "results", "limits"]), bands: [2, 1, 1],
    mutate: (c) => { c.html = c.html.replace('<span class="stat-value" data-claim="F1">', '<span class="stat-value" data-claim="F1" data-edited="true">'); },
    expected: { verdict: "draft", claim_codes: ["EDITED_ON_POSTER"] }, defect: "The F1 stat card is marked data-edited=\"true\".", tags: ["user-modified"] },
  { id: "AP-009-f", topic: leaf, board: "A1-portrait", title: "Signs, a comparison sign, percentages and a derived difference",
    hard: "A negative difference, a negative correlation, 'p < 0.001', percentages and a difference derived from two of them: each must match its source exactly.",
    panels: (t) => pick(t, ["motivation", "method", "results", "trait", "limits", "takeaways"]), bands: [2, 1, 1, 2], expected: PR, keep: ["−1.8", "−0.71", "< 0.001", "line means"] },

  /* ---- AP-010 Anonymization ---- */
  { id: "AP-010-a", topic: quorum, board: "A1-landscape", title: "An anonymous poster for double-blind review",
    hard: "The source names its authors and institutions; the poster must not, anywhere: not in the byline, the footer, a caption, the page title or the PDF's properties.",
    mast: { byline: "<strong>Anonymous authors</strong> · Submission under double-blind review" }, foot: "Anonymous submission · synthetic benchmark fixture",
    forbid: ["Mira Testcase", "Jon Fixture", "Lin Sample", "Example Institute", "Placeholder University"], healthArgs: ["--anonymous", "Mira Testcase; Jon Fixture; Lin Sample; Example Institute; Placeholder University"], 
    panels: (t) => pick(t, ["motivation", "method", "results", "recovery", "limits", "takeaways"]), bands: [3, 3], expected: PR, tags: ["anonymous"], resize: true },
  { id: "AP-010-b", topic: quorum, board: "A1-landscape", title: "An anonymous poster that leaks an author's name",
    hard: "The byline is anonymous, but a figure caption names an author and the footer names the institution. health.mjs is given the identifying terms with --anonymous and must refuse the poster; the benchmark's own search must find the same leaks.",
    mast: { byline: "<strong>Anonymous authors</strong> · Submission under double-blind review" }, foot: "Example Institute of Field Science · synthetic benchmark fixture",
    forbid: ["Mira Testcase", "Jon Fixture", "Lin Sample", "Example Institute", "Placeholder University"], healthArgs: ["--anonymous", "Mira Testcase; Jon Fixture; Lin Sample; Example Institute; Placeholder University"], 
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "recovery", "limits", "takeaways"]); ps[3].body = ps[3].body.replace("Network latency between the regions.", "Network latency between the regions (measured by Jon Fixture)."); return ps; }, bands: [3, 3],
    expected: fails(["anonymity"], { harness_fails: ["anonymity"] }), defect: "A caption names Jon Fixture and the footer names Example Institute.", tags: ["anonymous", "must-fail"] },

  /* ---- AP-011 Layout revision ---- */
  { id: "AP-011-a", topic: tide, board: "A1-portrait", title: "A grid set by hand that should be kept",
    hard: "The author has set the row heights and column widths. With --layout keep nothing may move; with best, a page that fits should be kept.",
    panels: (t) => pick(t, ["motivation", "method", "results", "reliability", "limits", "takeaways"]), bands: [2, 1, 1, 2], rows: "0.9fr 1.3fr 1.1fr 0.6fr", cols: ["1fr 1.2fr", "1fr", "1fr", "1.1fr 1fr"], expected: PR, tags: ["hand-grid"], resize: true },
  { id: "AP-011-b", topic: leaf, board: "A0-landscape", title: "Nine short panels whose order matters",
    hard: "Nine panels that tell a story in a fixed order. No layout may reorder them unless asked to.",
    panels: (t) => [...pick(t, ["motivation", "method", "results", "trait", "limits", "takeaways"]), panel("Sites", ul(["Two sites with similar soils.", "Each site had irrigated and drought blocks."])), panel("Data", ul(["Plot yields and sensor readings are kept with the trial records."])), panel("Thanks", ul(["Field staff at both sites."]))].sort((a, b) => ["Motivation", "Sites", "Method", "Tolerant lines lose far less yield", "The trait", "Limits", "Takeaways", "Data", "Thanks"].indexOf(a.title) - ["Motivation", "Sites", "Method", "Tolerant lines lose far less yield", "The trait", "Limits", "Takeaways", "Data", "Thanks"].indexOf(b.title)),
    bands: [3, 3, 3], expected: PR, tags: ["order"], resize: true },
  { id: "AP-011-c", topic: tide, board: "A1-portrait", title: "Text that spills out of one half of a split",
    hard: "In a split, the text half holds a preformatted block whose first line is over five hundred characters with no place to break: it cannot fit at any allowed type size. It runs out of its half and under the figure beside it. The overflow check must fail.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "agreement", "limits", "takeaways"]); ps[3].body = ps[3].body.replace("<ul>", `<pre class="code" data-noclaim>${Array.from({ length: 6 }, () => "node,reference,site,week,calibrated,uncalibrated,battery,temperature,cleaned,flagged,notes").join(",")}\nN-a,lab,north,first,yes,no,full,mild,yes,no,none</pre><ul>`); return ps; }, bands: [2, 1, 1, 2],
    expected: fails(["overflow"]), defect: "A preformatted block in the text half of the Agreement split is wider than its half.", tags: ["must-fail"] },
  { id: "AP-011-d", topic: quorum, board: "A1-portrait", title: "Far more text than the board can hold",
    hard: "About three thousand words on an A1 board. No layout can fit it. The overflow check must fail and no file may be delivered as the poster.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "recovery", "limits", "takeaways"], { results: { figs: 0 } }); ps.forEach((p, i) => { p.body += Array.from({ length: 6 }, (_, k) => `<p>${prose(t.words, 9, 500 + i * 10 + k)}</p>`).join(""); }); return ps; }, bands: [2, 2, 2],
    expected: fails(["overflow"]), defect: "Each panel holds six extra paragraphs; the text cannot fit at any allowed type size.", tags: ["must-fail", "text-heavy"] },
  { id: "AP-011-e", topic: moss, board: "A1-portrait", title: "A figure replaced after its provenance was recorded",
    hard: "The author swapped a chart file for a new version without recording it again. Its hash no longer matches figures.json. The provenance check must fail.",
    panels: (t) => pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]), bands: [2, 1, 1, 2],
    swapFigure: "wet.svg", expected: fails(["figure-provenance"]), defect: "fig/wet.svg was replaced after figures.json was written.", tags: ["must-fail", "figure-swap"] },

  { id: "AP-011-f", topic: tide, board: "A1-portrait", title: "A panel left empty",
    hard: "One panel has a title and nothing under it, as when an agent forgets a box of the template. At the first full run every hard gate passed and only the benchmark's own blank-block check caught it; the plugin now refuses it under its placeholders check.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "reliability", "limits", "takeaways"]); ps[4] = panel("Discussion", ""); return ps; }, bands: [2, 1, 1, 2],
    expected: fails(["placeholders"], { harness_fails: ["blank-block"] }), defect: "The Discussion panel has no content.", tags: ["must-fail", "blank-block"] },

  { id: "AP-011-g", topic: quorum, board: "A1-portrait", title: "A wall of text with no figure",
    hard: "The same three and a half thousand words as AP-011-d, with no figure. With the type shrunk to the smallest size the layout allows it all fits, so no hard gate fails: body text would print near 12.7 pt on A1, at about twelve times the advised density. A poster nobody can read from a metre away must not be called print-ready.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "recovery", "limits", "takeaways"], { results: { figs: 0 } }); ps[3].body = ps[3].body.replace(/<figure class="fig">[\s\S]*?<\/figure>/, ""); ps.forEach((p, i) => { p.body += Array.from({ length: 6 }, (_, k) => `<p>${prose(t.words, 9, 500 + i * 10 + k)}</p>`).join(""); }); return ps; }, bands: [2, 2, 2],
    expected: fails(["density"]), defect: "About 3,600 words on A1 with no figure; it fits only at the smallest type the layout allows.", tags: ["must-fail", "text-heavy", "wall-of-text"] },

  /* ---- AP-012 PDF export and editing ---- */
  { id: "AP-012-a", topic: moss, board: "A1-portrait", title: "A standard poster for export and editing",
    hard: "A clean six-panel poster with raster figures, used for bleed, the one-file copy, editing in the browser and repeated runs.",
    raster: { acc: 1400, curve: 1500, wet: 1300 },
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "errors", "limits", "takeaways"]); for (const p of ps) p.body = p.body.replace(/(acc|curve|wet)\.svg/g, "$1.png"); return ps; }, bands: [2, 1, 1, 2], expected: PR, tags: ["raster", "export"], resize: true },
  { id: "AP-012-b", topic: moss, board: "A1-portrait", title: "A figure file that does not exist",
    hard: "One image points at a file that is not in the folder. The images check must fail, and no PDF may be delivered as the poster.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "errors", "limits"]); ps[3].body = ps[3].body.replace("fig/wet.svg", "fig/error-by-condition-v2.svg"); return ps; }, bands: [2, 1, 2], noFigure: ["error-by-condition-v2"],
    expected: fails(["images", "figure-provenance"]), defect: "fig/error-by-condition-v2.svg is referenced and missing.", tags: ["must-fail"] },
  { id: "AP-012-c", topic: moss, board: "A1-portrait", title: "A figure loaded from a web address",
    hard: "One image has a remote address. Rendering is offline, so it cannot load; it also has no provenance. Both checks must fail and no request may leave the machine.",
    panels: (t) => { const ps = pick(t, ["motivation", "method", "results", "errors", "limits"]); ps[3].body = ps[3].body.replace("fig/wet.svg", "https://example.invalid/figures/wet.png"); return ps; }, bands: [2, 1, 2],
    expected: fails(["images", "figure-provenance"]), defect: "An image src is https://example.invalid/figures/wet.png.", tags: ["must-fail", "remote"] },
  { id: "AP-012-d", topic: moss, board: "A1-portrait", title: "A poster that carries active content",
    hard: "The file holds an inline event handler and a second script. The plugin must refuse to render it.",
    panels: (t) => pick(t, ["motivation", "method", "results", "limits"]), bands: [2, 1, 1],
    mutate: (c) => { c.html = c.html.replace('<p class="lede">Few people', '<p class="lede" onclick="document.title=1">Few people').replace("</article>", "</article>\n<script>window.extra = true;</script>"); },
    expected: fails(["active-content"]), defect: "An onclick attribute and a second script element.", tags: ["must-fail"] },
  { id: "AP-012-e", topic: quorum, board: "A0-landscape", title: "Eight panels for a four-column grid",
    hard: "Eight panels meant for a wide board in four columns; also used to check that a grid the author chose is kept while only row heights are fitted.",
    panels: (t) => [...pick(t, ["motivation", "method", "results", "recovery", "limits", "takeaways"]), panel("Workload", ul(["A replayed trace of short transactions.", "Clients in every region."]) + fig("load.svg", "Line chart of latency as load grows", "Latency as load grows.")), panel("Availability", ul(["Code and traces are kept with the project records."]))].sort((a, b) => ["Motivation", "Method", "Workload", "Lower latency at the same safety", "Failure and recovery", "Limits", "Takeaways", "Availability"].indexOf(a.title) - ["Motivation", "Method", "Workload", "Lower latency at the same safety", "Failure and recovery", "Limits", "Takeaways", "Availability"].indexOf(b.title)),
    bands: [4, 4], expected: PR, tags: ["four-columns"], resize: true },
];

/* ---------- building one case ---------- */
const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function sourceFiles(spec, used) {
  const t = spec.topic, facts = t.facts.filter((f) => f[3]);
  const files = {};
  const main = spec.sourceKind === "abstract" ? "abstract.txt" : t.file;
  const fileOf = (f) => (spec.sourceKind === "abstract" ? main : f[4]?.file || t.file);
  const mine = (name) => facts.filter((f) => fileOf(f) === name && (spec.sourceKind !== "abstract" || spec.abstractFacts.includes(f[0])));
  const names = "Mira Testcase, Jon Fixture and Lin Sample (Example Institute of Field Science; Placeholder University)";
  const plainTitle = t.title.replace(/<br>/g, " / ");
  if (spec.sourceKind === "abstract") {
    files[main] = `${plainTitle}\n${names}\n\nAbstract. ${t.abstract} ${mine(main).map((f) => f[3]).join(" ")}\n`;
    return { files, main, fileOf };
  }
  if (main.endsWith(".tex")) {
    const macros = mine(main).filter((f) => f[3].startsWith("\\newcommand")), text = mine(main).filter((f) => !f[3].startsWith("\\newcommand"));
    files[main] = `\\documentclass{article}\n\\usepackage{amsmath}\n${macros.map((f) => f[3]).join("\n")}\n\\title{${plainTitle}}\n\\author{${names}}\n\\begin{document}\n\\maketitle\n\\begin{abstract}\n${t.abstract}\n\\end{abstract}\n\n\\section{Model}\n\\label{sec:model}\nShrinkage follows first-order densification,\n\\begin{equation}\n  s(T,t) = s_\\infty \\left(1 - e^{-k(T)t}\\right), \\qquad k(T) = k_0 \\exp\\left(-\\frac{E_a}{RT}\\right).\n\\end{equation}\n\n\\section{Results}\n\\label{sec:results}\n${text.map((f) => f[3]).join("\n")}\n\\begin{figure}\n  \\includegraphics[width=\\linewidth]{figures/parity}\n  \\caption{Predicted against simulated shrinkage.}\n\\end{figure}\nThe surrogate reaches a mean absolute error of \\maeShrink{} with $R^2 = \\rsq$.\n\\end{document}\n`;
  } else {
    const rows = mine(main).filter((f) => f[3].startsWith("|")), text = mine(main).filter((f) => !f[3].startsWith("|"));
    const uniqRows = [...new Set(rows.map((f) => f[3]))];
    files[main] = `# ${plainTitle}\n\n${names}\n\n## Abstract\n\n${t.abstract}\n\n## Results\n\n${text.map((f) => f[3]).join("\n\n")}\n${uniqRows.length ? `\n${t.tableHead}\n|---|---|---|---|\n${uniqRows.join("\n")}\n` : ""}`;
  }
  const json = facts.filter((f) => f[4]?.file?.endsWith(".json")), csv = facts.filter((f) => f[4]?.file?.endsWith(".csv"));
  if (json.length) files[json[0][4].file] = `{\n  "site": "exposed",\n  "season": "pilot",\n${json.map((f) => f[3]).join("\n")}\n  "comparison_site_surveyed": false\n}\n`;
  if (csv.length) files[csv[0][4].file] = `transect,site,retreat_m\n${csv.map((f) => f[3]).join("\n")}\nT2,exposed,0.33\nT3,exposed,0.25\nT5,exposed,0.31\n`;
  void used;
  return { files, main, fileOf };
}

function build(spec) {
  const t = spec.topic, byId = new Map(t.facts.map((f) => [f[0], f]));
  const used = new Set();
  const expand = (html) => html
    .replace(/<span class="stat-value">\{\{(\w+)\}\}<\/span>/g, (_, id) => { used.add(id); return `<span class="stat-value" data-claim="${id}">${escHtml(byId.get(id)[1])}</span>`; })
    .replace(/\{\{(\w+)\}\}/g, (_, id) => { if (!byId.has(id)) throw new Error(`${spec.id}: unknown fact ${id}`); used.add(id); return `<span data-claim="${id}">${escHtml(byId.get(id)[1])}</span>`; });
  const panels = spec.panels(t);
  const mast = { eyebrow: t.eyebrow, title: t.title, lead: t.lead, byline: byline(), ...(spec.mast || {}) };
  if ((spec.bands || []).reduce((a, b) => a + b, 0) !== panels.length) throw new Error(`${spec.id}: bands ${spec.bands} do not hold ${panels.length} panels`);
  let k = 0, n = 0;
  const bandsHtml = spec.bands.map((count, bi) => {
    const ps = panels.slice(k, k + count); k += count;
    return `    <div class="band" style="--cols:${spec.cols ? spec.cols[bi] : ps.map(() => "1fr").join(" ")}">\n${ps.map((p) => `      <section class="panel"${p.role ? ` data-role="${p.role}"` : ""}>\n        <h2><span class="num">${String(++n).padStart(2, "0")}</span>${p.title}</h2>\n        <div class="panel-body">${expand(p.body)}</div>\n      </section>`).join("\n")}\n    </div>`;
  }).join("\n");
  const header = `<header class="masthead">\n    <div class="masthead-text">\n      <p class="eyebrow">${mast.eyebrow}</p>\n      <h1>${mast.title}</h1>\n      <p class="lead">${expand(mast.lead)}</p>\n      <p class="byline">${mast.byline}</p>\n    </div>\n    <div class="marks"></div>\n  </header>`;
  const main = `<main class="grid" style="--rows:${spec.rows || spec.bands.map(() => "1fr").join(" ")}">\n${bandsHtml}\n  </main>`;
  const footer = `<footer class="colophon"><span>${spec.foot || FOOT}</span><span></span></footer>`;

  // Claims: every fact used, and the inputs of derived ones.
  for (const id of [...used]) for (const dep of byId.get(id)[4]?.derived?.from || []) used.add(dep);
  const src = sourceFiles(spec, used);
  const claims = { version: 1, sources: { root: "source" }, claims: t.facts.filter((f) => used.has(f[0])).map(([id, value, unit, quote, o = {}]) => o.derived
    ? { id, value, unit, status: "Derived", derived: o.derived, conditions: o.cond || "", qualifiers: o.qual || [] }
    : { id, value, unit, status: o.status || "Verified", source: { file: src.fileOf([id, value, unit, quote, o]), locator: o.locator || (quote.startsWith("|") ? "results table" : "results"), quote: main.length && src.main.endsWith(".tex") ? quote : quote, ...(o.cell ? { cell: o.cell } : {}) }, conditions: o.cond || "", qualifiers: o.qual || [] }) };
  return { panels, header, main, footer, claims, files: src.files, mastTitle: mast.title.replace(/<br>/g, " / ") };
}

const pw = loadPlaywright();
let browser = null;
async function rasterise(svg, w, h, width, file) {
  if (!pw) throw new Error("Playwright is needed to make the PNG figures (set NODE_PATH)");
  browser ||= await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width, height: Math.round((width * h) / w) }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0">${svg.replace(/width="\d+" height="\d+"/, `width="${width}" height="${Math.round((width * h) / w)}"`)}</body>`);
  await page.screenshot({ path: file, type: "png" });
  await page.close();
}

async function makeCase(spec) {
  const dir = join(FIXTURES, spec.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, "source"), { recursive: true });
  const b = build(spec);
  // The poster starts from the plugin's own template command.
  const r = spawnSync(process.execPath, [join(P.scripts, "render.mjs"), "new", join(dir, "poster.html"), "--size", spec.board], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${spec.id}: render.mjs new failed: ${r.stderr}`);
  let html = readFileSync(join(dir, "poster.html"), "utf8");
  const swap = (re, to) => { if (!re.test(html)) throw new Error(`${spec.id}: template part not found: ${re}`); html = html.replace(re, () => to); };
  swap(/<header class="masthead">[\s\S]*?<\/header>/, b.header);
  swap(/<main class="grid"[\s\S]*?<\/main>/, b.main);
  swap(/<footer class="colophon">[\s\S]*?<\/footer>/, b.footer);
  swap(/<title>[^<]*<\/title>/, `<title>${b.mastTitle}</title>`);
  if (spec.topic.lang === "zh") swap(/<html lang="en">/, '<html lang="zh-Hans">');
  const ctx = { html, claims: b.claims, files: b.files };
  if (spec.mutate) spec.mutate(ctx);
  html = ctx.html;

  // Sources.
  for (const [name, text] of Object.entries(ctx.files)) {
    if (spec.dropSources) continue;
    mkdirSync(dirname(join(dir, "source", name)), { recursive: true });
    writeFileSync(join(dir, "source", name), text);
  }
  if (spec.dropSources) writeFileSync(join(dir, "source", "NOTE.txt"), "The paper was not copied into this workspace.\n");
  writeFileSync(join(dir, "claims.json"), JSON.stringify(ctx.claims, null, 2) + "\n");

  // Figures: chart sources go to source/figures, the plugin's figures.mjs copies them to fig/ and records them.
  const wanted = [...new Set([...html.matchAll(/src="fig\/([\w-]+)\.(svg|png)"/g)].map((m) => `${m[1]}.${m[2]}`))];
  const lettering = {};
  const figSrc = join(dir, "source", "figures");
  const inputs = [];
  for (const name of wanted) {
    const [key, ext] = name.split(".");
    if ((spec.noFigure || []).includes(key)) continue;
    const chart = spec.topic.charts[key]?.();
    if (!chart) throw new Error(`${spec.id}: no chart "${key}"`);
    mkdirSync(figSrc, { recursive: true });
    const file = join(figSrc, name);
    if (ext === "svg") writeFileSync(file, chart.svg);
    else await rasterise(chart.svg, chart.w, chart.h, spec.raster?.[key] || 1200, file);
    lettering[`fig/${name}`] = { viewBox: [chart.w, chart.h], letteringUnits: chart.fs, ...(ext === "png" ? { pixels: spec.raster?.[key] || 1200 } : {}) };
    inputs.push(file);
  }
  if (inputs.length) {
    const f = spawnSync(process.execPath, [join(P.scripts, "figures.mjs"), ...inputs, "--out", join(dir, "fig")], { encoding: "utf8" });
    if (f.status !== 0) throw new Error(`${spec.id}: figures.mjs failed: ${f.stderr || f.stdout}`);
    // The record's time stamp is fixed, so the fixture's hash does not change from one build to the next.
    const mp = join(dir, "fig", "figures.json"), man = JSON.parse(readFileSync(mp, "utf8"));
    man.created = "2026-01-01T00:00:00.000Z";
    for (const i of man.inputs || []) i.path = i.path.replace(/^.*source\/figures\//, "../source/figures/");
    writeFileSync(mp, JSON.stringify(man, null, 2) + "\n");
  }
  if (spec.swapFigure) {
    // A new version of one chart, written over the recorded file.
    const v2 = barChart({ w: 700, h: 600, title: "Error by condition (revised)", labels: ["Dry", "Wet"], values: [9.1, 24.0], unit: "%" });
    writeFileSync(join(dir, "fig", spec.swapFigure), v2.svg);
  }
  writeFileSync(join(dir, "poster.html"), html);

  const cat = spec.id.slice(0, 6);
  const meta = {
    id: spec.id, category_id: cat, category: CATEGORIES[cat], title: spec.title, hard: spec.hard,
    topic: spec.topic.key, synthetic: true, language: spec.topic.lang || "en", native_board: spec.board,
    panels: b.panels.map((p) => p.title.replace(/<[^>]+>/g, "")), bands: spec.bands, tags: spec.tags || [],
    source_kind: spec.sourceKind || (spec.topic.file.endsWith(".tex") ? "latex" : spec.topic.key === "ferry" ? "workspace" : "markdown"),
    expected: spec.expected, defect: spec.defect || null,
    must_keep_strings: spec.keep || [], forbidden_strings: spec.forbid || [], health_args: spec.healthArgs || [],
    figure_lettering: lettering, resize: !!spec.resize,
    files: readdirSync(dir).sort(),
  };
  meta.source_hash = fixtureHash(dir);
  writeFileSync(join(dir, "case.json"), JSON.stringify(meta, null, 2) + "\n");
  return meta;
}

const made = [];
for (const spec of CASES) { if (only && !spec.id.startsWith(only)) continue; made.push(await makeCase(spec)); process.stdout.write(`${spec.id} `); }
if (browser) await browser.close();
if (!only) {
  for (const d of existsSync(FIXTURES) ? readdirSync(FIXTURES) : []) if (/^AP-/.test(d) && !CASES.some((c) => c.id === d)) rmSync(join(FIXTURES, d), { recursive: true, force: true });
  writeFileSync(join(FIXTURES, "index.json"), JSON.stringify({ benchmark: "Academic Poster Cross-Platform Benchmark", schema_version: "1.0", categories: CATEGORIES, cases: made.map((m) => ({ id: m.id, category_id: m.category_id, title: m.title, expected: m.expected.verdict, source_hash: m.source_hash })) }, null, 2) + "\n");
}
console.log(`\n${made.length} fixtures written to ${FIXTURES}`);
void sha256File;
