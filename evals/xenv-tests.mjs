// Regression tests for the faults found when the benchmark first ran on a second machine (docs/audit/cross-environment.md).
// evals/run.mjs takes them in with: (await import("./xenv-tests.mjs")).register(test, helpers).
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync } from "node:fs";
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
}
