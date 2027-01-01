#!/usr/bin/env node
// Regression tests for four findings of the independent review (docs/audit/independent-review.md: C4, C5, C6, C7)
// and for three of the second one (docs/audit/independent-review-2.md: A1, A2, A5; their names start "review 2").
//
//   node evals/review-tests.mjs [--only <text>] [--verbose]      run these tests alone
//
// evals/run.mjs can take them in with: (await import("./review-tests.mjs")).register(test, helpers), where helpers
// is { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync }. Every PDF is made here from an
// HTML page with invented numbers and drawn shapes. They need a browser (Playwright) and Poppler.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const para = (n) => `<p>${"This paragraph of running text describes how the invented sensors were placed and read during the invented trial. ".repeat(n)}</p>`;

export function register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync }) {
  async function makePdf(dir, name, html) {
    const pw = lib.loadPlaywright([ROOT, HERE]);
    const src = join(dir, `${name}.html`), out = join(dir, `${name}.pdf`);
    writeFileSync(src, `<!doctype html><html><head><meta charset="utf-8"></head>${html}</html>`);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" }); const p = await b.newPage();
    await p.goto("file://" + src); await p.pdf({ path: out, format: "A4" }); await b.close();
    return out;
  }
  const needs = ["browser", "poppler"];

  /* ---------- C4: tables ---------- */
  // The reviewer's page: a four-column table, a table with a header of two rows and a wrapped cell, a ragged block
  // under the caption "Table 3", and a three-column table. Table 2's rows lie between the captions of Table 2 and 3.
  const FOUR_TABLES = `<body style="font:11pt serif;width:160mm">
<h2>3 Results</h2><p>We compare three methods on two sets. Running text before the table with a number 42.</p>
<p>Table 1: Accuracy on the invented sets.</p>
<table style="border-collapse:collapse" cellpadding=6><tr><th>Method</th><th>Set A</th><th>Set B</th><th>Mean</th></tr>
<tr><td>Baseline</td><td>71.2</td><td>64.0</td><td>67.6</td></tr><tr><td>Ours</td><td>83.5</td><td>79.1</td><td>81.3</td></tr><tr><td>Ours + aug</td><td>84.0</td><td></td><td>84.0</td></tr></table>
<p>Text between. Some more text that runs for a while and says nothing of note about the tables around it.</p>
<p>Table 2: Wrapped cells and a header of two rows.</p>
<table style="border-collapse:collapse;width:150mm" cellpadding=6><tr><th rowspan=2>Model</th><th colspan=2>Dry samples</th><th colspan=2>Wet samples</th></tr><tr><th>Err</th><th>N</th><th>Err</th><th>N</th></tr>
<tr><td style="width:40mm">A long model name that wraps over two lines in its cell</td><td>9.8</td><td>120</td><td>22.5</td><td>80</td></tr>
<tr><td>Short</td><td>10.1</td><td>120</td><td>19.0 ± 0.4</td><td>80</td></tr></table>
<p>Table 3: Ragged.</p>
<pre>alpha 1 2 3
beta  4   6
gamma 7 8
delta-long name 9 10 11 12</pre>
<p>Table 4: Negative and percent.</p>
<table cellpadding=6><tr><th>Group</th><th>Change (%)</th><th>p</th></tr><tr><td>Control</td><td>−3.2</td><td>0.41</td></tr><tr><td>Treated</td><td>12.5</td><td>&lt;0.001</td></tr></table>
</body>`;

  test("review C4: rows that two captions could both claim are written under neither; both are listed with the reason", async () => {
    const d = workdir(), out = join(d, "tables");
    const pdf = await makePdf(d, "four-tables", FOUR_TABLES);
    const r = run("tables.mjs", [pdf, "--out", out, "--json"]);
    ok(r.json, `tables.mjs printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    for (const n of [2, 3]) {
      ok(!r.json.tables.some((t) => t.number === n), `Table ${n} must not be written: its rows cannot be told from its neighbour's`);
      ok(!existsSync(join(out, `table-${n}.md`)), `no table-${n}.md`);
      const no = r.json.not_extracted.find((x) => x.number === n);
      ok(no, `Table ${n} is listed under not_extracted`);
      ok(new RegExp(`Table ${n === 2 ? 3 : 2}\\b`).test(no.reason) && /neither/.test(no.reason), `the reason names the other caption: ${no.reason}`);
    }
    // No file anywhere holds Table 2's values under another caption.
    for (const t of r.json.tables) ok(!/22\.5|Dry samples/.test(JSON.stringify(t.rows)), `Table 2's cells were written under "${t.caption}"`);
    // The two tables that stand alone are still read.
    const t4 = r.json.tables.find((t) => t.number === 4);
    ok(t4, `Table 4 not written: ${JSON.stringify(r.json.not_extracted)}`);
    eq(JSON.stringify(t4.rows.at(-1)), JSON.stringify(["Treated", "12.5", "<0.001"]), "Table 4, last row");
    const text = run("tables.mjs", [pdf, "--out", join(d, "tables-text")]).out;
    ok(/✗ Table 2 .*not extracted/.test(text) && /✗ Table 3 .*not extracted/.test(text), `both are printed with ✗: ${text.slice(0, 400)}`);
  }, needs);

  test("review C4: a table written with a warning is marked unchecked in tables.json, in its file and on screen; a clean one is not", async () => {
    const d = workdir(), out = join(d, "tables");
    const CSS = `<style>body { font: 10pt/1.3 "DejaVu Serif", Georgia, serif; margin: 0; } section { padding: 1in; } p { margin: 0 0 8pt; text-align: justify; } .cap { margin: 10pt 0 5pt; text-align: left; }
      table { border-collapse: collapse; margin: 0 auto 12pt; font-size: 9pt; } table.ruled { border-top: 1pt solid #000; border-bottom: 1pt solid #000; } table.ruled tr:first-child { border-bottom: 0.75pt solid #000; }
      td, th { padding: 2pt 9pt; text-align: right; font-weight: normal; } td:first-child, th:first-child { text-align: left; }</style>`;
    const rows = (list) => list.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join("")}</tr>`).join("");
    const pdf = await makePdf(d, "marked", `<body>${CSS}<section>${para(3)}<p class="cap">Table 1: Reading error by sensor type on the invented test set.</p>
      <table class="ruled">${rows([["Sensor", "Error (%)", "Runs"], ["Thermal", "4.2", "12"], ["Optical", "3.7", "12"], ["Acoustic", "11.9", "8"]])}</table>${para(3)}
      <p class="cap">Table 2: Yield by plot in the invented season.</p>
      <table>${rows([["Plot", "Yield (kg)", "Moisture", "Samples"], ["Upper field", "412", "0.18", "30"], ["Lower field", "388", "0.22", "30"], ["Terrace", "97", "0.15", "12"]])}</table><div style="height:24pt"></div>${para(3)}</section></body>`);
    const r = run("tables.mjs", [pdf, "--out", out, "--json"]);
    ok(r.json, `tables.mjs printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    const [clean, warned] = [1, 2].map((n) => r.json.tables.find((t) => t.number === n));
    ok(clean && warned, `both tables written: ${JSON.stringify(r.json.not_extracted)}`);
    eq(clean.warnings.length, 0, "the ruled table has no warning"); ok(warned.warnings.length > 0, "the unruled table has a warning");
    eq(warned.checked, false, "\"checked\": false on the warned table");
    ok(typeof warned.doubt === "string" && warned.doubt.includes(warned.warnings[0]), `"doubt" gives the reason: ${warned.doubt}`);
    ok(!("checked" in clean) && !("doubt" in clean), "a table without a warning carries neither field");
    const md = readFileSync(join(out, "table-2.md"), "utf8"), lines = md.split("\n");
    eq(lines[0], `<!-- UNCHECKED: compare every row with page ${warned.page} before citing -->`, "first line of the warned table's file");
    ok(md.includes("| Upper field | 412 | 0.18 | 30 |"), "the pipe table is still there");
    const at = lines.findIndex((l) => l.startsWith("|"));
    ok(at > 0 && /^\|( --- \|)+$/.test(lines[at + 1]) && lines.slice(at).filter(Boolean).every((l) => l.startsWith("|") && l.endsWith("|")), "and still parses as a pipe table");
    eq(lib.sha256File(join(out, "table-2.md")), warned.sha256, "the recorded SHA-256 is of the file as written, mark included");
    ok(!readFileSync(join(out, "table-1.md"), "utf8").includes("UNCHECKED"), "the clean table's file has no mark");
    const text = run("tables.mjs", [pdf, "--out", join(d, "tables-text")]).out;
    ok(/^✓ table-1\.md/m.test(text) && /^\? table-2\.md/m.test(text), `✓ for the clean table, ? for the warned one: ${text.slice(0, 300)}`);
    ok(/1 of them unchecked/.test(text), "the last line counts the unchecked tables");
  }, needs);

  /* ---------- Second review, A1: tables ---------- */
  // The second reviewer's pages (docs/audit/independent-review-2.md, A1), made again here with invented numbers:
  // a caption that stands far from its table, or with notes between, and a second caption just under that table.
  const A1_CSS = `<style>@page { margin: 0; } body { margin: 72pt; font: 10pt/1.3 "Liberation Serif", "Times New Roman", serif; }
    table { border-collapse: collapse; margin: 0 auto; } td, th { padding: 2pt 12pt; text-align: right; font-weight: normal; } td:first-child, th:first-child { text-align: left; }
    table.r { border-top: 1pt solid #000; border-bottom: 1pt solid #000; } table.r thead tr { border-bottom: .6pt solid #000; }
    p { margin: 0 0 8pt; } .cap { margin: 10pt 0 4pt; } .note { margin: 0 0 0 60pt; font-style: italic; }</style>`;
  const ruledTable = (head, rows) => `<table class="r"><thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const T_ACC = [["Model", "Top-1", "Top-5", "Params"], [["Baseline", "71.9", "90.1", "25"], ["Wide", "74.2", "91.8", "68"], ["Ours", "78.6", "94.0", "31"]]];
  const T_ERR = [["Condition", "Spring", "Summer", "Autumn"], [["Dry", "9.8", "8.1", "10.4"], ["Wet", "22.5", "19.7", "24.3"], ["Frozen", "31.0", "28.8", "33.6"]]];
  const T_COST = [["Run", "Hours", "Nodes"], [["Small", "4.5", "2"], ["Medium", "12.0", "4"], ["Large", "40.5", "16"]]];
  const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 90" style="display:block;margin:6pt auto;width:300pt;height:90pt"><rect width="300" height="90" fill="#ddd"/></svg>`;
  const CAP1 = `<p class="cap">Table 1: Accuracy of each invented model on the held-out set.</p>`;
  const a1Page = (middle) => `<body>${A1_CSS}${para(3)}${CAP1}${ruledTable(...T_ACC)}${para(3)}${middle}${para(3)}</body>`;
  const same = (a, b, what) => eq(JSON.stringify(a), JSON.stringify(b), what);
  const tablesOf = (r, n) => r.json.tables.find((t) => t.number === n);
  const refusedOf = (r, n) => r.json.not_extracted.find((x) => x.number === n && !x.repeat);
  const addsUp = (r, what) => { for (const c of r.json.captions) eq(c.written + c.not_extracted, c.seen, `${what}: page ${c.page}, tables written plus not extracted against caption lines seen`); };
  const extractTables = (pdf, out) => { const r = run("tables.mjs", [pdf, "--out", out, "--json"]); ok(r.json, `tables.mjs printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r; };

  test("review 2 A1: a caption that finds no table still claims the rows up to the next caption: they are written under neither, and both captions are listed", async () => {
    const pages = {
      // Three short notes stand between the caption of Table 2 and its table; "Table 3" follows 6 pt under the table.
      "notes between": `<p class="cap">Table 2: Error by condition and season.</p><p class="note">Bold marks the best value in a column.</p><p class="note" style="margin-left:90pt">Dry and wet refer to the state of the sample at collection.</p>
        <p class="note" style="margin-left:40pt">Seasons follow the calendar of the northern station.</p><p>&nbsp;</p>${ruledTable(...T_ERR)}<p class="cap" style="margin-top:6pt">Table 3: Cost of each run in hours.</p>${PICTURE}`,
      // No notes: the caption of Table 2 stands 40 pt over its table.
      "40 pt of empty page": `<p class="cap" style="margin-bottom:40pt">Table 2: Error by condition and season.</p>${ruledTable(...T_ERR)}<p class="cap" style="margin-top:6pt">Table 3: Cost of each run in hours.</p>${PICTURE}`,
    };
    for (const [what, middle] of Object.entries(pages)) {
      const d = workdir(), out = join(d, "tables");
      const pdf = await makePdf(d, "a1", a1Page(middle));
      const r = extractTables(pdf, out);
      eq(r.code, 0, `${what}: exit code`);
      // The fault: Table 2's rows in table-3.md, with a tick and no mark.
      for (const t of r.json.tables) ok(!/22\.5|Condition/.test(JSON.stringify(t.rows)), `${what}: Table 2's cells were written under "${t.caption}"`);
      for (const n of [2, 3]) {
        ok(!tablesOf(r, n) && !existsSync(join(out, `table-${n}.md`)), `${what}: no table-${n}.md`);
        const no = refusedOf(r, n);
        ok(no, `${what}: Table ${n} is listed under not_extracted`);
        ok(new RegExp(`Table ${n === 2 ? 3 : 2}\\b`).test(no.reason) && /neither/.test(no.reason), `${what}: the reason for Table ${n} names the other caption and says neither was written: ${no.reason}`);
      }
      same(tablesOf(r, 1)?.rows, [T_ACC[0], ...T_ACC[1]], `${what}: Table 1, which stands alone, is still read`);
      ok(!("checked" in tablesOf(r, 1)), `${what}: and carries no mark`);
      eq(JSON.stringify(r.json.captions), JSON.stringify([{ page: 1, seen: 3, written: 1, not_extracted: 2 }]), `${what}: the count of caption lines`);
      const text = run("tables.mjs", [pdf, "--out", join(d, "tables-text")]).out;
      ok(/^✗ Table 2 .*not extracted/m.test(text) && /^✗ Table 3 .*not extracted/m.test(text), `${what}: one line for each caption that got nothing: ${text.slice(0, 500)}`);
      ok(/3 caption lines seen, 1 table written/.test(text) && /2 not extracted/.test(text), `${what}: the last line counts them: ${text.slice(-400)}`);
    }
  }, needs);

  test("review 2 A1: a table 40 pt under its caption is found across the empty page; with another caption next to the same rows it is written UNCHECKED, alone it is clean", async () => {
    // The reviewer's third page: both tables stand 40 and 44 pt under their captions, "Table 3" 6 pt under Table 2's rows.
    const d = workdir(), out = join(d, "tables");
    const r = extractTables(await makePdf(d, "a1", a1Page(`<p class="cap" style="margin-bottom:40pt">Table 2: Error by condition and season.</p>${ruledTable(...T_ERR)}
      <p class="cap" style="margin-top:6pt;margin-bottom:44pt">Table 3: Cost of each run in hours.</p>${ruledTable(...T_COST)}`)), out);
    const [t1, t2, t3] = [1, 2, 3].map((n) => tablesOf(r, n));
    ok(t1 && t2 && t3, `all three are written: ${JSON.stringify(r.json.not_extracted)}`);
    same(t2.rows, [T_ERR[0], ...T_ERR[1]], "Table 2 holds its own rows"); same(t3.rows, [T_COST[0], ...T_COST[1]], "Table 3 holds its own rows, not Table 2's");
    for (const t of [t2, t3]) {
      eq(t.checked, false, `Table ${t.number}: "checked": false`);
      ok(/check that/.test(t.doubt || ""), `Table ${t.number}: the doubt says what to check: ${t.doubt}`);
      ok(readFileSync(join(out, t.file), "utf8").startsWith("<!-- UNCHECKED:"), `Table ${t.number}: the file starts with the UNCHECKED line`);
    }
    ok(/caption of Table 3 stands next to the same rows/.test(t2.doubt), `Table 2 names the caption that stands nearer to its rows: ${t2.doubt}`);
    ok(/farther one was taken/.test(t3.doubt), `Table 3 says that the nearer table was passed over: ${t3.doubt}`);
    ok(!("checked" in t1), "Table 1 carries no mark");
    addsUp(r, "three tables");
    // Alone on its page, 40 pt under its caption, with running text after it: nothing else could own the rows.
    const d2 = workdir(), r2 = extractTables(await makePdf(d2, "a1", a1Page(`<p class="cap" style="margin-bottom:40pt">Table 2: Error by condition and season.</p>${ruledTable(...T_ERR)}`)), join(d2, "tables"));
    same(tablesOf(r2, 2)?.rows, [T_ERR[0], ...T_ERR[1]], "a table alone, 40 pt under its caption");
    ok(!("checked" in tablesOf(r2, 2)) && tablesOf(r2, 2).warnings.length === 0, `and it is clean: ${JSON.stringify(tablesOf(r2, 2).warnings)}`);
    // 90 pt is past the limit of six lines: not found, and said.
    const d3 = workdir(), r3 = extractTables(await makePdf(d3, "a1", a1Page(`<p class="cap" style="margin-bottom:90pt">Table 2: Error by condition and season.</p>${ruledTable(...T_ERR)}`)), join(d3, "tables"));
    ok(!tablesOf(r3, 2) && refusedOf(r3, 2), `a table 90 pt under its caption is not taken, and Table 2 is listed: ${JSON.stringify(r3.json.not_extracted)}`);
    addsUp(r3, "90 pt");
  }, needs);

  test("review 2 A1: two tables that follow one another: the first keeps its rows when the paper's other tables say where tables stand, and loses them when nothing does", async () => {
    // "Table 4" is a picture, 44 pt under the rows of the table before it. With two more tables under their
    // captions on the page, the rows are the earlier table's. With no other table, positions cannot tell.
    const tail = `<p class="cap">Table 3: Cost of each run in hours.</p>${ruledTable(...T_COST)}<p class="cap" style="margin-top:44pt">Table 4: The same runs, drawn.</p>${PICTURE}`;
    const d = workdir(), r = extractTables(await makePdf(d, "a1", a1Page(`<p class="cap">Table 2: Error by condition and season.</p>${ruledTable(...T_ERR)}${para(2)}${tail}`)), join(d, "tables"));
    same(tablesOf(r, 3)?.rows, [T_COST[0], ...T_COST[1]], "Table 3 keeps its rows");
    ok(!("checked" in tablesOf(r, 3)), `and no mark: ${tablesOf(r, 3).doubt}`);
    ok(!tablesOf(r, 4) && refusedOf(r, 4), "Table 4 is listed as not extracted");
    addsUp(r, "four captions");
    const d2 = workdir(), out2 = join(d2, "tables"), r2 = extractTables(await makePdf(d2, "a1", `<body>${A1_CSS}${para(3)}${tail}${para(3)}</body>`), out2);
    for (const n of [3, 4]) ok(!tablesOf(r2, n) && !existsSync(join(out2, `table-${n}.md`)) && refusedOf(r2, n), `with no other table on which to go, Table ${n} is not written: ${JSON.stringify(r2.json.tables.map((t) => t.number))}`);
    ok(/Table 4\b/.test(refusedOf(r2, 3).reason) && /neither/.test(refusedOf(r2, 3).reason) && /Table 3\b/.test(refusedOf(r2, 4).reason), `each names the other: ${refusedOf(r2, 3).reason} / ${refusedOf(r2, 4).reason}`);
    addsUp(r2, "two captions");
  }, needs);

  /* ---------- C5, C6: figures ---------- */
  // A drawn chart with no lettering: bars of several lengths, so that a cut through it meets ink in several places.
  const chart = (wMm, colour) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120" style="width:${wMm}mm;display:block">
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="4" y="${6 + i * 22}" width="${150 + i * 34}" height="14" fill="${colour}"/>`).join("")}</svg>`;
  const figurePage = (colour) => `<body style="font:11pt serif;width:160mm"><h2>1 Intro</h2>${para(2)}
    ${chart(120, colour)}<p>Figure 1: Score by method on the invented set, drawn as bars.</p>${para(2)}</body>`;
  const figuresJson = (dir) => JSON.parse(readFileSync(join(dir, "figures.json"), "utf8"));

  test("review C5: --redo takes only the PDF the crop was cut from, by SHA-256; an old record is checked against the inputs", async () => {
    const d = workdir(), out = join(d, "figs");
    const a = await makePdf(d, "paper-a", figurePage("#1f3a5f")), b = await makePdf(d, "paper-b", figurePage("#8a1c1c"));
    eq(run("figures.mjs", [a, "--out", out, "--json"]).code, 0, "first extraction");
    const first = figuresJson(out), rec = first.figures.find((f) => f.origin?.number === 1);
    ok(rec, "Figure 1 was cropped");
    eq(rec.origin.pdf_sha256, lib.sha256File(a), "origin.pdf_sha256 is the source PDF's hash");
    const before = readFileSync(join(out, "figures.json"), "utf8"), pngBefore = lib.sha256File(join(out, rec.file));
    const wrong = run("figures.mjs", [b, "--redo", "1", "--dpi", "300", "--out", out]);
    eq(wrong.code, 2, "another PDF is refused");
    ok(/not the PDF that/.test(wrong.err) && /paper-a\.pdf/.test(wrong.err), `the message names the right source: ${wrong.err.slice(0, 300)}`);
    eq(readFileSync(join(out, "figures.json"), "utf8"), before, "figures.json is untouched"); eq(lib.sha256File(join(out, rec.file)), pngBefore, "and so is the picture");
    const right = run("figures.mjs", [a, "--redo", "1", "--dpi", "300", "--out", out]);
    eq(right.code, 0, `the same PDF is taken: ${right.err.slice(0, 200)}`);
    const again = figuresJson(out).figures.find((f) => f.file === rec.file);
    eq(again.origin.dpi, 300, "made again at the new resolution"); eq(again.origin.pdf_sha256, rec.origin.pdf_sha256, "the hash stays in the record");
    eq(JSON.stringify(again.origin.bbox_pt), JSON.stringify(rec.origin.bbox_pt), "same box"); eq(again.origin.caption, rec.origin.caption, "same caption");
    // A record made before the hash was kept: the list of inputs decides.
    const strip = (alsoInputs) => { const m = figuresJson(out); for (const f of m.figures) delete f.origin.pdf_sha256; if (alsoInputs) for (const i of m.inputs) i.sha256 = null; writeFileSync(join(out, "figures.json"), JSON.stringify(m, null, 2)); };
    strip(false);
    // The other PDF under the first one's name, in another folder: the name matches, the content does not.
    const swapDir = join(d, "swap"); mkdirSync(swapDir); cpSync(b, join(swapDir, "paper-a.pdf"));
    eq(run("figures.mjs", [join(swapDir, "paper-a.pdf"), "--redo", "1", "--dpi", "200", "--out", out]).code, 2, "an old record: another PDF of the same name is refused by the inputs' hash");
    eq(run("figures.mjs", [a, "--redo", "1", "--dpi", "200", "--out", out]).code, 0, "an old record: the same PDF is taken");
    // No hash anywhere: it goes on, and says that the source could not be confirmed (the next test looks closer).
    strip(true);
    const blind = run("figures.mjs", [a, "--redo", "1", "--dpi", "150", "--out", out]);
    eq(blind.code, 0, "no recorded hash: the crop is made");
    ok(/^\? figure-1\.png: .*could not be confirmed/m.test(blind.out), `with a doubt: ${blind.out.slice(0, 400)}`);
  }, needs);

  test("review 2 A5: --redo on a record with no hash anywhere makes the crop with a doubt, prints ?, and marks the hash it writes as unconfirmed", async () => {
    const d = workdir(), out = join(d, "figs");
    const a = await makePdf(d, "paper-a", figurePage("#1f3a5f")), b = await makePdf(d, "paper-b", figurePage("#8a1c1c"));
    eq(run("figures.mjs", [a, "--out", out, "--json"]).code, 0, "first extraction");
    const rec = figuresJson(out).figures.find((f) => f.origin?.number === 1);
    ok(rec && !rec.origin.doubt && !("pdf_unconfirmed" in rec.origin), `Figure 1 was cropped, without a doubt: ${JSON.stringify(rec?.origin)}`);
    // A record of an old version: no hash in the record and none in the list of inputs.
    const old = figuresJson(out); for (const f of old.figures) delete f.origin.pdf_sha256; for (const i of old.inputs) i.sha256 = null;
    writeFileSync(join(out, "figures.json"), JSON.stringify(old, null, 2));
    // The reviewer's case: made again from another PDF.
    const r = run("figures.mjs", [b, "--redo", "1", "--dpi", "150", "--out", out]);
    eq(r.code, 0, `the crop is made: ${r.err.slice(0, 200)}`);
    ok(/^\? figure-1\.png ←/m.test(r.out) && !/^✓ figure-1\.png/m.test(r.out), `it prints ?, not ✓: ${r.out.slice(0, 300)}`);
    ok(/^\? figure-1\.png: .*source PDF could not be confirmed/m.test(r.out), "and the reason is printed");
    const one = figuresJson(out).figures.find((f) => f.file === rec.file);
    ok(/source PDF could not be confirmed/.test(one.origin.doubt || "") && /paper-b\.pdf/.test(one.origin.doubt), `origin.doubt says so and names the file used: ${one.origin.doubt}`);
    eq(one.origin.pdf_unconfirmed, true, "the record says that its hash was never confirmed");
    eq(one.origin.pdf_sha256, lib.sha256File(b), "the hash is that of the file the picture was drawn from");
    eq(one.origin.caption, rec.origin.caption, "the old caption is still on it, which is why the doubt is there");
    // The provenance check still finds the picture equal to its record, and says what the record says.
    writeFileSync(join(d, "redo-poster.html"), `<!doctype html><html><body><figure class="fig"><img src="figs/${rec.file}" alt=""></figure></body></html>`);
    const check = run("figures.mjs", ["--check", join(d, "redo-poster.html"), "--manifest", join(out, "figures.json"), "--json"]);
    ok(check.json && /never confirmed as their source/.test(check.json.detail) && check.json.items[0].unconfirmed === true, `--check names the unconfirmed source: ${check.out.slice(0, 300)}`);
    // A second --redo is not silent, and the unconfirmed hash refuses nothing: the first PDF is taken, still with the doubt.
    const again = run("figures.mjs", [a, "--redo", "1", "--dpi", "200", "--out", out]);
    eq(again.code, 0, `an unconfirmed hash does not refuse another PDF: ${again.err.slice(0, 200)}`);
    ok(/^\? figure-1\.png ←/m.test(again.out), `still ?: ${again.out.slice(0, 300)}`);
    const two = figuresJson(out).figures.find((f) => f.file === rec.file);
    eq(two.origin.pdf_unconfirmed, true, "still marked unconfirmed");
    eq((two.origin.doubt.match(/source PDF could not be confirmed/g) || []).length, 1, `the doubt is said once: ${two.origin.doubt}`);
    ok(/paper-a\.pdf/.test(two.origin.doubt) && !/paper-b\.pdf/.test(two.origin.doubt), "and names the file used this time");
    // A fresh run from the PDF is the way out: a new record, confirmed by construction.
    eq(run("figures.mjs", [a, "--out", out, "--json"]).code, 0, "a fresh run");
    const fresh = figuresJson(out).figures.find((f) => f.file === rec.file);
    ok(!fresh.origin.doubt && !("pdf_unconfirmed" in fresh.origin) && fresh.origin.pdf_sha256 === lib.sha256File(a), `a fresh run clears it: ${JSON.stringify(fresh.origin)}`);
    eq(run("figures.mjs", [b, "--redo", "1", "--out", out]).code, 2, "and from then on another PDF is refused again");
    // An old record whose list of inputs holds two different PDFs of the crop's file name: either could be the
    // source, so the one given is taken with the same doubt; a third file of that name is refused.
    const two2 = figuresJson(out); for (const f of two2.figures) delete f.origin.pdf_sha256;
    two2.inputs = [{ path: "../paper-a.pdf", sha256: lib.sha256File(a) }, { path: "../elsewhere/paper-a.pdf", sha256: lib.sha256File(b) }];
    writeFileSync(join(out, "figures.json"), JSON.stringify(two2, null, 2));
    const other = join(d, "third"); mkdirSync(other); writeFileSync(join(other, "paper-a.pdf"), Buffer.concat([readFileSync(a), Buffer.from("\n")]));
    eq(run("figures.mjs", [join(other, "paper-a.pdf"), "--redo", "1", "--out", out]).code, 2, "a PDF of that name that is neither of the two is refused");
    const either = run("figures.mjs", [a, "--redo", "1", "--out", out]);
    eq(either.code, 0, `one of the two is taken: ${either.err.slice(0, 200)}`);
    ok(/^\? figure-1\.png: .*could not be confirmed \(the list of inputs holds 2 different PDFs called paper-a\.pdf\)/m.test(either.out), `with the doubt, and why: ${either.out.slice(0, 400)}`);
  }, needs);

  test("review C6: a crop that cuts through the picture is marked ?, a figure with a frame inside the crop is not", async () => {
    const d = workdir(), out = join(d, "figs");
    // Page 1: a framed chart as wide as the text. Page 2: a 150 mm chart whose only text is a short caption, so the
    // crop is as wide as the caption and the bars run on past its right side.
    const pdf = await makePdf(d, "cut", `<body style="font:11pt serif;width:160mm;margin:15mm"><h2>1 Intro</h2>${para(2)}
      <div style="border:1pt solid #000;padding:6pt;box-sizing:border-box;width:160mm">${chart(140, "#1f3a5f")}</div>
      <p>Figure 1: Score by method on the invented set, drawn as bars inside a frame as wide as the text block of this page.</p>${para(2)}
      <div style="break-before:page"></div>${chart(150, "#1f3a5f")}<p>Figure 2: Score by invented method.</p><p>Closing text.</p></body>`);
    const r = run("figures.mjs", [pdf, "--out", out, "--json"]);
    ok(r.json, `figures.mjs printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    const [whole, cut] = [1, 2].map((n) => r.json.figures.find((f) => f.origin?.number === n));
    ok(whole && cut, `both figures cropped: ${JSON.stringify(r.json.warnings)}`);
    // The case is the reviewer's only if the crop really is narrower than the picture (150 mm is 425 pt).
    ok(cut.origin.bbox_pt[2] - cut.origin.bbox_pt[0] < 400, `the crop of Figure 2 is narrower than the picture: ${JSON.stringify(cut.origin.bbox_pt)}`);
    ok(/continue past the right edge of the crop/.test(cut.origin.doubt || ""), `Figure 2 carries the doubt: ${JSON.stringify(cut.origin)}`);
    ok(!/left/.test(cut.origin.doubt), "only the side that is cut is named");
    ok(!whole.origin.doubt, `the framed figure has no doubt: ${whole.origin.doubt}`);
    const text = run("figures.mjs", [pdf, "--out", join(d, "figs-text")]).out;
    ok(/^✓ figure-1\.png/m.test(text) && /^\? figure-2\.png ←/m.test(text), `✓ for the whole figure, ? for the cut one: ${text.slice(0, 400)}`);
    ok(/\? figure-2\.png: .*continue past the right edge/.test(text), "and the reason is printed");
  }, needs);

  test("review 2 A2: a crop that cuts through a filled picture or through the bars of a chart is marked ?; one rule that crosses the edge is not", async () => {
    const d = workdir(), out = join(d, "figs");
    // The second reviewer's page (A2): the text block is 451 pt wide, each picture 551 pt, set 50 pt into both
    // margins, so a crop as wide as the text cuts it on both sides. A filled picture is one unbroken run of ink at
    // the edge, and so is a bar: three separate runs are not there to count. The text is justified, so that the
    // crop's sides do not move with the fonts of the machine.
    const wide = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="551pt" height="150pt" viewBox="0 0 551 150" style="display:block;margin-left:-50pt">${inner}</svg>`;
    const bar = (i, x0, step) => { const h = [30, 67, 104, 51, 88, 35, 72, 109, 56, 93][i]; return `<rect x="${x0 + i * step}" y="${130 - h}" width="36" height="${h}" fill="#1f4e79"/>`; };
    const photograph = wide(`<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#223"/><stop offset="1" stop-color="#765"/></linearGradient></defs>
      <rect width="551" height="150" fill="url(#g)"/><circle cx="180" cy="70" r="40" fill="#998"/><circle cx="410" cy="90" r="30" fill="#544"/>`);
    // Ten bars and a y-axis; the first bar starts just inside the crop, the last is cut through.
    const bars = wide(`<line x1="30" y1="10" x2="30" y2="130" stroke="#000"/><line x1="30" y1="130" x2="546" y2="130" stroke="#000"/>${[...Array(10).keys()].map((i) => bar(i, 45, 49)).join("")}`);
    // Controls. The bars lie inside the text block; one 2 pt rule runs through both sides of the crop.
    const ruleAcross = wide(`<line x1="8" y1="131" x2="543" y2="131" stroke="#000" stroke-width="2"/>${[...Array(10).keys()].map((i) => bar(i, 70, 42)).join("")}`);
    const pdf = await makePdf(d, "filled", `<body style="margin:72pt;font:10pt/1.3 serif"><style>@page { margin: 0; } p { margin: 0 0 8pt; text-align: justify; } figure { margin: 10pt 0; } .cap { margin: 6pt 0 10pt; }</style>${para(3)}
      <figure>${photograph}<p class="cap">Figure 1: A photograph of the invented northern station in winter.</p></figure>${para(3)}
      <figure>${bars}<p class="cap">Figure 2: Link recall by invented method on the test pages.</p></figure>${para(3)}
      <div style="break-before:page"></div>${para(3)}<figure>${ruleAcross}<p class="cap">Figure 3: The same bars inside the text block, over a rule that is wider than the text.</p></figure>${para(3)}</body>`);
    const r = run("figures.mjs", [pdf, "--out", out, "--json"]);
    ok(r.json, `figures.mjs printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    const [photo, chart2, ruled] = [1, 2, 3].map((n) => r.json.figures.find((f) => f.origin?.number === n));
    ok(photo && chart2 && ruled, `all three figures cropped: ${JSON.stringify(r.json.warnings)}`);
    // The case is the reviewer's only if the crops really are narrower than the pictures.
    for (const f of [photo, chart2, ruled]) ok(f.origin.bbox_pt[2] - f.origin.bbox_pt[0] < 470, `the crop of Figure ${f.origin.number} is no wider than the text: ${JSON.stringify(f.origin.bbox_pt)}`);
    ok(/continue past the left and right edge of the crop/.test(photo.origin.doubt || ""), `the filled picture carries the doubt, for both sides: ${JSON.stringify(photo.origin)}`);
    ok(/continue past the (?:left and )?right edge of the crop/.test(chart2.origin.doubt || ""), `the bar chart carries the doubt: ${JSON.stringify(chart2.origin)}`);
    ok(!ruled.origin.doubt, `one rule through the edge is not a cut picture: ${ruled.origin.doubt}`);
    const text = run("figures.mjs", [pdf, "--out", join(d, "figs-text")]).out;
    ok(/^\? figure-1\.png ←/m.test(text) && /^\? figure-2\.png ←/m.test(text) && /^✓ figure-3\.png ←/m.test(text), `? for the two cut pictures, ✓ for the third: ${text.slice(0, 500)}`);
    ok(/only its left and right sides are tested/.test(text), "the last line says which sides are tested");
  }, needs);

  /* ---------- C7: anonymity ---------- */
  const TERMS = "Dekun Sun; University of Pennsylvania";
  const blinded = (d) => {
    const p = join(d, "poster.html");
    writeFileSync(p, readFileSync(p, "utf8").replace(/<p class="byline"[^>]*>[\s\S]*?<\/p>/, '<p class="byline">Anonymous submission</p>').replace(/<div class="marks">[\s\S]*?<\/div>\s*<\/header>/, "</header>").replace(/BioEvidenceBench repository/g, "project repository").replace(/github\.com\/[\w.\/-]+/g, "(link removed)"));
    return p;
  };

  test("review C7: --anonymous with nothing to search for is a usage error, never a pass", () => {
    const d = workdir(), p = blinded(d);
    writeFileSync(join(d, "empty.txt"), "\n  \nx\n");
    const cases = [
      ["an empty value", [p, "--anonymous", "", "--json"]],
      ["only spaces and semicolons", [p, "--anonymous", " ; ;", "--json"]],
      ["a one-letter term", [p, "--anonymous", "x", "--json"]],
      ["--anonymous as the last argument", [p, "--json", "--anonymous"]],
      ["the next flag taken as the value", [p, "--anonymous", "--json"]],
      ["--anonymous= with nothing", [p, "--anonymous=", "--json"]],
      ["an @file that does not exist", [p, "--anonymous", `@${join(d, "terms-that-do-not-exist.txt")}`, "--json"]],
      ["an @file with no usable term", [p, "--anonymous", `@${join(d, "empty.txt")}`, "--json"]],
    ];
    for (const [what, argv] of cases) {
      const r = run("health.mjs", argv);
      eq(r.code, 2, `${what}: exit code`);
      ok(/--anonymous/.test(r.err) && /usage/.test(r.err), `${what}: a usage message on stderr: ${r.err.slice(0, 200)}`);
      ok(!/PASS|anonymity/.test(r.out), `${what}: no verdict is printed`);
    }
  });

  test("review C7: the anonymity check reads a list file, says what it searched, and is not fooled by tags, case, spacing, look-alike or invisible characters, or attributes", () => {
    const d = workdir(), p = blinded(d), clean = readFileSync(p, "utf8");
    writeFileSync(join(d, "terms.txt"), "Dekun Sun\nUniversity of Pennsylvania\n\n");
    const check = (html, terms = TERMS) => { writeFileSync(p, html); const r = run("health.mjs", [p, "--anonymous", terms, "--json"]); ok(r.json?.anonymity, `health.mjs gave no anonymity result (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r.json.anonymity; };
    const pass = check(clean, `@${join(d, "terms.txt")}`);
    ok(pass.state !== "FAIL", `the blinded poster: ${pass.detail.slice(0, 240)}`);
    eq(pass.terms, 2, "two terms read from the file");
    if (pass.state === "PASS") ok(/Searched: the poster's text, every attribute/.test(pass.detail) && /aria-label/.test(pass.detail) && /matched as given/.test(pass.detail), `the PASS detail says what was searched: ${pass.detail}`);
    const plant = (extra) => clean.replace(/<\/main>|<\/body>/i, (m) => `${extra}${m}`);
    const planted = [
      ["plain text", "<p>Contact Dekun Sun for the data.</p>"],
      ["a name cut by a tag", "<p>De<b>kun</b> <i>Sun</i></p>"],
      ["other case and spacing", "<p>DEKUN \n   SUN</p>"],
      ["a no-break space written as a reference", "<p>Dekun&nbsp;Sun</p>"],
      ["numeric character references", "<p>&#68;ekun &#x53;un</p>"],
      ["a zero-width space inside the name", "<p>De\u200bkun Sun</p>"],
      ["a soft hyphen inside the name", "<p>De\u00adkun Sun</p>"],
      ["full-width letters", "<p>\uff24\uff45\uff4b\uff55\uff4e Sun</p>"],
      ["a Cyrillic look-alike letter", "<p>D\u0435kun Sun</p>"],
      ["aria-label", '<span aria-label="Dekun Sun"></span>'],
      ["alt in single quotes", "<img src='fig/none.png' alt='Photo of Dekun Sun'>"],
      ["title", '<span title="University of Pennsylvania">lab</span>'],
      ["an HTML comment", "<!-- author: Dekun Sun -->"],
    ];
    for (const [what, extra] of planted) {
      const a = check(plant(extra));
      eq(a.state, "FAIL", `${what}: ${a.detail.slice(0, 160)}`);
      ok(/Dekun Sun|University of Pennsylvania/.test(a.detail), `${what}: the term found is named`);
    }
  }, ["browser"]);
}

/* ---------- run alone ---------- */
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "..");
  const SCRIPTS = join(ROOT, "plugins", "academic-poster", "skills", "academic-poster", "scripts"), FIX = join(HERE, "fixtures", "bio");
  const argv = process.argv.slice(2), only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null, verbose = argv.includes("--verbose");
  // As in run.mjs: Chromium's sandbox cannot start for root, so a root run (a disposable container) says so.
  if (typeof process.getuid === "function" && process.getuid() === 0) process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED = "1";
  const lib = await import(pathToFileURL(join(SCRIPTS, "lib.mjs")).href);
  const has = (tool) => { try { execFileSync(tool, ["-v"], { stdio: "ignore" }); return true; } catch (e) { return e.code !== "ENOENT"; } };
  const need = { browser: !!lib.loadPlaywright([ROOT, HERE]), poppler: has("pdftotext") && has("pdftoppm") };
  class Fail extends Error {}
  const ok = (cond, msg) => { if (!cond) throw new Fail(msg); };
  const eq = (a, b, msg) => ok(a === b, `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
  const temps = [];
  const workdir = () => { const d = mkdtempSync(join(tmpdir(), "ap-review-")); temps.push(d); cpSync(FIX, d, { recursive: true }); return d; };
  const run = (script, args, { cwd = ROOT, env = {} } = {}) => {
    const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { cwd, encoding: "utf8", maxBuffer: 1 << 26, env: { ...process.env, NODE_PATH: [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter), ...env } });
    let json = null; try { json = JSON.parse(r.stdout); } catch {}
    return { code: r.status, out: r.stdout, err: r.stderr, json };
  };
  const tests = [];
  register((name, fn, needs = []) => tests.push({ name, fn, needs }), { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
  let pass = 0, fail = 0, skip = 0;
  for (const t of tests) {
    if (only && !t.name.includes(only)) continue;
    const missing = t.needs.filter((n) => !need[n]);
    if (missing.length) { skip++; console.log(`- ${t.name} (skipped: no ${missing.join(", ")})`); continue; }
    const s = Date.now();
    try { await t.fn(); pass++; console.log(`✓ ${t.name}${verbose ? ` (${Date.now() - s} ms)` : ""}`); }
    catch (e) { fail++; console.log(`✗ ${t.name}\n    ${e instanceof Fail ? e.message : e.stack}`); }
  }
  if (!argv.includes("--keep")) for (const d of temps) rmSync(d, { recursive: true, force: true }); else console.log(temps.join("\n"));
  console.log(`\n${pass} passed, ${fail} failed, ${skip} skipped`);
  process.exit(fail ? 1 : 0);
}
