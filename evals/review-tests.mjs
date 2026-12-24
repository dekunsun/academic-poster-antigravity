#!/usr/bin/env node
// Regression tests for four findings of the independent review (docs/audit/independent-review.md: C4, C5, C6, C7).
//
//   node evals/review-tests.mjs [--only <text>] [--verbose]      run these tests alone
//
// evals/run.mjs can take them in with: (await import("./review-tests.mjs")).register(test, helpers), where helpers
// is { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync }. Every PDF is made here from an
// HTML page with invented numbers and drawn shapes. They need a browser (Playwright) and Poppler.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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
    // No hash anywhere: it goes on, and says that the source could not be confirmed.
    strip(true);
    const blind = run("figures.mjs", [a, "--redo", "1", "--dpi", "150", "--out", out]);
    eq(blind.code, 0, "no recorded hash: the crop is made");
    ok(/could not be confirmed/.test(blind.out), `with a warning: ${blind.out.slice(0, 400)}`);
    eq(figuresJson(out).figures.find((f) => f.file === rec.file).origin.pdf_sha256, lib.sha256File(a), "and the hash is recorded from now on");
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
  const lib = await import(join(SCRIPTS, "lib.mjs"));
  const has = (tool) => { try { execFileSync(tool, ["-v"], { stdio: "ignore" }); return true; } catch (e) { return e.code !== "ENOENT"; } };
  const need = { browser: !!lib.loadPlaywright([ROOT, HERE]), poppler: has("pdftotext") && has("pdftoppm") };
  class Fail extends Error {}
  const ok = (cond, msg) => { if (!cond) throw new Fail(msg); };
  const eq = (a, b, msg) => ok(a === b, `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
  const temps = [];
  const workdir = () => { const d = mkdtempSync(join(tmpdir(), "ap-review-")); temps.push(d); cpSync(FIX, d, { recursive: true }); return d; };
  const run = (script, args, { cwd = ROOT, env = {} } = {}) => {
    const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { cwd, encoding: "utf8", maxBuffer: 1 << 26, env: { ...process.env, NODE_PATH: [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(":"), ...env } });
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
