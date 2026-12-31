// Tests for what came up when two lines of work on the plugin were put together (docs/audit/integration-rc2/):
// places where a change of one line met a change of the other, and one fault that the posters built from real
// papers showed in a check that the synthetic fixtures passed. evals/run.mjs takes them in with:
//   (await import("./integration-tests.mjs")).register(test, helpers)
export function register(test, { run, workdir, ok, eq, join, readFileSync, writeFileSync }) {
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
}
