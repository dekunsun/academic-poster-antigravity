// Tests for rows cut by the height each panel needs: the named layout `balanced`, and the groupings by need
// that `best` tries beside the page's own rows and the named layouts.
// Every panel of a row has that row's height, so a short text panel beside a tall figure is left with room it
// cannot use. A model of what each panel needs at each width ranks the ways of cutting the panels into rows
// (the reading order is kept); `best` lays out the first three it has not tried yet, and uses one only when its
// finished page beats the layout the page would have had (benchmark/findings/auto-layout-rows-by-need.md; the
// replica, with invented content, is in benchmark/findings/replicas/). evals/run.mjs takes them in with:
//   (await import("./grouping-tests.mjs")).register(test, helpers)
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

export function register(test, { run, ok, eq, join, ROOT }) {
  const temps = [];
  process.on("exit", () => { for (const t of temps) try { rmSync(t, { recursive: true, force: true }); } catch {} });
  const replica = (name) => { const d = mkdtempSync(join(tmpdir(), "ap-rows-")); temps.push(d); cpSync(join(ROOT, "benchmark", "findings", "replicas", name), d, { recursive: true }); return d; };
  const render = (file, ...args) => { const r = run("render.mjs", [file, ...args, "--draft", "--no-pdf", "--no-png", "--json"]); ok(r.json, `render printed no JSON (exit ${r.code}): ${(r.err || r.out).slice(0, 300)}`); return r; };
  const best = (file) => render(file, "--preset", "best");
  // The rows as the file holds them: how many panels each has, and whether it holds a picture or points set
  // across (a row of one panel with neither is a text panel whose lines run the width of the page).
  const main = (file) => { const s = readFileSync(file, "utf8"); return s.slice(s.indexOf("<main"), s.indexOf("</main>")); };
  const rowsOf = (file) => main(file).split('<div class="band"').slice(1).map((c) => ({ panels: (c.match(/<section class="panel"/g) || []).length, picture: /<figure class="fig"|<img\b|<(?:ol|ul) class="(?:[^"]* )?across/.test(c) }));
  const sizes = (file) => rowsOf(file).map((r) => r.panels).join("-");
  const alone = (file) => rowsOf(file).filter((r) => r.panels === 1 && !r.picture).length;
  // Panel titles in reading order, without the numbers the template writes before them.
  const titles = (file) => [...main(file).matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<span class="num"[\s\S]*?<\/span>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()).join(" > ");
  const byNeed = (name) => /^balanced/.test(name || "");
  const finished = (L) => L.tried.filter((t) => typeof t.finishedScore === "number");
  const fails = (r) => r.json.checks.filter((c) => c.state === "FAIL").map((c) => c.id);

  // The replica is a poster's structure with its five panels two to a row, as a draft is before anyone has
  // grouped its panels: two panels with a wide picture each share the first row, and the last panel has a row
  // to itself. Before this change `best` chose `results-first` on it: 21.7% of the page empty, the pictures at
  // 5.4% and 10.6% of the page height, bare rectangles of 9.1% and 7.7% of the page beside them.
  test("layout: a draft with its panels two to a row gets rows cut by the height each panel needs", () => {
    const d = replica("panels-two-to-a-row"), file = join(d, "poster.html");
    eq(sizes(file), "2-2-1", "the replica's panels stand two to a row");
    const order = titles(file);
    const r = best(file), f = r.json.facts, L = r.json.layout, picked = L.tried[0];
    ok(byNeed(L.chosen), `a grouping by need is chosen (chosen: ${L.chosen})`);
    eq(picked.preset, L.chosen, "the first layout in the list is the one chosen");
    eq(picked.grouping, sizes(file), "the report gives its rows, and the file holds them");
    ok(sizes(file) !== "2-2-1", "the rows are not the draft's");
    eq(L.reordered, false, "no panel moved out of its order"); eq(titles(file), order, "the panels read in the order they were written");
    eq(alone(file), 0, "no panel without a picture has a row to itself");
    // Chosen on the finished page, against the layout the page would have had.
    const rival = finished(L).find((t) => !byNeed(t.preset));
    ok(rival, `the layout that led without the groupings was finished too: ${JSON.stringify(finished(L).map((t) => [t.preset, t.finishedScore]))}`);
    ok(typeof picked.finishedScore === "number" && picked.finishedScore < rival.finishedScore - 10, `the finished page is better by more than 10 points (${picked.finishedScore} against ${rival.finishedScore} for ${rival.preset})`);
    // What the page gained.
    const heights = f.figures.map((x) => x.hPct);
    ok(Math.min(...heights) >= 12, `every picture stands at least 12% of the page height tall: ${heights.join(", ")}% (before: 5.4% and 10.6%)`);
    ok(f.figurePct >= 15, `the pictures take ${f.figurePct}% of the page (before: 4.7%)`);
    ok(f.wastePct <= 12, `${f.wastePct}% of the page is empty (before: 21.7%)`);
    const hole = Math.max(0, ...f.holes.map((h) => h.holePct));
    ok(hole < 5, `the largest bare rectangle in a panel is ${hole}% of the page (before: 9.1%)`);
    ok(f.bodyPt >= 20.7, `the type is not smaller than before: ${f.bodyPt} pt (before: 20.7 pt)`);
    eq(fails(r).join(","), "", "no check fails");
    // The page is a fixed point: a second run keeps it to the byte.
    const once = readFileSync(file, "utf8");
    const again = best(file);
    eq(again.json.layout.chosen, "kept", "a second run keeps the page");
    ok(readFileSync(file, "utf8") === once, "and the file is the same to the byte");
  }, ["browser"]);

  test("layout: --preset balanced cuts the rows by need, keeps the reading order, and leaves no text panel alone in a row", () => {
    for (const name of ["panels-two-to-a-row", "short-half-beside-picture", "figure-traded-for-type"]) {
      const d = replica(name), file = join(d, "poster.html"), order = titles(file), panels = rowsOf(file).reduce((t, r) => t + r.panels, 0);
      const r = render(file, "--preset", "balanced"), L = r.json.layout;
      eq(L.chosen, "balanced", `${name}: the report names the layout`);
      eq(L.reordered, false, `${name}: no panel moved out of its order`); eq(titles(file), order, `${name}: the panels read in the order they were written`);
      eq(rowsOf(file).reduce((t, x) => t + x.panels, 0), panels, `${name}: every panel is still there`);
      eq(alone(file), 0, `${name}: no panel without a picture has a row to itself (rows ${sizes(file)})`);
      ok(rowsOf(file).every((x) => x.panels >= 1 && x.panels <= 4), `${name}: no row is empty or holds more than four panels (rows ${sizes(file)})`);
      eq(fails(r).join(","), "", `${name}: no check fails`);
      if (name !== "panels-two-to-a-row") continue;
      // The same layout asked for again gives the same page, wherever it starts from.
      eq(sizes(file), "1-1-3", "the draft's five panels become two rows of one picture panel and a row of three");
      const again = render(file, "--preset", "balanced"), M = again.json.layout;
      eq(M.rows, L.rows, "asked for again: the same rows"); eq(JSON.stringify(M.cols), JSON.stringify(L.cols), "the same columns"); eq(M.scale, L.scale, "the same type");
    }
  }, ["browser"]);

  // Moving panels between rows is the largest change a layout makes to a page. A grouping by need carries a
  // handicap of 3 points, and it is judged on the finished page: a layout is compared as it comes out of its
  // search, and the last steps (a squeezed figure gets its room back from the type; the widths inside panels)
  // can leave a grouping that led behind the layout it led. On real-paper posters two of six groupings that
  // led ended behind (docs/research/design-quality-evaluation.md, section 6.12). Which layout leads on these
  // replicas depends on the fonts, so the test states what must hold either way.
  test("layout: a grouping by need is used only when its finished page beats the layout the page would have had", () => {
    for (const name of ["short-half-beside-picture", "figure-traded-for-type"]) {
      const d = replica(name), file = join(d, "poster.html"), before = sizes(file);
      const r = best(file), L = r.json.layout, picked = L.tried[0], done = finished(L);
      const groupings = L.tried.filter((t) => t.grouping);
      ok(groupings.length >= 1 && groupings.length <= 3, `${name}: one to three groupings by need were tried and listed (${groupings.map((t) => t.grouping).join(", ")})`);
      ok(groupings.every((t) => byNeed(t.preset) && /^\d(-\d)+$/.test(t.grouping) && t.grouping !== before), `${name}: each is listed with rows other than the page's own (${before})`);
      eq(picked.preset, L.chosen, `${name}: the first layout in the list is the one chosen`);
      // Every grouping that led as judged was finished before it could be used.
      const led = groupings.filter((t) => t.score < Math.min(...L.tried.filter((x) => !byNeed(x.preset) && !x.skipped).map((x) => x.score)));
      ok(led.every((t) => typeof t.finishedScore === "number"), `${name}: every grouping that led as judged was finished (${JSON.stringify(led.map((t) => [t.preset, t.score, t.finishedScore ?? null]))})`);
      if (led.length) ok(done.some((t) => !byNeed(t.preset)), `${name}: and so was the layout they led`);
      else eq(done.length, 0, `${name}: with no grouping in the lead nothing was finished twice`);
      if (byNeed(L.chosen)) {
        const rival = done.find((t) => !byNeed(t.preset));
        ok(rival && picked.finishedScore < rival.finishedScore, `${name}: the grouping chosen is better finished (${picked.finishedScore}) than ${rival?.preset} (${rival?.finishedScore})`);
        ok(done.filter((t) => byNeed(t.preset)).every((t) => t.finishedScore >= picked.finishedScore), `${name}: and no other finished grouping is better`);
        eq(sizes(file), picked.grouping, `${name}: the file holds its rows`);
        eq(alone(file), 0, `${name}: no panel without a picture has a row to itself`);
      } else {
        ok(!picked.grouping, `${name}: the layout chosen is not a grouping by need`);
        ok(done.filter((t) => byNeed(t.preset)).every((t) => t.finishedScore >= picked.finishedScore), `${name}: every grouping that was finished ended behind it or level (${JSON.stringify(done.map((t) => [t.preset, t.finishedScore]))})`);
        if (L.chosen === "current") eq(sizes(file), before, `${name}: the page keeps its own rows`);
      }
      eq(fails(r).join(","), "", `${name}: no check fails`);
      const once = readFileSync(file, "utf8");
      const again = best(file);
      eq(again.json.layout.chosen, "kept", `${name}: a second run keeps the page`);
      ok(readFileSync(file, "utf8") === once, `${name}: to the byte`);
    }
  }, ["browser"]);
}
