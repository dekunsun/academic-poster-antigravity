// Regression tests for v1.1 security hardening, false-pass closures, 4-state math-font status,
// cross-environment path handling, and silent-failure prevention.
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter } from "node:path";

export function register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync }) {
  const check = (r, id) => (r.json?.checks || []).find((c) => c.id === id);

  test("xenv: GLOBAL_MODULES is searched and '#' / '?' paths render non-blank drafts and variants", () => {
    ok(Array.isArray(lib.GLOBAL_MODULES) && lib.GLOBAL_MODULES.length >= 1, "GLOBAL_MODULES exported");
    ok(lib.moduleFolders().some((f) => lib.GLOBAL_MODULES.includes(f)), "moduleFolders includes GLOBAL_MODULES");

    const root = mkdtempSync(join(tmpdir(), "ap-xenv-"));
    try {
      // Windows does not allow "?" in a file name, so there the folder has the "#" and the "%" only.
      const special = join(root, process.platform === "win32" ? "Lab #1 100%v2" : "Lab #1?v2");
      cpSync(join(HERE, "fixtures", "bio"), special, { recursive: true });
      const dA = join(special, "drafts", "a #1.html"), dB = join(special, "drafts", process.platform === "win32" ? "b 100%2.html" : "b?2.html");
      mkdirSync(join(special, "drafts"), { recursive: true });
      cpSync(join(special, "poster.html"), dA);
      writeFileSync(dB, readFileSync(dA, "utf8").replace('data-masthead="band"', 'data-masthead="centered"'));
      cpSync(join(special, "fig"), join(special, "drafts", "fig"), { recursive: true });
      const dr = run("drafts.mjs", [dA, dB, "--out", join(special, "drafts", "index.html"), "--json"]);
      eq(dr.code, 0, `drafts.mjs in '#'/'?' folder (${dr.err})`);
      ok(existsSync(join(special, "drafts", "index.png")), "drafts index.png written");

      const vr = run("variants.mjs", [join(special, "poster.html"), "--count", "2", "--json"]);
      eq(vr.code, 0, `variants.mjs in '#'/'?' folder (${vr.err})`);
      ok(existsSync(join(special, "variants", "index.png")), "variants index.png written");
    } finally { rmSync(root, { recursive: true, force: true }); }
  }, ["browser"]);

  test("Directive #8: 4-state math-font status (N/A without <math>, PASS/ADVICE/NOT_VERIFIED with <math>)", () => {
    const d = workdir(), p = join(d, "poster.html");
    // 1. No <math> on the poster -> math-font is N/A, excluded from requiredChecks denominator (19/19, coverage 1).
    run("render.mjs", [p, "--layout", "keep", "--no-png", "--json"]);
    const hNoMath = run("health.mjs", [p, "--json"]);
    eq(check(hNoMath, "math-font")?.state, "N/A", "no <math> -> N/A");
    eq(hNoMath.json.summary.requiredChecks, "19/19", "non-math poster keeps 19/19 requiredChecks");
    eq(hNoMath.json.coverage, 1, "non-math poster has coverage 1");
    eq(hNoMath.json.verdict, "PRINT_READY", "non-math poster reaches PRINT_READY");

    // Add a <math> formula with small formula constant 1 so evidence still passes.
    const withMath = readFileSync(p, "utf8").replace("</div>\n      </section>", "<math><mrow><mi>y</mi><mo>=</mo><mi>x</mi><mo>+</mo><mn>1</mn></mrow></math></div>\n      </section>");
    writeFileSync(p, withMath);

    const fakeBin = mkdtempSync(join(tmpdir(), "ap-fclist-"));
    try {
      const fcPath = join(fakeBin, "fc-list");
      const envWithFake = { PATH: `${fakeBin}${delimiter}${process.env.PATH || ""}` };
      // fc-list is asked on Linux only: macOS and Windows ship an OpenType maths font, and the plugin says PASS
      // there without asking (lib.mjs, mathFontAvailable). The two states below that need a machine without a
      // maths font exist on Linux; elsewhere the test checks that the answer stays PASS.
      const linux = process.platform === "linux";

      // 2. <math> + OpenType maths font confirmed present -> PASS (20/20, coverage 1, PRINT_READY).
      writeFileSync(fcPath, "#!/bin/sh\necho 'STIX Two Math'\n");
      chmodSync(fcPath, 0o755);
      run("render.mjs", [p, "--layout", "keep", "--no-png", "--json"], { env: envWithFake });
      const hPass = run("health.mjs", [p, "--json"], { env: envWithFake });
      eq(check(hPass, "math-font")?.state, "PASS", "<math> + STIX Two Math -> PASS");
      eq(hPass.json.summary.requiredChecks, "20/20", "<math> + PASS -> 20/20");
      eq(hPass.json.verdict, "PRINT_READY", "<math> + PASS -> PRINT_READY");

      // 3. <math> + OpenType maths font confirmed missing -> ADVICE (20/20, coverage 1, PRINT_READY).
      writeFileSync(fcPath, "#!/bin/sh\necho 'DejaVu Sans'\n");
      run("render.mjs", [p, "--layout", "keep", "--no-png", "--json"], { env: envWithFake });
      const hAdv = run("health.mjs", [p, "--json"], { env: envWithFake });
      eq(check(hAdv, "math-font")?.state, linux ? "ADVICE" : "PASS", linux ? "<math> + no math font -> ADVICE" : "<math> on a system that ships a maths font -> PASS, whatever fc-list says");
      eq(hAdv.json.summary.requiredChecks, "20/20", "<math> + ADVICE or PASS -> 20/20");
      eq(hAdv.json.verdict, "PRINT_READY", "<math> + ADVICE or PASS -> PRINT_READY");

      // 4. <math> + fc-list unavailable/failing -> NOT_VERIFIED (19/20, coverage < 1, DRAFT).
      writeFileSync(fcPath, "#!/bin/sh\nexit 1\n");
      run("render.mjs", [p, "--layout", "keep", "--no-png", "--json"], { env: envWithFake });
      const hNv = run("health.mjs", [p, "--json"], { env: envWithFake });
      if (linux) {
        eq(check(hNv, "math-font")?.state, "NOT_VERIFIED", "<math> + fc-list failure -> NOT_VERIFIED");
        eq(hNv.json.summary.requiredChecks, "19/20", "<math> + NOT_VERIFIED -> 19/20");
        ok(hNv.json.coverage < 1, `coverage below 1 (${hNv.json.coverage})`);
        eq(hNv.json.verdict, "DRAFT", "NOT_VERIFIED math-font blocks PRINT_READY -> DRAFT");
      } else {
        eq(check(hNv, "math-font")?.state, "PASS", "<math> on a system that ships a maths font -> PASS without fc-list");
        eq(hNv.json.verdict, "PRINT_READY", "and PRINT_READY");
      }
    } finally { rmSync(fakeBin, { recursive: true, force: true }); }
  }, ["browser", "poppler"]);

  test("security: variants.mjs pick, figures.mjs symlinked parent, render.mjs directory precheck, activeContent, settings.mjs, safeDecodeUri", () => {
    // B-SEC-01: variants.mjs pick refuses symlinks and non-template / active-content files.
    const d = workdir(), p = join(d, "poster.html"), orig = readFileSync(p, "utf8");
    const outside = mkdtempSync(join(tmpdir(), "ap-sec-out-"));
    try {
      writeFileSync(join(outside, "note.txt"), "OUTSIDE_FILE_MARKER\n");
      mkdirSync(join(d, "variants"), { recursive: true });
      symlinkSync(join(outside, "note.txt"), join(d, "variants", "A.html"));
      const rSym = run("variants.mjs", ["pick", p, "A"]);
      eq(rSym.code, 2, "variants.mjs pick refuses symlink");
      eq(readFileSync(p, "utf8"), orig, "poster.html untouched on symlink refusal");

      writeFileSync(join(d, "variants", "B.html"), orig.replace("</body>", "<form action='/x'></form></body>"));
      const rAct = run("variants.mjs", ["pick", p, "B"]);
      eq(rAct.code, 2, "variants.mjs pick refuses active content");
      eq(readFileSync(p, "utf8"), orig, "poster.html untouched on active-content refusal");

      writeFileSync(join(d, "variants", "C.html"), orig.replace(/<script id="poster-script">[\s\S]*?<\/script>/, '<script id="poster-script">window.extra = 1;</script>'));
      const rSpoof = run("variants.mjs", ["pick", p, "C"]);
      eq(rSpoof.code, 2, "variants.mjs pick refuses spoofed poster-script");
      eq(readFileSync(p, "utf8"), orig, "poster.html untouched on spoofed poster-script refusal");

      // Symlinked --out directory in variants.mjs pick is refused, and directory entry in variants.json does not throw EISDIR.
      cpSync(p, join(outside, "A.html"));
      symlinkSync(outside, join(d, "linked-variants"));
      eq(run("variants.mjs", ["pick", p, "A", "--out", join(d, "linked-variants")]).code, 2, "variants.mjs pick refuses symlinked outDir");
      const cleanVarDir = join(d, "clean-variants");
      mkdirSync(join(cleanVarDir, "keepdir"), { recursive: true });
      writeFileSync(join(cleanVarDir, "variants.json"), JSON.stringify({ files: [".", "..", "keepdir"] }));
      eq(run("variants.mjs", [p, "--count", "2", "--keep-grid", "--out", cleanVarDir, "--json"]).code, 0, "variants.mjs ignores '.', '..', and directory entries in variants.json");
      ok(existsSync(join(cleanVarDir, "keepdir")), "directory entry in variants.json was not removed");

      // B-SEC-02: figures.mjs refuses image inside symlinked parent folder pointing outside, while normal /tmp file works.
      cpSync(join(d, "fig", "link-recall.png"), join(outside, "plot.png"));
      symlinkSync(outside, join(d, "linked-sub"));
      const rFigSym = run("figures.mjs", [join(d, "linked-sub", "plot.png"), "--out", join(d, "out-fig")]);
      eq(rFigSym.code, 2, "figures.mjs refuses symlinked parent folder escaping workspace");
      ok(!existsSync(join(d, "out-fig", "plot.png")), "outside image was not copied");
      const rFigOk = run("figures.mjs", [join(d, "fig", "link-recall.png"), "--out", join(d, "out-fig-ok"), "--json"]);
      eq(rFigOk.code, 0, "normal image inside /tmp works");

      // V-NEW-01: literal '%' in image filename does not throw URIError in figures.mjs --check or render.mjs --portable.
      cpSync(join(d, "fig", "link-recall.png"), join(d, "fig", "top-10%.png"));
      eq(run("figures.mjs", [join(d, "fig", "top-10%.png"), "--out", join(d, "fig"), "--json"]).code, 0, "UX-P1-4 in-place record of top-10%.png");
      ok(!existsSync(join(d, "fig", "top-10.png")), "UX-P1-4 did not duplicate file already in outDir");
      writeFileSync(p, orig.replace("fig/link-recall.png", "fig/top-10%.png"));
      eq(run("figures.mjs", ["--check", p, "--json"]).code, 0, "figures.mjs --check handles literal % filename");
      writeFileSync(p, orig);

      // B-SEC-03: conflicting directory at output path fails cleanly (exit 2) without mutating poster.html.
      mkdirSync(join(d, "poster.pdf"));
      const rDir = run("render.mjs", [p, "--preset", "columns-2", "--no-png", "--json"]);
      eq(rDir.code, 2, "render.mjs exits 2 when poster.pdf is a directory");
      eq(readFileSync(p, "utf8"), orig, "poster.html untouched when target PDF path is a directory");
      rmSync(join(d, "poster.pdf"), { recursive: true, force: true });

      // B-SEC-04 & B-SEC-06: ftp:/ws: in <link>/<base>, and unclosed tag flood under 2 s.
      const baseHead = "<!doctype html><html><head>";
      ok(lib.activeContent(`${baseHead}<link rel="stylesheet" href="ftp://example.invalid/a.css"></head><body></body></html>`).length > 0, "ftp: link caught");
      ok(lib.activeContent(`${baseHead}<base href="ws://example.invalid/"></head><body></body></html>`).length > 0, "ws: base caught");
      const t0 = Date.now();
      const flood = lib.activeContent(`${baseHead}</head><body>${"<a ".repeat(100000)}</body></html>`);
      ok(flood.some((x) => /unclosed markup/.test(x)) && Date.now() - t0 < 2500, `unclosed tag flood refused quickly (${Date.now() - t0} ms)`);

      // B-SEC-05 & B-SIL-05: settings.mjs forget --key on absent file, and broken symlink --out.
      const cfg = join(outside, "nonexistent", "style.json");
      eq(run("settings.mjs", ["forget", "--key", "author"], { env: { ACADEMIC_POSTER_SETTINGS: cfg } }).code, 0, "forget --key on missing config exits 0");
      const brokenOut = join(d, "broken-out");
      symlinkSync(join(outside, "missing-target"), brokenOut);
      eq(run("figures.mjs", [join(d, "fig", "link-recall.png"), "--out", brokenOut]).code, 2, "broken symlink --out exits 2 cleanly");
    } finally { rmSync(outside, { recursive: true, force: true }); }
  }, ["browser"]);

  test("claims hardening: B-FP-01..05 and B-MIS-02..04, B-MIS-08", () => {
    const d = workdir(), p = join(d, "poster.html"), base = readFileSync(p, "utf8");
    const inject = (snippet) => {
      writeFileSync(p, base.replace('<div class="panel-body">', `<div class="panel-body">${snippet}`));
      return run("claims.mjs", [p, "--json"]);
    };

    // Must-fail untraced number cases (B-FP-01, B-FP-02, B-FP-03, B-FP-04).
    for (const [label, snippet] of [
      ["In Table 1, 99.4%", "<p>In Table 1, 99.4% of samples passed.</p>"],
      ["In Tables 1 and 2, 91.3%", "<p>In Tables 1 and 2, 91.3% of samples passed.</p>"],
      ["for example 99.4%", "<p>High recall, for example 99.4% on held-out sites.</p>"],
      ["in all cases 88.4%", "<p>Across cohorts, in all cases 88.4% improved.</p>"],
      ["across trials 0.994", "<p>Mean score across trials 0.994 on test split.</p>"],
      ["per layer 12.4 ms", "<p>Latency was per layer 12.4 ms on CPU.</p>"],
      ["leading decimal .87", "<p>Correlation reached r = .87 (p &lt; .001).</p>"],
      ["year-range count 2048 tokens", "<p>Context window was 2048 tokens in 2000ms for 1850 patients.</p>"],
      ["unclosed <p data-noclaim> before <table>", "<p data-noclaim>Note<table><tr><td>Ours</td><td>99.4%</td></tr></table>"],
      ["MathML <mn> empirical number", "<p><math><mrow><mi>F</mi><mn>1</mn><mo>=</mo><mn>0.994</mn></mrow></math></p>"],
      ["inline SVG <text> number", '<svg viewBox="0 0 100 20"><text x="0" y="15">Score 99.4%</text></svg>'],
      ["CSS ::after content number", '<style>.extra-stat::after { content: " 99.4%"; }</style><p class="extra-stat">Accuracy</p>'],
      ["<sub> empirical number", "<p>Gain of <sub>99.4%</sub> on test.</p>"],
      [".num outside h2", '<p>Gain of <span class="num">99.4%</span> on test.</p>'],
      ["aria-hidden visible span", '<p>Gain of <span aria-hidden="true">99.4%</span> on test.</p>'],
    ]) {
      const r = inject(snippet);
      eq(r.code, 1, `${label} must fail claims.mjs`);
      ok((r.json?.items || []).some((i) => i.code === "UNTRACED_NUMBER"), `${label} flagged UNTRACED_NUMBER`);
    }

    // Must-pass legitimate references, dotted IDs, formula constants, short subscripts, and plain years.
    const clean = inject("<p>See Fig. 3.2, Theorem 4.1, Tables 2-5, Sections 1, 2 and 4 (2024), CO<sub>2</sub>, and <math><mrow><mi>y</mi><mo>=</mo><mn>1</mn><mo>−</mo><msup><mi>x</mi><mn>2</mn></msup></mrow></math>.</p>");
    eq(clean.code, 0, `legitimate dotted IDs, years, CO2, and math constants pass (${JSON.stringify(clean.json?.items?.filter((i) => i.state !== "PASS"))})`);

    // B-MIS-02, B-MIS-03, B-MIS-04: adjacent sign outside data-claim, Derived validation, source.cell '...', negated qualifier.
    const d2 = workdir("claims-mis");
    mkdirSync(join(d2, "source"), { recursive: true });
    writeFileSync(join(d2, "source", "s.md"), "| Group | Loss | Gain |\n| --- | --- | --- |\n| Ours | 12.0 | 4.0 |\n\nLatency was < 5 ms across 5 runs on the held-out test set.\n");
    writeFileSync(join(d2, "poster.html"), `<!doctype html><html><body><article class="poster"><section class="panel"><div class="panel-body">
      <p>Gain was −<span data-claim="c1">4.0</span> on the held-out test set.</p>
      <p>Latency was <span data-claim="c2">5</span> ms on the held-out test set.</p>
      <p>Ratio was <span data-claim="c3">3.0</span>, not on the held-out test set.</p>
      <p>Table cell <span data-claim="c4">4.0</span> on the held-out test set.</p>
    </div></section></article></body></html>`);
    writeFileSync(join(d2, "claims.json"), JSON.stringify({
      sources: { root: "source" },
      claims: [
        { id: "c1", value: "4.0", status: "Verified", source: { file: "s.md", quote: "| Ours | 12.0 | 4.0 |" } },
        { id: "c2", value: "5 ms", status: "Verified", source: { file: "s.md", quote: "Latency was < 5 ms across 5 runs" } },
        { id: "c3", value: "3.0", status: "Derived", qualifiers: ["held-out test set"], derived: { from: ["c1", "unused_id"], formula: "12 / 4", decimals: 1 } },
        { id: "c4", value: "4.0", status: "Verified", source: { file: "s.md", quote: "| Ours | ... | 4.0 |", cell: 2 } },
      ],
    }));
    const rMis = run("claims.mjs", [join(d2, "poster.html"), "--json"]);
    const codes = new Map((rMis.json?.items || []).filter((i) => i.state === "FAIL").map((i) => [`${i.id}:${i.code}`, true]));
    ok(codes.has("c1:SHOWN_DIFFERS"), "minus outside data-claim caught as SHOWN_DIFFERS");
    ok(codes.has("c2:COMPARATOR_DIFFERS") || codes.has("c2:UNIT_DIFFERS"), "split '< 5 ms' + '5 runs' token mismatch caught");
    ok(codes.has("c3:DERIVED_SPEC"), "unused id in derived.from caught as DERIVED_SPEC");
    ok(codes.has("c3:QUALIFIER_DROPPED"), "negated qualifier caught as QUALIFIER_DROPPED");
    ok(codes.has("c4:WRONG_CELL"), "'...' wildcard in source.cell caught as WRONG_CELL");
  });

  test("anonymity (B-MIS-07), QR fail gate (B-SIL-01), unreadable PDF fail gate (B-SIL-02), and browser hand-edit stamping (V-NEW-03)", async () => {
    const d = workdir(), p = join(d, "poster.html");
    const base = readFileSync(p, "utf8");
    // B-MIS-07: clean anonymous baselines must PASS + PRINT_READY first, then all 9 HTML/CSS anonymity bypass patterns must FAIL.
    const makeAnonBase = (byline = '<p class="byline">Anonymous submission</p>') => base
      .replace(/<p class="byline">[\s\S]*?<\/p>/, byline)
      .replace(/<div class="marks">[\s\S]*?<\/div>/, '<div class="marks"></div>')
      .replace(/github\.com\/[\w./-]+/gi, "example.org/paper");
    for (const okByline of [
      '<p class="byline">Anonymous submission</p>',
      '<p class="byline"><strong>Anonymous authors</strong> · Submission under double-blind review</p>',
    ]) {
      writeFileSync(p, makeAnonBase(okByline));
      eq(run("render.mjs", [p, "--layout", "keep", "--no-png", "--json"]).code, 0, "render clean anonymous baseline");
      const rCleanAnon = run("health.mjs", [p, "--anonymous", "Example Author", "--json"]);
      eq(rCleanAnon.json?.anonymity?.state, "PASS", `clean anonymous baseline passes (${rCleanAnon.json?.anonymity?.detail})`);
      eq(rCleanAnon.json?.verdict, "PRINT_READY", `clean anonymous baseline is PRINT_READY (${rCleanAnon.json?.why})`);
    }
    for (const [label, mut] of [
      ["'>' inside quoted attribute", (h) => h.replace('<div class="panel-body">', '<div class="panel-body"><p data-note="p > 0.05" title="Example Author">Result.</p>')],
      ["attribute order on byline", (h) => h.replace('<p class="byline">Anonymous submission</p>', '<p id="b1" class="byline">Real Person</p>')],
      ["extra classes on byline", (h) => h.replace('<p class="byline">Anonymous submission</p>', '<p class="lead-byline byline">Real Person</p>')],
      ["second byline element", (h) => h.replace('<p class="byline">Anonymous submission</p>', '<p class="byline">Anonymous submission</p><p class="sub byline">Real Person</p>')],
      ["mixed anonymous + real author", (h) => h.replace('<p class="byline">Anonymous submission</p>', '<p class="byline">Anonymous submission — Real Person</p>')],
      ["unanchored words on byline", (h) => h.replace('<p class="byline">Anonymous submission</p>', '<p class="byline">Authors · Submission</p>')],
      ["single-quoted class='qr'", (h) => h.replace('<div class="marks"></div>', "<div class='marks'><figure class='qr'></figure></div>")],
      ["<sup> inside author name", (h) => h.replace('<div class="panel-body">', '<div class="panel-body"><p>Prepared by Example<sup>1</sup> Author.</p>')],
      ["CSS concatenated mixed-quote & commented strings", (h) => h.replace("</head>", `<style>.byline::after { content: "Ex" /*c*/ 'ample' ' ' "Author"; }</style></head>`)],
    ]) {
      writeFileSync(p, mut(makeAnonBase()));
      eq(run("render.mjs", [p, "--layout", "keep", "--no-png", "--json"]).code, 0, `render ${label}`);
      const r = run("health.mjs", [p, "--anonymous", "Example Author", "--json"]);
      eq(r.json?.anonymity?.state, "FAIL", `anonymity catches ${label} (${r.json?.anonymity?.detail})`);
      eq(r.json?.verdict, "NEEDS_REPAIR", `anonymity failure sets NEEDS_REPAIR (${label})`);
    }

    // Restore clean poster, export PDF, then corrupt PDF bytes while keeping poster-report.json sha256 matched to test B-SIL-02.
    writeFileSync(p, base);
    eq(run("render.mjs", [p, "--layout", "keep", "--no-png", "--json"]).code, 0, "clean render");
    writeFileSync(join(d, "poster.pdf"), "%PDF-1.4\n1 0 obj << /Type /Page /MediaBox [0 0 1683.78 2383.94] >>\ncorrupt stream\n");
    const repPath = join(d, "poster-report.json");
    const rep = JSON.parse(readFileSync(repPath, "utf8"));
    rep.outputs.pdf.sha256 = lib.sha256File(join(d, "poster.pdf"));
    writeFileSync(repPath, JSON.stringify(rep, null, 2));
    const hCorrupt = run("health.mjs", [p, "--json"]);
    eq(check(hCorrupt, "print-size")?.state, "FAIL", "corrupt PDF where pdftotext fails is FAIL, not PDF_UNVERIFIED");
    eq(hCorrupt.json?.verdict, "NEEDS_REPAIR", "corrupt PDF yields NEEDS_REPAIR");

    // V-NEW-03 / UX-P0-1: editing a nested <span data-claim> inside a contenteditable <li> stamps data-edited="true".
    const dEdit = workdir(), pEdit = join(dEdit, "poster.html");
    eq(run("render.mjs", [pEdit, "--layout", "keep", "--no-pdf", "--no-png", "--json"]).code, 0, "upgrade poster script to current template");
    const pw = lib.loadPlaywright([HERE]);
    const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
    try {
      const page = await b.newPage({ viewport: { width: 1400, height: 900 } });
      await page.goto("file://" + pEdit + "#tools");
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      await page.click('.ap-tools [data-act="edit"]');
      const edited = await page.evaluate(() => {
        const span = document.querySelector(".panel-body li [data-claim], .panel-body p [data-claim]");
        if (!span) return null;
        const host = span.closest("[contenteditable]");
        host.focus();
        span.textContent = "99.9";
        host.dispatchEvent(new Event("input", { bubbles: true }));
        return { id: span.dataset.claim, flag: span.dataset.edited, saved: window.poster.savedHtml() };
      });
      ok(edited && edited.flag === "true", `nested data-claim stamped data-edited="true" (${JSON.stringify(edited && { id: edited.id, flag: edited.flag })})`);
      writeFileSync(pEdit, lib.withPolicy(edited.saved));
      const cAfter = run("claims.mjs", [pEdit, "--json"]);
      ok((cAfter.json?.items || []).some((i) => i.code === "EDITED_ON_POSTER" || i.code === "SHOWN_DIFFERS"), "claims.mjs flags the browser-edited claim");
    } finally { await b.close(); }
  }, ["browser", "poppler"]);
}
