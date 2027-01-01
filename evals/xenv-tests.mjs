// Regression tests for the faults found when the benchmark first ran on a second machine (docs/audit/cross-environment.md).
// evals/run.mjs takes them in with: (await import("./xenv-tests.mjs")).register(test, helpers).
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";

export function register(test, { run, workdir, ok, eq, join, lib, HERE, readFileSync }) {
  const tracks = (r) => JSON.stringify([r.json?.layout?.rows, r.json?.layout?.cols, r.json?.layout?.scale]);

  // A named layout is judged from the panels alone. Before, it also inherited the type size an earlier run had
  // left on the page, so the same layout scored differently on a page that had been laid out once, and running
  // "best" twice could change the page (seen on the hosted runner: results-first after columns-2).
  test("layout: a named layout comes out the same wherever the page started from, and best keeps its own result", () => {
    const a = workdir(), b = workdir();
    run("render.mjs", [join(b, "poster.html"), "--preset", "results-first", "--no-pdf", "--no-png", "--json"]);
    const fresh = run("render.mjs", [join(a, "poster.html"), "--preset", "columns-2", "--no-pdf", "--no-png", "--json"]);
    const after = run("render.mjs", [join(b, "poster.html"), "--preset", "columns-2", "--no-pdf", "--no-png", "--json"]);
    ok(fresh.json?.layout && after.json?.layout, "both runs report a layout");
    eq(tracks(after), tracks(fresh), "columns-2 on a page first laid out as results-first, against columns-2 on the page as written");
    const c = workdir();
    const one = run("render.mjs", [join(c, "poster.html"), "--preset", "best", "--no-pdf", "--no-png", "--json"]);
    const two = run("render.mjs", [join(c, "poster.html"), "--preset", "best", "--no-pdf", "--no-png", "--json"]);
    const three = run("render.mjs", [join(c, "poster.html"), "--preset", "best", "--no-pdf", "--no-png", "--json"]);
    eq(two.json.layout.chosen, "kept", "best on its own output keeps the page");
    eq(tracks(two), tracks(one), "the second run's tracks and type");
    eq(tracks(three), tracks(one), "the third run's tracks and type");
    const named = (r) => JSON.stringify((r.json.layout.tried || []).filter((t) => !["kept", "current"].includes(t.preset)).map((t) => [t.preset, t.score]).sort());
    eq(named(three), named(two), "every named layout scores the same on the second and third run");
  }, ["browser"]);

  // The printed page must be the page that was measured. This poster's last row is short and holds a figure beside
  // text; printed without the rule that makes the poster one unbreakable box, the figure was drawn at its natural
  // height and its caption fell outside the panel, in the PDF only.
  test("print: a figure in a short last row keeps its caption in the PDF, and the PDF's text is compared with the page", () => {
    const d = mkdtempSync(join(tmpdir(), "ap-eval-print-")); cpSync(join(HERE, "fixtures", "print-last-row"), d, { recursive: true });
    const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png", "--json"]);
    const text = execFileSync("pdftotext", [join(d, "poster.pdf"), "-"], { encoding: "utf8" });
    ok(text.includes("Error rate by condition."), "the caption of the figure in the last row is in the PDF's text");
    const size = r.json.checks.find((c) => c.id === "print-size");
    eq(size.state, "PASS", `print-size (${size.detail})`);
    ok(/the page's text is in the PDF/.test(size.detail), `the check says the text was compared: ${size.detail}`);
    ok(Array.isArray(r.json.pageText) && r.json.pageText.some((t) => t.includes("Error rate by condition.")), "the report lists the page's blocks of text");
    // The comparison itself: a block that is on the page and not in the PDF is named; blocks that are there are not.
    const loss = lib.pdfTextLoss(join(d, "poster.pdf"), [...r.json.pageText, "A sentence that was on the screen and never reached the paper."]);
    ok(loss.ran, "pdftotext ran");
    eq(loss.lost.length, 1, `only the block that is not in the PDF is reported (${JSON.stringify(loss.lost)})`);
    // health.mjs refuses a delivered PDF that lacks a block the poster shows now.
    const h1 = run("health.mjs", [join(d, "poster.html"), "--json"]);
    eq(h1.json.checks.find((c) => c.id === "print-size").state, "PASS", "health.mjs passes the PDF that carries the page's text");
  }, ["browser", "poppler"]);

  // The comparison must not refuse a page whose text is all there. A line of many authors has a raised mark after
  // every name; in the PDF's text the marks stand between the names, so no run of letters may be taken across one.
  // (The first version of the check did, and refused every poster with a long author line.)
  test("print: an author line with a raised mark after every name is not reported as missing from the PDF", () => {
    const d = workdir(), file = join(d, "poster.html");
    const names = ["Mira Testcase", "Jon Fixture", "Lin Sample", "Ada Mockwell", "Tomas Placeholder", "Wei Example", "Noor Dummy", "Ines Specimen", "Kofi Standin", "Yuki Trial", "Petra Prototype", "Omar Scratch", "Saga Sandbox", "Rafael Stub"];
    const byline = `<p class="byline">${names.map((n, i) => `<b>${n}</b><sup>${(i % 5) + 1}${i % 3 ? "" : "," + ((i % 4) + 2)}</sup>`).join(" · ")} <span><sup>1</sup>Example Institute of Field Science · <sup>2</sup>Placeholder University</span></p>`;
    const h = readFileSync(file, "utf8"); ok(/<p class="byline"[^>]*>[\s\S]*?<\/p>/.test(h), "the fixture has an author line");
    writeFileSync(file, h.replace(/<p class="byline"[^>]*>[\s\S]*?<\/p>/, () => byline));
    const r = run("render.mjs", [file, "--no-png", "--json"]);
    const size = r.json.checks.find((c) => c.id === "print-size");
    eq(size.state, "PASS", `print-size (${size.detail})`);
    ok(r.json.pageText.some((t) => t.includes("Mira Testcase") && t.includes("\u2016")), "the author line is kept in pieces, cut where the raised marks stood");
    // White space folded: on a narrower font the line wraps inside a name ("Petra" / "Prototype").
    const text = execFileSync("pdftotext", ["-raw", join(d, "poster.pdf"), "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
    ok(names.every((n) => text.includes(n)), "every name is in the PDF's text");
  }, ["browser", "poppler"]);

  // What is printed must be the page as it is shown. A check undid the "snug" figures (picture and caption drawn
  // together, centred in their box) and did not put them back, so every PDF was exported with the captions at the
  // bottom of their boxes while the screen and the preview showed them under the pictures: up to 130 px apart on
  // one A0 poster. Found by the benchmark once it asked where in the PDF each block is printed.
  test("print: every caption is printed where the screen shows it", async () => {
    const d = mkdtempSync(join(tmpdir(), "ap-eval-snug-")); cpSync(join(HERE, "..", "benchmark", "fixtures", "AP-001-a"), d, { recursive: true });
    const file = join(d, "poster.html");
    const r = run("render.mjs", [file, "--preset", "best", "--no-png", "--json"]);
    ok(r.json?.board?.px || r.json?.facts?.board?.px, "the report gives the board in pixels");
    const px = r.json.facts.board.px;
    const pw = lib.loadPlaywright([HERE]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    let dom;
    try {
      const page = await b.newPage({ viewport: { width: px[0], height: px[1] } });
      await page.goto("file://" + file); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
      dom = await page.evaluate(() => { const P = document.querySelector(".poster").getBoundingClientRect(); return [...document.querySelectorAll(".poster figcaption")].map((c) => { const q = c.getBoundingClientRect(); return { first: c.textContent.trim().split(/\s+/)[0], x: q.left - P.left, top: q.top - P.top, bottom: q.bottom - P.top, snug: !!c.parentElement.querySelector("img[data-snug]") }; }); });
    } finally { await b.close(); }
    ok(dom.length >= 2, "the poster has captions");
    const xml = execFileSync("pdftotext", ["-bbox", join(d, "poster.pdf"), "-"], { encoding: "utf8" });
    const words = [...xml.matchAll(/<word xMin="([-\d.]+)" yMin="([-\d.]+)" xMax="([-\d.]+)" yMax="([-\d.]+)">([^<]*)<\/word>/g)].map((m) => ({ x: +m[1] / 0.75, y0: +m[2] / 0.75, y1: +m[4] / 0.75, t: m[5] }));
    for (const c of dom) {
      const at = words.filter((w) => w.t === c.first && Math.abs(w.x - c.x) < 8);
      ok(at.some((w) => (w.y0 + w.y1) / 2 > c.top - 4 && (w.y0 + w.y1) / 2 < c.bottom + 4), `the caption starting "${c.first}" is printed at the height the screen shows it (screen ${Math.round(c.top)}–${Math.round(c.bottom)} px${c.snug ? ", a snug figure" : ""}; PDF ${at.map((w) => `${Math.round(w.y0)}–${Math.round(w.y1)}`).join(", ") || "not at that column"})`);
    }
  }, ["browser", "poppler"]);

  /* ---------- second review: text the comparison refused though it is printed, and what it could not see ---------- */
  const intoFirstPanel = (file, html, head = "") => { let h = readFileSync(file, "utf8"); const k = h.indexOf('class="panel-body">'); ok(k > 0, "the fixture has a panel body"); h = h.slice(0, k + 19) + html + h.slice(k + 19); if (head) h = h.replace("</head>", head + "</head>"); writeFileSync(file, h); };
  const sizeOf = (r) => r.json.checks.find((c) => c.id === "print-size");

  test("print: right-to-left text, ß set in capitals and ruby glosses are printed and are not reported as missing", () => {
    const d = workdir(), file = join(d, "poster.html");
    intoFirstPanel(file, `<p dir="rtl" lang="he" style="font-size:.5em">זהו משפט בעברית שנכתב כדי לבדוק שהטקסט מודפס במלואו בקובץ.</p>`
      + `<p dir="rtl" lang="ar" style="font-size:.5em">هذه جملة عربية كتبت للتحقق من طباعة النص كاملا في الملف.</p>`
      + `<p style="text-transform:uppercase;font-size:.5em">Die Straße ist lang, und die Maße sind groß genug.</p>`
      + `<p lang="ja" style="font-size:.5em"><ruby>漢<rt>かん</rt></ruby><ruby>字<rt>じ</rt></ruby>は日本語の文章で広く使われる文字です。</p>`);
    const r = run("render.mjs", [file, "--no-png", "--json"]);
    const size = sizeOf(r);
    eq(size.state, "PASS", `print-size (${size.detail})`);
    ok(/the page's text is in the PDF/.test(size.detail), "the text was compared");
  }, ["browser", "poppler"]);

  test("print: a short caption that only the print style hides is reported, with what to try", () => {
    const d = workdir(), file = join(d, "poster.html");
    intoFirstPanel(file, `<p id="only-on-screen" style="font-size:.6em">Fig. 2: ROC curve</p>`, `<style>@media print { #only-on-screen { display: none } }</style>`);
    const r = run("render.mjs", [file, "--no-png", "--json"]);
    const size = sizeOf(r);
    eq(size.state, "FAIL", `print-size (${size.detail})`);
    ok(size.detail.includes("Fig. 2: ROC curve"), "the block is named");
    ok(/Try: run render\.mjs again.+print-only CSS/.test(size.detail), `the line says what to try: ${size.detail.slice(-220)}`);
  }, ["browser", "poppler"]);

  test("placeholders: whole blocks are compared, so a bold sentence with a full stop and a label inside a longer item pass, and the template's own lines do not", () => {
    const d = workdir(), file = join(d, "poster.html");
    intoFirstPanel(file, `<p style="font-size:.5em"><strong>Tide tables are wrong by a hand</strong>.</p><ul style="font-size:.5em"><li><span data-noclaim>All sites</span>.</li><li><strong>Step one.</strong> Scan every page.</li></ul><table style="font-size:.5em"><tr><td>Author Name</td><td>as printed</td></tr></table>`);
    const place = (r) => r.json.checks.find((c) => c.id === "placeholders");
    let r = run("render.mjs", [file, "--layout", "keep", "--dry-run", "--no-png", "--no-pdf", "--json"]);
    eq(place(r).state, "PASS", `the work's own mark-up (${place(r).detail})`);
    intoFirstPanel(file, `<p style="font-size:.5em"><em>Replace with the problem.</em></p>`);
    r = run("render.mjs", [file, "--layout", "keep", "--dry-run", "--no-png", "--no-pdf", "--json"]);
    eq(place(r).state, "FAIL", "the template's sentence inside <em>");
    ok(place(r).detail.includes("Replace with the problem."), `it is named: ${place(r).detail}`);
    const fresh = join(d, "fresh.html");
    run("render.mjs", ["new", fresh]);
    r = run("render.mjs", [fresh, "--layout", "keep", "--dry-run", "--no-png", "--no-pdf", "--json"]);
    ok(place(r).detail.includes("one sentence with its number, for example"), `the template's key-finding line is caught on an untouched template: ${place(r).detail.slice(0, 200)}`);
    ok(place(r).detail.includes("Author Name"), "and its author line");
  }, ["browser"]);

  test("density: a small board one line over with its layout kept is an overflow, not a wall of text", () => {
    const d = workdir(), file = join(d, "poster.html");
    const density = (r) => r.json.checks.find((c) => c.id === "density"), overflow = (r) => r.json.checks.find((c) => c.id === "overflow");
    // Enough words for the count to pass 1,500 a square metre on A2, at type that stays above the floor.
    let words = 0;
    for (const n of [0, 4, 8, 12, 16, 20, 26]) {
      const e = workdir(), f = join(e, "poster.html");
      const h0 = readFileSync(f, "utf8"), k0 = h0.lastIndexOf("</li>", h0.indexOf("<script"));
      writeFileSync(f, h0.slice(0, k0) + " The readings were taken again at every single site.".repeat(n) + h0.slice(k0));
      const r0 = run("render.mjs", [f, "--size", "A2-portrait", "--no-pdf", "--no-png", "--json"]);
      if (r0.json?.facts?.wordsPerM2 > 1500) { words = r0.json.facts.wordsPerM2; writeFileSync(file, readFileSync(f, "utf8")); break; }
    }
    ok(words > 1500, "a fitted A2 poster over 1,500 words a square metre was made");
    const h = readFileSync(file, "utf8"), k = h.lastIndexOf("</li>", h.indexOf("<script"));
    writeFileSync(file, h.slice(0, k) + " One more sentence was added here. And one more after it. And a third to be sure it spills. And a fourth. And a fifth for good measure." + h.slice(k));
    const keep = run("render.mjs", [file, "--layout", "keep", "--dry-run", "--no-png", "--no-pdf", "--json"]);
    if (overflow(keep).state === "FAIL") {
      ok(density(keep).state !== "FAIL", `render.mjs with the layout kept does not call a spilled line a wall of text (${density(keep).detail})`);
      const hl = run("health.mjs", [file, "--json"]);
      const refit = run("render.mjs", [file, "--dry-run", "--no-png", "--no-pdf", "--json"]);
      // health.mjs fits the page again in a dry run; it may name density only when that fit needs type under the floor.
      eq(hl.json.checks.find((c) => c.id === "density").state === "FAIL", density(refit).state === "FAIL", "health.mjs names density exactly when fitting the page again does");
    } else ok(true, "on this machine's fonts the added sentences still fit");
  }, ["browser"]);

  test("print: a small table that only the print style hides is reported, though each of its cells is short", () => {
    const d = workdir(), file = join(d, "poster.html");
    intoFirstPanel(file, `<table id="only-on-screen" style="font-size:.5em"><tr><th>Site</th><th>RMSE</th><th>n</th></tr><tr><td>Bay</td><td>3.2</td><td>41</td></tr><tr><td>Reef</td><td>4.8</td><td>37</td></tr></table>`, `<style>@media print { #only-on-screen { display: none } }</style>`);
    const r = run("render.mjs", [file, "--no-png", "--json"]);
    eq(sizeOf(r).state, "FAIL", `print-size (${sizeOf(r).detail})`);
    ok(/Site RMSE n|Bay 3\.2 41|Reef 4\.8 37/.test(sizeOf(r).detail), `a row of the table is named: ${sizeOf(r).detail.slice(0, 260)}`);
  }, ["browser", "poppler"]);

  // Without Poppler the PDF's text cannot be compared with the page. The poster is still exported; it is not called
  // print-ready, because print layout has differed from the screen before and this comparison is what would say so.
  test("verdict: without Poppler the poster is exported and the verdict is PDF_UNVERIFIED, not PRINT_READY", () => {
    const d = workdir(), file = join(d, "poster.html");
    const bin = mkdtempSync(join(tmpdir(), "ap-eval-nopoppler-"));
    for (const tool of ["fc-list", "fc-match"]) { try { const at = execFileSync("which", [tool], { encoding: "utf8" }).trim(); if (at) symlinkSync(at, join(bin, tool)); } catch { /* not on this machine */ } }
    const bare = { PATH: bin };
    const r = run("render.mjs", [file, "--json"], { env: bare });
    eq(r.code, 0, "render.mjs exports without Poppler");
    ok(existsSync(join(d, "poster.pdf")), "the PDF is written");
    ok(/NOT compared with the page: pdftotext, from Poppler, is not installed/.test(sizeOf(r).detail), `print-size says the text was not compared: ${sizeOf(r).detail}`);
    const h = run("health.mjs", [file, "--json"], { env: bare });
    eq(h.json.verdict, "PDF_UNVERIFIED", `the verdict without Poppler (${h.json.why})`);
    eq(h.code, 3, "exit code");
    eq(h.json.pdfTextCompared, false, "pdfTextCompared");
    eq(h.json.stages.PDF_VERIFIED, false, "the PDF_VERIFIED stage");
    ok(/Install Poppler/.test(h.json.why) && /not PRINT_READY/.test(h.json.warning || ""), "the report says what to do and that this is not print-ready");
    const full = run("health.mjs", [file, "--json"]);
    eq(full.json.verdict, "PRINT_READY", `the same files with Poppler (${full.json.why})`);
    eq(full.json.pdfTextCompared, true, "pdfTextCompared with Poppler");
  }, ["browser", "poppler"]);

  test("anonymity: a term of punctuation only is a usage error, and an apostrophe or hyphen typed another way is still found", () => {
    const d = workdir(), file = join(d, "poster.html");
    run("render.mjs", [file, "--no-png", "--json"]);
    const only = run("health.mjs", [file, "--anonymous", "\u00b7; ...; \u2014", "--json"]);
    eq(only.code, 2, "exit code for terms of punctuation only");
    ok(/no term with two or more letters or digits/.test(only.err), `the message says why: ${only.err.split("\n")[0]}`);
    intoFirstPanel(file, `<p style="font-size:.5em">With thanks to S. O\u2019Brien and Jean\u2011Luc Fixture.</p>`);
    run("render.mjs", [file, "--no-png", "--json"]);
    const found = run("health.mjs", [file, "--anonymous", "O'Brien; Jean-Luc Fixture; \u00b7", "--json"]);
    eq(found.json.anonymity.state, "FAIL", `the names are found whatever apostrophe and hyphen were typed (${found.json.anonymity.detail.slice(0, 200)})`);
    ok(/O'Brien|o'brien/i.test(found.json.anonymity.detail) && /Jean-Luc/i.test(found.json.anonymity.detail), "both are named");
    ok(/left out, because it has fewer than two letters or digits/.test(found.err), "the term that cannot be searched for is named and left out");
  }, ["browser", "poppler"]);

  /* ---------- an edit that no longer fits ---------- */
  // A fitted layout has less than a line to spare in its text panels (measured: 0.1 to 0.2 of a line), so a few added
  // words can spill. The page is not refitted behind the author's back; what must hold is that nobody can miss it:
  // the editor says so at once, printing from the editor asks first, and the scripts name the panel, how much is
  // over and the ways out, in order of how little they change.
  const LONG = " This sentence was added after the layout was fitted and it is long enough to need several more lines than the panel has room for, whatever fonts this machine has, so the panel can no longer hold its text.".repeat(4);
  // A panel of text only: one with a figure gives the figure's room to the text and still fits.
  const addToFirstItem = (file) => {
    const h = readFileSync(file, "utf8"), parts = h.split(/(?=<section class="panel")/);
    const k = parts.findIndex((x) => x.startsWith('<section class="panel"') && x.includes("</li>") && !/<figure|<img|<table/.test(x.slice(0, x.indexOf("</section>"))));
    ok(k > 0, "the fixture has a panel of text only with a list in it");
    const j = parts[k].indexOf("</li>"); parts[k] = parts[k].slice(0, j) + LONG + parts[k].slice(j);
    writeFileSync(file, parts.join(""));
  };
  const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");

  test("edit: the editor says at once when an edit no longer fits, asks before printing it, and leaves no mark in the saved file", async () => {
    const d = workdir();
    run("render.mjs", [join(d, "poster.html"), "--preset", "best", "--no-pdf", "--no-png", "--json"]);
    const pw = lib.loadPlaywright([HERE]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    try {
      const page = await b.newPage({ viewport: { width: 1400, height: 900 } });
      const dialogs = []; page.on("dialog", (dlg) => { dialogs.push({ type: dlg.type(), text: dlg.message() }); dlg.dismiss(); });
      await page.goto("file://" + join(d, "poster.html") + "#tools"); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500);
      const msg = () => page.evaluate(() => document.querySelector(".ap-msg")?.textContent || "");
      const boxes = () => page.evaluate(() => ({ all: document.querySelectorAll(".ap-over").length, inPoster: document.querySelectorAll(".poster .ap-over").length }));
      ok(!/Does not fit/.test(await msg()), `a fitted poster opens with no warning: "${await msg()}"`);
      eq((await boxes()).all, 0, "outlines on a fitted poster");
      const before = await page.evaluate(() => window.poster.savedHtml());
      await page.click('.ap-tools [data-act="edit"]');
      const item = page.locator(".panel:not(:has(.fig)):not(:has(img)):not(:has(table)) .panel-body li").first();
      const original = await item.textContent();
      await item.click(); await page.keyboard.press("End"); await page.keyboard.insertText(LONG);
      await page.waitForTimeout(700);
      const said = await msg();
      ok(/Does not fit: ".+" is \d+px too tall \(about \d+ lines?\)/.test(said), `the toolbar names the panel and how much is over, without a click: "${said}"`);
      const bx = await boxes();
      ok(bx.all >= 1 && bx.inPoster === 0, `the panel is outlined, outside the poster's own markup (${JSON.stringify(bx)})`);
      const saved = await page.evaluate(() => window.poster.savedHtml());
      ok(!/ap-over/.test(saved.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "")) && !/<[^>]+\scontenteditable/.test(saved.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "")), "the saved file carries no outline and no editing attribute");
      await page.click('.ap-tools [data-act="print"]'); await page.waitForTimeout(200);
      ok(dialogs.length === 1 && dialogs[0].type === "confirm" && /does not fit/i.test(dialogs[0].text), `printing a poster that does not fit asks first: ${JSON.stringify(dialogs)}`);
      await item.evaluate((el, t) => { el.textContent = t; el.dispatchEvent(new InputEvent("input", { bubbles: true })); }, original);
      await page.waitForTimeout(700);
      eq(await msg(), "Everything fits again.", "the message after the added text is taken out");
      eq((await boxes()).all, 0, "outlines after the text is taken out");
      await page.click('.ap-tools [data-act="edit"]');
      // (The test put the item's text back as plain text, so its inner elements are not compared: the words are.)
      const words = (h) => h.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, "");
      const after = await page.evaluate(() => window.poster.savedHtml());
      const wa = words(after), wb = words(before); let at = 0; while (at < wa.length && wa[at] === wb[at]) at++;
      ok(wa === wb, `the saved file has the same words after the text was added and taken out again (first difference: "${wb.slice(Math.max(0, at - 40), at + 60)}" became "${wa.slice(Math.max(0, at - 40), at + 60)}")`);
      ok(!/ap-over|contenteditable/.test(after.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "")), "and still no outline or editing attribute");
    } finally { await b.close(); }
  }, ["browser"]);

  test("edit: with the layout kept an edit that spills is refused with the panel, the amount and the ways out; laying out again fits it", () => {
    const d = workdir(), file = join(d, "poster.html");
    run("render.mjs", [file, "--preset", "best", "--json"]);
    const order = (f) => [...readFileSync(f, "utf8").matchAll(/<h2>(?:<span class="num">[^<]*<\/span>)?([^<]+)/g)].map((m) => m[1].trim()).join(">");
    const order0 = order(file);
    addToFirstItem(file);
    const edited = sha(file);
    const keep = run("render.mjs", [file, "--layout", "keep", "--json"]);
    eq(keep.code, 1, "exit code with the layout kept");
    const o = keep.json.checks.find((c) => c.id === "overflow");
    eq(o.state, "FAIL", "overflow");
    ok(/\+\d+px, about \d+ lines? of its text/.test(o.detail), `the panel, the pixels and the lines over are named: ${o.detail.slice(0, 160)}`);
    ok(/Ways out: \(1\) cut .+\(2\) run again without --layout.+\(3\) --layout rows/.test(o.detail), `the ways out come from the least change to the most: ${o.detail.slice(-330)}`);
    ok(Array.isArray(o.panels) && o.panels[0].px > 1 && o.panels[0].lines >= 1, "the report carries the same numbers as data");
    eq(sha(file), edited, "a refused render leaves the poster as the author saved it");
    const h = run("health.mjs", [file, "--json"]);
    eq(h.json.verdict, "NEEDS_REPAIR", "health.mjs on the edited poster");
    ok(/Do not print: ".+" is \d+px too tall \(about \d+ lines? of its text\)\. Ways out: \(1\).+\(2\) render\.mjs with no --layout.+\(3\) render\.mjs --layout rows/.test(h.json.why), `health.mjs names the panel and the same ways out: ${h.json.why}`);
    const again = run("render.mjs", [file, "--json"]);
    eq(again.json.checks.find((c) => c.id === "overflow").state, "PASS", "overflow after laying out again (no --layout)");
    eq(order(file), order0, "the panels keep their order when the page is laid out again");
    ok(readFileSync(file, "utf8").includes(LONG.trim().slice(0, 40)), "the added text is still there");
  }, ["browser", "poppler"]);

  test("packages: Node's own global module folder beside process.execPath is searched after ~/.academic-poster, without NODE_PATH", () => {
    ok(Array.isArray(lib.GLOBAL_MODULES) && lib.GLOBAL_MODULES.length >= 1, "GLOBAL_MODULES resolves from process.execPath");
    const folders = lib.moduleFolders();
    for (const g of lib.GLOBAL_MODULES) ok(folders.includes(g), `moduleFolders() includes ${g}`);
    if (lib.MODULE_HOME) ok(folders.indexOf(join(lib.MODULE_HOME, "node_modules")) < folders.indexOf(lib.GLOBAL_MODULES[0]), "~/.academic-poster comes before Node's global module folder");
    if (lib.GLOBAL_MODULES.some((g) => existsSync(join(g, "playwright")) || existsSync(join(g, "playwright-core")))) {
      const d = workdir();
      const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--dry-run", "--no-pdf", "--no-png", "--json"], { cwd: d, env: { NODE_PATH: "" } });
      eq(r.code, 0, "render.mjs succeeds with NODE_PATH empty when global Playwright is installed");
      eq(r.json?.engine, "playwright", "engine with global Playwright and no NODE_PATH");
    }
  });

  test("paths: drafts.mjs and variants.mjs handle folder names containing '#' and '?' without losing figures or crashing", () => {
    const base = mkdtempSync(join(tmpdir(), "ap-eval-hash-"));
    try {
      // Windows does not allow "?" in a file name, so there the folder has the "#" and a "%" only.
      const dir = join(base, process.platform === "win32" ? "Paper #12 (What Next 100%)" : "Paper #12 (What Next?)");
      cpSync(join(HERE, "fixtures", "bio"), dir, { recursive: true });
      cpSync(join(dir, "poster.html"), join(dir, "second.html"));
      const dr = run("drafts.mjs", [join(dir, "poster.html"), join(dir, "second.html"), "--layout", "keep", "--out", join(dir, "drafts", "index.html"), "--json"]);
      eq(dr.code, 0, `drafts.mjs in '#' folder (${dr.err.slice(0, 200)})`);
      ok(existsSync(join(dir, "drafts", "index.png")), "drafts gallery PNG written in '#' folder");
      const vr = run("variants.mjs", [join(dir, "poster.html"), "--count", "2", "--keep-grid", "--out", join(base, "out #looks"), "--json"]);
      eq(vr.code, 0, `variants.mjs from '#' folder to sibling '#' folder (${vr.err.slice(0, 200)})`);
      eq(vr.json?.looks?.length, 2, `both looks kept their figures (${JSON.stringify(vr.json?.dropped)})`);
      ok(existsSync(join(base, "out #looks", "index.png")), "variants gallery PNG written in '#' folder");
    } finally { execFileSync("rm", ["-rf", base]); }
  }, ["browser"]);
}
