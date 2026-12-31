// Tests for what came up when two lines of work on the plugin were put together (docs/audit/integration-rc2/):
// places where a change of one line met a change of the other, and one fault that the posters built from real
// papers showed in a check that the synthetic fixtures passed. evals/run.mjs takes them in with:
//   (await import("./integration-tests.mjs")).register(test, helpers)
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

export function register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync }) {
  const temps = [];
  process.on("exit", () => { for (const t of temps) try { rmSync(t, { recursive: true, force: true }); } catch {} });
  // A benchmark fixture (invented content) copied to a folder of its own.
  const fixture = (name) => { const d = mkdtempSync(join(tmpdir(), "ap-integ-")); temps.push(d); cpSync(join(ROOT, "benchmark", "fixtures", name), d, { recursive: true }); return d; };
  const check = (r, id) => (r.json?.checks || []).find((c) => c.id === id);
  const render = (file, ...args) => { const r = run("render.mjs", [file, ...args, "--no-pdf", "--no-png", "--json"]); ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r; };

  // The glyph check probes each character in its element's own font stack. The invisible operators of MathML
  // (function application U+2061, invisible times U+2062, …) draw nothing, and in a maths font whose missing
  // glyph is blank they looked exactly like a character with no font: a correct equation failed `fonts`.
  // Found on one of the 36 real-paper posters, where f(x) is written with U+2061 as MathML asks.
  test("fonts: an invisible operator in an equation is not a character without a font", () => {
    const d = workdir(), file = join(d, "poster.html");
    const html = readFileSync(file, "utf8");
    const at = html.indexOf("</p>");
    ok(at > 0, "the fixture has a paragraph");
    const eqn = ' <math><mi>f</mi><mo>&#x2061;</mo><mrow><mo>(</mo><mi>x</mi><mo>)</mo></mrow><mo>=</mo><mn data-noclaim>2</mn><mo>&#x2062;</mo><mi>x</mi></math>';
    writeFileSync(file, html.slice(0, at) + eqn + html.slice(at));
    const r = render(file, "--layout", "keep");
    eq(r.json.facts.glyphs.hasMath, true, "the page has an equation");
    eq(JSON.stringify(r.json.facts.glyphs.missing), "[]", "no character is reported as having no font");
    eq(check(r, "fonts").state, "PASS", `fonts (${check(r, "fonts").detail})`);
    // A character that really has no font is still found, in running text and inside the equation.
    writeFileSync(file, readFileSync(file, "utf8").replace("<mi>x</mi></math>", "<mi>x</mi><mi>&#xF0000;</mi></math>"));
    const bad = render(file, "--layout", "keep");
    eq(check(bad, "fonts").state, "FAIL", "a private-use character (U+F0000) in the equation has no font");
  }, ["browser"]);

  // Rows cut by need are measured and listed as rows. A page that stands in column flow (newspaper) has
  // columns of panels whose counts look like a grouping into rows; they must not stop that grouping from being
  // tried, and the panels' needs are measured as rows whatever flow the page stands in.
  test("layout: on a page that stands in column flow, best still tries rows cut by need, and a further run keeps its page", () => {
    const d = workdir(), file = join(d, "poster.html");
    const n = render(file, "--size", "48x36in", "--preset", "newspaper");
    eq(n.json.facts.layout.flow, "cols", "the page stands in column flow");
    const titles = (h) => [...h.matchAll(/<section class="panel"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim()).join(" > ");
    const order = titles(readFileSync(file, "utf8"));
    const b = render(file, "--preset", "best", "--draft"), L = b.json.layout;
    const groupings = L.tried.filter((t) => t.grouping);
    ok(groupings.length >= 1, `groupings by need were tried (${L.tried.map((t) => t.preset).join(", ")})`);
    ok(groupings.every((t) => /^\d(-\d)+$/.test(t.grouping)), `each is listed with its rows (${groupings.map((t) => t.grouping).join(", ")})`);
    ok(L.tried.some((t) => t.preset === "newspaper" || t.preset === "kept"), "the column-flow page itself is among what was judged");
    eq(check(b, "overflow").state, "PASS", "the chosen page fits");
    eq(titles(readFileSync(file, "utf8")), order, "the panels read in the order they were written");
    const once = readFileSync(file, "utf8");
    const again = render(file, "--preset", "best", "--draft");
    eq(again.json.layout.chosen, "kept", "a further run keeps the page");
    ok(readFileSync(file, "utf8") === once, "to the byte");
  }, ["browser"]);

  // A column layout must not buy a fuller page with the figure the page is about. Found on a poster built from
  // a real paper: newspaper filled the page better and showed the main chart at a seventh of its area. The
  // fixture here (invented content) does the same in small: in columns its two results charts are about 3% of
  // the page each, in rows about 10%.
  test("layout: best passes over a column layout that shrinks the page's main figure; asked for by name it is used", () => {
    const d = fixture("AP-004-a"), file = join(d, "poster.html");
    const r = render(file, "--size", "A0-landscape", "--preset", "best", "--draft");
    const L = r.json.layout, cols = L.tried.filter((t) => t.preset === "newspaper" || t.preset === "spotlight");
    ok(cols.length === 2, `both column layouts were tried on a landscape board (${L.tried.map((t) => t.preset).join(", ")})`);
    const rows = L.tried.find((t) => t.preset !== "newspaper" && t.preset !== "spotlight" && !t.skipped);
    ok(rows && rows.mainFigurePct > 0, `the best layout in rows shows the main figure at ${rows?.mainFigurePct}% of the page`);
    // The rule, whatever the fonts of the machine: under 60% of the area it has in rows, passed over; else not.
    for (const t of cols) eq(!!t.passedOver, t.mainFigurePct < 0.6 * rows.mainFigurePct, `${t.preset}: main figure ${t.mainFigurePct}% of the page against ${rows.mainFigurePct}% in rows`);
    const np = cols.find((t) => t.preset === "newspaper");
    ok(np.passedOver && /main figure/.test(np.passedOver), `on this fixture newspaper is passed over, and the report says why: ${np.passedOver}`);
    ok(!L.tried.find((t) => t.preset === L.chosen)?.passedOver, `the layout chosen (${L.chosen}) is not one that was passed over`);
    ok(L.chosen !== "newspaper", "newspaper was not chosen");
    eq(check(r, "overflow").state, "PASS", "the chosen page fits");
    // By name the author gets the layout, and a page that stands in columns is not held to the rule afterwards.
    const byName = render(file, "--preset", "newspaper", "--draft");
    eq(byName.json.layout.flow, "cols", "--preset newspaper lays the page out in columns");
    const after = render(file, "--preset", "best", "--draft");
    ok(!after.json.layout.tried.some((t) => t.passedOver), "on a page that already stands in columns nothing is passed over for its main figure");
  }, ["browser"]);

  // The limit on a repair is 2% of the page height. Two lines of large type on a small board are more than
  // that, and the wider limit that allows for them is asked for, not assumed.
  test("repair: a boundary moves at most 2% of the page height; --repair-limit lines allows two lines of text", async () => {
    const d = fixture("AP-004-c"), file = join(d, "poster.html");
    const first = render(file, "--preset", "best");
    eq(check(first, "overflow").state, "PASS", "the fixture fits before the edit");
    // A sentence added to the fourth block of running text, the way the repair evaluation adds it.
    const pw = lib.loadPlaywright([ROOT, HERE]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    try {
      const page = await b.newPage({ viewport: { width: 2400, height: 1800 } });
      await page.goto(pathToFileURL(file).href); await page.evaluate(() => document.fonts.ready);
      const html = await page.evaluate(() => { document.querySelectorAll("main.grid > .band > .panel .panel-body p, main.grid > .band > .panel .panel-body li")[3].append(" This was checked a second time on the same samples and the result held."); return window.poster.savedHtml(); });
      writeFileSync(file, html);
    } finally { await b.close(); }
    const edited = readFileSync(file, "utf8");
    const strict = run("render.mjs", [file, "--layout", "keep", "--repair", "--no-png", "--json"]);
    const s = strict.json.repair;
    writeFileSync(file, edited);
    for (const f of ["poster.before-repair.html"]) rmSync(join(d, f), { force: true });
    const wide = run("render.mjs", [file, "--layout", "keep", "--repair", "--repair-limit", "lines", "--no-png", "--json"]);
    const w = wide.json.repair;
    ok(s && w, "both runs report a repair");
    if (s.fits && !s.applied) return; // with these fonts the sentence still fits: nothing to compare
    eq(s.limits.byLines, false, "--repair alone holds to the page limit"); eq(w.limits.byLines, true, "--repair-limit lines is recorded");
    ok(w.limits.maxMovePx >= s.limits.maxMovePx, `the wider limit is not narrower: ${s.limits.maxMovePx}px and ${w.limits.maxMovePx}px`);
    if (s.applied) ok(s.moves.every((v) => v.pctOfPage <= 2.001 && v.px <= s.limits.maxMovePx + 1), `--repair moved a boundary by at most 2% of the page height: ${JSON.stringify(s.moves)}`);
    else ok(typeof s.why === "string" && s.why.length > 0, "a repair that is not applied says why");
    if (w.applied) ok(w.moves.every((v) => v.px <= w.limits.maxMovePx + 1), `--repair-limit lines moved a boundary by at most its limit of ${w.limits.maxMovePx}px: ${JSON.stringify(w.moves)}`);
    // What the page limit mends, the wider limit mends too.
    if (s.applied) ok(w.applied, "the wider limit mends what the page limit mends");
    // A page the page limit turns down for the distance alone is the case the wider limit is for.
    if (!s.applied && /more than 2% of the page height/.test(s.why)) {
      eq(strict.code, 1, "exit code of the refused repair");
      ok(readFileSync(join(d, "poster.html"), "utf8").length > 0 && w.limits.maxMovePx > s.limits.maxMovePx, "the two limits differ on this board");
    }
    // The option goes with --repair, and takes page or lines.
    eq(run("render.mjs", [file, "--layout", "keep", "--repair-limit", "lines", "--json"]).code, 2, "--repair-limit without --repair");
    eq(run("render.mjs", [file, "--layout", "keep", "--repair", "--repair-limit", "wide", "--json"]).code, 2, "--repair-limit with an unknown value");
  }, ["browser"]);
}
