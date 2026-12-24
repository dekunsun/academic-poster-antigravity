// Regression tests for the faults found when the benchmark first ran on a second machine (docs/audit/cross-environment.md).
// evals/run.mjs takes them in with: (await import("./xenv-tests.mjs")).register(test, helpers).
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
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
    const text = execFileSync("pdftotext", ["-raw", join(d, "poster.pdf"), "-"], { encoding: "utf8" });
    ok(names.every((n) => text.includes(n)), "every name is in the PDF's text");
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
}
