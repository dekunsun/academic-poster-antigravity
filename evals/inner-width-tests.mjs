// Tests for the widths inside panels: the two halves of a .split and the shares of figures set side by side.
// A layout fits them last, on the rows, columns and type it found, so that a picture beside a short text takes
// the width the text leaves (benchmark/findings/auto-layout-short-text-beside-picture.md; the replica, with
// invented content, is in benchmark/findings/replicas/). evals/run.mjs takes them in with:
//   (await import("./inner-width-tests.mjs")).register(test, helpers)
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function register(test, { run, ok, eq, join, ROOT }) {
  const temps = [];
  process.on("exit", () => { for (const t of temps) try { rmSync(t, { recursive: true, force: true }); } catch {} });
  const replica = (name) => { const d = mkdtempSync(join(tmpdir(), "ap-inner-")); temps.push(d); cpSync(join(ROOT, "benchmark", "findings", "replicas", name), d, { recursive: true }); return d; };
  const best = (file, ...more) => { const r = run("render.mjs", [file, "--preset", "best", "--draft", "--no-pdf", "--no-png", "--json", ...more]); ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r; };
  const splitsOf = (file) => [...readFileSync(file, "utf8").matchAll(/<div class="split"([^>]*)>/g)].map((m) => m[1]);
  const shares = (attrs, name) => ((new RegExp(`${name}:\\s*([^;"]+)`).exec(attrs) || [])[1] || "").match(/[\d.]+(?=fr)/g)?.map(Number) || null;
  // The picture in the replica's .split: its last figure.
  const beside = (r) => r.json.facts.figures.at(-1);

  test("layout: a picture beside a short text takes the width the text leaves; type, rows and columns stay as judged", () => {
    const d = replica("short-text-beside-picture"), file = join(d, "poster.html");
    eq(splitsOf(file).join("|"), "", "the replica's .split carries no width of its own");
    const r = best(file), f = r.json.facts, L = r.json.layout;
    eq(L.fitted, true, "the report says the widths inside the panels were fitted");
    ok(beside(r).hPct >= 20.5, `the picture beside the text stands ${beside(r).hPct}% of the page height tall (before: about 18.8%)`);
    const hole = Math.max(0, ...f.holes.map((h) => h.holePct));
    ok(hole < 1, `no panel is left with a bare rectangle of 1% of the page (largest ${hole}%; before: about 1.2% under the short text)`);
    const s = shares(splitsOf(file)[0], "--split");
    ok(s && s[0] / (s[0] + s[1]) < 0.38, `the text's half is narrower than the template's 42%: ${JSON.stringify(s)}`);
    ok(s[0] / s[1] >= 0.33, "and not under a third of the picture's half");
    ok(/data-inner0=""/.test(splitsOf(file)[0]), "what stood there before (nothing) is kept on the element");
    // Nothing else moved: the layout was judged as before, and its type is the type it was judged with.
    const judged = L.tried[0];
    eq(judged.preset, L.chosen, "the first layout in the list is the one chosen");
    eq(f.layout.scale, judged.scale, "the type size is as judged");
    ok(Math.min(...f.figures.map((x) => x.hPct)) >= 12.5, `no other figure paid for it: ${f.figures.map((x) => x.hPct).join(", ")}% of the page height`);
    eq(r.json.checks.filter((c) => c.state === "FAIL").length, 0, "no check fails");
  }, ["browser"]);

  test("layout: a second run changes no byte, and --layout keep leaves the widths inside panels alone", () => {
    const d = replica("short-text-beside-picture"), file = join(d, "poster.html");
    const untouched = readFileSync(file, "utf8");
    const k0 = run("render.mjs", [file, "--layout", "keep", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(k0.json, `render printed no JSON (exit ${k0.code})`);
    eq(splitsOf(file).join("|"), "", "--layout keep on the unfitted page writes no width into the .split");
    writeFileSync(file, untouched);
    best(file);
    const once = readFileSync(file, "utf8"), fittedSplit = splitsOf(file)[0];
    const r2 = best(file);
    eq(r2.json.layout.chosen, "kept", "the second run keeps the page");
    eq(r2.json.layout.fitted, false, "and fits nothing");
    ok(readFileSync(file, "utf8") === once, "the file is the same to the byte");
    const k = run("render.mjs", [file, "--layout", "keep", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(k.json, `render printed no JSON (exit ${k.code})`);
    eq(splitsOf(file)[0], fittedSplit, "--layout keep keeps the fitted width");
  }, ["browser"]);

  test("layout: a page that is kept is changed inside its panels only, and only for a clear gain", () => {
    const d = replica("short-text-beside-picture"), file = join(d, "poster.html");
    const r1 = best(file);
    // A page finished before the inner widths were fitted: the same rows, columns and type, the .split as written.
    const html = readFileSync(file, "utf8").replace(/(<div class="split")[^>]*>/, "$1>");
    eq(splitsOf(file).length, 1, "one .split in the replica");
    writeFileSync(file, html);
    eq(splitsOf(file).join("|"), "", "the .split is back as the author wrote it");
    const r = best(file), L = r.json.layout;
    eq(L.chosen, "kept", "the page is kept");
    eq(L.fitted, true, "and fitted inside its panels");
    eq(L.rows, r1.json.layout.rows, "same rows"); eq(JSON.stringify(L.cols), JSON.stringify(r1.json.layout.cols), "same columns"); eq(L.scale, r1.json.layout.scale, "same type");
    ok(beside(r).hPct >= 20.5, `the picture beside the text is back at ${beside(r).hPct}% of the page height`);
    const again = best(file);
    eq(again.json.layout.chosen, "kept", "a further run keeps it"); eq(again.json.layout.fitted, false, "with nothing left to fit");
  }, ["browser"]);

  test("layout: a named layout starts from the widths the author wrote, wherever the page started", () => {
    const d = replica("short-text-beside-picture"), file = join(d, "poster.html");
    writeFileSync(file, readFileSync(file, "utf8").replace('<div class="split">', '<div class="split" style="--split:1fr 1fr">'));
    const preset = () => { const r = run("render.mjs", [file, "--preset", "columns-3", "--draft", "--no-pdf", "--no-png", "--json"]); ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r; };
    const a = preset(), first = splitsOf(file)[0];
    ok(/data-inner0="1fr 1fr"/.test(first), `the author's width is kept on the element: ${first}`);
    const b = preset();
    eq(splitsOf(file)[0], first, "the same layout again gives the same .split");
    eq(b.json.layout.rows, a.json.layout.rows, "the same rows"); eq(JSON.stringify(b.json.layout.cols), JSON.stringify(a.json.layout.cols), "the same columns"); eq(b.json.layout.scale, a.json.layout.scale, "the same type");
  }, ["browser"]);

  test("layout: with only the rows free, the widths inside panels stay; a strip beside a taller picture never pays for it", () => {
    const d = replica("short-text-beside-picture"), file = join(d, "poster.html");
    const r = run("render.mjs", [file, "--layout", "rows", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`);
    eq(splitsOf(file).join("|"), "", "--layout rows writes no width into the .split");
    eq(!!r.json.layout.fitted, false, "and reports nothing fitted");
    // Two figures side by side, a wide strip under 12% of the page height and a taller picture: the strip keeps
    // at least its equal share of the row.
    const d2 = replica("bare-band-in-full-panel"), file2 = join(d2, "poster.html");
    const r2 = best(file2);
    const row = (/<div class="fig-row"([^>]*)>/.exec(readFileSync(file2, "utf8")) || [])[1] ?? null;
    ok(row !== null, "the replica has a row of figures");
    const s = shares(row, "--figs");
    if (s) ok(s[0] >= s[1] - 1e-9, `the strip's share of the row is not under the taller picture's: ${JSON.stringify(s)}`);
    const figs = r2.json.facts.figures;
    ok(figs[1].hPct < 12 && figs[2].hPct > figs[1].hPct, `the strip is the small one of the two (${figs[1].hPct}% and ${figs[2].hPct}% of the page height)`);
    eq(r2.json.checks.filter((c) => c.state === "FAIL").length, 0, "no check fails");
  }, ["browser"]);
}
