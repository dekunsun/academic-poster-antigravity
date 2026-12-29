// Tests for two faults of a first automatic layout, found on posters built from real papers and reproduced on
// replicas with invented content (benchmark/findings/auto-layout-*.md; the replicas are in
// benchmark/findings/replicas/). evals/run.mjs takes them in with:
//   (await import("./first-layout-tests.mjs")).register(test, helpers)
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function register(test, { run, ok, eq, join, lib, ROOT, HERE }) {
  const temps = [];
  process.on("exit", () => { for (const t of temps) try { rmSync(t, { recursive: true, force: true }); } catch {} });
  const replica = (name) => { const d = mkdtempSync(join(tmpdir(), "ap-first-")); temps.push(d); cpSync(join(ROOT, "benchmark", "findings", "replicas", name), d, { recursive: true }); return d; };
  const advice = (r, id) => r.json.checks.find((c) => c.id === id);

  // The rows the old search settled on: the first row, two small bar charts in a stretched block, is the tallest.
  const withBadRows = (file) => { const html = readFileSync(file, "utf8").replace('<main class="grid"', '<main class="grid" style="--rows: 1.000fr 0.460fr 0.500fr 0.120fr;"'); ok(html.includes("--rows: 1.000fr 0.460fr"), "the replica's grid takes the rows"); writeFileSync(file, lib.withPolicy(html)); };

  test("layout: a panel whose stretched block hides bare space is not measured as full, and the whitespace headline is never smaller than the patches it names", () => {
    const d = replica("bare-band-in-full-panel"), file = join(d, "poster.html");
    withBadRows(file);
    const r = run("render.mjs", [file, "--layout", "keep", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    const f = r.json.facts, hole = Math.max(0, ...f.holes.map((h) => h.holePct)), first = f.panels[0];
    eq(f.layout.rows, "1.000fr 0.460fr 0.500fr 0.120fr", "the rows are kept as given");
    ok(hole > 15, `with those rows the first panel has a large bare rectangle (${hole}% of the page)`);
    ok(first.unusedPct > 0.6 * hole, `and its unused height says so: ${first.unusedPct}% of the page unused, against a bare rectangle of ${hole}% (before: 0.01%)`);
    ok(f.wastePct >= first.unusedPct, `which is in the page's empty share (${f.wastePct}%)`);
    const w = advice(r, "whitespace");
    eq(w.state, "ADVICE", "whitespace advice on a page with a bare band");
    const head = parseFloat((/([\d.]+)% of the page carries nothing/.exec(w.detail) || [])[1]);
    const named = [...w.detail.matchAll(/% of the panel, ([\d.]+)% of the page\)/g)].reduce((t, m) => t + parseFloat(m[1]), 0);
    ok(named > 15, `the band is named (${named}% of the page): ${w.detail.slice(0, 200)}`);
    ok(head + 0.011 >= named, `and the headline (${head}%) is not smaller than it`);
  }, ["browser"]);

  test("layout: a first layout does not leave a quarter of the page bare in a panel it measured as full", () => {
    const d = replica("bare-band-in-full-panel"), file = join(d, "poster.html");
    const r = run("render.mjs", [file, "--preset", "best", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    const f = r.json.facts, hole = Math.max(0, ...f.holes.map((h) => h.holePct));
    ok(hole < 5, `the largest bare rectangle inside a panel is ${hole}% of the page (before: about 25%); rows ${f.layout.rows}`);
    ok(f.layout.scale > 1.1, `the type could grow once the bare row gave its height away: scale ${f.layout.scale} (before: 1)`);
    eq(r.json.checks.filter((c) => c.state === "FAIL").length, 0, "no check fails");
    const w = advice(r, "whitespace"), listed = f.holes.filter((h) => h.holePct >= 2.5 || (h.holePct >= 1.5 && h.ofPanelPct >= 35)).reduce((t, h) => t + h.holePct, 0);
    const head = parseFloat((/([\d.]+)% of the page carries nothing/.exec(w.detail) || [])[1]);
    ok(head + 0.011 >= listed, `the whitespace headline (${head}%) is not smaller than the bare patches it names (${listed.toFixed(2)}%): ${w.detail.slice(0, 160)}`);
  }, ["browser"]);

  test("layout: the type does not grow while one figure is squeezed to a strip and another gains what it lost", () => {
    const d = replica("figure-traded-for-type"), file = join(d, "poster.html");
    const r = run("render.mjs", [file, "--preset", "best", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    const f = r.json.facts, smallest = Math.min(...f.figures.map((x) => x.hPct));
    eq(f.figures.length, 2, "both figures are measured");
    ok(smallest >= 8, `the smallest figure is ${smallest}% of the page height (before: 3.47%, with type at 1.305); scale now ${f.layout.scale}`);
    eq(advice(r, "figure-size").state, "PASS", `no figure-size advice (${advice(r, "figure-size").detail})`);
    eq(r.json.checks.filter((c) => c.state === "FAIL").length, 0, "no check fails");
    // The comparison of named layouts is not touched by this: each layout is judged as it came out of its
    // search, and the figure gets its room back on the one that was chosen, afterwards.
    const judged = r.json.layout.tried[0];
    eq(judged.preset, r.json.layout.chosen, "the first layout in the list is the one chosen");
    if (judged.smallestFigurePct < 8) ok(f.layout.scale < judged.scale, `judged with the squeezed figure (${judged.smallestFigurePct}% at scale ${judged.scale}), eased afterwards (scale ${f.layout.scale})`);
    else eq(f.layout.scale, judged.scale, "nothing was squeezed on the chosen layout, so its type is as judged");
  }, ["browser"]);
}
