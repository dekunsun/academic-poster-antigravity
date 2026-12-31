// Regression tests for v1.1 layout hardening:
// - Finding A1 (replicas/bare-band-in-full-panel): stretched .split/.fig-row unused space and bare-patch floor in wastePct;
// - Finding A2 (replicas/figure-traded-for-type): per-figure height protection during type growth and <8% penalty in bestPreset();
// - Landscape vertical-column masonry (newspaper, spotlight, data-flow="cols"), .split > .fig-row, --repair in column flow, and idempotency.
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

export function register(test, { run, workdir, ok, eq, join, lib, ROOT, readFileSync, writeFileSync }) {
  const check = (r, id) => (r.json?.checks || []).find((c) => c.id === id);

  test("layout A1: bare-band-in-full-panel shrinks its stretched .split row, reports bare patches in wastePct, and best is idempotent", () => {
    const d = mkdtempSync(join(tmpdir(), "ap-eval-a1-"));
    try {
      cpSync(join(ROOT, "benchmark", "findings", "replicas", "bare-band-in-full-panel"), d, { recursive: true });
      const file = join(d, "poster.html");
      const r1 = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--draft", "--json"]);
      eq(check(r1, "overflow").state, "PASS", "overflow");
      const rows = r1.json.facts.layout.rows.split(/\s+/).map(parseFloat);
      ok(rows[0] < Math.max(...rows), `the figure-less .split row is no longer the tallest row (${r1.json.facts.layout.rows})`);
      const panel0Hole = (r1.json.facts.holes || []).find((h) => h.title === "And both mean is to baseline")?.holePct || 0;
      ok(panel0Hole < 2.5, `the quarter-page bare band inside the first panel is gone (${panel0Hole}%)`);
      // Idempotent second and third runs.
      for (const n of [2, 3]) {
        const rn = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--draft", "--json"]);
        eq(rn.json.layout.chosen, "kept", `run ${n} --preset best keeps the fitted layout`);
        eq(rn.json.facts.layout.rows, r1.json.facts.layout.rows, `rows unchanged on run ${n}`);
        eq(rn.json.facts.layout.scale, r1.json.facts.layout.scale, `scale unchanged on run ${n}`);
      }
      // Even if an author forces an oversized row with --layout keep, headline wastePct includes the listed bare patch.
      writeFileSync(file, readFileSync(file, "utf8").replace(/--rows:\s*[^;"]+/, "--rows: 1.4fr 0.45fr 0.5fr 0.15fr"));
      const forced = run("render.mjs", [file, "--layout", "keep", "--dry-run", "--no-pdf", "--no-png", "--json"]);
      const bigHole = (forced.json.facts.holes || []).find((h) => h.title === "And both mean is to baseline")?.holePct || 0;
      ok(bigHole >= 12 && forced.json.facts.wastePct >= bigHole, `headline wastePct (${forced.json.facts.wastePct}%) includes the bare patch (${bigHole}%)`);
      eq(check(forced, "whitespace").state, "ADVICE", "whitespace advises on the bare band");
    } finally { rmSync(d, { recursive: true, force: true }); }
  }, ["browser"]);

  test("layout A2: figure-traded-for-type protects each figure's own height above 8% during type growth, and best is idempotent across 3 runs", () => {
    const d = mkdtempSync(join(tmpdir(), "ap-eval-a2-"));
    try {
      cpSync(join(ROOT, "benchmark", "findings", "replicas", "figure-traded-for-type"), d, { recursive: true });
      const file = join(d, "poster.html");
      const r1 = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--draft", "--json"]);
      eq(check(r1, "overflow").state, "PASS", "overflow");
      eq(check(r1, "figure-size").state, "PASS", `figure-size (${check(r1, "figure-size").detail})`);
      const figs = r1.json.facts.figures || [];
      ok(figs.length === 2 && figs.every((f) => f.hPct >= 8), `every figure stays above 8% of the page height (${JSON.stringify(figs)})`);
      // Idempotent second and third runs.
      for (const n of [2, 3]) {
        const rn = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--draft", "--json"]);
        eq(rn.json.layout.chosen, "kept", `run ${n} --preset best keeps the fitted layout`);
        eq(rn.json.facts.layout.rows, r1.json.facts.layout.rows, `rows unchanged on run ${n}`);
        eq(rn.json.facts.layout.scale, r1.json.facts.layout.scale, `scale unchanged on run ${n}`);
      }
    } finally { rmSync(d, { recursive: true, force: true }); }
  }, ["browser"]);

  test("layout cols: newspaper and spotlight keep reading order, .split > .fig-row lays figures side by side, and --repair mends a vertical column", async () => {
    for (const preset of ["newspaper", "spotlight"]) {
      const d = workdir(), file = join(d, "poster.html");
      const titles = (h) => [...h.matchAll(/<section class="panel"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim()).join(" > ");
      const before = titles(readFileSync(file, "utf8"));
      const r = run("render.mjs", [file, "--size", "48x36in", "--preset", preset, "--no-pdf", "--no-png", "--json"]);
      eq(r.code, 0, `${preset}: exit code`);
      eq(check(r, "overflow").state, "PASS", `${preset}: overflow`);
      eq(r.json.facts.layout.flow, "cols", `${preset}: flow is cols`);
      ok((r.json.skeleton || "").startsWith("c:"), `${preset}: skeleton starts with c: (${r.json.skeleton})`);
      eq(titles(readFileSync(file, "utf8")), before, `${preset}: panel reading order kept`);
      if (preset === "newspaper") {
        // Idempotency when best runs twice on a fitted column-flow poster.
        const rb = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--draft", "--json"]);
        const rb2 = run("render.mjs", [file, "--preset", "best", "--no-pdf", "--no-png", "--draft", "--json"]);
        eq(rb2.json.layout.chosen, "kept", `${preset} -> best -> best keeps its result`);
        eq(rb2.json.skeleton, rb.json.skeleton, `${preset}: skeleton stable on rerun`);
      }
    }

    // .split > .fig-row keeps side-by-side figures horizontal on wide panels, and --repair works inside a vertical column.
    const d = workdir(), file = join(d, "poster.html");
    run("render.mjs", [file, "--size", "48x36in", "--preset", "newspaper", "--no-png", "--json"]);
    const pw = lib.loadPlaywright([ROOT]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    try {
      const page = await b.newPage({ viewport: { width: 4608, height: 3456 } });
      await page.goto("file://" + file); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
      const out = await page.evaluate(() => {
        const bands = [...document.querySelectorAll("main.grid > .band")].filter((col) => col.querySelectorAll(":scope > .panel").length >= 2);
        let li = null;
        for (const col of bands) {
          li = col.querySelector(".panel:not(:has(.fig)):not(:has(img)):not(:has(table)) .panel-body li");
          if (li) break;
        }
        if (!li) return null;
        const over = () => window.poster.check().overflow;
        let added = 0;
        while (!over().length && added < 500) { li.append(" and more"); added += 2; }
        const probe = document.createElement("div");
        probe.className = "split";
        probe.innerHTML = '<div><p>Text</p></div><div class="fig-row"><figure class="fig"></figure><figure class="fig"></figure></div>';
        document.querySelector(".poster").appendChild(probe);
        const figRowDisplay = getComputedStyle(probe.querySelector(".fig-row")).display;
        probe.remove();
        return { over: over(), figRowDisplay, html: window.poster.savedHtml() };
      });
      ok(out && out.over.length >= 1, `vertical column panel overfilled (${JSON.stringify(out?.over)})`);
      eq(out.figRowDisplay, "grid", ".split > .fig-row preserves display: grid");
      writeFileSync(file, lib.withPolicy(out.html));
    } finally { await b.close(); }

    const keep = run("render.mjs", [file, "--layout", "keep", "--no-png", "--json"]);
    eq(keep.code, 1, "--layout keep refuses the spilled column panel");
    const rep = run("render.mjs", [file, "--layout", "keep", "--repair", "--no-png", "--json"]);
    eq(rep.code, 0, `--layout keep --repair mends the vertical column (${JSON.stringify(rep.json?.repair)})`);
    ok(rep.json.repair?.applied && rep.json.repair?.fits, "repair applied in data-flow=cols");
    eq(run("health.mjs", [file, "--json"]).json.verdict, "PRINT_READY", "PRINT_READY after column-flow repair");
  }, ["browser", "poppler"]);
}
