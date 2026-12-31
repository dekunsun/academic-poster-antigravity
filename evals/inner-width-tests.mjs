// Tests for what a layout fits inside panels: the two halves of a .split, the shares of figures set side by
// side, and a caption set beside a picture that its row holds down.
// A layout fits them last, on the rows, columns and type it found, so that a picture takes the width that what
// stands beside it does not need (benchmark/findings/auto-layout-short-half-beside-picture.md; the replica, with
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

  test("layout: a picture takes the width that what stands beside it does not need; type, rows and columns stay as judged", () => {
    const d = replica("short-half-beside-picture"), file = join(d, "poster.html");
    eq(splitsOf(file).join("|"), "", "the replica's .split carries no width of its own");
    const r = best(file), f = r.json.facts, L = r.json.layout;
    eq(L.fitted, true, "the report says the widths inside the panels were fitted");
    ok(beside(r).hPct >= 20.5, `the picture in the .split stands ${beside(r).hPct}% of the page height tall (before: about 18.8%)`);
    const hole = Math.max(0, ...f.holes.map((h) => h.holePct));
    ok(hole < 1, `no panel is left with a bare rectangle of 1% of the page (largest ${hole}%; before: about 1.2% under the small chart beside the picture)`);
    const s = shares(splitsOf(file)[0], "--split");
    ok(s && s[0] / (s[0] + s[1]) < 0.38, `the half beside the picture is narrower than the template's 42%: ${JSON.stringify(s)}`);
    ok(s[0] / s[1] >= 0.33, "and not under a third of the picture's half");
    ok(/data-inner0=""/.test(splitsOf(file)[0]), "what stood there before (nothing) is kept on the element");
    // Nothing else moved: the layout was judged as before, and its type is the type it was judged with.
    const judged = L.tried[0];
    eq(judged.preset, L.chosen, "the first layout in the list is the one chosen");
    eq(f.layout.scale, judged.scale, "the type size is as judged");
    // How tall the smallest figure is depends on the fonts of the machine (13.4% of the page height with Inter,
    // 12.4% with Arial on Windows), so the bar is the layout as it was judged, not a number.
    ok(Math.min(...f.figures.map((x) => x.hPct)) >= judged.smallestFigurePct - 0.05, `no other figure paid for it: ${f.figures.map((x) => x.hPct).join(", ")}% of the page height (smallest as judged: ${judged.smallestFigurePct}%)`);
    eq(r.json.checks.filter((c) => c.state === "FAIL").length, 0, "no check fails");
  }, ["browser"]);

  test("layout: a second run changes no byte, and --layout keep leaves the widths inside panels alone", () => {
    const d = replica("short-half-beside-picture"), file = join(d, "poster.html");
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
    const d = replica("short-half-beside-picture"), file = join(d, "poster.html");
    const r1 = best(file);
    // A page finished before the inner widths were fitted: the same rows, columns and type, the .split as written.
    const html = readFileSync(file, "utf8").replace(/(<div class="split")[^>]*>/, "$1>");
    eq(splitsOf(file).length, 1, "one .split in the replica");
    writeFileSync(file, html);
    eq(splitsOf(file).join("|"), "", "the .split is back as the author wrote it");
    const asWritten = readFileSync(file, "utf8");
    const r = best(file), L = r.json.layout;
    eq(L.chosen, "kept", "the page is kept");
    eq(L.rows, r1.json.layout.rows, "same rows"); eq(JSON.stringify(L.cols), JSON.stringify(r1.json.layout.cols), "same columns"); eq(L.scale, r1.json.layout.scale, "same type");
    // A kept page is changed inside its panels only for a gain of 1% of the page. On this replica the gain is
    // near that line: with Inter it is over it and the .split is fitted, with Arial on Windows it is under it
    // and the page is left exactly as it was. Both are the rule; which one happens is the machine's fonts.
    if (L.fitted) ok(beside(r).hPct >= beside(r1).hPct - 0.5, `fitted: the picture in the .split is back at ${beside(r).hPct}% of the page height (${beside(r1).hPct}% on the page as best made it)`);
    else { eq(splitsOf(file).join("|"), "", "not fitted: the .split is still as written"); eq(readFileSync(file, "utf8").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ""), asWritten.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ""), "not fitted: nothing on the page was changed"); }
    const again = best(file);
    eq(again.json.layout.chosen, "kept", "a further run keeps it"); eq(again.json.layout.fitted, false, "with nothing left to fit");
    // A width inside a panel that is plainly wrong (the text half wider than the picture's) is a clear gain with
    // any fonts: the kept page is fitted, and only inside its panels.
    writeFileSync(file, readFileSync(file, "utf8").replace(/(<div class="split")[^>]*>/, '$1 style="--split: 1.000fr 0.550fr;">'));
    const poor = best(file), P = poor.json.layout;
    eq(P.chosen, "kept", "with a poor width inside a panel the page is still kept");
    eq(P.fitted, true, "and this time fitted inside its panels");
    eq(P.rows, r1.json.layout.rows, "same rows"); eq(JSON.stringify(P.cols), JSON.stringify(r1.json.layout.cols), "same columns"); eq(P.scale, r1.json.layout.scale, "same type");
    const sp = shares(splitsOf(file)[0], "--split");
    ok(sp && sp[0] < sp[1], `the picture's half is the wider one again: ${JSON.stringify(sp)}`);
    ok(beside(poor).hPct >= beside(r1).hPct - 1.5, `the picture in the .split stands ${beside(poor).hPct}% of the page height tall (${beside(r1).hPct}% on the page as best made it)`);
  }, ["browser"]);

  test("layout: a named layout starts from the widths the author wrote, wherever the page started", () => {
    const d = replica("short-half-beside-picture"), file = join(d, "poster.html");
    writeFileSync(file, readFileSync(file, "utf8").replace('<div class="split">', '<div class="split" style="--split:1fr 1fr">'));
    const preset = () => { const r = run("render.mjs", [file, "--preset", "columns-3", "--draft", "--no-pdf", "--no-png", "--json"]); ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r; };
    const a = preset(), first = splitsOf(file)[0];
    ok(/data-inner0="1fr 1fr"/.test(first), `the author's width is kept on the element: ${first}`);
    const b = preset();
    eq(splitsOf(file)[0], first, "the same layout again gives the same .split");
    eq(b.json.layout.rows, a.json.layout.rows, "the same rows"); eq(JSON.stringify(b.json.layout.cols), JSON.stringify(a.json.layout.cols), "the same columns"); eq(b.json.layout.scale, a.json.layout.scale, "the same type");
  }, ["browser"]);

  test("layout: with only the rows free, the widths inside panels stay; a strip beside a taller picture never pays for it", () => {
    const d = replica("short-half-beside-picture"), file = join(d, "poster.html");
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

  // The first figure of this replica is a wide drawing in a panel as wide as the page. On the page's own rows,
  // with the two font sets that use Inter, its row holds it down: it stands in the middle of its box, half the
  // page wide, with its caption underneath. With the runner's fonts the page is laid out so that it fills its
  // box. These tests lay the page out on its own rows (--layout auto): `best` now finds rows on which the
  // drawing has its full width (evals/grouping-tests.mjs).
  const figuresOf = (file) => [...readFileSync(file, "utf8").matchAll(/<figure class="fig"([^>]*)>/g)].map((m) => m[1]);
  const own = (file) => { const r = run("render.mjs", [file, "--layout", "auto", "--draft", "--no-pdf", "--no-png", "--json"]); ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r; };

  test("layout: a picture held down by its row gets its caption beside it and the height the caption had", () => {
    const d = replica("figure-traded-for-type"), file = join(d, "poster.html");
    const r = own(file), f = r.json.facts, wide = f.figures[0], attrs = figuresOf(file)[0];
    eq(r.json.checks.filter((c) => c.state === "FAIL").length, 0, "no check fails");
    if (wide.wPct < 75) {
      ok(/data-cap="side"/.test(attrs), `the picture is ${wide.wPct}% of the page wide in a panel as wide as the page, so its caption stands beside it: ${attrs}`);
      ok(/data-inner0=""/.test(attrs), "and the figure remembers that nothing was set before");
      ok(wide.hPct >= 13.8, `it stands ${wide.hPct}% of the page height tall (before: 12.46%, with the caption underneath)`);
      eq(r.json.layout.fitted, true, "the report says so");
    } else {
      ok(!/data-cap/.test(attrs), `a picture that fills its box (${wide.wPct}% of the page width) keeps its caption underneath`);
    }
    // On this replica a further run finds a better page than the one before it, once or twice (it did before
    // this change too; how often depends on the build and the fonts), so the page that must not change again is
    // the one the runs settle on. It has to settle within three further runs.
    let runs = 0, last = r;
    while (runs < 3 && !last.json.layout.keptAsItWas) { last = own(file); runs++; }
    eq(last.json.layout.keptAsItWas, true, `the page settles within three further runs (${runs} taken)`);
    const settled = readFileSync(file, "utf8");
    const again = own(file);
    eq(again.json.layout.keptAsItWas, true, "once the page has settled, a further run keeps it"); ok(readFileSync(file, "utf8") === settled, "to the byte");
  }, ["browser"]);

  test("layout: a caption the author placed stays where it is, and --layout keep moves none", () => {
    const d = replica("figure-traded-for-type"), file = join(d, "poster.html");
    const fresh = readFileSync(file, "utf8");
    const k = run("render.mjs", [file, "--layout", "keep", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(k.json, `render printed no JSON (exit ${k.code})`);
    ok(!/data-cap/.test(figuresOf(file).join("")), "--layout keep sets no caption beside a picture");
    writeFileSync(file, fresh.replace('<figure class="fig">', '<figure class="fig" data-cap="below">'));
    const r = own(file), attrs = figuresOf(file)[0];
    ok(/data-cap="below"/.test(attrs) && !/data-inner0/.test(attrs), `the author's choice is kept as written: ${attrs}`);
    ok(r.json.facts.figures[0].hPct < 13.8 || r.json.facts.figures[0].wPct >= 75, `and the picture is as it was with its caption underneath (${r.json.facts.figures[0].hPct}% of the page height)`);
  }, ["browser"]);

  test("checks: a caption beside a picture that outgrows the picture fails the overflow gate", () => {
    const d = replica("figure-traded-for-type"), file = join(d, "poster.html");
    const r = own(file);
    if (!/data-cap="side"/.test(figuresOf(file)[0])) return; // with these fonts the caption stayed underneath: nothing to outgrow
    eq(r.json.checks.find((c) => c.id === "overflow").state, "PASS", "the fitted page passes");
    const html = readFileSync(file, "utf8"), m = /<figure class="fig" [^>]*data-cap="side"[^>]*>[\s\S]*?<figcaption>([\s\S]*?)<\/figcaption>/.exec(html);
    ok(m, "the caption beside the picture is found");
    writeFileSync(file, html.replace(m[1], Array(12).fill(m[1]).join(" ")));
    const k = run("render.mjs", [file, "--layout", "keep", "--draft", "--no-pdf", "--no-png", "--json"]);
    ok(k.json, `render printed no JSON (exit ${k.code})`);
    eq(k.json.checks.find((c) => c.id === "overflow").state, "FAIL", "twelve times the caption no longer fits beside the picture, and the gate says so");
  }, ["browser"]);

  // Found by the benchmark's stability scenarios on the hosted runner, with its fonts: a caption set beside a
  // tall picture left a bare patch of its own, the page scored worse than the layout had been chosen with, and
  // on the second run another layout won. The last step is now judged by that same score.
  test("layout: what is fitted inside the panels never makes the chosen layout worse by the score it was chosen with, so a second run keeps the page", () => {
    const d = mkdtempSync(join(tmpdir(), "ap-inner-")); temps.push(d);
    cpSync(join(ROOT, "benchmark", "fixtures", "AP-001-d"), d, { recursive: true });
    const file = join(d, "poster.html");
    const r1 = best(file), once = readFileSync(file, "utf8");
    const r2 = best(file);
    eq(r2.json.layout.chosen, "kept", `the second run keeps the page the first run made (first: ${r1.json.layout.chosen}, fitted ${r1.json.layout.fitted})`);
    ok(readFileSync(file, "utf8") === once, "to the byte");
    const kept = r2.json.layout.tried.find((t) => t.preset === "kept"), others = r2.json.layout.tried.filter((t) => t.preset !== "kept" && !t.skipped);
    ok(others.every((t) => kept.score <= t.score), `the kept page has the best score of the second run: ${kept.score} against ${others.map((t) => `${t.preset} ${t.score}`).join(", ")}`);
  }, ["browser"]);
}
