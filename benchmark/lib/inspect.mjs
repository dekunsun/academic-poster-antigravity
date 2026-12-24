// Open a written poster in the benchmark's own browser and measure it: DOM geometry, pixels, and the exported PDF.
// The plugin's scripts are not involved here; this is the independent side of every comparison.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { boardMm, boardPx } from "./common.mjs";
import { measurePage } from "./page-checks.mjs";
import { decodePng } from "./png.mjs";
import { findMark, gridDiff, largestBlank } from "./pixels.mjs";
import { blocksMissing, pdfFacts, pdfRaster, pdfText, pdfTextDrawn, pdfWords, squash, textRecall } from "./pdf.mjs";

export const SHOT_WIDTH = 1000;

export async function openPoster(browser, htmlPath, boardName, { hash = "", viewport = null } = {}) {
  const [w, h] = boardPx(boardName);
  const context = await browser.newContext({ viewport: viewport || { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const blocked = [], errors = [];
  await page.route("**/*", (route) => { const u = route.request().url(); if (/^(file|data|blob|about):/i.test(u)) return route.continue(); blocked.push(u); return route.abort("blockedbyclient"); });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL(htmlPath).href + hash, { waitUntil: "load" });
  await page.evaluate(async () => { await document.fonts?.ready; await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))); });
  await page.waitForTimeout(150);
  return { context, page, blocked, errors, px: [w, h] };
}

async function platformFonts(page, context) {
  // Which font files the browser really used, asked over the DevTools protocol.
  const out = {};
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
    const marks = await page.evaluate(() => {
      const poster = document.querySelector(".poster"), picks = [];
      const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("");
      const add = (el, kind) => { if (el && own(el).trim()) { el.setAttribute("data-bench-font", kind); picks.push(kind); } };
      add(poster.querySelector("h1"), "title"); add(poster.querySelector(".panel-body li"), "body"); add(poster.querySelector(".panel > h2"), "heading"); add(poster.querySelector(".stat-value"), "stat"); add(poster.querySelector("figcaption"), "caption");
      add([...poster.querySelectorAll("p, li, h1, h2, td, figcaption, span")].find((el) => /[\u3400-\u9FFF]/.test(own(el)) && !el.hasAttribute("data-bench-font")), "cjk");
      add(poster.querySelector("math mi"), "math");
      return picks;
    });
    for (const kind of marks) {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-bench-font="${kind}"]` });
      if (!nodeId) continue;
      const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
      out[kind] = fonts.map((f) => ({ family: f.familyName, glyphs: f.glyphCount }));
    }
    await page.evaluate(() => document.querySelectorAll("[data-bench-font]").forEach((e) => e.removeAttribute("data-bench-font")));
    await cdp.detach().catch(() => {});
  } catch (e) { out.error = String(e.message).split("\n")[0]; }
  return out;
}

async function shot(page, context, clip, scale) {
  const cdp = await context.newCDPSession(page);
  try { const { data } = await cdp.send("Page.captureScreenshot", { format: "png", clip: { ...clip, scale }, captureBeyondViewport: false }); return Buffer.from(data, "base64"); }
  finally { await cdp.detach().catch(() => {}); }
}

// Everything the benchmark measures on one written poster. `pdf` may be null (a failed run has none).
export async function inspect(browser, { html, pdf, board, caseMeta, tmp, bleedMm = 0, wantShot = true }) {
  const o = await openPoster(browser, html, board);
  try {
    const m = await o.page.evaluate(measurePage);
    if (m.error) return { error: m.error };
    const fonts = await platformFonts(o.page, o.context);
    const [pw, ph] = o.px, k = SHOT_WIDTH / pw;
    const png = wantShot ? await shot(o.page, o.context, { x: 0, y: 0, width: pw, height: ph }, k) : null;
    const img = png ? decodePng(png) : null;

    /* blank space, from pixels */
    const blank = [];
    if (img) for (const p of m.panels) {
      const masks = m.figures.filter((f) => f.panelIndex === p.index && f.loaded).map((f) => ({ x: f.drawn.x * k, y: f.drawn.y * k, w: f.drawn.w * k, h: f.drawn.h * k }));
      const b = largestBlank(img, { x: p.inner.x * k, y: p.inner.y * k, w: p.inner.w * k, h: p.inner.h * k }, masks);
      blank.push({ panel: p.title, largestBlankPctOfPage: +(100 * b.area / (img.width * img.height)).toFixed(2), largestBlankPctOfPanel: +(100 * b.area / Math.max(1, p.inner.w * k * p.inner.h * k)).toFixed(1), blankSharePct: +(100 * b.blankShare).toFixed(1) });
    }
    let pageBlank = null;
    if (img) { const b = largestBlank(img, { x: 0, y: 0, w: img.width, h: img.height }, [], 5); pageBlank = +(100 * b.blankShare).toFixed(1); }

    /* figures: calibration mark, printed lettering size, resolution */
    const mm = boardMm(board);
    for (const f of m.figures) {
      f.ppi = null; f.mark = null; f.letteringPt = null;
      if (!f.loaded || !f.inFigure) continue;
      const printedIn = (f.drawn.w / pw) * (mm[0] / 25.4);
      if (/\.(png|jpe?g|webp|gif)$/i.test(f.src)) f.ppi = Math.round(f.natural[0] / printedIn);
      const meta = caseMeta?.figure_lettering?.[f.src];
      if (meta) f.letteringPt = +((meta.letteringUnits * (f.drawn.w / meta.viewBox[0])) * 0.75).toFixed(1);
      if (meta && f.drawn.w > 60 && f.drawn.h > 60) {
        try { const s = Math.min(1, 700 / f.drawn.w); f.mark = findMark(await shot(o.page, o.context, { x: f.drawn.x, y: f.drawn.y, width: f.drawn.w, height: f.drawn.h }, s)); } catch (e) { f.mark = { error: String(e.message).split("\n")[0] }; }
      }
    }

    /* the PDF */
    let pdfOut = null;
    if (pdf && existsSync(pdf)) {
      const facts = pdfFacts(pdf);
      if (!facts.ok) pdfOut = facts;
      else {
        // The PDF's text twice: in reading order, as pdftotext arranges it, and in the order it was drawn. Reading
        // order alone loses words that are there: on a line that mixes two fonts of different height (Latin digits
        // in Chinese text), and where a value wraps with another column's line between its halves, the pieces land
        // apart ("NTU。" and "< 0.001" were reported missing from PDFs that show and carry both: found when the
        // hosted run got a second font set, docs/audit/cross-environment.md). A word, a claim or a string that
        // must be kept is present when either order has it; one that must not appear is a leak in either.
        const drawn = pdfTextDrawn(pdf);
        const text = pdfText(pdf) + "\n\u241E\n" + drawn, want = mm.map((v) => v + 2 * bleedMm);
        const recall = textRecall(m.text, text), hay = squash(text);
        const claimMissing = m.claims.filter((c) => !hay.includes(squash(c.text))).map((c) => `${c.id}=${c.text}`);
        let visual = null;
        if (img && facts.sizePt && !bleedMm) { const r = pdfRaster(pdf, img.width, facts.sizePt, join(tmp, `pdfpage-${process.pid}-${Math.random().toString(36).slice(2, 8)}`)); if (r) visual = gridDiff(img, r); }
        pdfOut = { ...facts, wantMm: want.map((v) => +v.toFixed(2)), sizeErrorMm: facts.sizeMm ? [+(facts.sizeMm[0] - want[0]).toFixed(2), +(facts.sizeMm[1] - want[1]).toFixed(2)] : null,
          textRecall: recall.recall, wordsOnPage: recall.words, wordsMissing: recall.missing, cjkChars: recall.cjkChars, cjkRecall: recall.cjkRecall, claimsOnPage: m.claims.length, claimsMissingInPdf: claimMissing, blocksOnPage: (m.textBlocks || []).length, blocksMissingInPdf: blocksMissing(m.textBlocks, pdfWords(pdf), bleedMm), visual, text };
      }
    }
    return { m, fonts, png, blank, pageBlankSharePct: pageBlank, pdf: pdfOut, blockedRequests: o.blocked, pageErrors: o.errors };
  } finally { await o.context.close().catch(() => {}); }
}

// Reduce an inspection to the numbers stored in a result line.
export function summarise(ins) {
  if (!ins || ins.error) return { error: ins?.error || "not inspected" };
  const { m } = ins;
  const figs = m.figures.filter((f) => f.inFigure);
  return {
    panels: m.panels.length, bands: m.bands, tracks: m.tracks,
    clipped_lines: m.clippedCount, lines_off_page: m.offPageCount, lines_outside_their_panel: m.outOfPanelCount, overlapping_line_pairs: m.overlapCount, panel_overlaps: m.panelOverlaps.length, text_over_figure: m.textOverFigure.length,
    inner_spills: m.spills.length, cramped_text_blocks: m.crampedCount, panel_scroll_overflow_px: Math.max(0, ...m.panels.map((p) => p.scroll.overH)), grid_overflow_px: m.structure.gridOverflowPx, page_scrolls: m.structure.docScroll.h > m.structure.docScroll.vh + 1 || m.structure.docScroll.w > m.structure.docScroll.vw + 1,
    masthead_pct_of_page: m.structure.mastheadPctOfPage, footer_inside_page: m.structure.footerInsidePage,
    empty_panels: m.panels.filter((p) => p.empty).map((p) => p.title),
    largest_blank_in_a_panel_pct_of_page: ins.blank.length ? Math.max(...ins.blank.map((b) => b.largestBlankPctOfPage)) : null,
    largest_blank_panel: ins.blank.length ? ins.blank.reduce((a, b) => (b.largestBlankPctOfPage > a.largestBlankPctOfPage ? b : a)).panel : null,
    page_blank_share_pct: ins.pageBlankSharePct,
    figures: figs.length, figures_not_loaded: m.figures.filter((f) => !f.loaded).map((f) => f.src),
    figure_min_height_pct: figs.filter((f) => f.loaded).length ? Math.min(...figs.filter((f) => f.loaded).map((f) => f.hPct)) : null,
    figure_stretch_max: figs.filter((f) => f.stretch).length ? Math.max(...figs.filter((f) => f.stretch).map((f) => Math.max(f.stretch, 1 / f.stretch))) : null,
    figure_mark_aspects: figs.filter((f) => f.mark?.found).map((f) => f.mark.aspect), figure_marks_missing: figs.filter((f) => f.mark && !f.mark.found && !f.mark.error).map((f) => f.src),
    figure_hidden_pct_max: figs.filter((f) => f.hiddenPct != null).length ? Math.max(...figs.filter((f) => f.hiddenPct != null).map((f) => f.hiddenPct)) : null,
    figure_letterbox_pct_of_page: +figs.reduce((t, f) => t + (f.letterboxPctOfPage || 0), 0).toFixed(2),
    figure_min_ppi: figs.filter((f) => f.ppi).length ? Math.min(...figs.filter((f) => f.ppi).map((f) => f.ppi)) : null,
    figure_min_lettering_pt: figs.filter((f) => f.letteringPt).length ? Math.min(...figs.filter((f) => f.letteringPt).map((f) => f.letteringPt)) : null,
    type_min_pt: m.type.minPt, type_min_where: m.type.minWhere, type_body_pt: m.type.bodyPt, type_sizes_pt: m.type.sizesPt,
    order_visual_matches_dom: m.order.visualMatchesDom, order_numbers_sequential: m.order.numbersSequential, panel_order: m.order.dom,
    fonts_used: ins.fonts, has_cjk: m.hasCjk, has_math: m.hasMath, blocked_requests: ins.blockedRequests.length,
    pdf: ins.pdf ? (ins.pdf.ok === false ? { error: ins.pdf.error } : { pages: ins.pdf.pages, size_mm: ins.pdf.sizeMm, want_mm: ins.pdf.wantMm, size_error_mm: ins.pdf.sizeErrorMm, text_recall: ins.pdf.textRecall, text_blocks_on_page: ins.pdf.blocksOnPage, text_blocks_missing: ins.pdf.blocksMissingInPdf, words_on_page: ins.pdf.wordsOnPage, words_missing: ins.pdf.wordsMissing.slice(0, 12), cjk_chars: ins.pdf.cjkChars, cjk_recall: ins.pdf.cjkRecall, claims_missing: ins.pdf.claimsMissingInPdf, visual_diff_cells_pct: ins.pdf.visual?.differingCellsPct ?? null, fonts: [...new Set(ins.pdf.fonts.map((f) => f.name))].slice(0, 12), fonts_not_embedded: ins.pdf.fonts.filter((f) => f.embedded === false).map((f) => f.name), raster_images: ins.pdf.images, title: ins.pdf.title, author: ins.pdf.author }) : null,
  };
}
