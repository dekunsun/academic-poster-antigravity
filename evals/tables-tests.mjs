#!/usr/bin/env node
// Tests for scripts/tables.mjs and for the pipe-table cell rule in scripts/claims.mjs.
//
//   node evals/tables-tests.mjs [--only <text>] [--verbose]      run these tests alone
//
// evals/run.mjs can take them in with: (await import("./tables-tests.mjs")).register(test, helpers), where helpers
// is { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync }. Every PDF is made here from an
// HTML table, so nothing but synthetic numbers is involved. They need a browser (Playwright) and Poppler.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const para = (n) => `<p>${"This paragraph of running text describes how the invented sensors were placed and read during the invented trial. ".repeat(n)}</p>`;
const CSS = `
  body { font: 10pt/1.3 "DejaVu Serif", Georgia, serif; margin: 0; } section { padding: 1in; break-after: page; }
  p { margin: 0 0 8pt; text-align: justify; } .cap { margin: 10pt 0 5pt; text-align: left; }
  table { border-collapse: collapse; margin: 0 auto 12pt; font-size: 9pt; line-height: 1.3; }
  table.ruled { border-top: 1pt solid #000; border-bottom: 1pt solid #000; } table.ruled thead tr:last-child { border-bottom: 0.75pt solid #000; }
  td, th { padding: 2pt 9pt; text-align: right; font-weight: normal; vertical-align: top; } td:first-child, th:first-child { text-align: left; }
  table.tight td, table.tight th { padding: 0 1.6pt; }
`;
const table = (cls, head, rows, extra = "") => `<table class="${cls}" ${extra}><thead>${head.map((h) => `<tr>${h.map((c) => (typeof c === "string" ? `<th>${c}</th>` : `<th colspan="${c[1]}" style="text-align:center">${c[0]}</th>`)).join("")}</tr>`).join("")}</thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

export function register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync }) {
  async function makePdf(dir, body, css = "") {
    const pw = lib.loadPlaywright([ROOT, HERE]);
    const html = join(dir, "tables-paper.html"), out = join(dir, "tables-paper.pdf");
    writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${css}</style></head><body>${body}</body></html>`);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" }); const p = await b.newPage();
    await p.goto("file://" + html); await p.pdf({ path: out, format: "A4" }); await b.close();
    return out;
  }
  const extract = (pdf, out, more = []) => {
    const r = run("tables.mjs", [pdf, "--out", out, "--json", ...more]);
    ok(r.json, `tables.mjs printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    return r;
  };
  const one = (r, n) => r.json.tables.find((t) => t.number === n);
  const same = (rows, want, what) => eq(JSON.stringify(rows), JSON.stringify(want), what);
  const needs = ["browser", "poppler"];

  test("tables: a ruled three-column table comes out as rows of cells, with page, box, hash and a .md file", async () => {
    const d = workdir(), out = join(d, "tables");
    const pdf = await makePdf(d, `<section>${para(3)}<p class="cap">Table 1: Reading error by sensor type on the invented test set.</p>
      ${table("ruled", [["Sensor", "Error (%)", "Runs"]], [["Thermal", "4.2", "12"], ["Optical", "3.7", "12"], ["Acoustic", "11.9", "8"]])}${para(3)}</section>`);
    const r = extract(pdf, out);
    eq(r.code, 0, "exit code");
    const t = one(r, 1);
    ok(t, `Table 1 not written: ${JSON.stringify(r.json.not_extracted)}`);
    same(t.rows, [["Sensor", "Error (%)", "Runs"], ["Thermal", "4.2", "12"], ["Optical", "3.7", "12"], ["Acoustic", "11.9", "8"]], "rows");
    eq(t.columns, 3, "columns"); eq(t.header_rows, 1, "header rows"); eq(t.page, 1, "page"); eq(t.ruled, true, "ruled");
    ok(t.bbox_pt.length === 4 && t.bbox_pt[2] > t.bbox_pt[0] && t.bbox_pt[3] > t.bbox_pt[1], "box");
    ok(/^Table 1: Reading error by sensor type/.test(t.caption) && !/Thermal/.test(t.caption), `caption: ${t.caption}`);
    const md = readFileSync(join(out, "table-1.md"), "utf8");
    ok(md.includes("| Optical | 3.7 | 12 |"), "the .md holds the row as a pipe row");
    ok(md.indexOf("| Sensor | Error (%) | Runs |") < md.indexOf("| Thermal"), "header row first");
    eq(lib.sha256File(join(out, "table-1.md")), t.sha256, "sha256 of the .md");
    const saved = JSON.parse(readFileSync(join(out, "tables.json"), "utf8"));
    eq(saved.tables.length, 1, "tables.json lists it"); eq(saved.source.file, "tables-paper.pdf", "source by file name, not by path");
    ok(!JSON.stringify(saved).includes(d), "no local folder name in tables.json");
  }, needs);

  test("tables: a table file corrected by hand, or one the script did not write, is kept before it is replaced; its own file is replaced without a copy", async () => {
    const d = workdir(), out = join(d, "tables"), file = join(out, "table-1.md");
    const pdf = await makePdf(d, `<section>${para(3)}<p class="cap">Table 1: Reading error by sensor type on the invented test set.</p>
      ${table("ruled", [["Sensor", "Error (%)", "Runs"]], [["Thermal", "4.2", "12"], ["Optical", "3.7", "12"], ["Acoustic", "11.9", "8"]])}${para(3)}</section>`);
    // A file of that name from somewhere else is there before the first run.
    mkdirSync(out, { recursive: true }); writeFileSync(file, "my own notes on table 1\n");
    const r0 = extract(pdf, out);
    eq(r0.code, 0, "exit code");
    eq(JSON.stringify(r0.json.kept), JSON.stringify([{ file: "table-1.md", as: "table-1.md.bak" }]), "the report names the file that was kept");
    eq(readFileSync(file + ".bak", "utf8"), "my own notes on table 1\n", "the file that was there is kept as it was");
    const written = readFileSync(file, "utf8");
    ok(written.includes("| Optical | 3.7 | 12 |"), "and the table is written");
    // Again, nothing changed by hand: the script's own file is replaced, and no copy is made.
    const r1 = extract(pdf, out);
    ok(!r1.json.kept && !existsSync(file + ".bak-2"), `no copy of a file the script wrote itself (${JSON.stringify(r1.json.kept)})`);
    // A person corrects a cell, as an unchecked table asks for, and the script runs again.
    const corrected = written.replace("| Optical | 3.7 | 12 |", "| Optical | 3.9 | 12 |");
    writeFileSync(file, corrected);
    const r2 = spawnSync(process.execPath, [join(ROOT, "plugins/academic-poster/skills/academic-poster/scripts/tables.mjs"), pdf, "--out", out], { encoding: "utf8" });
    eq(r2.status, 0, "exit code of the run after the correction");
    eq(readFileSync(file + ".bak-2", "utf8"), corrected, "the corrected file is kept beside the new one");
    ok(readFileSync(file, "utf8").includes("| Optical | 3.7 | 12 |"), "the table file is the script's reading again");
    ok(/table-1\.md had been changed .* kept as table-1\.md\.bak-2/.test(r2.stdout), `and the run says so: ${r2.stdout.slice(0, 300)}`);
    eq(readFileSync(file + ".bak", "utf8"), "my own notes on table 1\n", "the earlier copy is untouched");
    // The same correction put back and the script run once more: the copy that already holds it is enough.
    writeFileSync(file, corrected);
    const r3 = extract(pdf, out);
    eq(JSON.stringify(r3.json.kept), JSON.stringify([{ file: "table-1.md", as: "table-1.md.bak-2" }]), "the same content is not copied a second time");
    ok(!existsSync(file + ".bak-3"), "no third copy");
  }, needs);

  test("tables: a label that wraps in the first column is joined into its row, and the table says so", async () => {
    const d = workdir(), out = join(d, "tables");
    // Top-aligned values (as LaTeX sets them) in Table 1, middle-aligned (as HTML sets them) in Table 2.
    const rows = [["Baseline", "0.61", "0.70"], ["Baseline with the long recalibration schedule", "0.74", "0.81"], ["Ours", "0.83", "0.90"]];
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 1: Scores with values set at the top of the row.</p>
      ${table("ruled wrap", [["Method", "Site A", "Site B"]], rows)}${para(2)}<p class="cap">Table 2: Scores with values set in the middle of the row.</p>
      ${table("ruled wrap mid", [["Method", "Site A", "Site B"]], rows)}${para(2)}</section>`, "table.wrap td:first-child { width: 120pt; } table.mid td { vertical-align: middle; }");
    const r = extract(pdf, out);
    for (const n of [1, 2]) {
      const t = one(r, n);
      ok(t, `Table ${n} not written: ${JSON.stringify(r.json.not_extracted)}`);
      same(t.rows, [["Method", "Site A", "Site B"], ...rows], `Table ${n} rows`);
      ok(t.warnings.some((w) => /may be wrapped/.test(w)), `Table ${n} names the join: ${JSON.stringify(t.warnings)}`);
    }
  }, needs);

  test("tables: a cell of two lines beside values centred on the row is joined to its own row, not to the row above", async () => {
    const d = workdir(), out = join(d, "tables");
    const rows = [["Probe A", "fixed", "200", "1.4"], ["Probe B", "self- adjusting", "200", "5.8"], ["Probe C", "self- adjusting", "256", "25.0"], ["Probe D", "self- adjusting", "200", "0.6"]];
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 1: Sampling rate and size of each invented probe.</p>
      ${table("ruled mid", [["Probe", "Mode", "Rate (Hz)", "Size"]], rows)}${para(2)}</section>`, "table.mid td { vertical-align: middle; text-align: center; } table.mid td:nth-child(2) { width: 48pt; }");
    const t = one(extract(pdf, out), 1);
    ok(t, "Table 1 written");
    same(t.rows, [["Probe", "Mode", "Rate (Hz)", "Size"], ...rows], "rows");
    ok(t.warnings.some((w) => /may be wrapped/.test(w)), "the join is named");
  }, needs);

  test("tables: an empty cell is a dash and the columns after it stay in place", async () => {
    const d = workdir(), out = join(d, "tables");
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 1. Recall by depth; the shallow probe was not run at site B.</p>
      ${table("ruled", [["Probe", "Site A", "Site B", "Site C"]], [["Shallow", "0.52", "", "0.49"], ["Middle", "0.66", "0.64", "0.61"], ["Deep", "0.71", "0.73", ""]])}${para(2)}</section>`);
    const t = one(extract(pdf, out), 1);
    ok(t, "Table 1 written");
    same(t.rows.slice(1), [["Shallow", "0.52", "-", "0.49"], ["Middle", "0.66", "0.64", "0.61"], ["Deep", "0.71", "0.73", "-"]], "rows");
    ok(readFileSync(join(out, "table-1.md"), "utf8").includes("| Shallow | 0.52 | - | 0.49 |"), "the dash is in the .md");
  }, needs);

  test("tables: two tables on one page are kept apart; --table takes one and keeps the list", async () => {
    const d = workdir(), out = join(d, "tables");
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 1: Counts per site.</p>
      ${table("ruled", [["Site", "Nodes", "Faults"]], [["North", "18", "2"], ["South", "21", "5"]])}${para(2)}
      <p class="cap">Table 2: Uptime per site, in percent.</p>
      ${table("ruled", [["Site", "Week 1", "Week 2", "Week 3"]], [["North", "97.1", "98.4", "99.0"], ["South", "91.3", "95.5", "96.2"]])}${para(2)}</section>`);
    const r = extract(pdf, out);
    eq(r.json.tables.length, 2, "two tables");
    same(one(r, 1).rows, [["Site", "Nodes", "Faults"], ["North", "18", "2"], ["South", "21", "5"]], "Table 1");
    same(one(r, 2).rows, [["Site", "Week 1", "Week 2", "Week 3"], ["North", "97.1", "98.4", "99.0"], ["South", "91.3", "95.5", "96.2"]], "Table 2");
    ok(one(r, 1).bbox_pt[3] < one(r, 2).bbox_pt[1], "Table 1 lies above Table 2");
    const out2 = join(d, "tables-one");
    const r1 = extract(pdf, out2, ["--table", "2"]);
    eq(r1.json.tables.length, 1, "--table writes one"); ok(existsSync(join(out2, "table-2.md")) && !existsSync(join(out2, "table-1.md")), "only table-2.md");
    const r2 = extract(pdf, out2, ["--table", "1"]);
    eq(r2.json.tables.map((t) => t.number).join(","), "1,2", "a second --table adds to tables.json");
    eq(run("tables.mjs", [pdf, "--out", out2, "--table", "7"]).code, 1, "an unknown table number is an error");
  }, needs);

  test("tables: every caption line seen is a table written or an entry not extracted, page by page; a second line for a number is listed as a repeat", async () => {
    const d = workdir(), out = join(d, "tables");
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 1: Counts per site.</p>
      ${table("ruled", [["Site", "Nodes", "Faults"]], [["North", "18", "2"], ["South", "21", "5"]])}${para(2)}
      <p>Table 1. is named again at the start of this line of running text, which is no caption and has no rows of its own.</p>${para(2)}</section>
      <section>${para(2)}<p class="cap">Table 2: Uptime per site, set as a picture.</p><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60" style="display:block;margin:0 auto 12pt;width:200pt"><rect width="200" height="60" fill="#ccc"/></svg>${para(2)}</section>`);
    const r = extract(pdf, out);
    eq(r.code, 0, "exit code");
    same(r.json.captions, [{ page: 1, seen: 2, written: 1, not_extracted: 1 }, { page: 2, seen: 1, written: 0, not_extracted: 1 }], "the count, page by page");
    for (const c of r.json.captions) eq(c.written + c.not_extracted, c.seen, `page ${c.page} adds up`);
    const t = one(r, 1);
    same(t?.rows, [["Site", "Nodes", "Faults"], ["North", "18", "2"], ["South", "21", "5"]], "Table 1");
    eq(t.warnings.length, 0, "a second line without rows puts no mark on the table");
    const again = r.json.not_extracted.find((x) => x.number === 1);
    ok(again && again.repeat === true && again.page === 1 && /table-1\.md/.test(again.reason), `the second line is listed as a repeat: ${JSON.stringify(again)}`);
    const picture = r.json.not_extracted.find((x) => x.number === 2);
    ok(picture && !picture.repeat && picture.reason.length > 10, "Table 2 is listed with a reason");
    const text = run("tables.mjs", [pdf, "--out", join(d, "tables-text")]).out;
    ok(/^✓ table-1\.md/m.test(text) && /^✗ Table 2 \(page 2\) not extracted/m.test(text) && /^· page 1, "Table 1\. is named again/m.test(text), `one line for each caption line: ${text.slice(0, 600)}`);
    ok(/3 caption lines seen, 1 table written/.test(text) && /1 not extracted, 1 second line for a number already counted/.test(text), `the last line counts all three: ${text.slice(-420)}`);
    // --table counts the lines of that number only.
    const r1 = extract(pdf, join(d, "tables-one"), ["--table", "1"]);
    same(r1.json.captions, [{ page: 1, seen: 2, written: 1, not_extracted: 1 }], "--table 1: its two lines");
  }, needs);

  test("tables + claims: columns one space apart in pdftotext are told apart, and a wrong cell fails", async () => {
    const d = workdir(), out = join(d, "source", "tables");
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 3: Mean error by method and split (invented numbers).</p>
      ${table("ruled tight", [["Method", "Train", "Dev", "Test", "Shift"]], [["Linear probe", "1.76", "2.10", "2.31", "3.02"], ["Tuned model", "1.12", "1.48", "1.63", "2.20"], ["Ours", "0.94", "1.07", "1.19", "1.58"]])}${para(2)}</section>`);
    // The case that defeats `cell` on the PDF itself: the row's numbers are one space apart in the text.
    const layout = execFileSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8" });
    const line = layout.split("\n").find((l) => /Tuned model/.test(l)) || "";
    ok(/1\.12 1\.48 1\.63 2\.20/.test(line), `expected single spaces between the columns in pdftotext -layout, got "${line.trim()}"`);
    const r = extract(pdf, out);
    const t = one(r, 3);
    ok(t, `Table 3 not written: ${JSON.stringify(r.json.not_extracted)}`);
    same(t.rows, [["Method", "Train", "Dev", "Test", "Shift"], ["Linear probe", "1.76", "2.10", "2.31", "3.02"], ["Tuned model", "1.12", "1.48", "1.63", "2.20"], ["Ours", "0.94", "1.07", "1.19", "1.58"]], "rows");
    const row = readFileSync(join(out, "table-3.md"), "utf8").split("\n").find((l) => /Tuned model/.test(l));
    eq(row, "| Tuned model | 1.12 | 1.48 | 1.63 | 2.20 |", "the row in the .md");
    const check = (source) => {
      const p = join(d, "claims.json"), c = JSON.parse(readFileSync(p, "utf8"));
      c.claims = c.claims.filter((x) => x.id !== "TT");
      c.claims.push({ id: "TT", value: "1.63", unit: "mean error", status: "Verified", source: { file: "tables/table-3.md", locator: "Table 3, row Tuned model, column Test", ...source }, conditions: "test split", qualifiers: [] });
      writeFileSync(p, JSON.stringify(c, null, 2));
      const res = run("claims.mjs", [join(d, "poster.html"), "--json"]);
      return (res.json?.items || []).find((i) => i.id === "TT") || {};
    };
    eq(check({ quote: row, cell: 4 }).state, "PASS", "the right column passes");
    const wrong = check({ quote: row, cell: 3 });
    eq(wrong.state, "FAIL", "the wrong column fails"); eq(wrong.code, "WRONG_CELL", "as WRONG_CELL");
    eq(check({ quote: row, cell: 9 }).code, "WRONG_CELL", "a column that does not exist fails");
    // The column is the source row's, also when the quote leaves the pipes out or starts in the middle of the row.
    eq(check({ quote: "Tuned model 1.12 1.48 1.63 2.20", cell: 4 }).state, "PASS", "no pipes in the quote, right column");
    eq(check({ quote: "Tuned model 1.12 1.48 1.63 2.20", cell: 1 }).code, "WRONG_CELL", "no pipes in the quote, wrong column");
    eq(check({ quote: "1.48 | 1.63 | 2.20", cell: 4 }).state, "PASS", "part of the row, right column");
    eq(check({ quote: "1.48 | 1.63 | 2.20", cell: 2 }).code, "WRONG_CELL", "part of the row, wrong column");
    eq(check({ quote: row.replace("1.63", "1.36"), cell: 4 }).code, "QUOTE_NOT_IN_SOURCE", "a changed row is not in the source");
  }, needs);

  test("claims: in a Markdown pipe table an empty cell keeps its column; other sources count as before", () => {
    const d = workdir();
    writeFileSync(join(d, "source", "grid.md"), "| Probe | Site A | Site B | Site C |\n|---|---|---|---|\n| Shallow | 0.52 |  | 0.49 |\n| Deep | 0.71 | - | 0.77 |\n");
    writeFileSync(join(d, "source", "grid.txt"), "Shallow  0.52    0.49\n");
    const check = (value, source) => {
      const p = join(d, "claims.json"), c = JSON.parse(readFileSync(p, "utf8"));
      c.claims = c.claims.filter((x) => x.id !== "TT");
      c.claims.push({ id: "TT", value, unit: "recall", status: "Verified", source: { locator: "row", ...source }, conditions: "", qualifiers: [] });
      writeFileSync(p, JSON.stringify(c, null, 2));
      return (run("claims.mjs", [join(d, "poster.html"), "--json"]).json?.items || []).find((i) => i.id === "TT") || {};
    };
    eq(check("0.49", { file: "grid.md", quote: "| Shallow | 0.52 |  | 0.49 |", cell: 4 }).state, "PASS", "column 4 of the Markdown row");
    eq(check("0.49", { file: "grid.md", quote: "| Shallow | 0.52 |  | 0.49 |", cell: 3 }).code, "WRONG_CELL", "column 3 is the empty one");
    eq(check("0.77", { file: "grid.md", quote: "| Deep | 0.71 | - | 0.77 |", cell: 4 }).state, "PASS", "a dash is a cell");
    eq(check("0.49", { file: "grid.txt", quote: "Shallow  0.52    0.49", cell: 3 }).state, "PASS", "plain text: non-empty cells split by two spaces, as before");
    eq(check("0.49", { file: "grid.txt", quote: "Shallow  0.52    0.49", cell: 2 }).code, "WRONG_CELL", "plain text, wrong cell");
  });

  test("tables: an unruled table is read from its rows and marked; the caption under it is found too", async () => {
    const d = workdir(), out = join(d, "tables");
    const rows = [["Plot", "Yield (kg)", "Moisture", "Samples"], ["Upper field", "412", "0.18", "30"], ["Lower field", "388", "0.22", "30"], ["Terrace", "97", "0.15", "12"]];
    const pdf = await makePdf(d, `<section>${para(3)}<p class="cap">Table 1: Yield by plot in the invented season.</p>
      ${table("", [rows[0]], rows.slice(1))}<div style="height:24pt"></div>${para(3)}</section>
      <section>${para(2)}<div style="height:14pt"></div>${table("", [rows[0]], rows.slice(1), 'style="margin-bottom:5pt"')}<p class="cap" style="margin-top:0">Table 2: The same plots, with the caption under the table.</p><div style="height:14pt"></div>${para(2)}</section>`);
    const r = extract(pdf, out);
    for (const n of [1, 2]) {
      const t = one(r, n);
      ok(t, `Table ${n} not written: ${JSON.stringify(r.json.not_extracted)}`);
      same(t.rows, rows, `Table ${n} rows`);
      eq(t.ruled, false, "not ruled"); eq(t.page, n, "page");
      ok(t.warnings.some((w) => /no rules/.test(w)), "says its extent came from spacing");
    }
  }, needs);

  test("tables: a header across columns is kept and named; a table that cannot be told into columns is listed, not written", async () => {
    const d = workdir(), out = join(d, "tables");
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 1: Precision and recall on two invented corpora.</p>
      ${table("ruled", [["", ["Corpus A", 2], ["Corpus B", 2]], ["Model", "P", "R", "P", "R"]], [["Small", "0.71", "0.65", "0.60", "0.58"], ["Large", "0.80", "0.77", "0.69", "0.66"], ["Ours", "0.84", "0.82", "0.75", "0.71"]])}${para(2)}
      <p class="cap">Table 2: Notes on the two corpora.</p>
      <table class="ruled"><tbody><tr><td style="text-align:left">The first corpus was gathered over one invented winter from the northern stations and holds short reports.</td></tr>
      <tr><td style="text-align:left">The second corpus was gathered the following summer and holds longer reports from fewer stations.</td></tr></tbody></table>${para(1)}
      <p>Table 4. is only mentioned at the start of this line of running text and has no rows of its own anywhere.</p>${para(2)}</section>`);
    const r = extract(pdf, out);
    const t = one(r, 1);
    ok(t, `Table 1 not written: ${JSON.stringify(r.json.not_extracted)}`);
    eq(t.columns, 5, "columns"); eq(t.header_rows, 2, "two header rows");
    same(t.rows[1], ["Model", "P", "R", "P", "R"], "second header row");
    same(t.rows.at(-1), ["Ours", "0.84", "0.82", "0.75", "0.71"], "last row");
    ok(t.rows[0].includes("Corpus A") && t.rows[0].includes("Corpus B") && t.rows[0].indexOf("Corpus A") === 1 && t.rows[0].indexOf("Corpus B") === 3, `spanning header cells start their columns: ${JSON.stringify(t.rows[0])}`);
    ok(t.warnings.some((w) => /spans columns/.test(w)), "the span is named");
    for (const n of [2, 4]) {
      ok(!one(r, n), `Table ${n} must not be written as a table`);
      const no = r.json.not_extracted.find((x) => x.number === n);
      ok(no && no.reason.length > 10, `Table ${n} is listed with a reason`);
      ok(!existsSync(join(out, `table-${n}.md`)), `no table-${n}.md`);
    }
  }, needs);

  test("tables: an exponent stays an exponent, a footnote mark stays on its word, a sparse first column keeps its place", async () => {
    const d = workdir(), out = join(d, "tables");
    const pdf = await makePdf(d, `<section>${para(2)}<p class="cap">Table 1: Settings of the two invented runs.</p>
      ${table("ruled", [["Group", "Setting", "Run A<sup>†</sup>", "Run B"]], [["Search", "Step size", "10<sup>−2</sup>", "10<sup>−3</sup>"], ["", "Rounds", "40", "25"], ["Final", "Rounds", "8", "8"]])}${para(2)}</section>`);
    const r = extract(pdf, out);
    const t = one(r, 1);
    ok(t, `Table 1 not written: ${JSON.stringify(r.json.not_extracted)}`);
    same(t.rows, [["Group", "Setting", "Run A†", "Run B"], ["Search", "Step size", "10^−2", "10^−3"], ["-", "Rounds", "40", "25"], ["Final", "Rounds", "8", "8"]], "rows");
  }, needs);

  test("tables: usage errors, and a file that is not a PDF", () => {
    const d = workdir();
    eq(run("tables.mjs", []).code, 2, "no arguments");
    eq(run("tables.mjs", [join(d, "missing.pdf"), "--out", join(d, "t")]).code, 2, "missing file");
    eq(run("tables.mjs", [join(d, "poster.html"), "--out", join(d, "t")]).code, 2, "not a PDF");
  });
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
  const workdir = () => { const d = mkdtempSync(join(tmpdir(), "ap-tables-")); temps.push(d); cpSync(FIX, d, { recursive: true }); return d; };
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
