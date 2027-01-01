#!/usr/bin/env node
// Render an Academic Poster: lay it out in a real browser, export an exact-size PDF and a preview, and run the
// layout and print checks. It never calls a poster print-ready on its own: evidence is checked by claims.mjs,
// and health.mjs gives the verdict.
import { randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  TEMPLATE, ensureDir, parseArgs, parseBoard, boardFromHtml, boardNames, parseLength, pdfPages, pdfTextLoss, PDF_TEXT_HELP, mmToPt, ptToMm,
  loadPackage, loadPlaywright, isInside, isLink, safeDecodeUri, unlinked, pictureHash, withPolicy, activeContent, sha256File, mathFontAvailable, printChecks, offline, launchBrowser, finish, smallLettering, SCRIPT_DIR } from "./lib.mjs";

const USAGE = `usage:
  node render.mjs new <poster.html> [--size <board>] [--force]
  node render.mjs <poster.html> [options]

options:
  --size <board>        A0-portrait, A1-landscape, ... or width x height with a unit: 48x36in, 140x90cm
  --layout auto|rows|keep   auto (default) sets rows, columns and type; rows keeps your columns and sets the
                        row heights and type to fit; keep leaves everything
  --repair              with --layout keep only: when a panel is at most two lines too tall after a hand edit,
                        its row takes that height from the nearest row that can spare it (a boundary moves by at
                        most 2% of the page height; a figure there loses at most 8% of its height). Type, columns,
                        order and the height of every other row stay. The file as it was is kept as
                        <name>.before-repair.html (a later repair keeps its own copy, -2, -3, ...; an earlier copy
                        is never replaced)
  --repair-limit page|lines   with --repair: page (default) holds a boundary to 2% of the page height; lines lets
                        it move by 2% of the page height or two lines of body text, whichever is more (large type
                        on a small board: two lines are then more than 2% of the page)
  --preset <name>       columns-2, columns-3, newspaper, spotlight, rows, results-first, story, hero,
                        side-by-side, figure-led, balanced (rows cut by the height each panel needs), or best
                        (tries them and the page as it stands; keeps your panel order)
  --allow-reorder       let a preset move panels out of their order (results-first, story, hero and
                        side-by-side then put the results panel first or pair figures with text)
  --style <name>        classic, editorial, bold, minimal, scholarly, split (masthead, panels, type, page tone)
  --palette <colours>   "#band[,#accent]", or a name: navy, teal, forest, plum, ember, slate, ochre, ink
  --masthead band|plain|split|centered     --panels card|open|bar|side
  --type sans|serif|mixed                  --paper white|tinted
  --bleed <length>      print bleed on every side, e.g. 3mm or 0.125in
  --round <n>           repair round (1-3); round 4 is refused
  --out <dir>           where the PDF, preview and report go (default: next to the poster)
  --portable            also write <name>-portable.html: one file with its images embedded, to send or archive
  --dry-run             check only: change no file and write no PDF or report
  --preview <file.png>  with --dry-run: write a picture of what the run would make, to look at before a round
  --draft               a working draft: write the usual file names even when a check fails
                        (without it, a failed version is saved under "-draft" names and the files
                        that were there are left as they were)
  --no-pdf, --no-png    skip an output
  --chrome <path>       a Chrome, Chromium or Edge binary for Playwright to drive, instead of its own
  --json                print the report as JSON

exit codes: 0 no failed check · 1 a check failed · 2 usage error · 3 could not verify (no browser)`;

const args = parseArgs(process.argv.slice(2), ["size", "layout", "preset", "palette", "masthead", "panels", "type", "paper", "style", "bleed", "round", "out", "chrome", "preview", "repair-limit"]);
if (args.has("help") || !args.positional.length) { console.log(USAGE); process.exit(args.has("help") ? 0 : 2); }
const fail = (msg) => { console.error(msg); process.exit(2); };

/* ---------- new ---------- */
if (args.positional[0] === "new") {
  const target = args.positional[1];
  if (!target) fail(USAGE);
  if ((existsSync(target) || isLink(target)) && !args.has("force")) fail(`${target} exists; pass --force to replace it`);
  let html = readFileSync(TEMPLATE, "utf8");
  if (args.get("size")) {
    if (!parseBoard(args.get("size"))) fail(`unknown board "${args.get("size")}": use ${boardNames().join(", ")} or width x height with a required unit (48x36in), each side 100–5000 mm`);
    html = html.replace(/(<body\b[^>]*\bdata-board=")[^"]*"/i, `$1${args.get("size")}"`);
  }
  ensureDir(dirname(resolve(target)), fail);
  writeFileSync(unlinked(target), withPolicy(html));
  console.log(`created ${target} (${boardFromHtml(html)}) from the template`);
  process.exit(0);
}

/* ---------- render ---------- */
const htmlPath = resolve(args.positional[0]);
if (!existsSync(htmlPath)) fail(`no such file: ${htmlPath}`);
const source = readFileSync(htmlPath, "utf8");
if (!/window\.poster|id="poster-script"/.test(source)) fail(`${basename(htmlPath)} was not made from the Academic Poster template (no poster script); start from "render.mjs new"`);

const boardName = args.get("size") || boardFromHtml(source) || "A1-portrait";
if (!args.get("size") && !boardFromHtml(source)) console.error(`note: ${basename(htmlPath)} has no data-board on <body>; using A1-portrait (pass --size to choose)`);
const board = parseBoard(boardName);
if (!board) fail(`unknown board "${boardName}": use ${boardNames().join(", ")} or width x height with a required unit (48x36in), each side 100–5000 mm`);
// The wording render.mjs new puts in a fresh poster. Kept in step with assets/poster.html by a test.
const PLACEHOLDERS = ["Project name · context of this work", "The title states the main finding in one line or two", "one sentence with its number, for example", "Author Name", "One sentence a reader could stop at.", "Replace with the problem.", "Replace with what is missing.", "One sentence on the approach.", "Step one.", "Step two.", "Step three.", "main measure, test set", "Replace with a figure:", "What was not tested.", "First takeaway.", "Source and licence of figures"];
const layoutMode = args.get("layout") || "auto";
if (!["auto", "rows", "keep"].includes(layoutMode)) fail("--layout is auto, rows or keep");
if (args.get("layout") && args.get("preset")) fail("choose either --layout or --preset, not both");
const repairLimit = args.get("repair-limit") || "page";
if (args.get("repair-limit") && !args.has("repair")) fail("--repair-limit goes with --repair");
if (!["page", "lines"].includes(repairLimit)) fail(`--repair-limit takes page or lines, not "${repairLimit}"`);
if (args.has("repair") && layoutMode !== "keep") fail("--repair goes with --layout keep: it mends a kept layout that an edit left a line or two too full. The other layouts fit the page themselves");
const bleedMm = args.get("bleed") ? parseLength(args.get("bleed")) : 0;
if (args.get("bleed") && !(bleedMm > 0 && bleedMm <= 25)) fail("--bleed takes a length up to 25 mm, such as 3mm, 5mm or 0.125in");
const round = args.get("round") ? parseInt(args.get("round"), 10) : null;
if (round !== null && !(round >= 1)) fail("--round takes 1, 2 or 3");
if (round > 3) {
  const out = { verdict: "STOP_AFTER_3_ROUNDS", round, message: "Three repair rounds are done. Stop patching: report the remaining failures and suggest another preset, a larger board, or less content." };
  args.has("json") ? console.log(JSON.stringify(out, null, 2)) : console.log(`STOP_AFTER_3_ROUNDS: ${out.message}`);
  process.exit(1);
}
// Named palettes: plain, deep colours with no institution behind them.
const PALETTES = { navy: "#12305f", teal: "#0e5560", forest: "#1d4d31", plum: "#4f2457", ember: "#7d2a1c", slate: "#2b3646", ochre: "#6b4a0c", ink: "#1b1f27" };
const palette = args.get("palette") ? args.get("palette").split(",").map((s) => PALETTES[s.trim().toLowerCase()] || s.trim()) : null;
if (palette && !palette.every((c) => /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c))) fail(`--palette takes hex colours ("#12305f" or "#12305f,#0b6e4f") or a name: ${Object.keys(PALETTES).join(", ")}`);
const STYLE_VALUES = { masthead: ["band", "plain", "split", "centered"], panels: ["card", "open", "bar", "side"], type: ["sans", "serif", "mixed"], paper: ["white", "tinted"] };
const STYLE_NAMES = ["classic", "editorial", "bold", "minimal", "scholarly", "split"];
const styleName = args.get("style");
if (styleName && !STYLE_NAMES.includes(styleName)) fail(`--style is one of ${STYLE_NAMES.join(", ")}`);
const styleParts = {};
for (const k of Object.keys(STYLE_VALUES)) if (args.get(k)) { if (!STYLE_VALUES[k].includes(args.get(k))) fail(`--${k} is ${STYLE_VALUES[k].join(", ")}`); styleParts[k] = args.get(k); }

const outDir = resolve(args.get("out") || dirname(htmlPath));
ensureDir(outDir, fail);
const stem = basename(htmlPath, extname(htmlPath));
const pdfPath = join(outDir, `${stem}.pdf`);
const pngPath = join(outDir, `${stem}-preview.png`);
const reportPath = join(outDir, `${stem}-report.json`);
// Nothing the person already has is touched until this run has succeeded: the PDF and preview are made in a
// private folder and moved into place at the end. --dry-run moves nothing and writes no report file.
const dryRun = args.has("dry-run");
const workDir = mkdtempSync(join(tmpdir(), "academic-poster-render-"));
process.on("exit", () => { try { rmSync(workDir, { recursive: true, force: true }); } catch {} });
const wPdf = join(workDir, `${stem}.pdf`), wPng = join(workDir, `${stem}-preview.png`);
const px = board.mm.map((v) => Math.round((v / 25.4) * 96));
// With a bleed, the sheet is rounded up to Chromium's 0.01 in grid, so the page and the sheet are the same size and
// nothing is centred on it.
const sheetIn = bleedMm
  ? board.mm.map((v) => Math.ceil(((v + 2 * bleedMm) / 25.4) * 100 - 1e-6) / 100)
  : board.mm.map((v) => v / 25.4);

const checks = [];
const add = (id, state, detail, extra = {}) => checks.push({ id, state, detail, ...extra });
let repair = null, facts = null, layoutResult = null, wrote = false, engine = null, qr = [], sandboxed = null, browserSource = null, newHtml = null, pageText = [];

// The layout code and the checks always come from this skill's template, never from the poster file: an old
// or hand-edited copy of the script inside a poster must not decide whether that poster passes.
const SCRIPT_RE = /<script id="poster-script">[\s\S]*?<\/script>/;
const currentScript = readFileSync(TEMPLATE, "utf8").match(SCRIPT_RE)?.[0];
// The template's own stylesheet is upgraded the same way, so new styles and fixes reach older posters.
// (Poster-specific CSS belongs in a separate <style> block, which is left alone.)
const STYLE_RE = /<style id="poster-style">[\s\S]*?<\/style>/;
const currentStyle = readFileSync(TEMPLATE, "utf8").match(STYLE_RE)?.[0];
let upgraded = currentScript ? source.replace(SCRIPT_RE, () => currentScript) : source;
if (currentStyle && STYLE_RE.test(upgraded)) upgraded = upgraded.replace(STYLE_RE, () => currentStyle);
upgraded = withPolicy(upgraded);
// Anything in the file that could run or load, besides the plugin's own script, stops the render. This reads the
// text exactly as the browser will get it, after every replacement above.
const active = activeContent(upgraded);
const scriptChanged = upgraded !== source;

// The poster as the page holds it now. It is scanned again, because reading a file and writing it back can change it.
async function saved(page) {
  const html = withPolicy(await page.evaluate(() => window.poster.savedHtml())), found = activeContent(html);
  if (found.length) throw new Error(`the poster was not saved: after layout the file contains ${found.join(", ")}`);
  return html;
}
async function withPlaywright(pw) {
  let browser;
  try { browser = await launchBrowser(pw, args.get("chrome")); }
  catch (e) { const err = new Error(String(e.message).split("\n")[0]); err.launch = true; err.sandbox = !!e.sandbox; throw err; }
  try {
    sandboxed = browser.sandboxed; browserSource = browser.source || null;
    const page = await offline(await browser.newPage({ viewport: { width: px[0], height: px[1] } }));
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Load a copy beside the poster (so relative image paths still work) that carries the current script.
    const checkCopy = join(dirname(htmlPath), `.${stem}.check-${randomUUID()}.html`);
    writeFileSync(checkCopy, upgraded, { flag: "wx" });
    try { await page.goto(pathToFileURL(checkCopy).href, { waitUntil: "load" }); } finally { rmSync(checkCopy, { force: true }); }
    await page.evaluate(async (b) => {
      if (document.body.dataset.board !== b) { document.body.dataset.board = b; window.poster.applyBoard(b); window.poster.fit(); }
      await document.fonts?.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = i.onerror = r; })).then(() => i.decode?.().catch(() => {}))));
    }, boardName);
    if (errors.length) throw new Error(`the poster's script failed: ${errors[0]}`);

    const changed = { layout: false };
    // Keep the exported document metadata in step with the visible finding.
    if (await page.evaluate(() => {
      const title = document.querySelector(".poster h1")?.textContent.trim();
      if (document.title.trim() !== "Poster title" || !title) return false;
      document.title = title;
      return true;
    })) changed.layout = true;
    // A named style first, then any single part given on its own.
    if (styleName) { await page.evaluate((n) => window.poster.applyStyle(n), styleName); changed.layout = true; }
    if (Object.keys(styleParts).length) { await page.evaluate((p) => window.poster.applyStyle(p), styleParts); changed.layout = true; }
    if (palette) { await page.evaluate((p) => window.poster.setPalette(...p), palette); changed.layout = true; }
    if (args.get("preset")) {
      layoutResult = await page.evaluate(([n, o]) => window.poster.applyPreset(n, o), [args.get("preset"), { reorder: args.has("allow-reorder") }]);
      if (!layoutResult) fail(`unknown preset "${args.get("preset")}": ${Object.keys(await page.evaluate(() => window.poster.presets)).join(", ")}, best`);
      changed.layout = true;
    } else if (layoutMode === "auto" || layoutMode === "rows") {
      layoutResult = await page.evaluate((only) => window.poster.autoLayout({ only }), layoutMode === "rows" ? "rows" : null);
      changed.layout = true;
    }
    if (boardName !== boardFromHtml(source) || scriptChanged) changed.layout = true;
    // --layout keep --repair: the smallest repair of a kept layout, only when asked for. --layout keep alone
    // changes nothing in the grid, as it always has.
    if (layoutMode === "keep" && args.has("repair")) {
      repair = await page.evaluate((byLines) => window.poster.repair({ byLines }), repairLimit === "lines");
      if (repair?.applied) changed.layout = true;
    }
    facts = await page.evaluate(() => window.poster.check());
    // Text the template ships with, still on the page: a poster with it is not finished, whatever else passes.
    // A whole element that says exactly what the template said; a sentence of the work's own that happens to
    // contain the same words ("Author Name Disambiguation") is not one. A single "." inside a table cell (<td>.</td>)
    // is a standard missing-value marker in empirical tables, not filler.
    facts.placeholders = await page.evaluate((list) => {
      const norm = (t) => t.replace(/\s+/g, " ").trim();
      const blocks = [...document.querySelectorAll(".poster h1, .poster h2, .poster p, .poster li, .poster td, .poster th, .poster figcaption, .poster .stat-label, .poster .callout, .poster .node, .poster .colophon, .poster .colophon span")]
        .filter((e) => !e.querySelector("p, li, td, th, figcaption") && !(e.matches(".colophon") && e.querySelector("span"))).map((e) => ({ t: norm(e.textContent), tag: e.tagName.toLowerCase(), lead: e.matches(".lead"), byline: e.matches(".byline") })).filter((b) => b.t);
      const hit = (x) => blocks.some((b) => (x === "Author Name" ? b.byline && b.t.startsWith(x)
        : x.startsWith("one sentence with its number") ? b.lead && b.t.includes(x)
          : b.t === x || (x.endsWith(":") && b.t.startsWith(x))));
      const filler = ["TODO", "XX%", "[insert result here]", "."].filter((x) => blocks.some((b) => b.t === x && !(x === "." && (b.tag === "td" || b.tag === "th")))).concat(blocks.some((b) => /^lorem ipsum\b/i.test(b.t)) ? ["Lorem ipsum"] : []);
      return [...list.filter(hit), ...filler];
    }, PLACEHOLDERS);

    // Write the layout back, so the HTML, the PDF and the preview agree.
    if (changed.layout && !dryRun) {
      newHtml = await saved(page);
    }

    // QR codes, decoded from the rendered page when jsqr and pngjs are available.
    qr = await decodeQr(page);
    // The page's blocks of text, to compare with the PDF's text afterwards. Maths and raised or lowered characters
    // are left out: a PDF's text gives them in another order. Where one stood the block is cut (the mark ‖), so no
    // run of letters is taken across it: in the PDF the raised character stands between the two halves.
    pageText = await page.evaluate(() => [...document.querySelectorAll(".poster h1, .poster h2, .poster .lead, .poster .byline, .poster p, .poster li, .poster figcaption, .poster td, .poster th, .poster .stat-label, .poster .node")].filter((e) => e.getClientRects().length && !e.querySelector("p, li, td, th, figcaption")).map((e) => { const c = e.cloneNode(true); c.querySelectorAll("math, sup, sub, rt, rp, script, style, .num").forEach((x) => x.replaceWith(" \u2016 ")); return c.textContent.replace(/\s+/g, " ").trim().slice(0, 400); }).filter((t) => t.replace(/\u2016/g, "").trim().length >= 8)
      // A table's cells are often too short to count one by one: each row is also taken whole, cell after cell.
      .concat([...document.querySelectorAll(".poster tr")].filter((r) => r.getClientRects().length).map((r) => [...r.children].map((c) => { const k = c.cloneNode(true); k.querySelectorAll("math, sup, sub, rt, rp, script, style").forEach((x) => x.replaceWith(" \u2016 ")); return k.textContent.replace(/\s+/g, " ").trim(); }).filter(Boolean).join(" ").slice(0, 400)).filter((t) => t.replace(/\u2016/g, "").trim().length >= 8))
      .slice(0, 800));

    if (!args.has("no-pdf")) {
      if (bleedMm) await page.evaluate(([b, inch]) => {
        const p = document.querySelector(".poster"), mast = p.querySelector(".masthead");
        const paper = getComputedStyle(p).backgroundColor;
        const st = document.createElement("style");
        // The document stops a pixel short of the sheet: a fraction over would start a second page.
        st.textContent = `@page { size: ${inch[0]}in ${inch[1]}in; margin: 0; }
          html { background: ${paper} !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          html, body { width: ${Math.floor(inch[0] * 96) - 1}px !important; height: ${Math.floor(inch[1] * 96) - 1}px !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; }
          body { background: transparent !important; }
          .poster { position: absolute !important; left: ${b}px !important; top: ${b}px !important; margin: 0 !important; transform: none !important; z-index: 1; }`;
        document.head.appendChild(st);
        const page = document.getElementById("poster-page"); if (page) page.textContent = "";
        // A full-width masthead band runs out into the top, left and right bleed.
        if (mast && (document.body.dataset.masthead || "band") === "band" && mast.offsetTop === 0) {
          const strip = document.createElement("div");
          strip.style.cssText = `position: fixed; left: 0; right: 0; top: 0; height: ${mast.offsetHeight + b}px; background: ${getComputedStyle(mast).backgroundColor}; z-index: 0;`;
          document.body.prepend(strip);
        }
      }, [(bleedMm / 25.4) * 96, sheetIn]);
      // The poster is one box that cannot break across pages. Without this the print layout treats the last row,
      // which ends on the page's edge, as content that may break: a figure there was drawn at its natural height and
      // pushed its caption out of the panel, in the PDF only (the screen, the preview and every measurement of the
      // page showed the caption in place). Posters made before the template carried this rule get it here.
      await page.evaluate(() => { const st = document.createElement("style"); st.textContent = "@media print { .poster { contain: layout size !important; } }"; document.head.appendChild(st); });
      await page.pdf({ path: wPdf, width: `${sheetIn[0]}in`, height: `${sheetIn[1]}in`, printBackground: true, preferCSSPageSize: false, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
    }

    if (!args.has("no-png") || (dryRun && args.get("preview"))) {
      // The preview is a fresh load of the written file (or a temporary copy), at half scale.
      const temp = join(dirname(htmlPath), `.${stem}.preview-${randomUUID()}.html`);
      writeFileSync(temp, newHtml ?? await saved(page), { flag: "wx" });
      const previewSrc = temp;
      const small = await offline(await browser.newPage({ viewport: { width: px[0], height: px[1] }, deviceScaleFactor: 0.5 }));
      await small.goto(pathToFileURL(previewSrc).href, { waitUntil: "load" });
      await small.evaluate(async (b) => {
        if (document.body.dataset.board !== b) { document.body.dataset.board = b; window.poster.applyBoard(b); window.poster.fit(); }
        await document.fonts?.ready;
        await Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = i.onerror = r; })).then(() => i.decode?.().catch(() => {}))));
      }, boardName);
      await small.waitForTimeout(150);
      try { await small.screenshot({ path: wPng, clip: { x: 0, y: 0, width: px[0], height: px[1] } });
      } finally { rmSync(temp, { force: true }); }
    }
  } finally { await browser.close(); }
}

async function decodeQr(page) {
  const imgs = await page.locator(".qr img").all();
  if (!imgs.length) return [];
  const qrPackage = loadPackage("jsqr"), jsQR = qrPackage?.default ?? qrPackage, PNG = loadPackage("pngjs", (m) => m?.PNG)?.PNG;
  if (!jsQR || !PNG) return imgs.map((_, i) => ({ index: i, decoded: null, reason: "jsqr and pngjs not installed" }));
  const out = [];
  for (const [i, el] of imgs.entries()) {
    try {
      const png = PNG.sync.read(await el.screenshot());
      const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
      out.push({ index: i, decoded: code ? code.data : null, reason: code ? null : "not readable" });
    } catch (e) { out.push({ index: i, decoded: null, reason: e.message }); }
  }
  return out;
}

/* ---------- Run ---------- */
const pw = args.has("no-playwright") || active.length ? null : loadPlaywright();
let browserNote = null;
if (pw) {
  try { await withPlaywright(pw); engine = "playwright"; }
  catch (e) { if (!e.launch) { console.error(e.message); process.exit(2); } browserNote = e.sandbox ? e.message : `Playwright could not start Chromium: ${e.message}`; }
}

/* ---------- Checks ---------- */
const notVerified = (id, why) => add(id, "NOT_VERIFIED", why);
const noBrowser = !facts;
const why = active.length ? "not rendered: the file contains active content" : browserNote || "Playwright is needed to render and measure. If Chrome, Chromium or Edge is already installed: npm install --prefix ~/.academic-poster playwright-core. Otherwise: npm install --prefix ~/.academic-poster playwright && npx --prefix ~/.academic-poster playwright install chromium. (Modules are looked for in the plugin's folder, on NODE_PATH, in ~/.academic-poster and in Node's global module folder; not in the poster's or the working folder.)";

if (noBrowser) {
  for (const id of ["overflow", "images", "figure-size", "fonts", "math-font", "placeholders", "whitespace", "alignment", "density", "type", "figures", "colours", "resolution", "key-finding", "contrast"])
    notVerified(id, why);
} else {
  const f = facts;
  // Hard gates owned by the renderer.
  const about = (o) => (o.lines ? `, about ${Math.max(1, Math.round(o.lines))} line${Math.round(o.lines) > 1 ? "s" : ""} of its text` : "");
  const over = [...f.overflow.map((o) => `${o.panel} +${o.px}px${about(o)}`), ...(f.gridOverflowPx > 1 ? [`grid +${f.gridOverflowPx}px`] : [])];
  // With the layout kept nothing is moved to make room. The three ways out, from the least change to the most.
  const waysOut = ` The layout was kept as it was, so nothing moved to make room.${repair && !repair.applied ? ` --repair did nothing: ${repair.why}.` : ""} Ways out: (1) cut that much text from the panel named and run --layout keep again: nothing else on the page changes;${repair ? "" : " (1b) --layout keep --repair: if the panel is at most two lines over, its row takes that height from the nearest row that can spare it (at most 2% of the page height or two lines of body text) and nothing else changes;"} (2) run again without --layout: rows, columns and type are fitted again, the panels keep their order, and boundaries and type size can move a little; (3) --layout rows on a copy: your columns stay and rows and type are fitted again, which can leave the type smaller than (2).`;
  add("overflow", over.length ? "FAIL" : "PASS", over.length ? `content overflows or overlaps: ${over.join("; ")}.${layoutMode === "keep" && !args.get("preset") ? waysOut : ""}` : "no text is clipped, overflows or overlaps", over.length ? { panels: f.overflow } : {});
  // A figure squeezed to a sliver is as broken as a missing one.
  const figs = f.figures || [];
  const gone = figs.filter((x) => x.hPct < 3), tiny = figs.filter((x) => x.hPct >= 3 && x.hPct < 8);
  const faint = gone.length || tiny.length ? [] : smallLettering(htmlPath, f.images);
  add("figure-size", gone.length ? "FAIL" : tiny.length || faint.length ? "ADVICE" : "PASS",
    faint.length ? `figure lettering likely under 12 pt in print: ${faint.join(", ")} (print the figure larger, or redraw it from its numbers)` : gone.length ? `figure(s) squeezed to almost nothing: ${gone.map((x) => `${x.src} ${x.hPct}% of the page height`).join(", ")} (cut words, change preset, or drop a figure)`
      : tiny.length ? `small figure(s): ${tiny.map((x) => `${x.src} ${x.hPct}%`).join(", ")} of the page height (aim for 8% or more)`
        : figs.length ? `every figure is ${Math.min(...figs.map((x) => x.hPct)).toFixed(1)}% of the page height or more` : "no figures");
  const broken = f.images.filter((i) => !i.loaded).map((i) => i.src);
  // A figure shown at a shape that is not its own misreports the data: a hard failure, like a missing one.
  const bent = f.images.filter((i) => i.loaded && i.role === "figure" && (Math.abs((i.stretched || 1) - 1) > 0.03 || i.cropped));
  add("images", broken.length || bent.length ? "FAIL" : "PASS", broken.length ? `images not loading: ${broken.join(", ")}`
    : bent.length ? `drawn out of shape: ${bent.map((i) => `${i.src} (${i.cropped ? "cropped by object-fit: cover" : `${i.stretched > 1 ? "stretched" : "squashed"} to ${Math.round(i.stretched * 100)}% of its width`})`).join(", ")}: remove the width, height or object-fit set on it, so the picture keeps its own proportions`
      : `all ${f.images.length} images load`);
  add("fonts", f.glyphs.missing.length ? "FAIL" : "PASS",
    f.glyphs.missing.length ? `characters with no font: ${f.glyphs.missing.join(" ")} (Linux: apt install fonts-noto-cjk for CJK)`
      : `every character has a font (${f.glyphs.checked} non-ASCII characters checked)`);
  if (!f.glyphs.hasMath) {
    add("math-font", "N/A", "no <math> elements on the poster");
  } else {
    const mathOk = mathFontAvailable();
    add("math-font", mathOk === true ? "PASS" : mathOk === false ? "ADVICE" : "NOT_VERIFIED",
      mathOk === true ? "OpenType maths font present for <math> equations"
        : mathOk === false ? "MathML on a machine with no OpenType maths font: equations will print in mixed fonts (apt install fonts-stix)"
          : "MathML on Linux, and fc-list (fontconfig) could not run to check for an OpenType maths font");
  }
  const hollow = (f.panels || []).filter((p) => p.empty).map((p) => `"${p.title}"`);
  add("placeholders", (f.placeholders || []).length || hollow.length ? "FAIL" : "PASS", hollow.length && !(f.placeholders || []).length ? `a panel has a title and nothing in it: ${hollow.join(", ")}. Fill it, or remove the panel` : (f.placeholders || []).length
    ? `the template's own text is still on the poster: ${f.placeholders.slice(0, 4).map((x) => `"${x}"`).join(", ")}${f.placeholders.length > 4 ? ` and ${f.placeholders.length - 4} more` : ""}. Replace it with the work's content, or remove the element; where the content is not known yet, say so in words ("result pending"), never leave or invent a value`
    : "no template placeholder text is left");
  // Advice.
  // A bare patch inside one panel: 2.5% of the page, or over a third of its panel and 1.5% of the page.
  const bare = (f.holes || []).filter((h) => h.holePct >= 2.5 || (h.holePct >= 1.5 && h.ofPanelPct >= 35));
  // A figure that cannot fill its box leaves a blank strip on each side (or above and below): neither strip is
  // large alone, so the panel is named when the two together reach 2% of the page.
  const loose = (f.panels || []).filter((p) => p.letterboxPct >= 2);
  // The headline never reads smaller than the bare patches named after it: they are measured another way (the
  // largest bare rectangle in a panel) and can hold more than the count of unused height does.
  const listed = +bare.reduce((t, h) => t + h.holePct, 0).toFixed(2);
  add("whitespace", f.wastePct > 12 || bare.length || loose.length ? "ADVICE" : "PASS", (listed > f.wastePct ? `at least ${listed}% of the page carries nothing, in the bare patch${bare.length === 1 ? "" : "es"} named here (aim for 12% or less)` : `${f.wastePct}% of the page carries nothing (aim for 12% or less)`)
    + (loose.length ? `; blank around the figure in ${loose.map((p) => `"${p.title}" (${p.letterboxPct}% of the page)`).join(", ")}: the figure's shape does not suit its box, so make the panel narrower or taller, or set text beside the figure` : "")
    + (bare.length ? `; bare patch inside ${bare.map((h) => `"${h.title}" (${h.ofPanelPct}% of the panel, ${h.holePct}% of the page)`).join(", ")}: give that panel less room, more content, or a larger figure` : ""));
  add("alignment", f.bandSpreadPct > 1 ? "ADVICE" : "PASS", `column bottoms within a row differ by ${f.bandSpreadPct}% of the page height`);
  const small = f.bodyPt < +(24 * Math.sqrt((board.mm[0] * board.mm[1]) / (841 * 1189))).toFixed(1);
  const wall = f.wordsPerM2 > 1500 && small;
  add("density", wall ? "FAIL" : f.wordsPerM2 > 600 ? "ADVICE" : "PASS", `${f.words} words on ${f.areaM2} m² = ${f.wordsPerM2} per m² (aim for 400 to 600${wall ? `; with body type at ${f.bodyPt} pt this is a page of a paper, not a poster: cut the text to its findings` : ""})`);
  const bodyFloor = +(24 * Math.sqrt((board.mm[0] * board.mm[1]) / (841 * 1189))).toFixed(1);
  const typeBad = f.bodyPt < bodyFloor || f.minPt < f.notePt - 0.2;
  const narrow = (f.panels || []).filter((p) => p.crampedShare >= 0.3).map((p) => `"${p.title}"`);
  add("type", typeBad || narrow.length ? "ADVICE" : "PASS", (narrow.length ? `text set too narrow to read comfortably in ${narrow.join(", ")} (table cells breaking, or two or three words a line): give the panel more width or cut the text; ` : "") + `body ${f.bodyPt} pt (aim for ${bodyFloor} pt or more on this board); smallest ${f.minPt} pt${f.minPt < f.notePt - 0.2 && f.minWhere ? ` in ${f.minWhere}` : ""} (note size ${f.notePt} pt)`);
  add("figures", f.figuresFromWork < 2 ? "ADVICE" : "PASS", `${f.figuresFromWork} figure${f.figuresFromWork === 1 ? "" : "s"} from the work (two or more reads as a research poster)`);
  add("colours", f.hueFamilies > 2 ? "ADVICE" : "PASS", `${f.hueFamilies} main hue famil${f.hueFamilies === 1 ? "y" : "ies"} besides neutrals (aim for two or fewer)`);
  // A vector picture has no pixels to run short of.
  const lowRes = f.images.filter((i) => i.role === "figure" && i.loaded && !i.vector && i.ppi && i.ppi < 150);
  add("resolution", lowRes.length ? "ADVICE" : "PASS", lowRes.length ? `under 150 ppi at print size: ${lowRes.map((i) => `${i.src} ${i.ppi} ppi`).join(", ")} (a crop from a PDF can be made again sharper: figures.mjs <paper.pdf> --redo <file> --dpi 1200 --out <fig folder>)` : "every figure has 150 ppi or more at print size");
  add("key-finding", !f.keyFinding.present || f.keyFinding.words > 35 ? "ADVICE" : "PASS", f.keyFinding.present ? `key finding: ${f.keyFinding.words} words (aim for 35 or fewer)` : "no key finding in the masthead (.lead)");
  const cLow = f.contrast.lowCount, cvd = f.contrast.cvdLowCount;
  add("contrast", cLow || cvd ? "ADVICE" : "PASS", cLow || cvd ? `${cLow} text element(s) under WCAG AA; ${cvd} more only under simulated colour blindness${f.contrast.low[0] ? ` (e.g. "${f.contrast.low[0].text}" ${f.contrast.low[0].ratio}:1)` : ""}` : `all ${f.contrast.checked} text elements meet WCAG AA, also under simulated colour blindness`);
}

// Print size, read from the PDF itself.
if (!args.has("no-pdf") && existsSync(wPdf) && engine) {
  const { count, sizePt } = pdfPages(wPdf);
  const want = bleedMm ? sheetIn.map((v) => v * 72) : board.mm.map(mmToPt);
  // Chromium rounds pages to 0.01 in (0.72 pt); with bleed both the sheet and the offset are rounded.
  const tol = bleedMm ? 1.5 : board.unit === "in" ? 0.75 : mmToPt(0.2) + 0.75;
  const ok = count === 1 && sizePt && Math.abs(sizePt[0] - want[0]) <= tol && Math.abs(sizePt[1] - want[1]) <= tol;
  // The PDF must carry the text the page shows: a print layout that differs from the screen's can drop a block.
  const loss = pdfTextLoss(wPdf, pageText);
  add("print-size", ok && !loss.unreadable && !loss.lost.length ? "PASS" : "FAIL",
    `${count} page${count === 1 ? "" : "s"}, ${sizePt ? sizePt.map((v) => ptToMm(v).toFixed(1)).join(" × ") : "?"} mm; board ${board.mm.map((v) => +v.toFixed(1)).join(" × ")} mm${bleedMm ? ` + ${+bleedMm.toFixed(2)} mm bleed each side` : ""}`
    + (loss.unreadable ? `; ${loss.why}` : loss.lost.length ? `; ${loss.lost.length} block(s) of text on the page are not in the PDF (${loss.lost.slice(0, 3).map((t) => `"${t}"`).join("; ")}): ${PDF_TEXT_HELP}` : loss.ran ? "; the page's text is in the PDF" : `; the PDF's text was NOT compared with the page: ${loss.why}`),
    { textCompared: loss.ran });
} else {
  notVerified("print-size", args.has("no-pdf") ? "no PDF requested (--no-pdf)" : why);
}

// QR codes.
if (facts && qr.length) {
  const unread = qr.filter((q) => !q.decoded);
  if (unread.length && unread.every((q) => q.reason === "jsqr and pngjs not installed")) notVerified("qr", "QR codes not decoded: to decode them, npm install --prefix ~/.academic-poster jsqr pngjs");
  else add("qr", unread.length ? "FAIL" : "PASS", unread.length ? `${unread.length} QR code(s) not readable` : `QR → ${qr.map((q) => q.decoded).join(", ")}`);
}
// Evidence is not this script's job; say so, so nobody mistakes a clean render for a checked poster.
notVerified("evidence", "numbers are checked against their sources by claims.mjs (health.mjs runs everything)");

add("active-content", active.length ? "FAIL" : "PASS", active.length ? `not rendered: the file contains ${active.join(", ")}. A poster may run only the plugin's own script; remove the rest` : "no scripts, handlers, frames or forms besides the plugin's own script");

/* ---------- Put the results in place ---------- */
const safeSha = (p) => { try { return !isLink(p) && statSync(p).isFile() ? sha256File(p) : null; } catch { return null; } };
const draftReportPath = join(outDir, `${stem}-draft-report.json`);
const readReport = (p) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; } };
const previous = readReport(reportPath), previousDraft = readReport(draftReportPath);
const ours = new Set([previous, previousDraft].flatMap((r) => Object.values(r?.outputs || {})).map((o) => o?.sha256).filter(Boolean));
const backups = [], outputs = {};
function place(from, to, key) {
  if (!existsSync(from)) return;
  if (existsSync(to) && !isLink(to)) {
    if (statSync(to).isDirectory()) fail(`cannot write ${to}: a folder exists at that path`);
    if (!ours.has(safeSha(to))) {
      let bak = `${to}.bak`; for (let k = 2; existsSync(bak) || isLink(bak); k++) bak = `${to}.bak-${k}`;
      copyFileSync(to, bak); backups.push(bak);
    }
  }
  copyFileSync(from, unlinked(to));
  outputs[key] = { path: to, sha256: sha256File(to) };
}
let wPortable = null;
if (!dryRun && facts && args.has("portable")) {
  const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml" };
  const isImage = (b, mime) => mime === "image/svg+xml" ? /<svg[\s>]/i.test(b.toString("utf8", 0, 65536))
    : mime === "image/png" ? b.readUInt32BE(0) === 0x89504e47 : mime === "image/jpeg" ? b.readUInt16BE(0) === 0xffd8
    : mime === "image/gif" ? b.toString("latin1", 0, 4) === "GIF8" : b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP";
  const missing = [], outside = [];
  const html = (newHtml ?? readFileSync(htmlPath, "utf8")).replace(/(<img\b[^>]*?\bsrc=")([^"]+)(")/gi, (all, a, src, z) => {
    if (/^(data:|https?:|blob:)/i.test(src)) return all;
    const cleanSrc = src.split(/[?#]/)[0];
    const file = resolve(dirname(htmlPath), safeDecodeUri(cleanSrc)), mime = MIME[extname(file).toLowerCase()];
    if (!mime || !existsSync(file) || !statSync(file).isFile()) { missing.push(src); return all; }
    if (!isInside(dirname(htmlPath), file)) { outside.push(src); return all; }
    const bytes = readFileSync(file);
    if (bytes.length < 12 || !isImage(bytes, mime)) { missing.push(`${src} (not an image)`); return all; }
    return `${a}data:${mime};base64,${bytes.toString("base64")}${z}`;
  });
  wPortable = join(workDir, `${stem}-portable.html`);
  writeFileSync(wPortable, html);
  if (missing.length || outside.length) add("portable", "FAIL", [missing.length && `could not embed: ${missing.join(", ")}`, outside.length && `outside the poster's folder, copy into fig/ first: ${outside.join(", ")}`].filter(Boolean).join("; "));
}

const failed = checks.filter((c) => c.state === "FAIL");
const verdict = failed.length ? "NEEDS_REPAIR" : "DRAFT";
// A failed version goes to "-draft" names unless this run is itself a working draft.
const asDraft = failed.length > 0 && !args.has("draft");
const tag = asDraft ? "-draft" : "";
const writtenReportPath = asDraft ? draftReportPath : reportPath;
let draftHtml = null;
if (!dryRun && facts) {
  // Check every target path for conflicting folders BEFORE writing any file, so poster.html is never mutated mid-failure.
  const targets = [
    asDraft && newHtml !== null ? join(dirname(htmlPath), `${stem}-draft.html`) : null,
    !args.has("no-pdf") ? join(outDir, `${stem}${tag}.pdf`) : null,
    !args.has("no-png") ? join(outDir, `${stem}${tag}-preview.png`) : null,
    wPortable ? join(outDir, `${stem}${tag}-portable.html`) : null,
    writtenReportPath,
  ].filter(Boolean);
  for (const t of targets) if (existsSync(t) && !isLink(t) && statSync(t).isDirectory()) fail(`cannot write ${t}: a folder exists at that path`);

  if (!args.has("no-pdf")) place(wPdf, join(outDir, `${stem}${tag}.pdf`), "pdf");
  if (!args.has("no-png")) place(wPng, join(outDir, `${stem}${tag}-preview.png`), "preview");
  if (wPortable) place(wPortable, join(outDir, `${stem}${tag}-portable.html`), "portable");

  if (asDraft) {
    if (newHtml !== null) { const w = join(workDir, `${stem}-draft.html`); writeFileSync(w, newHtml); place(w, join(dirname(htmlPath), `${stem}-draft.html`), "html"); draftHtml = outputs.html.path; }
  } else {
    if (newHtml !== null) {
      if (repair?.applied) {
        const name = (k) => join(dirname(htmlPath), k === 1 ? `${stem}.before-repair.html` : `${stem}.before-repair-${k}.html`);
        const same = (f) => { try { return !isLink(f) && statSync(f).isFile() && readFileSync(f, "utf8") === source; } catch { return false; } };
        let k = 1; while ((existsSync(name(k)) || isLink(name(k))) && !same(name(k))) k++;
        if (!existsSync(name(k))) writeFileSync(unlinked(name(k)), source);
        repair.before = basename(name(k));
      }
      writeFileSync(unlinked(htmlPath), newHtml); wrote = true;
    }
    // The run passed: drafts left by earlier failed runs are stale. Remove the ones this plugin wrote.
    for (const o of Object.values(previousDraft?.outputs || {})) {
      const f = o?.path && resolve(dirname(draftReportPath), o.path);
      const mine = f && basename(f).startsWith(`${stem}-draft`) && !isLink(f) && (isInside(outDir, f) || isInside(dirname(htmlPath), f));
      if (mine && safeSha(f) === o.sha256) rmSync(f, { force: true });
    }
    if (previousDraft && !isLink(draftReportPath) && (!existsSync(draftReportPath) || statSync(draftReportPath).isFile())) rmSync(draftReportPath, { force: true });
  }
}
const trackedImageUrls = [...new Set((facts?.images || []).flatMap((i) => [i.src, ...(i.srcset || [])]).filter((x) => x && !/^(data|blob|https?):/i.test(x)))];
const report = {
  verdict,
  note: "render.mjs checks layout and print only; run health.mjs for the full verdict and coverage",
  engine: engine || "none",
  browserSandbox: sandboxed,
  browser: browserSource,
  board: { name: boardName, mm: board.mm.map((v) => +v.toFixed(2)), bleedMm: bleedMm || 0, sheetIn: bleedMm ? sheetIn : null },
  round,
  layout: layoutResult ? { mode: args.get("preset") ? `preset:${args.get("preset")}` : layoutMode, chosen: layoutResult.preset ?? null, ...(layoutResult.flow ? { flow: layoutResult.flow } : {}), reordered: !!layoutResult.reordered || !!(layoutResult.tried?.[0]?.reordered), keptAsItWas: !!layoutResult.keptAsItWas, fitted: !!layoutResult.fitted, tried: layoutResult.tried ?? undefined, fits: layoutResult.fits, scale: layoutResult.scale, rows: layoutResult.rows, cols: layoutResult.cols, wastePct: { before: layoutResult.before?.wastePct, after: layoutResult.after?.wastePct } } : { mode: layoutMode },
  wroteLayout: wrote,
  dryRun,
  savedAsDraft: asDraft && !dryRun && !!facts,
  skeleton: facts?.skeleton ?? null,
  style: facts?.style ?? null,
  figures: facts ? (facts.figures || []).map((x) => ({ ...x, ppi: facts.images.find((i) => i.src === x.src)?.ppi ?? null })) : null,
  source: { path: htmlPath, sha256: sha256File(htmlPath), images: trackedImageUrls.map((src) => ({ src, sha256: pictureHash(dirname(htmlPath), src) })) },
  outputs,
  backups,
  files: { html: htmlPath, pdf: outputs.pdf?.path ?? null, preview: outputs.preview?.path ?? null },
  checks,
  repair,
  pageText,
  facts,
};
if (round === 3 && failed.length) report.stop = "This was round 3. Stop patching: report the failures and suggest another preset, a larger board, or less content.";
if (!dryRun && facts) {
  const rel = (p) => (p ? relative(dirname(writtenReportPath), p).split("\\").join("/") : p);
  const onDisk = { ...report, source: { ...report.source, path: rel(report.source.path) }, outputs: Object.fromEntries(Object.entries(outputs).map(([k, o]) => [k, { ...o, path: rel(o.path) }])), backups: backups.map(rel), files: Object.fromEntries(Object.entries(report.files).map(([k, v]) => [k, rel(v)])) };
  writeFileSync(unlinked(writtenReportPath), JSON.stringify(onDisk, null, 2));
}

// A dry run may leave one thing behind: the picture asked for with --preview.
let dryPreview = null;
if (dryRun && facts && args.get("preview") && existsSync(wPng)) {
  dryPreview = resolve(args.get("preview"));
  if (!/\.png$/i.test(dryPreview)) fail("--preview takes a .png file name");
  if (existsSync(dryPreview) || isLink(dryPreview)) fail(`--preview would overwrite ${basename(dryPreview)}: choose another name`);
  ensureDir(dirname(dryPreview), fail);
  writeFileSync(dryPreview, readFileSync(wPng), { flag: "wx" });
  report.dryRunPreview = relative(process.cwd(), dryPreview);
}
if (args.has("json")) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`engine: ${report.engine} · board: ${boardName} (${report.board.mm.join(" × ")} mm)${bleedMm ? ` · bleed ${+bleedMm.toFixed(2)} mm` : ""}${round ? ` · round ${round}` : ""}`);
  if (layoutResult) console.log(`layout: ${report.layout.mode}, empty space ${layoutResult.before?.wastePct}% → ${layoutResult.after?.wastePct}%, type scale ${layoutResult.scale}${wrote ? `; written to ${basename(htmlPath)}` : args.has("dry-run") ? " (dry run, not written)" : ""}`);
  const passedOver = (report.layout?.tried || []).filter((t) => t.skipped);
  if (passedOver.length) console.log(`layout: ${passedOver.map((t) => t.preset).join(", ")} would move panels out of their order and ${passedOver.length > 1 ? "were" : "was"} not used (--allow-reorder to let best choose ${passedOver.length > 1 ? "them" : "it"})`);
  const held = (report.layout?.tried || []).filter((t) => t.passedOver);
  if (held.length) console.log(`layout: ${held.map((t) => t.preset).join(", ")} ${held.length > 1 ? "were" : "was"} not used: ${held[0].passedOver} (--preset ${held[0].preset} uses it all the same)`);
  if (dryPreview) console.log(`wrote ${report.dryRunPreview} (a picture of this dry run)`);
  for (const k of ["pdf", "preview"]) if (report.files[k]) console.log(`wrote ${report.files[k]}`);
  if (outputs.portable) console.log(`wrote ${outputs.portable.path}`);
  for (const b of backups) console.log(`kept the file that was there as ${b}`);
  if (repair) console.log(repair.applied ? `repair: ${repair.moves.map((v) => `row ${v.row} took ${v.px}px (${v.pctOfPage}% of the page height) from row ${v.from}${v.shifted?.length ? ` (row ${v.shifted.join(", ")} shifted, same height)` : ""}`).join("; ")}${repair.figureLossPct > 0.05 ? `; the tallest loss of a figure is ${repair.figureLossPct}% of its height` : ""}; type, columns and order unchanged${repair.before ? `; the file as it was: ${repair.before}` : ""}` : `repair: nothing changed (${repair.why})`);
  if (report.savedAsDraft) console.log(`a check failed: ${basename(htmlPath)} and its earlier PDF and preview were left as they were; this version is saved under "-draft" names`);
  // With no browser nothing was drawn: say that once, with what to do, instead of the same line under every check.
  if (!facts) {
    const why = checks.find((c) => c.state === "NOT_VERIFIED" && c.id === "overflow")?.detail || "no browser could be started";
    printChecks(checks.filter((c) => c.state !== "NOT_VERIFIED" || c.detail !== why));
    console.log(`NOT RENDERED: nothing was drawn, measured or exported, so ${checks.filter((c) => c.detail === why).length} checks did not run.\n  ${why}${/Playwright is needed|sandbox/i.test(why) ? "\n  Then run the same command again." : ""}`);
  } else {
  printChecks(checks);
  console.log(`${verdict === "DRAFT" ? "DRAFT: the layout and print checks passed; health.mjs gives the verdict" : verdict}${report.stop ? ` · ${report.stop}` : ""}${!dryRun && facts ? ` (report: ${writtenReportPath})` : dryRun ? (dryPreview ? " (dry run: only the preview picture was written)" : " (dry run: nothing written)") : ""}`);
  }
}
await finish(!facts ? 3 : failed.length ? 1 : 0);

