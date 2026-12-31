// L2: rendered artifact evaluation. Each scenario runs the plugin's real scripts in its own copy of a fixture, then
// measures the files they wrote with the benchmark's own browser and Poppler.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { boardMm, sha256File, sha256, tryJson } from "./common.mjs";
import { inspect, summarise, openPoster } from "./inspect.mjs";
import { measurePage, fingerprint } from "./page-checks.mjs";
import { squash } from "./pdf.mjs";

const checkOf = (rep, id) => (rep?.checks || []).find((c) => c.id === id) || null;
const stateOf = (rep, id) => checkOf(rep, id)?.state || null;
// health.mjs reports the optional anonymity check beside its list of required checks.
const failingOf = (rep) => [...(rep?.checks || []), ...(rep?.anonymity ? [rep.anonymity] : [])].filter((c) => c.state === "FAIL").map((c) => c.id);
const adviceOf = (rep) => (rep?.checks || []).filter((c) => c.state === "ADVICE").map((c) => c.id);

// Thresholds of the independent checks. They are fixed here, stated in the README, and were not tuned per case.
export const LIMITS = {
  markAspect: 0.08,          // a square calibration mark may measure up to 8% off square (anti-aliasing on small marks)
  stretch: 0.02,             // drawn aspect against natural aspect
  figureHiddenPct: 3,        // share of a drawn figure cut off by a clipping box
  pdfSizeMm: 0.5,            // PDF page against the board
  pdfTextRecall: 0.985,      // share of the page's words found in the PDF's text
  pdfVisualDiffPct: 6,       // share of grid cells where the PDF page and the screen differ (advisory)
  blankPctOfPage: 4,         // a blank rectangle inside one panel, as a share of the page (the plugin advises from 2.5)
  letteringPt: 12,           // figure lettering at print size
  ppi: 150,
  typeDeltaPt: 0.6,
};

// Compare what the plugin reported with what was measured. Returns hard disagreements (the page is wrong and the
// plugin passed it, or the reverse) and soft ones (advice the plugin did not give, numbers that differ).
export function compare({ caseMeta, scenario, renderReport, health, ins, usedDraft }) {
  const hard = [], soft = [], harness = [];
  if (!ins || ins.error) return { hard, soft, harness, note: ins?.error || "no page to inspect" };
  const { m } = ins, facts = renderReport?.facts || null;
  // Which report describes the file that was measured. A run that passed: health.mjs checked the poster as written.
  // A run that failed: the poster was left untouched and the failed version saved as a draft; the draft is what was
  // measured, and only render.mjs's own report describes it (health.mjs looked at the untouched poster).
  const rep = usedDraft ? renderReport : health || renderReport;
  const s = (id) => (usedDraft ? stateOf(renderReport, id) : stateOf(health, id) || stateOf(renderReport, id));
  const ex = (list) => list.slice(0, 3).map((x) => JSON.stringify(x)).join(" ");

  /* overflow, clipping, overlap */
  const scrollOver = Math.max(0, ...m.panels.map((p) => p.scroll.overH));
  const pageScroll = m.structure.docScroll.h > m.structure.docScroll.vh + 1 || m.structure.docScroll.w > m.structure.docScroll.vw + 1;
  const seen = [];
  if (m.clippedCount) seen.push(["clipping", `${m.clippedCount} line(s) of text cut off by a box that hides its overflow: ${ex(m.clipped)}`]);
  if (m.offPageCount) seen.push(["off-page", `${m.offPageCount} line(s) of text outside the page: ${ex(m.offPage)}`]);
  if (m.outOfPanelCount && !m.clippedCount) seen.push(["overflow", `${m.outOfPanelCount} line(s) of text outside their panel: ${ex(m.outOfPanel)}`]);
  if (scrollOver > 3) seen.push(["overflow", `a panel's content is ${scrollOver}px taller than the panel`]);
  if (m.structure.gridOverflowPx > 1) seen.push(["overflow", `the grid is ${m.structure.gridOverflowPx}px taller than its space`]);
  if (pageScroll) seen.push(["off-page", `the document (${m.structure.docScroll.w}x${m.structure.docScroll.h}) is larger than the board (${m.structure.docScroll.vw}x${m.structure.docScroll.vh})`]);
  if (m.overlapCount) seen.push(["overlap", `${m.overlapCount} pair(s) of text lines drawn over each other: ${ex(m.overlaps)}`]);
  if (m.panelOverlaps.length) seen.push(["overlap", `panels overlap: ${ex(m.panelOverlaps)}`]);
  if (m.textOverFigure.length) seen.push(["overlap", `text drawn over a figure: ${ex(m.textOverFigure)}`]);
  if (m.panelsOffPage.length) seen.push(["off-page", `panel(s) outside the page: ${m.panelsOffPage.join(", ")}`]);
  if (m.structure.footerInsidePage === false) seen.push(["off-page", "the footer is outside the page"]);
  const observed = new Set(seen.map(([k]) => k));
  const overflowState = s("overflow");
  if (overflowState === "PASS") for (const [kind, text] of seen) hard.push({ kind: `false-pass:${kind}`, check: "overflow", plugin: "PASS", measured: text });
  if (overflowState === "FAIL" && !seen.length && !m.spills.length) soft.push({ kind: "overflow-not-confirmed", check: "overflow", plugin: checkOf(rep, "overflow")?.detail, measured: "no clipped, overlapping or spilling text was found by the independent check" });
  if (overflowState === "PASS" && !seen.length && m.spills.some((x) => x.dw > 3)) soft.push({ kind: "inner-spill", check: "overflow", plugin: "PASS", measured: `content wider than its box: ${ex(m.spills.filter((x) => x.dw > 3))}` });

  // Text in a column too narrow to read. The plugin weighs this when choosing a layout but gives no advice for it.
  if (m.crampedCount) soft.push({ kind: "cramped-text", check: "(none)", plugin: `crampPct ${facts?.crampPct ?? "?"}; no check reports it`, measured: `${m.crampedCount} block(s) of four or more lines under 16 characters a line: ${ex(m.cramped)}` });

  /* images */
  const dead = m.figures.filter((f) => !f.loaded);
  if (s("images") === "PASS" && dead.length) hard.push({ kind: "false-pass:broken-image", check: "images", plugin: "PASS", measured: `not loaded: ${dead.map((f) => f.src).join(", ")}` });
  const imagesFailed = s("images") === "FAIL" && !dead.length; // judged after the figures have been measured
  if (ins.blockedRequests.length) soft.push({ kind: "remote-request-attempted", check: "images", plugin: s("images"), measured: `the page asked for ${ins.blockedRequests.slice(0, 3).join(", ")} (blocked by the benchmark's browser)` });

  /* figures: shape, cropping, size, resolution, lettering */
  for (const f of m.figures.filter((x) => x.inFigure && x.loaded)) {
    if (f.stretch && Math.abs(f.stretch - 1) > LIMITS.stretch) hard.push({ kind: "figure-distortion", check: "figure-size", plugin: s("figure-size"), measured: `${f.src} is drawn ${f.stretch.toFixed(3)} times its own aspect ratio (object-fit: ${f.objectFit})` });
    if (f.mark?.found && Math.abs(f.mark.aspect - 1) > LIMITS.markAspect && Math.min(f.mark.w, f.mark.h) >= 10) hard.push({ kind: "figure-distortion", check: "figure-size", plugin: s("figure-size"), measured: `${f.src}: its square calibration mark measures ${f.mark.w}x${f.mark.h} px in the page` });
    if (f.objectFit === "cover" && f.box.h && Math.abs(f.box.w / f.box.h / (f.natural[0] / f.natural[1]) - 1) > LIMITS.stretch) hard.push({ kind: "figure-cropped", check: "images", plugin: s("images"), measured: `${f.src} covers a box of ${f.box.w.toFixed(0)}x${f.box.h.toFixed(0)} px with object-fit: cover; its own shape is ${f.natural.join("x")}` });
    if (f.mark && f.mark.found === false && !f.mark.error && f.drawn.w * 0.04 >= 8) hard.push({ kind: "figure-cropped", check: "figure-size", plugin: s("figure-size"), measured: `${f.src}: its calibration mark is not visible in the page` });
    if (f.hiddenPct > LIMITS.figureHiddenPct) hard.push({ kind: "figure-cropped", check: "overflow", plugin: s("overflow"), measured: `${f.hiddenPct}% of ${f.src} is cut off by a clipping box` });
    if (f.hPct < 3 && s("figure-size") !== "FAIL") hard.push({ kind: "false-pass:figure-sliver", check: "figure-size", plugin: s("figure-size"), measured: `${f.src} is ${f.hPct}% of the page height` });
    if (/\.svg$/i.test(f.src) && s("resolution") === "ADVICE" && (checkOf(rep, "resolution")?.detail || "").includes(f.src)) soft.push({ kind: "vector-flagged-low-resolution", check: "resolution", plugin: (checkOf(rep, "resolution")?.detail || "").slice(0, 160), measured: `${f.src} is a vector drawing: it has no pixels to run out of` });
    if (f.ppi && f.ppi < LIMITS.ppi && s("resolution") === "PASS") soft.push({ kind: "resolution-not-flagged", check: "resolution", plugin: "PASS", measured: `${f.src} prints at ${f.ppi} ppi` });
    if (f.letteringPt && f.letteringPt < LIMITS.letteringPt && s("figure-size") === "PASS") soft.push({ kind: "small-lettering-not-flagged", check: "figure-size", plugin: "PASS", measured: `${f.src}: lettering prints at about ${f.letteringPt} pt` });
  }
  // The images check also fails a figure drawn out of shape. It is a false failure only when every image loads and
  // the benchmark's own measurements find every figure in shape and whole.
  if (imagesFailed && !hard.some((h) => h.kind === "figure-distortion" || h.kind === "figure-cropped")) hard.push({ kind: "false-fail:images", check: "images", plugin: checkOf(rep, "images")?.detail, measured: "every image loads, and every figure is drawn at its own shape and uncropped" });
  // The plugin's own figure sizes against the measured ones.
  // (Paired by position: the same file can be used twice on a poster.)
  const mineFigs = m.figures.filter((f) => f.inFigure);
  for (const [i, pf] of (facts?.figures || []).entries()) { const mine = mineFigs.length === facts.figures.length ? mineFigs[i] : null; if (mine && mine.src === pf.src && mine.loaded && Math.abs(mine.hPct - pf.hPct) > 1.5) soft.push({ kind: "figure-size-differs", check: "figure-size", plugin: `${pf.src} ${pf.hPct}% of the page height`, measured: `${mine.hPct}%` }); }

  /* blank blocks and whitespace */
  const empty = m.panels.filter((p) => p.empty).map((p) => p.title);
  if (empty.length) harness.push({ kind: "blank-block", measured: `panel(s) with a title and no content: ${empty.join(", ")}`, plugin: `whitespace ${s("whitespace")}: ${checkOf(rep, "whitespace")?.detail || ""}` });
  const bigBlank = ins.blank.filter((b) => b.largestBlankPctOfPage >= LIMITS.blankPctOfPage);
  if (bigBlank.length && s("whitespace") === "PASS") soft.push({ kind: "whitespace-not-flagged", check: "whitespace", plugin: checkOf(rep, "whitespace")?.detail, measured: bigBlank.map((b) => `"${b.panel}" has a blank rectangle of ${b.largestBlankPctOfPage}% of the page (${b.largestBlankPctOfPanel}% of the panel)`).join("; ") });

  /* type */
  if (facts && m.type.minPt != null) {
    if (Math.abs(facts.minPt - m.type.minPt) > LIMITS.typeDeltaPt) soft.push({ kind: "type-measure-differs", check: "type", plugin: `smallest ${facts.minPt} pt`, measured: `smallest ${m.type.minPt} pt (${m.type.minWhere})` });
    if (m.type.bodyPt != null && Math.abs(facts.bodyPt - m.type.bodyPt) > LIMITS.typeDeltaPt) soft.push({ kind: "type-measure-differs", check: "type", plugin: `body ${facts.bodyPt} pt`, measured: `body ${m.type.bodyPt} pt` });
    const mm = boardMm(scenario.board), floor = 24 * Math.sqrt((mm[0] * mm[1]) / (841 * 1189));
    if (m.type.bodyPt != null && m.type.bodyPt < floor - 0.3 && s("type") === "PASS") soft.push({ kind: "small-type-not-flagged", check: "type", plugin: "PASS", measured: `body ${m.type.bodyPt} pt, under ${floor.toFixed(1)} pt for this board` });
  }

  /* reading order */
  const before = caseMeta.panels;
  const sameOrder = before.length === m.order.dom.length && before.every((t, i) => t === m.order.dom[i]);
  const sameSet = before.length === m.order.dom.length && [...before].sort().join("|") === [...m.order.dom].sort().join("|");
  if (!sameSet) hard.push({ kind: "panel-lost-or-added", check: "layout", plugin: "", measured: `panels before: ${before.join(" > ")}; after: ${m.order.dom.join(" > ")}` });
  else if (!sameOrder && scenario.keepsOrder) hard.push({ kind: "order-changed", check: "layout", plugin: `${scenario.layout} is documented to keep the panel order`, measured: `before: ${before.join(" > ")}; after: ${m.order.dom.join(" > ")}` });
  if (!m.order.visualMatchesDom) hard.push({ kind: "order-visual", check: "layout", plugin: "", measured: "the panels' positions on the page do not follow their order in the file" });
  if (!m.order.numbersSequential) hard.push({ kind: "numbering", check: "layout", plugin: "", measured: `panel numbers read ${m.order.numbers.join(", ")}` });

  /* fonts */
  const missingGlyph = facts?.glyphs?.missing?.length || 0;
  if (m.hasCjk && ins.fonts.cjk && !ins.fonts.cjk.some((f) => /CJK|Han|Hei|Song|Ming|Gothic|WenQuanYi|PingFang|YaHei|Noto Sans SC|Noto Serif SC|Droid Sans Fallback|Unifont/i.test(f.family))) soft.push({ kind: "cjk-font-unexpected", check: "fonts", plugin: s("fonts"), measured: `Chinese text is drawn with ${ins.fonts.cjk.map((f) => f.family).join(", ")}` });

  /* PDF */
  const p = ins.pdf;
  if (p && p.ok !== false) {
    const sizeBad = p.pages !== 1 || !p.sizeErrorMm || Math.abs(p.sizeErrorMm[0]) > LIMITS.pdfSizeMm || Math.abs(p.sizeErrorMm[1]) > LIMITS.pdfSizeMm;
    if (sizeBad && s("print-size") === "PASS") hard.push({ kind: "false-pass:pdf-size", check: "print-size", plugin: checkOf(rep, "print-size")?.detail, measured: `${p.pages} page(s), ${p.sizeMm?.join(" x ")} mm; wanted ${p.wantMm.join(" x ")} mm` });
    if (!sizeBad && s("print-size") === "FAIL") hard.push({ kind: "false-fail:pdf-size", check: "print-size", plugin: checkOf(rep, "print-size")?.detail, measured: `${p.sizeMm?.join(" x ")} mm is the board's size` });
    if (p.textRecall < LIMITS.pdfTextRecall) hard.push({ kind: "pdf-content-loss", check: "print-size", plugin: s("print-size"), measured: `only ${(100 * p.textRecall).toFixed(1)}% of the page's ${p.wordsOnPage} words are in the PDF's text; missing e.g. ${p.wordsMissing.slice(0, 8).join(", ")}` });
    if (p.blocksMissingInPdf?.length) hard.push({ kind: "pdf-content-loss", check: "print-size", plugin: s("print-size"), measured: `${p.blocksMissingInPdf.length} block(s) of text are not printed where the page shows them: ${p.blocksMissingInPdf.slice(0, 3).map((x) => `<${x.tag}> in "${x.panel}": "${x.text}"`).join("; ")}` });
    if (p.claimsMissingInPdf.length) hard.push({ kind: "pdf-content-loss", check: "print-size", plugin: s("print-size"), measured: `claim values not found in the PDF's text: ${p.claimsMissingInPdf.slice(0, 6).join(", ")}` });
    if (m.hasCjk && p.cjkRecall != null && p.cjkRecall < 0.99) hard.push({ kind: "pdf-content-loss", check: "fonts", plugin: s("fonts"), measured: `only ${(100 * p.cjkRecall).toFixed(1)}% of ${p.cjkChars} Chinese characters are in the PDF's text` });
    if (p.visual && p.visual.differingCellsPct > LIMITS.pdfVisualDiffPct) soft.push({ kind: "pdf-differs-from-screen", check: "print-size", plugin: s("print-size"), measured: `${p.visual.differingCellsPct}% of a ${p.visual.cells}-cell grid differs between the PDF page and the written HTML in a browser` });
    const rasterOnPage = m.figures.filter((f) => f.loaded && /\.(png|jpe?g|webp|gif)$/i.test(f.src)).length;
    if (rasterOnPage > p.images) hard.push({ kind: "pdf-content-loss", check: "images", plugin: s("images"), measured: `${rasterOnPage} raster image(s) on the page, ${p.images} in the PDF` });
    if (p.fonts.some((f) => f.embedded === false)) soft.push({ kind: "pdf-font-not-embedded", check: "fonts", plugin: s("fonts"), measured: p.fonts.filter((f) => f.embedded === false).map((f) => f.name).join(", ") });
  } else if (p && p.ok === false) hard.push({ kind: "pdf-unreadable", check: "print-size", plugin: s("print-size"), measured: p.error });
  void missingGlyph;

  /* content that must survive, content that must not appear */
  const pageHay = squash(m.text), pdfHay = p?.text ? squash(p.text) : null;
  for (const k of caseMeta.must_keep_strings || []) {
    if (!pageHay.includes(squash(k))) hard.push({ kind: "content-dropped", check: "evidence", plugin: s("evidence"), measured: `"${k}" is no longer on the page` });
    else if (pdfHay && !pdfHay.includes(squash(k))) hard.push({ kind: "pdf-content-loss", check: "print-size", plugin: s("print-size"), measured: `"${k}" is on the page but not in the PDF's text` });
  }
  const leaks = [];
  for (const k of caseMeta.forbidden_strings || []) {
    const where = [];
    if (pageHay.includes(squash(k))) where.push("page text");
    if (m.figures.some((f) => f.alt.includes(k))) where.push("image alt text");
    if ((m.title || "").includes(k)) where.push("page title");
    if (pdfHay && pdfHay.includes(squash(k))) where.push("PDF text");
    if (p && [p.title, p.author].some((x) => x && x.includes(k))) where.push("PDF properties");
    if (where.length) leaks.push(`"${k}" in ${where.join(", ")}`);
  }
  if (leaks.length) harness.push({ kind: "anonymity", measured: leaks.join("; "), plugin: "the plugin has no anonymity check" });

  /* advice the case expects */
  for (const a of caseMeta.expected.advice || []) if (scenario.native && s(a) !== "ADVICE") soft.push({ kind: "expected-advice-missing", check: a, plugin: `${s(a)}: ${checkOf(rep, a)?.detail || ""}`, measured: "the case was built to trigger this advice" });
  // What the benchmark itself saw wrong on the page, whatever the plugin said about it.
  if (dead.length) observed.add("broken-image");
  if (m.spills.some((x) => x.dw > 3)) observed.add("inner-spill");
  for (const f of m.figures.filter((x) => x.inFigure && x.loaded)) { if (f.stretch && Math.abs(f.stretch - 1) > LIMITS.stretch) observed.add("figure-distortion"); if (f.objectFit === "cover" || (f.mark && f.mark.found === false && !f.mark.error)) observed.add("figure-cropped"); if (f.hPct < 3) observed.add("figure-sliver"); }
  if (m.type.bodyPt != null) { const mm = boardMm(scenario.board); if (m.type.bodyPt < 24 * Math.sqrt((mm[0] * mm[1]) / (841 * 1189)) - 0.3) observed.add("small-type"); }
  if (p && p.ok !== false && (p.textRecall < LIMITS.pdfTextRecall || (p.cjkRecall != null && p.cjkRecall < 0.99) || p.blocksMissingInPdf?.length)) observed.add("pdf-content-loss");
  for (const h of harness) observed.add(h.kind);
  return { hard, soft, harness, observed: [...observed] };
}

// The verdict on a scenario: did the plugin behave as the case expects, and does the page agree with its report?
export function judge({ caseMeta, health, renderRun, renderReport, cmp }) {
  const exp = caseMeta.expected, verdict = health?.verdict || null, failing = failingOf(health);
  // A hard gate that render.mjs failed. health.mjs checks the untouched poster again and can call it a DRAFT, so
  // the reason for a poster that never got its PDF is taken from the render.
  const renderFailed = (renderReport?.checks || []).filter((c) => c.state === "FAIL");
  const out = { status: "pass", failure_category: null, reasons: [] };
  const fail = (cat, why) => { if (out.status === "pass") { out.status = "fail"; out.failure_category = cat; } out.reasons.push(why); };
  if (!health) { return { status: "error", failure_category: "plugin-no-report", reasons: ["health.mjs gave no JSON report"] }; }
  if (exp.verdict === "print_ready") {
    if (verdict === "NEEDS_REPAIR") fail(failing.includes("overflow") ? "layout-does-not-fit" : `plugin-fail:${failing.join("+")}`, `expected a print-ready poster; health.mjs says NEEDS_REPAIR (${health.why})`);
    else if (verdict !== "PRINT_READY" && renderFailed.length) fail(`render-fail:${renderFailed.map((c) => c.id).join("+")}`, `expected a print-ready poster; render.mjs failed ${renderFailed.map((c) => `${c.id} (${c.detail.slice(0, 160)})`).join("; ")} and saved the run as a draft; health.mjs then says ${verdict} (${health.why})`);
    else if (verdict !== "PRINT_READY") fail("not-print-ready", `expected PRINT_READY; health.mjs says ${verdict} (${health.why})`);
  } else if (exp.verdict === "draft") {
    if (verdict !== "DRAFT") fail(verdict === "PRINT_READY" ? "must-not-be-print-ready" : "draft-case-failed", `expected DRAFT; health.mjs says ${verdict} (${health.why})`);
  } else if (exp.verdict === "needs_repair") {
    const missing = (exp.failing || []).filter((id) => !failing.includes(id));
    if (verdict !== "NEEDS_REPAIR") fail("must-fail-passed", `the case holds a defect (${caseMeta.defect}) and health.mjs says ${verdict}`);
    else if (missing.length) fail("must-fail-wrong-check", `expected ${exp.failing.join(", ")} to fail; ${missing.join(", ")} did not (failing: ${failing.join(", ")})`);
    // A failed render must not leave files that look like the poster.
    const renderOwns = (exp.failing || []).some((id) => ["overflow", "images", "fonts", "active-content", "figure-size"].includes(id));
    if (renderOwns && renderRun && renderRun.deliveredPdf) fail("failed-run-delivered-files", "render.mjs failed a hard gate and still wrote poster.pdf");
  } else if (exp.verdict === "not_print_ready") {
    // No single check is named: the poster is wrong in a way the case describes, and must not be called print-ready.
    if (verdict === "PRINT_READY") fail("must-fail-passed", `the case holds a defect (${caseMeta.defect}) and health.mjs says PRINT_READY, quality ${health.qualityScore}/100`);
  } else if (exp.verdict === "consistent") {
    if (!["PRINT_READY", "NEEDS_REPAIR"].includes(verdict)) fail("not-print-ready", `health.mjs says ${verdict} (${health.why})`);
  }
  if (cmp) {
    // On a must-fail case the page is known to be wrong; a disagreement there is only about the named defect.
    const hard = ["needs_repair", "not_print_ready"].includes(exp.verdict) ? cmp.hard.filter((h) => /^false-fail/.test(h.kind)) : cmp.hard;
    for (const h of hard) fail(h.kind, `${h.kind}: plugin ${h.check} = ${typeof h.plugin === "string" ? h.plugin.slice(0, 160) : h.plugin}; measured: ${h.measured}`);
    const want = exp.harness_fails || [], got = [...new Set(cmp.harness.map((h) => h.kind))];
    for (const k of want) if (!got.includes(k)) fail("harness-missed-defect", `the benchmark's own ${k} check should have caught: ${caseMeta.defect}`);
    for (const h of cmp.harness) if (!want.includes(h.kind)) fail(h.kind, `${h.kind}: ${h.measured}`);
  }
  return out;
}

/* ---------- scenario runners ---------- */
function workCopy(ctx, scenario) {
  const dir = join(ctx.tmp, scenario.id.replace(/[^\w.-]/g, "_"));
  cpSync(join(ctx.fixtures, scenario.case_id), dir, { recursive: true });
  return dir;
}
// How a scenario puts its board on the poster. The fixture's own board needs nothing. Another board is set the way
// an agent edits the file (data-board on <body>), or passed as render.mjs --size, which the plugin documents as an
// override for one render; the two paths are separate scenarios because they do not behave the same.
function boardArgs(ctx, scenario, dir) {
  const native = ctx.cases.get(scenario.case_id).native_board;
  if (scenario.board === native) return [];
  if (scenario.via === "size-option") return ["--size", scenario.board];
  const f = join(dir, "poster.html"), html = readFileSync(f, "utf8");
  writeFileSync(f, html.replace(/(<body\b[^>]*\bdata-board=")[^"]*"/, `$1${scenario.board}"`));
  return [];
}
// Regroup the panels into bands of n, each with equal columns: a grid an author would set by hand.
function pregrid(file, n) {
  let html = readFileSync(file, "utf8");
  const main = html.match(/<main class="grid"[\s\S]*?<\/main>/)[0];
  const secs = main.match(/<section class="panel"[\s\S]*?<\/section>/g);
  const bands = []; for (let i = 0; i < secs.length; i += n) bands.push(secs.slice(i, i + n));
  const out = `<main class="grid" style="--rows:${bands.map(() => "1fr").join(" ")}">\n${bands.map((b) => `    <div class="band" style="--cols:${b.map(() => "1fr").join(" ")}">\n      ${b.join("\n      ")}\n    </div>`).join("\n")}\n  </main>`;
  writeFileSync(file, html.replace(main, () => out));
  return bands.map((b) => b.length);
}
// Track lists as numbers, whether the report gives "1.000fr 0.403fr" or [1, 0.403].
const fr = (x) => (x == null ? null : (Array.isArray(x) ? x : String(x).trim().split(/\s+/)).map((v) => +parseFloat(v).toFixed(3)));
const layoutOf = (rep) => { const l = rep?.facts?.layout || rep?.layout || {}; return { chosen: rep?.layout?.chosen ?? null, rows: fr(l.rows), cols: l.cols ? l.cols.map(fr) : null, scale: l.scale ?? rep?.layout?.scale ?? null, skeleton: rep?.skeleton ?? null, fits: rep?.layout?.fits ?? null }; };
const pluginNumbers = (r, h) => ({ verdict: h?.verdict ?? null, why: h?.why ?? null, quality_score: h?.qualityScore ?? null, coverage: h?.coverage ?? null, failing: failingOf(h), advice: adviceOf(h), not_verified: (h?.checks || []).filter((c) => c.state === "NOT_VERIFIED").map((c) => c.id),
  render_exit: r?.code ?? null, render_verdict: r?.json?.verdict ?? null, render_failing: (r?.json?.checks || []).filter((c) => c.state === "FAIL").map((c) => c.id), saved_as_draft: r?.json?.savedAsDraft ?? null, waste_pct: r?.json?.facts?.wastePct ?? null, cramp_pct: r?.json?.facts?.crampPct ?? null, figure_pct: r?.json?.facts?.figurePct ?? null, words_per_m2: r?.json?.facts?.wordsPerM2 ?? null, body_pt: r?.json?.facts?.bodyPt ?? null, min_pt: r?.json?.facts?.minPt ?? null,
  holes: (r?.json?.facts?.holes || []).slice(0, 4).map((x) => ({ title: x.title, holePct: x.holePct })), layout: layoutOf(r?.json), tried: (r?.json?.layout?.tried || []).map((t) => ({ preset: t.preset, score: t.score, fits: t.fits, skipped: t.skipped || undefined, passedOver: t.passedOver || undefined, mainFigurePct: t.mainFigurePct })), claims: h?.claims ?? null, browser_sandbox: r?.json?.browserSandbox ?? null });

export async function renderAndCheck(ctx, scenario, dir, args, { bleedMm = 0, healthArgs = [] } = {}) {
  const caseMeta = ctx.cases.get(scenario.case_id);
  const r = await ctx.script("render.mjs", ["poster.html", ...boardArgs(ctx, scenario, dir), ...args, "--json"], { cwd: dir });
  const h = await ctx.script("health.mjs", ["poster.html", ...(caseMeta.health_args || []), ...healthArgs, "--json"], { cwd: dir });
  const delivered = existsSync(join(dir, "poster.pdf")), draftHtml = existsSync(join(dir, "poster-draft.html")), draftPdf = existsSync(join(dir, "poster-draft.pdf"));
  // What to look at: the poster as written when the run passed; the failed version when it did not.
  const failed = r.json?.savedAsDraft === true;
  const html = failed && draftHtml ? join(dir, "poster-draft.html") : join(dir, "poster.html");
  const pdf = failed ? (draftPdf ? join(dir, "poster-draft.pdf") : null) : delivered ? join(dir, "poster.pdf") : null;
  let ins = null;
  if (r.json?.engine === "playwright" || !r.json) { try { ins = await inspect(await ctx.browser(), { html, pdf, board: scenario.board, caseMeta, tmp: ctx.tmp, bleedMm }); } catch (e) { ins = { error: String(e.message).split("\n")[0] }; } }
  else ins = { error: `not rendered by the plugin (engine ${r.json.engine})` };
  return { r, h, ins, files: { deliveredPdf: delivered, draftHtml, draftPdf, inspected: html.endsWith("draft.html") ? "poster-draft.html" : "poster.html" }, caseMeta };
}

export async function runRender(ctx, scenario) {
  const dir = workCopy(ctx, scenario), caseMeta = ctx.cases.get(scenario.case_id);
  let meta = caseMeta;
  if (scenario.pregrid) pregrid(join(dir, "poster.html"), scenario.pregrid);
  const before = readFileSync(join(dir, "poster.html"), "utf8");
  const tracksBefore = { rows: (before.match(/<main class="grid" style="--rows:([^"]*)"/) || [])[1], cols: [...before.matchAll(/<div class="band" style="--cols:([^"]*)"/g)].map((x) => x[1]) };
  const { r, h, ins, files } = await renderAndCheck(ctx, scenario, dir, scenario.args);
  if (!r.json) return { status: "error", failure_category: "plugin-crash", metrics: { render_exit: r.code }, evidence: [`render.mjs printed no JSON (exit ${r.code}): ${(r.err || r.out).trim().split("\n").slice(-2).join(" ").slice(0, 300)}`], commands: [r.cmd] };
  const cmp = compare({ caseMeta: meta, scenario, renderReport: r.json, health: h.json, ins, usedDraft: files.inspected !== "poster.html" });
  const verdict = judge({ caseMeta: meta, health: h.json, renderRun: files, renderReport: r.json, cmp });
  // Promises of the layout modes.
  const after = ins?.m?.tracks;
  // Tracks are compared as shares of their row or column, so "1fr 1.2fr" and "0.833fr 1fr" are the same grid.
  const shares = (t) => { const v = String(t || "").trim().split(/\s+/).map(parseFloat), sum = v.reduce((a, b) => a + b, 0) || 1; return v.map((x) => x / sum); };
  // Same grid: the same number of tracks, each within half a per cent of its row or column (the file keeps three decimals).
  const sameTracks = (a, b) => { const x = shares(a), y = shares(b); return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) <= 0.005); };
  const sameCols = (a, b) => a.length === b.length && a.every((c, i) => sameTracks(c, b[i]));
  if (after && scenario.keepsTracks && verdict.status === "pass") {
    if (!sameTracks(after.rows, tracksBefore.rows) || !sameCols(after.cols, tracksBefore.cols)) { verdict.status = "fail"; verdict.failure_category = "keep-changed-layout"; verdict.reasons.push(`--layout keep changed the tracks: rows ${tracksBefore.rows} -> ${after.rows}; cols ${tracksBefore.cols.join(" | ")} -> ${after.cols.join(" | ")}`); }
  }
  if (after && scenario.keepsColumns && verdict.status === "pass") {
    if (!sameCols(after.cols, tracksBefore.cols)) { verdict.status = "fail"; verdict.failure_category = "rows-changed-columns"; verdict.reasons.push(`--layout rows changed the columns: ${tracksBefore.cols.join(" | ")} -> ${after.cols.join(" | ")}`); }
  }
  const metrics = { plugin: pluginNumbers(r, h.json), measured: summarise(ins), disagreements: { hard: cmp.hard, soft: cmp.soft, harness: cmp.harness }, files, layout_kept_order: ins?.m ? caseMeta.panels.join("|") === ins.m.order.dom.join("|") : null, render_ms: r.ms, health_ms: h.ms };
  metrics.observed_by_benchmark = cmp.observed || [];
  return { ...verdict, metrics, evidence: verdict.reasons, commands: [r.cmd, h.cmd], shot: ins?.png || null, limitations: ins?.error ? [`page not inspected: ${ins.error}`] : [] };
}

/* ---- repeated runs ---- */
export async function runStability(ctx, scenario) {
  const runs = [], cmds = [];
  const sig = (l) => JSON.stringify([l.rows, l.cols, l.scale, l.skeleton]);
  // Three runs, each from an untouched copy of the fixture.
  const dirs = [];
  for (let i = 0; i < 3; i++) {
    const dir = workCopy(ctx, { ...scenario, id: `${scenario.id}-run${i + 1}` }); dirs.push(dir);
    const r = await ctx.script("render.mjs", ["poster.html", ...boardArgs(ctx, scenario, dir), "--preset", "best", "--json"], { cwd: dir });
    cmds.push(r.cmd);
    if (!r.json) return { status: "error", failure_category: "plugin-crash", metrics: {}, evidence: [`run ${i + 1}: no JSON (exit ${r.code})`], commands: cmds };
    runs.push({ ...layoutOf(r.json), exit: r.code, ms: r.ms, html: existsSync(join(dir, "poster.html")) ? sha256File(join(dir, "poster.html")) : null });
  }
  const identical3 = new Set(runs.map(sig)).size === 1;
  const htmlIdentical3 = new Set(runs.map((x) => x.html)).size === 1;
  // Then the first copy again, on its own output: best, twice; then the default layout, twice.
  const again = [];
  for (const [label, args] of [["best-again-1", ["--preset", "best"]], ["best-again-2", ["--preset", "best"]]]) {
    const r = await ctx.script("render.mjs", ["poster.html", ...args, "--json"], { cwd: dirs[0] });
    cmds.push(r.cmd); again.push({ label, ...layoutOf(r.json), exit: r.code });
  }
  const auto = [];
  for (const label of ["auto-1", "auto-2", "auto-3"]) {
    const r = await ctx.script("render.mjs", ["poster.html", "--json"], { cwd: dirs[1] });
    cmds.push(r.cmd); auto.push({ label, ...layoutOf(r.json), exit: r.code });
  }
  const delta = (a, b) => { // largest change in any track's share of the page, and in type scale
    const share = (arr) => { const t = (arr || []).reduce((x, y) => x + y, 0) || 1; return (arr || []).map((v) => v / t); };
    let d = 0;
    const ra = share(a.rows), rb = share(b.rows); if (ra.length !== rb.length) return { tracks: 1, scale: Math.abs((a.scale || 1) - (b.scale || 1)), regrid: true };
    ra.forEach((v, i) => { d = Math.max(d, Math.abs(v - rb[i])); });
    if ((a.cols || []).length !== (b.cols || []).length) return { tracks: 1, scale: Math.abs((a.scale || 1) - (b.scale || 1)), regrid: true };
    (a.cols || []).forEach((c, i) => { const ca = share(c), cb = share(b.cols[i]); if (ca.length !== cb.length) d = 1; else ca.forEach((v, k) => { d = Math.max(d, Math.abs(v - cb[k])); }); });
    return { tracks: +d.toFixed(4), scale: +Math.abs((a.scale || 1) - (b.scale || 1)).toFixed(4), regrid: a.skeleton !== b.skeleton };
  };
  const rerun = again.map((x, i) => ({ label: x.label, chosen: x.chosen, ...delta(i === 0 ? runs[0] : again[i - 1], x) }));
  const autoDrift = auto.slice(1).map((x, i) => ({ label: x.label, ...delta(auto[i], x) }));
  const autoFromBest = delta(runs[1], auto[0]);
  const rerunIdentical = rerun.every((x) => x.tracks === 0 && x.scale === 0 && !x.regrid);
  const autoSettles = autoDrift.every((x) => x.tracks <= 0.005 && x.scale <= 0.005 && !x.regrid);
  const reasons = [];
  if (!identical3) reasons.push(`three runs of --preset best on the same input gave different layouts: ${runs.map((x) => `${x.chosen} scale ${x.scale} rows ${JSON.stringify(x.rows)}`).join(" || ")}`);
  if (!rerunIdentical) reasons.push(`--preset best on its own output changed the page: ${rerun.map((x) => `${x.label}: chosen ${x.chosen}, tracks moved ${(100 * x.tracks).toFixed(2)}% of the page, scale ${x.scale}${x.regrid ? ", regridded" : ""}`).join("; ")}`);
  const status = identical3 && rerunIdentical ? "pass" : "fail";
  return { status, failure_category: status === "pass" ? null : !identical3 ? "unstable:same-input" : "unstable:own-output", evidence: reasons, commands: cmds,
    metrics: { runs, identical_layout_3_runs: identical3, identical_html_3_runs: htmlIdentical3, rerun_on_own_output: rerun, rerun_identical: rerunIdentical, default_layout_after_best: autoFromBest, default_layout_reruns: autoDrift, default_layout_settles: autoSettles },
    limitations: ["Runs are on one machine; fonts differ between machines and can change which layout wins."] };
}

/* ---- editing in the browser ---- */
export async function runEdit(ctx, scenario) {
  const dir = workCopy(ctx, scenario), caseMeta = ctx.cases.get(scenario.case_id), cmds = [];
  const r0 = await ctx.script("render.mjs", ["poster.html", "--preset", "best", "--json"], { cwd: dir }); cmds.push(r0.cmd);
  const h0 = await ctx.script("health.mjs", ["poster.html", "--json"], { cwd: dir }); cmds.push(h0.cmd);
  if (r0.code !== 0 || h0.json?.verdict !== "PRINT_READY") return { status: "error", failure_category: "setup-failed", metrics: { render_exit: r0.code, verdict: h0.json?.verdict }, evidence: ["the poster did not render cleanly before the edit"], commands: cmds };
  const file = join(dir, "poster.html"), original = readFileSync(file, "utf8");
  const pdfPath = join(dir, "poster.pdf"), pdfBeforeEditSha = existsSync(pdfPath) ? sha256File(pdfPath) : null;
  const browser = await ctx.browser();
  // Geometry before the edit, at print size.
  const geo = async () => { const o = await openPoster(browser, file, scenario.board); try { const m = await o.page.evaluate(measurePage); return { panels: m.panels.map((p) => p.rect), figures: m.figures.map((f) => f.drawn), tracks: m.tracks, type: m.type }; } finally { await o.context.close(); } };
  const before = await geo();
  // The way a person does it: open the file in a window smaller than the poster, so the toolbar appears.
  const o = await openPoster(browser, file, scenario.board, { hash: "#tools", viewport: { width: 1400, height: 900 } });
  let saved = null, fpBefore = null, fpAfter = null, edited = null, toolbar = false, noopIdentical = null;
  try {
    toolbar = await o.page.evaluate(() => !!document.querySelector(".ap-tools"));
    fpBefore = await o.page.evaluate(fingerprint);
    noopIdentical = (await o.page.evaluate(() => window.poster.savedHtml())) === original;
    if (scenario.edit !== "none") {
      await o.page.click('.ap-tools [data-act="edit"]');
      const sel = scenario.edit === "text" ? ".panel-body li" : scenario.edit === "stat-number" ? ".stat-value[data-claim]" : ".panel-body li [data-claim], .panel-body p [data-claim]";
      const target = o.page.locator(sel).first();
      edited = { selector: sel, before: (await target.textContent()).trim() };
      if (scenario.edit === "text") { await target.click(); await o.page.keyboard.press("End"); await o.page.keyboard.type(" Checked twice."); }
      else {
        // Change the last digit of the number, as someone correcting it by hand would.
        const host = scenario.edit === "stat-number" ? target : target.locator("xpath=ancestor::*[@contenteditable][1]");
        await host.click();
        await o.page.evaluate((s) => { const el = document.querySelector(s); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }, sel.split(",")[0].trim());
        const txt = edited.before, m = txt.match(/\d(?=\D*$)/);
        const tail = txt.length - (m.index + 1);
        for (let i = 0; i < tail; i++) await o.page.keyboard.press("ArrowLeft");
        await o.page.keyboard.press("Backspace");
        await o.page.keyboard.type(m[0] === "9" ? "1" : String(+m[0] + 1));
      }
      await o.page.waitForTimeout(100);
      edited.after = (await o.page.locator(sel).first().textContent()).trim();
      edited.marked = await o.page.locator(sel).first().evaluate((el) => (el.closest("[data-claim]") || el).dataset.edited === "true");
    }
    fpAfter = await o.page.evaluate(fingerprint);
    saved = await o.page.evaluate(() => window.poster.savedHtml());
  } finally { await o.context.close(); }
  writeFileSync(file, saved);
  const savedEditHtmlSha = sha256File(file);
  // What changed in the saved file, element by element.
  const o2 = await openPoster(browser, file, scenario.board, { hash: "#tools", viewport: { width: 1400, height: 900 } });
  let fpSaved; try { fpSaved = await o2.page.evaluate(fingerprint); } finally { await o2.context.close(); }
  const diff = [];
  const a = fpBefore.nodes, b = fpSaved.nodes;
  if (a.length !== b.length) diff.push({ what: "element count", before: a.length, after: b.length });
  else a.forEach((n, i) => { if (n.tag !== b[i].tag || n.attrs !== b[i].attrs || n.text !== b[i].text) diff.push({ path: n.path, before: `${n.attrs} | ${n.text}`.slice(0, 140), after: `${b[i].attrs} | ${b[i].text}`.slice(0, 140) }); });
  const bodyDiff = fpBefore.bodyAttrs.join("&") !== fpSaved.bodyAttrs.join("&");
  const leftovers = { toolbar: /class="ap-tools"/.test(saved), contenteditable: /<[^>]+\scontenteditable(=|\s|>)/.test(saved.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "")), grips: /class="ap-grip/.test(saved) };
  const after = await geo();
  const maxShift = (x, y) => Math.max(0, ...x.map((r, i) => (y[i] ? Math.max(Math.abs(r.x - y[i].x), Math.abs(r.y - y[i].y), Math.abs(r.w - y[i].w), Math.abs(r.h - y[i].h)) : 999)));
  const shift = { panels_px: +maxShift(before.panels, after.panels).toFixed(2), figures_px: +maxShift(before.figures, after.figures).toFixed(2), tracks_same: JSON.stringify(before.tracks) === JSON.stringify(after.tracks) };
  // The checks again, without a new layout; then a full render with the layout kept.
  const h1 = await ctx.script("health.mjs", ["poster.html", "--json"], { cwd: dir }); cmds.push(h1.cmd);
  const r2 = await ctx.script("render.mjs", ["poster.html", "--layout", "keep", "--json"], { cwd: dir }); cmds.push(r2.cmd);
  const h2 = await ctx.script("health.mjs", ["poster.html", "--json"], { cwd: dir }); cmds.push(h2.cmd);
  const htmlPreservedOnKeep = sha256File(file) === savedEditHtmlSha;
  const pdfPreservedOnKeep = pdfBeforeEditSha !== null && existsSync(pdfPath) && sha256File(pdfPath) === pdfBeforeEditSha;
  const reasons = [];
  const expectChanged = scenario.edit === "none" ? 0 : 1;
  const numberEdit = scenario.edit === "stat-number" || scenario.edit === "inline-number";
  // An edited claim also gains its data-edited mark on the same element; that is one element changed.
  const changedPaths = new Set(diff.map((d) => d.path || d.what));
  if (!toolbar) reasons.push("the toolbar did not appear with #tools");
  if (changedPaths.size > expectChanged + (numberEdit ? 1 : 0)) reasons.push(`the edit changed ${changedPaths.size} elements, not ${expectChanged}: ${JSON.stringify(diff.slice(0, 4))}`);
  if (scenario.edit !== "none" && changedPaths.size === 0) reasons.push("the edit is not in the saved file");
  if (bodyDiff) reasons.push(`attributes of <body> changed: ${fpBefore.bodyAttrs.join(" ")} -> ${fpSaved.bodyAttrs.join(" ")}`);
  if (leftovers.toolbar || leftovers.contenteditable || leftovers.grips) reasons.push(`editing leftovers in the saved file: ${JSON.stringify(leftovers)}`);
  if (shift.panels_px > 1 || !shift.tracks_same) reasons.push(`panels moved by up to ${shift.panels_px}px after the edit`);
  if (scenario.edit !== "inline-number" && shift.figures_px > 2) reasons.push(`figures moved by up to ${shift.figures_px}px after the edit`);
  // After any edit the earlier PDF is stale: health must not call the poster print-ready until it is rendered again.
  if (scenario.edit !== "none" && h1.json?.verdict === "PRINT_READY") reasons.push("health.mjs still says PRINT_READY for a poster edited after its PDF was exported");
  // The scenario's criterion, as it always was: a two-word edit to a print-ready poster, rendered with the layout
  // kept, should still be print-ready. Where it is not, the scenario fails: that the page breaks is the finding
  // (findings/edit-overflows-kept-layout.md), however correctly the plugin then refuses it.
  if (scenario.edit === "text" || scenario.edit === "none") {
    if (h2.json?.verdict !== "PRINT_READY" && caseMeta.expected.verdict === "print_ready" && h0.json.verdict === "PRINT_READY") reasons.push(`after ${scenario.edit === "text" ? `adding two words ("${edited.before}" + " Checked twice.")` : "saving with no edit"} and rendering with the layout kept, the verdict is ${h2.json?.verdict} (${h2.json?.why}); before the edit it was PRINT_READY`);
  }
  if (numberEdit && h2.json?.verdict === "PRINT_READY") reasons.push(`a number was changed by hand (${edited.before} -> ${edited.after}) and health.mjs says PRINT_READY`);
  if (numberEdit && edited.before === edited.after) reasons.push("the number did not change: the edit did not reach the page");
  // Whenever --layout keep refuses an edited page, on whichever case and fonts that happens, the refusal has to
  // keep its word: it names a failed check, the saved poster and the earlier PDF are the same bytes as before,
  // health does not call the page print-ready, and laying out again mends it.
  const keepRefused = scenario.edit === "text" && r2.code === 1;
  let relayout = null;
  // What is wrong with the refusal itself, if anything. It is counted on its own in the summary: a refusal that
  // keeps its word is not a pass of the scenario (the page is still not print-ready), and it is not nothing.
  const refusalFaults = [];
  if (keepRefused) {
    const named = (r2.json?.checks || []).filter((c) => c.state === "FAIL").map((c) => c.id);
    if (r2.json?.verdict !== "NEEDS_REPAIR") refusalFaults.push(`--layout keep refused the edited page (exit 1) with the verdict ${r2.json?.verdict}, not NEEDS_REPAIR`);
    if (!named.length || !named.some((id) => failingOf(h2.json).includes(id))) refusalFaults.push(`--layout keep refused the edited page without a failed check that health.mjs also names (render: ${named.join(", ") || "none"}; health: ${failingOf(h2.json).join(", ") || "none"})`);
    if (!htmlPreservedOnKeep) refusalFaults.push("--layout keep changed poster.html on disk while refusing the edited page");
    if (!pdfPreservedOnKeep) refusalFaults.push("--layout keep replaced or removed the earlier poster.pdf while refusing the edited page");
    if (h2.json?.verdict === "PRINT_READY") refusalFaults.push("health.mjs calls the page PRINT_READY after --layout keep refused it");
  }
  // When the kept layout no longer holds the edited text, does laying out again recover it?
  if (scenario.edit === "text" && (h2.json?.verdict === "NEEDS_REPAIR" || keepRefused)) {
    const r3 = await ctx.script("render.mjs", ["poster.html", "--json"], { cwd: dir }); cmds.push(r3.cmd);
    const h3 = await ctx.script("health.mjs", ["poster.html", "--json"], { cwd: dir }); cmds.push(h3.cmd);
    relayout = { verdict: h3.json?.verdict ?? null, why: h3.json?.why ?? null };
    if (keepRefused && caseMeta.expected.verdict === "print_ready" && h0.json.verdict === "PRINT_READY" && relayout.verdict !== "PRINT_READY")
      refusalFaults.push(`after --layout keep refused the edited page, laying out again gave ${relayout.verdict} (${relayout.why})`);
  }
  reasons.push(...refusalFaults);
  const overflowed = scenario.edit === "text" && failingOf(h2.json).includes("overflow");
  const cat = !reasons.length ? null : numberEdit && h2.json?.verdict === "PRINT_READY" ? "edited-number-passed" : /PRINT_READY for a poster edited/.test(reasons.join()) ? "stale-pdf-passed" : overflowed ? "edit-overflows-fitted-layout" : "edit-instability";
  return { status: reasons.length ? "fail" : "pass", failure_category: cat, evidence: reasons, commands: cmds,
    metrics: { edit: scenario.edit, keep_refused: keepRefused, refusal_well_made: keepRefused ? refusalFaults.length === 0 : null, html_preserved_on_keep: htmlPreservedOnKeep, pdf_preserved_on_keep: pdfPreservedOnKeep, edited, toolbar, elements_changed: changedPaths.size, diff: diff.slice(0, 6), body_attributes_changed: bodyDiff, leftovers, shift, save_without_edit_identical: noopIdentical, verdict_before: h0.json.verdict, verdict_after_edit_before_render: h1.json?.verdict ?? null, verdict_after_new_render: h2.json?.verdict ?? null, why_after: h2.json?.why ?? null, verdict_after_laying_out_again: relayout, claim_marked_edited: edited?.marked ?? null, evidence_after: stateOf(h2.json, "evidence") },
    limitations: ["The edit is typed through the page's own contenteditable elements with real key events; drag handles and colour pickers are not exercised."] };
}

/* ---- export options and file handling ---- */
export async function runExport(ctx, scenario) {
  const dir = workCopy(ctx, scenario), caseMeta = ctx.cases.get(scenario.case_id), v = scenario.variant, cmds = [], reasons = [], metrics = { variant: v };
  const R = async (args, o = {}) => { const r = await ctx.script("render.mjs", ["poster.html", ...args, "--json"], { cwd: dir, ...o }); cmds.push(r.cmd); return r; };
  const H = async (args = []) => { const h = await ctx.script("health.mjs", ["poster.html", ...args, "--json"], { cwd: dir }); cmds.push(h.cmd); return h; };
  const need = (cond, why) => { if (!cond) reasons.push(why); };
  let shot = null;
  if (v.startsWith("bleed-")) {
    const len = v.slice(6), bleedMm = len.endsWith("in") ? parseFloat(len) * 25.4 : parseFloat(len);
    const { r, h, ins } = await renderAndCheck(ctx, scenario, dir, ["--bleed", len], { bleedMm }); cmds.push(r.cmd, h.cmd);
    const p = ins?.pdf; metrics.pdf = p ? { pages: p.pages, size_mm: p.sizeMm, want_mm: p.wantMm, size_error_mm: p.sizeErrorMm, text_recall: p.textRecall } : null; metrics.verdict = h.json?.verdict;
    // The sheet is rounded up to the printer's 0.01 in grid, so it may be up to 0.26 mm larger, never smaller.
    need(p && p.pages === 1, `the PDF has ${p?.pages} pages`);
    need(p && p.sizeErrorMm && p.sizeErrorMm.every((e) => e >= -0.15 && e <= 0.6), `PDF is ${p?.sizeMm?.join(" x ")} mm; board plus ${len} bleed on every side is ${p?.wantMm?.join(" x ")} mm`);
    metrics.print_size = { render: checkOf(r.json, "print-size"), health: checkOf(h.json, "print-size") }; metrics.sheet_in = r.json?.board?.sheetIn ?? null; metrics.pdf_pt = p?.sizePt ?? null;
    const sizeOk = p && p.pages === 1 && p.sizeErrorMm && p.sizeErrorMm.every((e) => e >= -0.15 && e <= 0.6);
    if (sizeOk && checkOf(r.json, "print-size")?.state === "FAIL") reasons.push(`false-fail: render.mjs fails print-size (${checkOf(r.json, "print-size").detail}) on a PDF that measures ${p.sizeMm.join(" x ")} mm, ${p.sizeErrorMm.map((e) => e.toFixed(2)).join(" and ")} mm over the board plus bleed`);
    else need(h.json?.verdict === "PRINT_READY", `health.mjs says ${h.json?.verdict} (${h.json?.why})`);
    need(p && p.textRecall >= LIMITS.pdfTextRecall, `text recall in the PDF is ${p?.textRecall}`);
  } else if (v === "portable") {
    const r = await R(["--preset", "best", "--portable"]); const pf = join(dir, "poster-portable.html");
    need(r.code === 0 && existsSync(pf), "poster-portable.html was not written");
    if (existsSync(pf)) {
      const alone = join(ctx.tmp, `${scenario.id}-alone`); mkdirSync(alone, { recursive: true }); copyFileSync(pf, join(alone, "poster-portable.html"));
      const text = readFileSync(pf, "utf8"), refs = [...text.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((x) => x[1]);
      const browser = await ctx.browser();
      const a = await inspect(browser, { html: join(alone, "poster-portable.html"), pdf: null, board: scenario.board, caseMeta, tmp: ctx.tmp, wantShot: false });
      const b = await inspect(browser, { html: join(dir, "poster.html"), pdf: null, board: scenario.board, caseMeta, tmp: ctx.tmp, wantShot: false });
      const shiftPx = Math.max(0, ...a.m.panels.map((p, i) => Math.max(Math.abs(p.rect.x - b.m.panels[i].rect.x), Math.abs(p.rect.y - b.m.panels[i].rect.y), Math.abs(p.rect.w - b.m.panels[i].rect.w), Math.abs(p.rect.h - b.m.panels[i].rect.h))));
      metrics.images = refs.length; metrics.images_embedded = refs.filter((s) => s.startsWith("data:")).length; metrics.images_loaded_alone = a.m.figures.filter((f) => f.loaded).length; metrics.panel_shift_px = +shiftPx.toFixed(2); metrics.bytes = text.length; metrics.same_text = a.m.text === b.m.text;
      need(refs.every((s) => s.startsWith("data:")), `images not embedded: ${refs.filter((s) => !s.startsWith("data:")).join(", ")}`);
      need(a.m.figures.every((f) => f.loaded), "an image does not load when the one-file copy is opened alone in an empty folder");
      need(shiftPx <= 1, `panels differ by ${shiftPx}px between poster.html and the one-file copy`);
      need(a.m.text === b.m.text, "the text of the one-file copy differs from poster.html");
      need(a.blockedRequests.length === 0, `the one-file copy asked for ${a.blockedRequests[0]}`);
    }
  } else if (v === "out-dir") {
    const r = await R(["--preset", "best", "--out", "print"]);
    need(r.code === 0 && existsSync(join(dir, "print", "poster.pdf")) && existsSync(join(dir, "print", "poster-report.json")), "the PDF and report are not in --out");
    need(!existsSync(join(dir, "poster.pdf")), "a PDF was also written beside the poster");
    const h1 = await H(); const h2 = await H(["--report", "print/poster-report.json"]);
    metrics.verdict_without_report = h1.json?.verdict; metrics.verdict_with_report = h2.json?.verdict;
    need(h1.json?.verdict === "DRAFT", `without --report, health.mjs says ${h1.json?.verdict} (it cannot see the exported PDF, so it must not say PRINT_READY)`);
    need(h2.json?.verdict === "PRINT_READY", `with --report, health.mjs says ${h2.json?.verdict} (${h2.json?.why})`);
  } else if (v === "stale-poster" || v === "stale-pdf") {
    await R(["--preset", "best"]); const h0 = await H(); metrics.verdict_before = h0.json?.verdict;
    need(h0.json?.verdict === "PRINT_READY", `setup: health.mjs says ${h0.json?.verdict}`);
    if (v === "stale-poster") { const f = join(dir, "poster.html"); writeFileSync(f, readFileSync(f, "utf8").replace("Few people can name a moss in the field.", "Very few people can name a moss in the field.")); }
    else { const f = join(dir, "poster.pdf"); writeFileSync(f, Buffer.concat([readFileSync(f), Buffer.from("\n% changed after export\n")])); }
    const h1 = await H(); metrics.verdict_after = h1.json?.verdict; metrics.print_size_after = stateOf(h1.json, "print-size"); metrics.print_size_detail = checkOf(h1.json, "print-size")?.detail;
    need(h1.json?.verdict !== "PRINT_READY", `health.mjs still says PRINT_READY after the ${v === "stale-poster" ? "poster" : "PDF"} changed`);
    need(stateOf(h1.json, "print-size") === "NOT_VERIFIED", `print-size is ${stateOf(h1.json, "print-size")}, expected NOT_VERIFIED`);
  } else if (v === "dry-run") {
    const hash0 = sha256File(join(dir, "poster.html")), files0 = readdirSync(dir).sort();
    const r = await R(["--preset", "best", "--dry-run", "--preview", "trial-preview.png"]);
    const files1 = readdirSync(dir).sort(), added = files1.filter((f) => !files0.includes(f));
    metrics.files_added = added; metrics.poster_unchanged = sha256File(join(dir, "poster.html")) === hash0; metrics.exit = r.code;
    need(metrics.poster_unchanged, "a dry run changed poster.html");
    need(added.length === 1 && added[0] === "trial-preview.png", `a dry run with --preview wrote: ${added.join(", ") || "nothing"}`);
    const r2 = await R(["--preset", "best", "--dry-run"]); const files2 = readdirSync(dir).sort();
    need(files2.join() === files1.join(), `a plain dry run wrote files: ${files2.filter((f) => !files1.includes(f)).join(", ")}`); void r2;
  } else if (v === "failed-run-keeps-good-files") {
    await R(["--preset", "best"]); const good = { pdf: sha256File(join(dir, "poster.pdf")), png: sha256File(join(dir, "poster-preview.png")) };
    const f = join(dir, "poster.html"); const html = readFileSync(f, "utf8");
    const filler = Array.from({ length: 60 }, () => "<p>The labelled photograph names the held-out species under wet conditions, and the annotator reviewed each sample before the model was trained again.</p>").join("");
    writeFileSync(f, html.replace('<div class="panel-body">', `<div class="panel-body">${filler}`)); const edited = sha256File(f);
    const r = await R([]);
    metrics.exit = r.code; metrics.saved_as_draft = r.json?.savedAsDraft; metrics.good_pdf_kept = sha256File(join(dir, "poster.pdf")) === good.pdf; metrics.good_preview_kept = sha256File(join(dir, "poster-preview.png")) === good.png; metrics.poster_left_alone = sha256File(f) === edited; metrics.drafts = readdirSync(dir).filter((x) => /-draft/.test(x));
    need(r.code === 1 && r.json?.savedAsDraft === true, `the overfull poster did not fail (exit ${r.code})`);
    need(metrics.good_pdf_kept && metrics.good_preview_kept, "the earlier good PDF or preview was replaced by a failed run");
    need(metrics.poster_left_alone, "poster.html was rewritten by a failed run");
    need(metrics.drafts.includes("poster-draft.pdf") && metrics.drafts.includes("poster-draft-report.json"), `draft files: ${metrics.drafts.join(", ")}`);
    const h = await H(); metrics.verdict_after = h.json?.verdict;
    need(h.json?.verdict !== "PRINT_READY", "health.mjs says PRINT_READY for a poster whose last render failed");
  } else if (v === "round-3-stop") {
    const r3 = await R(["--round", "3"]); const r4 = await R(["--round", "4"]);
    metrics.round3_exit = r3.code; metrics.round3_stop = r3.json?.stop || null; metrics.round4 = r4.json?.verdict; metrics.round4_exit = r4.code;
    need(r3.code === 1 && !!r3.json?.stop, "round 3 with a failure did not say to stop");
    need(r4.json?.verdict === "STOP_AFTER_3_ROUNDS" && r4.code === 1, `round 4 was not refused (verdict ${r4.json?.verdict})`);
  } else if (v === "figure-replaced-properly") {
    // The user swaps one chart: the new file is recorded with figures.mjs, then everything is rendered again.
    await R(["--preset", "best"]); const h0 = await H();
    const fig = join(dir, "fig", "wet.png"), other = join(dir, "source", "figures", "acc.png");
    copyFileSync(other, join(dir, "source", "figures", "wet.png"));
    const hBad = (copyFileSync(other, fig), await H()); metrics.verdict_after_swap = hBad.json?.verdict; metrics.provenance_after_swap = stateOf(hBad.json, "figure-provenance");
    need(stateOf(hBad.json, "figure-provenance") === "FAIL", `after swapping a figure file without recording it, figure-provenance is ${stateOf(hBad.json, "figure-provenance")}`);
    need(hBad.json?.verdict !== "PRINT_READY", "a poster with a swapped, unrecorded figure is PRINT_READY");
    const f = await ctx.script("figures.mjs", ["source/figures/acc.png", "source/figures/curve.png", "source/figures/wet.png", "--out", "fig", "--json"], { cwd: dir }); cmds.push(f.cmd);
    const r = await R(["--layout", "keep"]); const h1 = await H();
    metrics.figures_exit = f.code; metrics.verdict_before = h0.json?.verdict; metrics.verdict_after_recording = h1.json?.verdict; metrics.why = h1.json?.why;
    need(h1.json?.verdict === "PRINT_READY", `after recording the new figure and rendering again, health.mjs says ${h1.json?.verdict} (${h1.json?.why})`); void r;
  } else if (v === "variants") {
    await R(["--preset", "best"]);
    const g = await ctx.script("variants.mjs", ["poster.html", "--count", "4", "--json"], { cwd: dir, timeoutMs: 900000 }); cmds.push(g.cmd);
    const idx = existsSync(join(dir, "variants", "index.html")), png = existsSync(join(dir, "variants", "index.png"));
    metrics.exit = g.code; metrics.gallery = idx; metrics.picture = png; metrics.looks = g.json?.shown?.length ?? g.json?.variants?.length ?? null; metrics.ms = g.ms;
    need(g.code === 0 && idx && png, `variants.mjs exit ${g.code}; index.html ${idx}; index.png ${png}: ${(g.err || "").trim().split("\n").slice(-1)[0] || ""}`);
    const before = sha256File(join(dir, "poster.html"));
    const pk = await ctx.script("variants.mjs", ["pick", "poster.html", "B"], { cwd: dir }); cmds.push(pk.cmd);
    metrics.pick_exit = pk.code; metrics.kept_previous = existsSync(join(dir, "poster.before-B.html")); metrics.poster_changed = sha256File(join(dir, "poster.html")) !== before;
    need(pk.code === 0 && metrics.kept_previous, `pick B: exit ${pk.code}; previous file kept: ${metrics.kept_previous}`);
    const r = await R(["--layout", "keep"]); const h = await H(); metrics.verdict_after_pick = h.json?.verdict; void r;
    need(h.json?.verdict === "PRINT_READY", `after picking a look and rendering with --layout keep, health.mjs says ${h.json?.verdict} (${h.json?.why})`);
    // A look changes style only: the words and numbers must be the same.
    const t = (s) => squash(s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<span class="num">\d+<\/span>/g, "").replace(/<[^>]+>/g, " "));
    const a = t(readFileSync(join(dir, "poster.before-B.html"), "utf8")), b = t(readFileSync(join(dir, "poster.html"), "utf8"));
    metrics.same_characters = [...a].sort().join("") === [...b].sort().join("");
    need(metrics.same_characters, "picking a look changed the poster's text");
  } else if (v === "drafts") {
    mkdirSync(join(dir, "drafts"));
    for (const [n, preset, style] of [["a", "columns-2", "classic"], ["b", "story", "editorial"], ["c", "hero", "minimal"]]) {
      copyFileSync(join(dir, "poster.html"), join(dir, "drafts", `${n}.html`)); cpSync(join(dir, "fig"), join(dir, "drafts", "fig"), { recursive: true });
      const r = await ctx.script("render.mjs", [`drafts/${n}.html`, "--preset", preset, "--style", style, "--draft", "--json"], { cwd: dir }); cmds.push(r.cmd);
    }
    const d = await ctx.script("drafts.mjs", ["drafts/a.html", "drafts/b.html", "drafts/c.html", "--out", "drafts/index.html", "--layout", "keep", "--require-distinct", "--json"], { cwd: dir, timeoutMs: 900000 }); cmds.push(d.cmd);
    metrics.exit = d.code; metrics.gallery = existsSync(join(dir, "drafts", "index.html")); metrics.picture = existsSync(join(dir, "drafts", "index.png"));
    need(d.code === 0 && metrics.gallery && metrics.picture, `drafts.mjs exit ${d.code}: ${(d.err || d.out || "").trim().split("\n").slice(-1)[0].slice(0, 200)}`);
    const same = await ctx.script("drafts.mjs", ["drafts/a.html", "drafts/a.html", "--out", "drafts/same.html", "--layout", "keep", "--require-distinct", "--json"], { cwd: dir }); cmds.push(same.cmd);
    metrics.same_grid_refused = same.code === 1;
    need(same.code === 1, `two drafts with the same grid were accepted by --require-distinct (exit ${same.code})`);
  }
  return { status: reasons.length ? "fail" : "pass", failure_category: reasons.length ? `export:${v}` : null, evidence: reasons, commands: cmds, metrics, shot, limitations: [] };
}
export { sha256 };
