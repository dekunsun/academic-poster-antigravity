#!/usr/bin/env node
// Offline tests for the Academic Poster plugin. No API keys and no network.
//
//   node evals/run.mjs [--only <text>] [--require-browser] [--require-poppler] [--verbose]
//
// Fixtures are the author's own work (BioEvidenceBench, MIT) and one CC BY 3.0 scan; see evals/fixtures/README.md.
// Tests that need a browser or Poppler are skipped when those are missing, unless --require-* says otherwise.
// Exit: 0 all ran tests passed · 1 a test failed, or a required tool is missing.
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const PLUGIN = join(ROOT, "plugins", "academic-poster");
const SKILL = join(PLUGIN, "skills", "academic-poster");
const SCRIPTS = join(SKILL, "scripts");
const FIX = join(HERE, "fixtures", "bio");
const argv = process.argv.slice(2);
const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null;
const verbose = argv.includes("--verbose");
// Chromium's sandbox cannot start for root. The plugin then renders nothing unless told otherwise, so a root
// run of this suite (a disposable container) says so explicitly. --require-sandbox never does.
const AS_ROOT = typeof process.getuid === "function" && process.getuid() === 0;
if (AS_ROOT && !argv.includes("--require-sandbox")) { process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED = "1"; console.log("! running as root: browser tests run without Chromium's sandbox (ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1)"); }
else delete process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED;

// The plugin looks for npm packages in fixed places; the test-only Playwright is pointed to through NODE_PATH.
process.env.NODE_PATH = [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter);
const lib = await import(pathToFileURL(join(SCRIPTS, "lib.mjs")).href); // a file URL: Windows refuses a drive path here
const HAS_BROWSER = !!lib.loadPlaywright();
const HAS_PLAYWRIGHT = !!lib.loadPlaywright();
const has = (tool) => { try { execFileSync(tool, ["-v"], { stdio: "ignore" }); return true; } catch (e) { return e.code !== "ENOENT"; } };
const HAS_POPPLER = has("pdftotext") && has("pdftocairo") && has("pdftoppm");

/* ---------- helpers ---------- */
const tests = [];
const test = (name, fn, needs = []) => tests.push({ name, fn, needs });
class Fail extends Error {}
const ok = (cond, msg) => { if (!cond) throw new Fail(msg); };
const eq = (a, b, msg) => ok(a === b, `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

// A fresh copy of the fixture folder for each test that changes files.
const temps = [];
function workdir() {
  const d = mkdtempSync(join(tmpdir(), "ap-eval-"));
  temps.push(d);
  cpSync(FIX, d, { recursive: true });
  return d;
}
function run(script, args, { cwd = ROOT, env = {} } = {}) {
  const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { cwd, encoding: "utf8", maxBuffer: 1 << 26, env: { ...process.env, ...env } });
  let json = null; try { json = JSON.parse(r.stdout); } catch {}
  return { code: r.status, out: r.stdout, err: r.stderr, json };
}
// The small papers the figure tests print are set in DejaVu Serif. Where a figure is found depends on where the
// lines of the paper fall (a caption in a float is found by the line of text it shares), so with another font
// the fixture is another paper. The test says so instead of failing on a figure. Linux runners install the font
// with fonts-dejavu; the platforms workflow installs it on macOS and Windows.
const printedInFixtureFont = (pdf) => {
  const r = spawnSync("pdffonts", [pdf], { encoding: "utf8" });
  ok(/DejaVu ?Serif/i.test(r.stdout || ""), `this fixture is printed in DejaVu Serif and the browser set it in another font (${(r.stdout || r.stderr || "").split("\n").slice(2).map((l) => l.split(/\s+/)[0]).filter(Boolean).join(", ") || "none listed"}): install the DejaVu fonts`);
};
// A made-up home folder for a script: Node asks the system where home is, which reads HOME on Linux and macOS
// and USERPROFILE on Windows.
const homeEnv = (dir) => ({ HOME: dir, USERPROFILE: dir });
const edit = (file, from, to) => { const s = readFileSync(file, "utf8"); ok(s.includes(from), `fixture text not found: ${from.slice(0, 50)}`); writeFileSync(file, s.replace(from, to)); };
const editClaims = (dir, fn) => { const p = join(dir, "claims.json"); const d = JSON.parse(readFileSync(p, "utf8")); fn(d); writeFileSync(p, JSON.stringify(d, null, 2)); };
const claim = (d, id) => d.claims.find((c) => c.id === id);
const codes = (r) => (r.json?.items || []).filter((i) => i.state !== "PASS").map((i) => i.code);
const check = (r, id) => (r.json?.checks || []).find((c) => c.id === id);

/* ---------- 1. Package ---------- */
test("manifest: required fields, valid name, relative logo that exists", () => {
  const m = JSON.parse(readFileSync(join(PLUGIN, "plugin.json"), "utf8"));
  for (const k of ["name", "displayName", "description", "version", "author", "license"]) ok(m[k], `plugin.json lacks ${k}`);
  eq(m.name, "academic-poster", "name");
  ok(/^\d+\.\d+\.\d+$/.test(m.version), "version is semver");
  ok(existsSync(join(PLUGIN, m.logo)), "logo file exists");
  ok(!/https?:/.test(m.logo), "logo is a local file");
});
test("package: one skill, no MCP config, agents, hooks or package.json", () => {
  const names = readdirSync(PLUGIN);
  for (const bad of ["mcp_config.json", "agents", "hooks", "hooks.json", "package.json", "node_modules", "ui"]) ok(!names.includes(bad), `${bad} must not be in the package`);
  eq(readdirSync(join(PLUGIN, "skills")).length, 1, "number of skills");
});
test("SKILL.md: frontmatter, body under 24,000 bytes, linked files exist", () => {
  const s = readFileSync(join(SKILL, "SKILL.md"), "utf8");
  const m = s.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  ok(m, "frontmatter");
  ok(/^name: academic-poster$/m.test(m[1]), "frontmatter name");
  ok(/^description: .{40,}/m.test(m[1]), "frontmatter description");
  ok(Buffer.byteLength(m[2]) < 24000, `body is ${Buffer.byteLength(m[2])} bytes`);
  for (const [, link] of m[2].matchAll(/\]\(((?:references|assets|scripts)\/[^)#\s]+)\)/g)) ok(existsSync(join(SKILL, link)), `missing ${link}`);
  for (const [, script] of m[2].matchAll(/scripts\/([a-z]+\.mjs)/g)) ok(existsSync(join(SCRIPTS, script)), `missing script ${script}`);
});
test("scripts: all parse; none imports a network module or calls fetch", () => {
  for (const f of readdirSync(SCRIPTS).filter((f) => f.endsWith(".mjs"))) {
    const r = spawnSync(process.execPath, ["--check", join(SCRIPTS, f)], { encoding: "utf8" });
    eq(r.status, 0, `${f} parses`);
    const s = readFileSync(join(SCRIPTS, f), "utf8");
    ok(!/node:(https?|net|tls|dgram)["']|require\(["'](https?|net|tls|dgram)["']\)|\bfetch\(|XMLHttpRequest|\bWebSocket\b/.test(s), `${f} uses the network`);
    ok(!/shell:\s*true|\bexecSync\(|\beval\(/.test(s), `${f} uses a shell or eval`);
  }
});
test("template: no external fonts, scripts, styles or images", () => {
  const s = readFileSync(join(SKILL, "assets", "poster.html"), "utf8");
  ok(!/(src|href)\s*=\s*["']https?:/i.test(s), "external src/href");
  ok(!/@import|url\(\s*["']?https?:/i.test(s), "external CSS");
});
test("docs: no dead local links in README, SECURITY, PRIVACY or TERMS", () => {
  for (const f of ["README.md", "SECURITY.md", "PRIVACY.md", "TERMS.md"]) {
    const s = readFileSync(join(ROOT, f), "utf8");
    for (const [, link] of s.matchAll(/\]\(((?!https?:|#)[^)\s]+)\)/g)) ok(existsSync(join(ROOT, link.split("#")[0])), `${f} links to missing ${link}`);
  }
});

/* ---------- 2. Evidence: claims.mjs ---------- */
test("claims: the fixture poster passes, every number traced", () => {
  const r = run("claims.mjs", [join(FIX, "poster.html"), "--json"]);
  eq(r.code, 0, "exit code");
  eq(check(r, "evidence").state, "PASS", "evidence");
  eq(check(r, "qualifiers").state, "PASS", "qualifiers");
  ok(r.json.counts.verified >= 30, "verified count");
});
test("claims: a number with no record in the text fails", () => {
  const d = workdir();
  edit(join(d, "poster.html"), "Where does reliability break down?", "Where does reliability break down? Accuracy 99.9%.");
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 1, "exit code"); ok(codes(r).includes("UNTRACED_NUMBER"), "UNTRACED_NUMBER");
});
test("claims: an untagged number is untraced even when it equals some claim's value", () => {
  const d = workdir();
  // 607 and 16 are values of claims about mentions and pages; here they are said of something else.
  edit(join(d, "poster.html"), "Where does reliability break down?", "Where does reliability break down? Across 607 runs and 16 seeds.");
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 1, "exit code"); eq(codes(r).filter((c) => c === "UNTRACED_NUMBER").length, 2, "untraced numbers");
});
test("claims: affiliation marks and the later numbers of a label are not findings; a number after them still is", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const byline = (extra) => writeFileSync(p, readFileSync(p, "utf8").replace(/<p class="byline">[\s\S]*?<\/p>/, `<p class="byline"><strong>Ann Lee</strong><sup>1,2</sup> · Bo Chen<sup>3</sup> · <sup>1</sup>Univ A, <sup>2</sup>Lab B. See Tables 2–5, Figs. 3 and 4, Sections 1, 2 and 6 and Theorems 3.2 and 3.3.${extra}</p>`));
  byline("");
  const r = run("claims.mjs", [p, "--json"]);
  ok(!JSON.stringify(r.json).includes("UNTRACED_NUMBER"), `nothing untraced: ${JSON.stringify(r.json.problems || r.json.checks || "").slice(0, 300)}`);
  byline(" Level 3 and 14 of them; we measured 7 and 9.");
  const r2 = run("claims.mjs", [p, "--json"]);
  const un = (JSON.stringify(r2.json).match(/UNTRACED_NUMBER/g) || []).length;
  eq(un, 3, "14, 7 and 9 are still untraced");
}, []);

test("claims: a joining word is not a unit, and composed and decomposed letters are the same letter", () => {
  const d = workdir();
  writeFileSync(join(d, "source", "src.md"), "We sample 48, 64, and 96 frames. The map reaches 0.99 A\u030A resolution.\n");
  const base = JSON.parse(readFileSync(join(d, "claims.json"), "utf8"));
  const mk = (id, value, quote) => ({ id, value, unit: "", status: "Verified", source: { file: "src.md", quote }, conditions: "test" });
  base.claims.push(mk("ZA", "64", "48, 64, and 96 frames"), mk("ZB", "0.99 \u00C5", "0.99 \u00C5 resolution"));
  writeFileSync(join(d, "claims.json"), JSON.stringify(base));
  const p = join(d, "poster.html");
  writeFileSync(p, readFileSync(p, "utf8").replace(/<\/main>/, `<p hidden>budgets 48, <span data-claim="ZA">64</span> and 96; <span data-claim="ZB">0.99 \u00C5</span></p></main>`));
  const r = run("claims.mjs", [p, "--json"]);
  const text = JSON.stringify(r.json);
  ok(!/SOURCE_UNAVAILABLE/.test(text) && /"VERIFIED"[^}]*ZA|ZA[^}]*VERIFIED/.test(text) && /ZB[^}]*VERIFIED|"VERIFIED"[^}]*ZB/.test(text), "both claims are verified against the source");
  ok(!/UNIT_DIFFERS|QUOTE_NOT_IN_SOURCE/.test(text), `no unit or quote problem: ${(text.match(/"(UNIT_DIFFERS|QUOTE_NOT_IN_SOURCE)[^}]*/g) || []).join(" | ").slice(0, 300)}`);
}, []);

test("claims: a number set against Chinese text, or in full-width digits, is a number; ∼ counts as about; slash names and seed labels are not findings", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const add = (html) => writeFileSync(p, readFileSync(join(FIX, "poster.html"), "utf8").replace(/<\/main>/, `<p hidden>${html}</p></main>`));
  const untraced = () => (JSON.stringify(run("claims.mjs", [p, "--json"]).json).match(/UNTRACED_NUMBER/g) || []).length;
  add("准确率达到95%，召回率为８７％，共3个数据集。"); eq(untraced(), 3, "95, 87 and 3 beside Chinese text are untraced numbers");
  add("We use ViT-B/16 with seed 3, fold 5 and layer 12."); eq(untraced(), 0, "names and labels");
  add("We measured 0.60/0.64 on both."); eq(untraced(), 2, "two values joined by a slash are still numbers");
  // "∼ 1.68" in the source is "about 1.68": the poster may not show it as exact.
  writeFileSync(join(d, "source", "tilde.md"), "The ratio is \u223C 1.68 on the held-out set.\n");
  const c = JSON.parse(readFileSync(join(d, "claims.json"), "utf8"));
  c.claims.push({ id: "ZT", value: "1.68", unit: "", status: "Verified", source: { file: "tilde.md", quote: "The ratio is \u223C 1.68" }, conditions: "held-out set" });
  writeFileSync(join(d, "claims.json"), JSON.stringify(c));
  add('ratio <span data-claim="ZT">1.68</span>');
  ok(/COMPARATOR_DIFFERS/.test(JSON.stringify(run("claims.mjs", [p, "--json"]).json)), "an exact 1.68 against a source that says about 1.68 is caught");
  c.claims.at(-1).value = "≈ 1.68"; writeFileSync(join(d, "claims.json"), JSON.stringify(c));
  add('ratio <span data-claim="ZT">≈ 1.68</span>');
  const about = JSON.stringify(run("claims.mjs", [p, "--json"]).json);
  ok(!/COMPARATOR_DIFFERS/.test(about) && !/"FAIL"[^}]*ZT/.test(about), `recorded and shown as about, it passes: ${(about.match(/[^{]*ZT[^}]*/) || [""])[0].slice(0, 200)}`);
}, []);

test("claims: a unit written straight after a number (500ms, 300K) does not hide it; names such as 3D and ImageNet 21K stay names", () => {
  const found = (text) => { const d = workdir(); edit(join(d, "poster.html"), "</main>", `<p>${text}</p></main>`); const r = run("claims.mjs", [join(d, "poster.html"), "--claims", join(d, "claims.json"), "--json"]); return r.json.items.filter((i) => i.code === "UNTRACED_NUMBER").map((i) => i.message).join(" "); };
  const seen = [["Latency fell to 517ms.", "517"], ["延迟降到517ms。", "517"], ["退火温度317K，保持17min。", "317"], ["Samples were annealed at 317K.", "317"], ["A 3.7GHz clock.", "3.7"], ["有效率从41%升到93.7％。", "93.7"], ["有效率85-93.7%。", "93.7"], ["准确率达到９３．７％。", "93.7"]];
  for (const [text, n] of seen) ok(found(text).includes(n), `not reported: ${text}`);
  eq(found("A 3D model, a 27B network, a 4K screen, 5G and ImageNet 21K."), found(""), "names were reported as numbers");
});
test("claims: both ends of a range are checked against the quote", () => {
  const d = workdir();
  const before = run("claims.mjs", [join(d, "poster.html"), "--json"]); eq(before.code, 0, "as shipped");
  // The record and the poster say 99–100%; change the upper end in both, leaving the quote as it is.
  editClaims(d, (c) => { claim(c, "Agreepct").value = "99–97%"; });
  edit(join(d, "poster.html"), "99–100%", "99–97%");
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 1, "exit code"); ok(codes(r).includes("VALUE_NOT_IN_QUOTE"), `codes were ${codes(r).join(" ")}`);
});
test("claims: a claim may cite a PDF, which is read through pdftotext", async () => {
  const d = workdir(), pw = lib.loadPlaywright([ROOT, HERE]), b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
  try {
    const pg = await b.newPage();
    await pg.setContent(`<p style="font:12px sans-serif">A human annotator identified 607 mentions on 22 pages before any model ran.</p>`);
    await pg.pdf({ path: join(d, "source", "paper.pdf"), width: "210mm", height: "297mm" });
  } finally { await b.close(); }
  editClaims(d, (c) => { claim(c, "N-mentions").source = { file: "paper.pdf", locator: "p. 1", quote: "identified 607 mentions on 22 pages" }; });
  let r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 0, `exit code (${codes(r).join(" ")})`); eq(r.json.counts.verified, 33, "verified");
  editClaims(d, (c) => { claim(c, "N-mentions").source.quote = "identified 609 mentions on 22 pages"; });
  r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 1, "a quote that is not in the PDF"); ok(codes(r).includes("QUOTE_NOT_IN_SOURCE"), `codes were ${codes(r).join(" ")}`);
}, ["browser", "poppler"]);
test("claims: model names with digits are not numbers", () => {
  const d = workdir();
  edit(join(d, "poster.html"), "Where does reliability break down?", "Where does reliability break down? Unlike ResNet-50, T5 11B or hit@50 lookups.");
  eq(run("claims.mjs", [join(d, "poster.html"), "--json"]).code, 0, "exit code");
});
test("claims: a paraphrased quote fails", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "N-testment").source.quote = "the latter had 421 annotated mentions"; });
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 1, "exit code"); ok(codes(r).includes("QUOTE_NOT_IN_SOURCE"), "QUOTE_NOT_IN_SOURCE");
});
test("claims: a value missing from its quote fails", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "Recall").value = "0.95"; });
  edit(join(d, "poster.html"), 'data-claim="Recall">0.59', 'data-claim="Recall">0.95');
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("VALUE_NOT_IN_QUOTE"), "VALUE_NOT_IN_QUOTE");
});
test("claims: a value from the wrong table column fails", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "F-B-legacy").value = "0.64"; });
  edit(join(d, "poster.html"), 'data-claim="F-B-legacy">0.60', 'data-claim="F-B-legacy">0.64');
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("WRONG_CELL"), "WRONG_CELL");
});
test("claims: number words are checked (nine is not 22)", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "N-pages").value = "nine"; });
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("VALUE_NOT_IN_QUOTE"), "VALUE_NOT_IN_QUOTE");
});
// One extra claim "T": the source says `source`, the record says `value` (quoting the whole source line),
// and the poster shows `shown` (default: the record's value). Returns the problem codes.
function numericCase({ source, value, shown, extra = {} }) {
  const d = workdir();
  writeFileSync(join(d, "source", "extra.md"), source + "\n");
  editClaims(d, (x) => { x.claims.push({ id: "T", value, unit: "test", status: "Verified", source: { file: "extra.md", locator: "l1", quote: source, ...extra }, conditions: "", qualifiers: [] }); });
  edit(join(d, "poster.html"), "Where does reliability break down?", `Where does reliability break down? <span data-claim="T">${shown ?? value}</span>`);
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  return { code: r.code, codes: codes(r) };
}
const NUMERIC = [
  // [what, source text, recorded value, shown on poster, expected problem code or null for a pass]
  ["same value passes", "accuracy was 92% on the test set", "92%", null, null],
  ["a different percentage", "accuracy was 92% on the test set", "95%", null, "VALUE_NOT_IN_QUOTE"],
  ["numerator changed on the poster (0/30 shown as 10/30)", "errors: 0/30 runs", "0/30", "10/30", "SHOWN_DIFFERS"],
  ["numerator changed in the record", "errors: 0/30 runs", "10/30", null, "VALUE_NOT_IN_QUOTE"],
  ["extra digits on the poster (0.95 shown as 0.9501)", "F1 reached 0.95 here", "0.95", "0.9501", "SHOWN_DIFFERS"],
  ["sign added (5.2 recorded as -5.2)", "formation energy 5.2 eV per atom", "-5.2", null, "VALUE_NOT_IN_QUOTE"],
  ["sign dropped (-5.2 recorded as 5.2)", "formation energy −5.2 eV per atom", "5.2", null, "VALUE_NOT_IN_QUOTE"],
  ["sign dropped on the poster only", "formation energy −5.2 eV per atom", "−5.2", "5.2", "SHOWN_DIFFERS"],
  ["negative value passes", "formation energy −5.2 eV per atom", "−5.2", null, null],
  ["percent sign dropped (95% as 95)", "recall was 95% overall", "95", null, "UNIT_DIFFERS"],
  ["percent sign added (95 as 95%)", "we used 95 samples", "95%", null, "UNIT_DIFFERS"],
  ["inequality flipped (<0.05 as >0.05)", "significant at p < 0.05 in all runs", "> 0.05", null, "COMPARATOR_DIFFERS"],
  ["inequality dropped", "significant at p < 0.05 in all runs", "0.05", null, "COMPARATOR_DIFFERS"],
  ["inequality kept passes", "significant at p < 0.05 in all runs", "<0.05", "&lt;0.05", null],
  ["exponent sign flipped (10⁻³ as 10³)", "a rate of 10⁻³ per step", "10³", null, "VALUE_NOT_IN_QUOTE"],
  ["exponent kept passes, in either notation", "a rate of 10⁻³ per step", "10^-3", null, null],
  ["exponent flipped in e-notation", "learning rate 1e-3 throughout", "1e3", null, "VALUE_NOT_IN_QUOTE"],
  ["unit changed (mg as g)", "a dose of 5 mg per day", "5 g", null, "UNIT_DIFFERS"],
  ["unit kept passes", "a dose of 5 mg per day", "5 mg", null, null],
  ["sample size changed (n=30 as n=300)", "with n = 30 runs", "300", null, "VALUE_NOT_IN_QUOTE"],
  ["rounding without saying so (0.9512 as 0.95)", "The score was 0.9512 on held-out pages", "0.95", null, "VALUE_NOT_IN_QUOTE"],
];
for (const [what, source, value, shown, want] of NUMERIC) {
  test(`numbers: ${what}`, () => {
    const r = numericCase({ source, value, shown });
    if (want === null) { eq(r.code, 0, "exit code"); return; }
    ok(r.code !== 0, "passed, but should have failed"); ok(r.codes.includes(want), `expected ${want}, got ${r.codes.join(", ") || "nothing"}`);
  });
}
test("numbers: declared rounding passes, and only in the stated direction", () => {
  eq(numericCase({ source: "The score was 0.9512 on held-out pages", value: "0.95", extra: { rounded: true } }).code, 0, "0.9512 → 0.95 with rounded: true");
  ok(numericCase({ source: "The score was 0.9512 on held-out pages", value: "0.96", extra: { rounded: true } }).code !== 0, "0.9512 → 0.96 must fail");
  ok(numericCase({ source: "The change was −0.9512 overall", value: "0.95", extra: { rounded: true } }).code !== 0, "rounding must not drop a sign");
});
test("claims: a sources root outside the claims.json folder needs --sources", () => {
  const d = workdir();
  const outside = mkdtempSync(join(tmpdir(), "ap-eval-src-")); temps.push(outside);
  cpSync(join(d, "source", "README.md"), join(outside, "README.md"));
  editClaims(d, (x) => { x.sources.root = outside; });
  let r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 3, "exit code without --sources"); ok(codes(r).includes("SOURCE_UNAVAILABLE"), "read a root named only by claims.json");
  r = run("claims.mjs", [join(d, "poster.html"), "--sources", outside, "--json"]);
  eq(r.code, 0, "exit code with --sources");
});
test("claims: table cells are not merged into one number", () => {
  const d = workdir();
  writeFileSync(join(d, "source", "extra.md"), "| Model | 1.76 | 312.0 |\n");
  editClaims(d, (x) => { x.claims.push({ id: "T", value: "312.0", unit: "s", status: "Verified", source: { file: "extra.md", locator: "row", quote: "| Model | 1.76 | 312.0 |", cell: 3 }, conditions: "", qualifiers: [] }); });
  eq(run("claims.mjs", [join(d, "poster.html"), "--json"]).code, 0, "exit code");
});
test("claims: quote parts out of order fail", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "Link").source.quote = "failed on **14** ... **34 eligible bird-name mentions**"; });
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("QUOTE_NOT_IN_SOURCE"), "QUOTE_NOT_IN_SOURCE");
});
test("claims: a shown value that only contains the recorded one fails (0.955 is not 0.95)", () => {
  const d = workdir();
  edit(join(d, "poster.html"), 'data-claim="Recall">0.59', 'data-claim="Recall">0.595');
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 1, "exit code"); ok(codes(r).includes("SHOWN_DIFFERS"), "SHOWN_DIFFERS");
});
test("claims: a hand edit stays flagged until its record agrees, then --accept-edits clears it", () => {
  const d = workdir(), p = join(d, "poster.html");
  edit(p, 'data-claim="N-test">16', 'data-claim="N-test" data-edited="true" data-original="16">22');
  let r = run("claims.mjs", [p, "--accept-edits", "--json"]);
  ok(codes(r).includes("SHOWN_DIFFERS") && codes(r).includes("EDITED_ON_POSTER"), "an unsupported edit is still flagged");
  ok(/data-edited="true"/.test(readFileSync(p, "utf8")), "mark was cleared without support");
  // Put the supported value back by hand: still flagged without the flag, cleared with it.
  writeFileSync(p, readFileSync(p, "utf8").replace('data-original="16">22', 'data-original="15">16'));
  r = run("claims.mjs", [p, "--json"]);
  eq(r.code, 3, "exit code without --accept-edits"); ok(codes(r).includes("EDITED_ON_POSTER"), "flag kept");
  r = run("claims.mjs", [p, "--accept-edits", "--json"]);
  eq(r.code, 0, "exit code with --accept-edits"); ok(!/data-claim="N-test"[^>]*data-edited/.test(readFileSync(p, "utf8")), "mark not cleared");
});
test("claims: a wrong derived value fails", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "Gain").value = "+0.40"; });
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("DERIVED_MISMATCH"), "DERIVED_MISMATCH");
});
test("claims: a formula with anything but numbers and operators is refused", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "Gain").derived.formula = "process.exit(7)"; });
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(r.code !== 7, "formula ran"); ok(codes(r).includes("DERIVED_FORMULA"), "DERIVED_FORMULA");
});
test("claims: a dropped qualifier fails", () => {
  const d = workdir();
  edit(join(d, "poster.html"), "Plain lookup recall", "Plain lookup recall");
  const p = join(d, "poster.html");
  writeFileSync(p, readFileSync(p, "utf8").replace("; LLM-assisted <span data-claim=\"Recall-LLM\">0.91</span> (exploratory)", "; LLM-assisted <span data-claim=\"Recall-LLM\">0.91</span>"));
  const r = run("claims.mjs", [p, "--json"]);
  ok(codes(r).includes("QUALIFIER_DROPPED"), "QUALIFIER_DROPPED");
});
test("claims: a missing source is NOT VERIFIED, never a pass", () => {
  const d = workdir();
  rmSync(join(d, "source"), { recursive: true });
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.code, 3, "exit code"); eq(check(r, "evidence").state, "NOT_VERIFIED", "evidence");
});
test("claims: a source path outside the sources folder is not read", () => {
  const d = workdir();
  editClaims(d, (x) => { claim(x, "N-test").source.file = "../poster.html"; });
  const r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("SOURCE_UNAVAILABLE"), "SOURCE_UNAVAILABLE");
});
test("claims: a sibling folder with the same prefix, or a link out of the sources folder, is not read", () => {
  const d = workdir();
  // "source2" starts with "source": a plain prefix test would let this through.
  cpSync(join(d, "source"), join(d, "source2"), { recursive: true });
  editClaims(d, (x) => { claim(x, "N-test").source.file = "../source2/README.md"; });
  let r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("SOURCE_UNAVAILABLE"), "sibling folder was read");
  editClaims(d, (x) => { claim(x, "N-test").source.file = "link.md"; });
  symlinkSync(join(d, "source2", "README.md"), join(d, "source", "link.md"));
  r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(codes(r).includes("SOURCE_UNAVAILABLE"), "symbolic link out of the folder was read");
});
test("claims: a poster with numbers and no claims.json fails", () => {
  const d = workdir();
  rmSync(join(d, "claims.json"));
  eq(run("claims.mjs", [join(d, "poster.html"), "--json"]).code, 1, "exit code");
});

/* ---------- 3. Figures: figures.mjs ---------- */
test("figures --check: the fixture's figures match their hashes", () => {
  const r = run("figures.mjs", ["--check", join(FIX, "poster.html"), "--json"]);
  eq(r.code, 0, "exit code"); eq(r.json.state, "PASS", "state");
});
test("figures --check: a changed figure fails", () => {
  const d = workdir();
  const f = join(d, "fig", "link-recall.png"); const b = readFileSync(f); b[b.length - 20] ^= 0xff; writeFileSync(f, b);
  const r = run("figures.mjs", ["--check", join(d, "poster.html"), "--json"]);
  eq(r.code, 1, "exit code"); ok(r.json.items.some((i) => /SHA-256 differs/.test(i.detail)), "hash message");
});
test("figures --check: an unlisted or remote figure fails", () => {
  const d = workdir();
  edit(join(d, "poster.html"), 'src="fig/link-recall.png"', 'src="https://example.com/x.png"');
  eq(run("figures.mjs", ["--check", join(d, "poster.html"), "--json"]).code, 1, "exit code");
});
test("figures: manifest paths are relative, so no local folder names leak", () => {
  const m = JSON.parse(readFileSync(join(FIX, "fig", "figures.json"), "utf8"));
  for (const i of m.inputs) ok(!i.path.startsWith("/") && !/^[A-Za-z]:\\/.test(i.path), `absolute path ${i.path}`);
});
test("figures: PDF figures found by caption, with page and box; hand crop recorded; reruns merge", async () => {
  const d = workdir();
  const pdf = join(d, "paper.pdf");
  await makePdf(pdf, d);
  const r = run("figures.mjs", [pdf, "--out", join(d, "out"), "--json"]);
  eq(r.code, 0, "exit code");
  const got = r.json.figures.filter((f) => f.kind === "pdf-crop");
  ok(got.length >= 2, `found ${got.length} figures`);
  ok(got.every((f) => f.origin.page >= 1 && f.origin.bbox_pt.length === 4), "page and box");
  ok(r.json.warnings.some((w) => /Figure 3/.test(w)), "reports the mentioned Figure 3 that has no caption");
  const r2 = run("figures.mjs", [pdf, "--out", join(d, "out"), "--crop", "1:72,72,300,200", "--name", "hand", "--json"]);
  eq(r2.code, 0, "crop exit code");
  const all = JSON.parse(readFileSync(join(d, "out", "figures.json"), "utf8")).figures;
  ok(all.some((f) => f.kind === "pdf-crop-manual" && f.origin.page === 1), "manual crop recorded");
  ok(all.filter((f) => f.kind === "pdf-crop").length === got.length, "earlier records kept");
  // The same crop again at another resolution keeps its record: id, box, caption, number and kind.
  const one = all.find((f) => f.origin.number === 1);
  const r3 = run("figures.mjs", [pdf, "--out", join(d, "out"), "--redo", "figure-1", "--dpi", "300", "--json"]);
  eq(r3.code, 0, "redo exit code");
  const again = r3.json.figures.find((f) => f.file === one.file);
  eq(again.id, one.id, "id kept"); eq(again.kind, "pdf-crop", "still an automatic crop"); eq(again.origin.caption, one.origin.caption, "caption kept");
  eq(JSON.stringify(again.origin.bbox_pt), JSON.stringify(one.origin.bbox_pt), "same box"); eq(again.origin.dpi, 300, "new resolution recorded");
  ok(again.pixels[0] < one.pixels[0] * 0.6, `fewer pixels at 300 dpi (${one.pixels[0]} to ${again.pixels[0]})`);
  eq(r3.json.figures.length, all.length, "nothing else added or dropped");
  eq(run("figures.mjs", [pdf, "--out", join(d, "out"), "--redo", "figure-9"]).code, 2, "an unknown figure is refused");
  // The list of figures is a file like any other: a name in it that leaves the folder is not written to.
  const listed = join(d, "out", "figures.json"), l = JSON.parse(readFileSync(listed, "utf8"));
  for (const name of ["../away.png", join(d, "away.png"), "..\\away.png"]) {
    l.figures.find((f) => f.origin.number === 1).file = name; writeFileSync(listed, JSON.stringify(l));
    eq(run("figures.mjs", [pdf, "--out", join(d, "out"), "--redo", "1"]).code, 2, `exit code for ${name}`); ok(!existsSync(join(d, "away.png")), `written: ${name}`);
  }
}, ["browser", "poppler"]);

test("figures: a wrapped figure keeps to its own width; a caption without a colon is found; a heading above a figure is left out", async () => {
  const d = workdir();
  const pw = lib.loadPlaywright([ROOT, HERE]);
  const para = (n) => `<p>${"This paragraph of running text describes the evaluation of entity extraction from historical pages in some detail. ".repeat(n)}</p>`;
  writeFileSync(join(d, "paper.html"), `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font: 10pt/1.4 "DejaVu Serif", Georgia, serif; margin: 0; text-align: justify; } section { padding: 1in; break-after: page; }
    img { width: 100%; display: block; } .cap { font-size: 10pt; margin: 4pt 0 0; } h2 { font: bold 12pt "DejaVu Serif", serif; margin: 14pt 0 8pt; }
    .wrap { float: right; width: 42%; margin: 0 0 6pt 14pt; } .full { width: 70%; margin: 0 auto; }
  </style></head><body>
  <section>${para(2)}<div class="wrap"><img src="fig/f1-by-text.png"><p class="cap">Figure 1: Value F1 by input text on the locked test pages, shown beside the text.</p></div>${para(7)}</section>
  <section>${para(2)}<h2>4.4&emsp;Efficiency Trade-Offs</h2><div class="full"><img src="fig/link-recall.png"></div><p class="cap">Figure 2 Link recall with a plain lookup, set without a colon after the number.</p>${para(3)}</section>
  </body></html>`);
  const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" }); const pg = await b.newPage();
  await pg.goto(pathToFileURL(join(d, "paper.html")).href); await pg.pdf({ path: join(d, "paper.pdf"), format: "A4" }); await b.close();
  printedInFixtureFont(join(d, "paper.pdf"));
  const r = run("figures.mjs", [join(d, "paper.pdf"), "--out", join(d, "out"), "--json"]);
  eq(r.code, 0, "exit code");
  const fig = (n) => r.json.figures.find((f) => f.origin.number === n);
  ok(fig(1), "the wrapped Figure 1 is found");
  const [x0, , x1] = fig(1).origin.bbox_pt;
  ok(x0 > 250 && x1 - x0 < 260, `Figure 1 is cropped to its own column, not the page width (x ${x0}..${x1})`);
  ok(fig(2), "Figure 2, whose caption has no colon, is found");
  const text = execFileSync("pdftotext", ["-f", "2", "-l", "2", "-x", "0", "-y", String(Math.round(fig(2).origin.bbox_pt[1])), "-W", "600", "-H", String(Math.round(fig(2).origin.bbox_pt[3] - fig(2).origin.bbox_pt[1])), join(d, "paper.pdf"), "-"], { encoding: "utf8" });
  ok(!/Efficiency Trade-Offs|running text/.test(text), `Figure 2's crop holds neither the heading nor the paragraph above it: "${text.trim().slice(0, 80)}"`);
}, ["browser", "poppler"]);

test("render --json: a report larger than a pipe's buffer arrives whole when the reader is slow", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  // Many tagged numbers make a long report.
  writeFileSync(p, readFileSync(p, "utf8").replace(/<\/main>/, `<p hidden>${Array.from({ length: 700 }, (_, i) => `<span data-claim="Z${i}">${i}.5</span>`).join(" ")}</p></main>`));
  const r = spawnSync("sh", ["-c", `node "${join(SKILL, "scripts", "render.mjs")}" "${p}" --layout keep --dry-run --no-png --json | (sleep 1; cat)`], { encoding: "utf8", maxBuffer: 1 << 26, cwd: ROOT, env: { ...process.env, NODE_PATH: [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter) } });
  ok(r.stdout.length > 70000, `the report is long enough to test (${r.stdout.length} bytes)`);
  let parsed = null; try { parsed = JSON.parse(r.stdout); } catch {}
  ok(parsed && parsed.checks, "the whole report parses");
}, ["browser"]);

test("figures: a crop that takes in sentences of text is marked for a look, not ticked", async () => {
  const d = workdir();
  const pw = lib.loadPlaywright([ROOT, HERE]);
  const para = (n) => `<p>${"This paragraph of running text describes the evaluation of entity extraction from historical pages in some detail. ".repeat(n)}</p>`;
  const sub = (k) => `<p>(${k}) We plot the validation loss across training steps on the speedrun across six different random seeds, computed on long context windows of tokens.</p>`;
  writeFileSync(join(d, "paper.html"), `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font: 10pt/1.4 "DejaVu Serif", Georgia, serif; margin: 0; text-align: justify; } section { padding: 1in; break-after: page; }
    img { width: 60%; display: block; margin: 12pt auto 6pt; } p { margin: 0 0 6pt; } .subs { display: grid; grid-template-columns: 1fr 1fr; gap: 14pt; }
  </style></head><body>
  <section>${para(2)}<img src="fig/f1-by-text.png"><div class="subs">${sub("a")}${sub("b")}</div><p>Figure 1: Training results across two tasks.</p>${para(3)}</section>
  <section>${para(2)}<img src="fig/link-recall.png"><p>Figure 2: Link recall with a plain lookup.</p>${para(3)}</section>
  </body></html>`);
  const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" }); const pg = await b.newPage();
  await pg.goto(pathToFileURL(join(d, "paper.html")).href); await pg.pdf({ path: join(d, "paper.pdf"), format: "A4" }); await b.close();
  printedInFixtureFont(join(d, "paper.pdf"));
  const r = run("figures.mjs", [join(d, "paper.pdf"), "--out", join(d, "out"), "--json"]);
  const fig = (n) => r.json.figures.find((f) => f.origin.number === n);
  ok(fig(1) && /sentence text/.test(fig(1).origin.doubt || ""), `Figure 1 carries a doubt: ${JSON.stringify(fig(1)?.origin).slice(0, 200)}`);
  ok(fig(2) && !fig(2).origin.doubt, "Figure 2, a clean crop, carries none");
  const out = run("figures.mjs", [join(d, "paper.pdf"), "--out", join(d, "out2")]).out;
  ok(/^\? figure-1\.png/m.test(out) && /^✓ figure-2\.png/m.test(out), "the list shows ? for the first and a tick for the second");
}, ["browser", "poppler"]);

/* ---------- 4. Layout and print: render.mjs ---------- */
const mm = (r) => (r.json.checks.find((c) => c.id === "print-size").detail.match(/([\d.]+) × ([\d.]+) mm/) || []).slice(1).map(Number);
for (const [size, w, h] of [["A1-portrait", 594, 841], ["48x36in", 1219.2, 914.4], ["140x90cm", 1400, 900]]) {
  test(`render: PDF is exactly ${size}`, () => {
    const d = workdir();
    const r = run("render.mjs", [join(d, "poster.html"), "--size", size, "--no-png", "--json"]);
    eq(check(r, "print-size").state, "PASS", "print-size");
    const [pw, ph] = mm(r); ok(Math.abs(pw - w) < 0.5 && Math.abs(ph - h) < 0.5, `PDF ${pw} × ${ph} mm`);
    eq(check(r, "overflow").state, "PASS", "overflow");
  }, ["browser"]);
}
test("render: bleed adds 3 mm on every side", () => {
  const d = workdir();
  const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--bleed", "3mm", "--no-png", "--json"]);
  const [pw, ph] = mm(r); ok(Math.abs(pw - 600) < 0.6 && Math.abs(ph - 847) < 0.6, `PDF ${pw} × ${ph} mm`);
}, ["browser"]);
test("render: type too large is caught as overflow", () => {
  const d = workdir();
  const p = join(d, "poster.html"); writeFileSync(p, readFileSync(p, "utf8").replace(/(<body[^>]*--scale:\s*)[\d.]+/, "$12.2"));
  const r = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  eq(r.code, 1, "exit code"); eq(check(r, "overflow").state, "FAIL", "overflow");
}, ["browser"]);
test("render: a squeezed figure fails figure-size", () => {
  const d = workdir();
  const p = join(d, "poster.html"); writeFileSync(p, readFileSync(p, "utf8").replace(/--rows:[^;"]*/, "--rows: 1fr 0.05fr 1fr"));
  const r = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  eq(check(r, "figure-size").state, "FAIL", "figure-size");
}, ["browser"]);
test("render: a web image is never requested, and fails the images check", async () => {
  // A local web server stands in for the internet: rendering must not send it a single request.
  const http = await import("node:http");
  let hits = 0;
  const server = http.createServer((req, res) => { hits++; res.writeHead(200, { "content-type": "image/png" }); res.end(readFileSync(join(FIX, "fig", "link-recall.png"))); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}/x.png`;
  try {
    const d = workdir();
    edit(join(d, "poster.html"), 'src="fig/link-recall.png"', `src="${url}"`);
    const r = await new Promise((done) => {
      const c = spawn(process.execPath, [join(SCRIPTS, "render.mjs"), join(d, "poster.html"), "--layout", "keep", "--dry-run", "--no-png", "--json"], { env: { ...process.env, NODE_PATH: [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter) } });
      let out = ""; c.stdout.on("data", (x) => (out += x)); c.on("close", () => { try { done({ json: JSON.parse(out) }); } catch { done({ json: null }); } });
    });
    eq(hits, 0, "requests that reached the web server");
    eq(check(r, "images").state, "FAIL", "images");
  } finally { server.close(); }
}, ["browser"]);
test("render: with no browser, nothing is rendered, nothing is deleted, and the result is NOT VERIFIED", () => {
  const d = workdir();
  writeFileSync(join(d, "poster.pdf"), "the person's own file");
  const r = run("render.mjs", [join(d, "poster.html"), "--no-playwright", "--json"]);
  eq(r.code, 3, "exit code"); eq(r.json.engine, "none", "engine");
  eq(check(r, "overflow").state, "NOT_VERIFIED", "overflow");
  eq(readFileSync(join(d, "poster.pdf"), "utf8"), "the person's own file", "existing PDF");
  ok(!/findChrome|print-to-pdf|--no-sandbox/.test(readFileSync(join(SCRIPTS, "render.mjs"), "utf8") + readFileSync(join(SCRIPTS, "lib.mjs"), "utf8")), "a direct browser fallback is still in the code");
});
test("render: --dry-run changes and deletes nothing, even with outputs already there", () => {
  const d = workdir();
  writeFileSync(join(d, "poster.pdf"), "old pdf"); writeFileSync(join(d, "poster-preview.png"), "old png"); writeFileSync(join(d, "poster-report.json"), "{}");
  const before = readdirSync(d).sort().join(",");
  const r = run("render.mjs", [join(d, "poster.html"), "--preset", "columns-2", "--dry-run", "--json"]);
  eq(check(r, "print-size").state, "PASS", "print size is still checked");
  eq(readdirSync(d).sort().join(","), before, "files in the folder");
  eq(readFileSync(join(d, "poster.pdf"), "utf8"), "old pdf", "existing PDF"); eq(readFileSync(join(d, "poster-report.json"), "utf8"), "{}", "existing report");
}, ["browser"]);
test("render: a file it did not write is kept as .bak; its own earlier output is replaced", () => {
  const d = workdir();
  writeFileSync(join(d, "poster.pdf"), "the person's own file");
  let r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png", "--json"]);
  eq(readFileSync(join(d, "poster.pdf.bak"), "utf8"), "the person's own file", "backup");
  ok(readFileSync(join(d, "poster.pdf")).subarray(0, 4).toString() === "%PDF", "new PDF in place");
  r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png", "--json"]);
  eq(r.json.backups.length, 0, "backups on the second run"); ok(!existsSync(join(d, "poster.pdf.bak-2")), "second backup made");
}, ["browser"]);
test("render: a poster with another script, a handler or a frame is refused, not rendered", () => {
  for (const [what, inject] of [["script", "<script>document.title='x'</script>"], ["handler", '<p onclick="1">x</p>'], ["frame", '<iframe src="about:blank"></iframe>'], ["javascript link", '<a href="javascript:1">x</a>']]) {
    const d = workdir();
    edit(join(d, "poster.html"), "</main>", `${inject}</main>`);
    const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--json"]);
    eq(check(r, "active-content").state, "FAIL", `${what}: active-content`); eq(r.json.engine, "none", `${what}: rendered anyway`);
    ok(!existsSync(join(d, "poster.pdf")), `${what}: a PDF was written`);
  }
}, ["browser"]);
test("render: active content is refused however it is written, and the policy comes first in the head", () => {
  const start = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>t</title></head><body>', end = "</body></html>";
  const clean = (body) => lib.activeContent(lib.withPolicy(start + body + end));
  for (const [what, body] of [["upper case", '<P ONCLICK="1">x</P>'], ["slash as separator", '<img/src="a.png"/onload="1">'], ["no-break space", '<p title=a\u00a0b="c onclick=1 d="e">x</p>'], ["encoded link", '<a href="java&#115;cript&colon;1">x</a>'], ["link with a line break", '<a href="java\nscript:1">x</a>'],
    ["form target", '<button formaction="javascript:1">x</button>'], ["animated link", '<svg><a><set attributeName="href" to="javascript:1"/></a></svg>'], ["in a comment", "<!-- <script>1</script> -->"], ["in a style", "<style>/* <script>1</script> */</style>"], ["noscript", "<noscript>x</noscript>"], ["other character set", '<meta charset="utf-16">']])
    ok(clean(body).length > 0, `${what}: not reported`);
  for (const body of ["<p>p &lt; 0.05, on = 3, a &lt;script&gt; tag in text</p>", '<a href="https://example.org/on=1">x</a>', "<p>if a <b>b</b> and c</p>", '<img src="fig/a.png" alt="onset = 5">', "<style>.a > .b { color: red }</style>"])
    eq(clean(body).join(), "", `plain content reported: ${body}`);
  ok(/^<!doctype html>\n<html lang="en"><head>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy"/.test(lib.withPolicy(start + end)), "the policy is not the first thing after the character set");
  ok(lib.activeContent(lib.withPolicy(`<!-- note -->${start}${end}`)).some((f) => /safe place/.test(f)), "text before the document start was accepted");
  eq(lib.withPolicy(lib.withPolicy(start + end)), lib.withPolicy(start + end), "adding the policy twice");
});
test("portable: only images in the poster's own folder are embedded", () => {
  const d = workdir(), away = mkdtempSync(join(tmpdir(), "ap-eval-away-")); temps.push(away);
  cpSync(join(d, "fig", "link-recall.png"), join(away, "other.png")); writeFileSync(join(away, "notes.txt"), "private notes, not an image");
  const go = (src) => { edit(join(d, "poster.html"), "</main>", `<img src="${src}" alt="x"></main>`); const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-pdf", "--no-png", "--portable", "--draft", "--json"]); edit(join(d, "poster.html"), `<img src="${src}" alt="x">`, ""); return check(r, "portable"); };
  symlinkSync(join(away, "other.png"), join(d, "fig", "linked.png")); writeFileSync(join(d, "fig", "text.png"), "private notes, not an image");
  for (const [src, why] of [["fig/linked.png", /outside the poster's folder/], ["file://" + join(away, "other.png"), /could not embed|outside/], ["fig/text.png", /not an image/]]) {
    const c = go(src); eq(c?.state, "FAIL", `${src}: portable`); ok(why.test(c.detail), `${src}: ${c.detail}`);
  }
}, ["browser"]);
test("render: only a script that is the template's own, letter for letter, is accepted or allowed by the policy", () => {
  const own = readFileSync(join(SCRIPTS, "..", "assets", "poster.html"), "utf8").match(/<script id="poster-script">[\s\S]*?<\/script>/)[0];
  const page = (script) => lib.withPolicy(`<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>t</title></head><body>${script}</body></html>`);
  eq(lib.activeContent(page(own)).join(), "", "the template's own script was refused"); ok(/script-src 'sha256-/.test(page(own)), "the template's own script is not allowed by the policy");
  const other = '<script id="poster-script">document.title = 1</script>', policy = '<meta http-equiv="Content-Security-Policy" content="x">';
  // Whatever the policy step removes, and wherever, what is left must not become an accepted script.
  const cases = [other, own.replace("</script>", ";1</script>"), own + own, own.replace("<script id", "<script  id"), ...Array.from({ length: 27 }, (_, i) => other.slice(0, i) + policy + other.slice(i))];
  for (const c of cases) { const h = page(c); ok(lib.activeContent(h).length > 0 || !/<script[\s/>]/i.test(h), `accepted: ${c.slice(0, 90)}`); if (!c.includes(own)) ok(/script-src 'none'/.test(h), `allowed by the policy: ${c.slice(0, 90)}`); }
});
test("render: everything this repository ships, with Windows line ends or a byte-order mark, is plain content", () => {
  for (const f of [join(SKILL, "assets", "poster.html"), join(FIX, "poster.html"), join(ROOT, "examples", "bioevidencebench", "poster.html"), join(ROOT, "examples", "bioevidencebench", "poster-portable.html")]) {
    // An older poster carries an older script: render.mjs puts the template's in first, and so does this.
    const own = readFileSync(join(SKILL, "assets", "poster.html"), "utf8").match(/<script id="poster-script">[\s\S]*?<\/script>/)[0], s = readFileSync(f, "utf8").replace(/<script id="poster-script">[\s\S]*?<\/script>/, () => own);
    for (const h of [s, s.replace(/\r?\n/g, "\r\n"), "\uFEFF" + s]) eq(lib.activeContent(lib.withPolicy(h)).join("; "), "", relative(ROOT, f));
  }
  const t = readFileSync(join(SKILL, "assets", "poster.html"), "utf8"), scan = (x) => lib.activeContent(lib.withPolicy(t.replace("</main>", () => `${x}</main>`))).join("; ");
  for (const x of ["<p>a < b, p<0.05, n<30, <5%</p>", "<pre>&lt;script&gt;1&lt;/script&gt;</pre>", "<style>.a>.b::before{content:'<'}</style>", "<math><mi>a</mi><mo>&lt;</mo><mi>b</mi></math>", '<p data-only="1" title="one">x</p>']) eq(scan(x), "", `plain content reported: ${x}`);
});
test("render: an attribute left open just before the plugin's script does not hide its tag from the check", () => {
  const t = readFileSync(join(SKILL, "assets", "poster.html"), "utf8");
  for (const tag of ["<iframe title=\"", "<iframe title='", "<p onclick=1 title=\""])
    ok(lib.activeContent(lib.withPolicy(t.replace('<script id="poster-script">', (m) => tag + m))).length, `not reported: ${tag}`);
});
test("render: an image address that is a folder, broken or not a picture gives a report, and no hash of it", () => {
  const d = workdir(); writeFileSync(join(d, "notes.txt"), "private");
  edit(join(d, "poster.html"), "</main>", '<img src="fig" alt="a"><img src="fig/100%.png" alt="b"><img src="notes.txt" alt="c"></main>');
  const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--json"]); ok(r.json, `no report: ${r.err?.slice(0, 200)}`);
  const at = (src) => r.json.source.images.find((i) => i.src === src); for (const src of ["fig", "fig/100%.png", "notes.txt"]) eq(at(src)?.sha256 ?? null, null, src);
  ok(r.json.source.images.some((i) => /^[0-9a-f]{64}$/.test(i.sha256)), "real pictures keep their hash");
}, ["browser"]);
test("looks, drafts and tables: a link under the name of a result is replaced, not followed", () => {
  const top = mkdtempSync(join(tmpdir(), "ap-eval-")), d = join(top, "poster"), away = join(top, "away"); temps.push(top);
  cpSync(FIX, d, { recursive: true }); mkdirSync(away); mkdirSync(join(d, "variants")); cpSync(join(d, "poster.html"), join(d, "b.html"));
  const link = (at) => { const n = at.replace(/\W/g, "-"); symlinkSync(join(away, n), join(d, at)); }; // nothing is there yet: anything that appears was written through a link
  for (const at of ["variants/index.html", "variants/index.png", "variants/A.html", "variants/A.png", "variants/variants.json", "poster.before-A.html", "index.html", "index.png"]) link(at);
  eq(run("variants.mjs", [join(d, "poster.html"), "--count", "1"]).code, 0, "looks"); eq(run("variants.mjs", ["pick", join(d, "poster.html"), "A"]).code, 0, "pick");
  run("drafts.mjs", [join(d, "poster.html"), join(d, "b.html"), "--layout", "keep"]);
  eq(readdirSync(away).join(), "", "written outside the folder"); ok(existsSync(join(d, "index.html")) && existsSync(join(d, "variants", "A.html")), "the results are missing");
  const linked = readdirSync(d, { recursive: true }).filter((n) => lstatSync(join(d, n)).isSymbolicLink()); eq(linked.join(), "", "links left");
}, ["browser"]);
test("figures: a named image that is a link to a file somewhere else is not copied", () => {
  const top = mkdtempSync(join(tmpdir(), "ap-eval-")), d = join(top, "in"); temps.push(top); mkdirSync(d);
  writeFileSync(join(top, "private.txt"), "private"); symlinkSync(join(top, "private.txt"), join(d, "a.png")); cpSync(join(FIX, "fig", "link-recall.png"), join(d, "b.png")); symlinkSync("b.png", join(d, "c.png"));
  ok(run("figures.mjs", [join(d, "a.png"), "--out", join(top, "out")]).code !== 0, "exit code"); ok(!existsSync(join(top, "out", "a.png")), "it was copied");
  eq(run("figures.mjs", [join(d, "b.png"), join(d, "c.png"), "--out", join(top, "out")]).code, 0, "a file, and a link beside it");
});
test("offline: a window opened by the page is held to the same rule as the page", async () => {
  const http = await import("node:http"), seen = [], server = http.createServer((q, a) => { seen.push(q.url); a.end("x"); }); await new Promise((go) => server.listen(0, "127.0.0.1", go));
  const browser = await lib.loadPlaywright().chromium.launch(AS_ROOT ? { args: ["--no-sandbox"] } : {});
  try {
    const d = workdir(); writeFileSync(join(d, "a.html"), "<p>a</p>");
    const page = await lib.offline(await browser.newPage()); await page.goto(pathToFileURL(join(d, "a.html")).href);
    await page.evaluate((u) => { window.open(u); }, `http://127.0.0.1:${server.address().port}/popup`); await page.waitForTimeout(500);
    eq(seen.join(), "", "requests that arrived");
    eq(await page.evaluate((u) => new Promise((go) => { const w = new WebSocket(u); w.onmessage = () => go("message"); w.onclose = w.onerror = () => go("closed"); }), `ws://127.0.0.1:${server.address().port}/ws`), "closed", "web socket"); eq(seen.join(), "", "requests that arrived after the web socket");
    writeFileSync(join(d, "b.html"), "<title>second file</title>"); await page.evaluate((u) => { location.href = u; }, pathToFileURL(join(d, "b.html")).href).catch(() => {}); await page.waitForTimeout(500);
    ok(!/second file/.test(await page.title()) && !/b\.html$/.test(page.url()), `the page moved on to another file: ${page.url()}`);
  } finally { await browser.close(); server.close(); }
}, ["browser"]);
test("render: output names that are links are replaced, not followed, and an old report cannot remove other files", () => {
  const d = workdir(), away = mkdtempSync(join(tmpdir(), "ap-eval-away-")); temps.push(away);
  const kept = ["a.pdf", "b.png", "c.json", "d.html"].map((n) => join(away, n)); for (const f of kept) writeFileSync(f, "keep me");
  symlinkSync(kept[0], join(d, "poster.pdf")); symlinkSync(kept[1], join(d, "poster-preview.png")); symlinkSync(kept[2], join(d, "poster-report.json")); symlinkSync(join(away, "new.pdf"), join(d, "poster.pdf.bak"));
  const own = join(d, "notes.txt"); writeFileSync(own, "keep me");
  writeFileSync(join(d, "poster-draft-report.json"), JSON.stringify({ outputs: { html: { path: kept[3], sha256: lib.sha256File(kept[3]) }, pdf: { path: "notes.txt", sha256: lib.sha256File(own) } } }));
  const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--json"]); eq(r.code, 0, "exit code");
  for (const f of [...kept, own]) ok(existsSync(f) && readFileSync(f, "utf8") === "keep me", `${relative(d, f)} was changed or removed`);
  ok(!existsSync(join(away, "new.pdf")), "a backup was written through a link"); ok(!lstatSync(join(d, "poster.pdf")).isSymbolicLink() && statSync(join(d, "poster.pdf")).size > 1000, "the PDF is not a file of its own");
}, ["browser"]);
test("output links: figures, a picked look and the drafts page never write through a link", () => {
  const d = workdir(), away = mkdtempSync(join(tmpdir(), "ap-eval-away-")); temps.push(away);
  const kept = ["a.json", "b.png", "c.html", "d.html", "e.png"].map((n) => join(away, n)); for (const f of kept) writeFileSync(f, "keep me");
  mkdirSync(join(d, "out")); symlinkSync(kept[0], join(d, "out", "figures.json")); symlinkSync(kept[1], join(d, "out", "link-recall.png"));
  eq(run("figures.mjs", [join(d, "fig", "link-recall.png"), "--out", join(d, "out")]).code, 0, "figures exit code"); ok(existsSync(join(d, "out", "link-recall-2.png")), "the figure was not saved under another name");
  mkdirSync(join(d, "variants")); cpSync(join(d, "poster.html"), join(d, "variants", "A.html")); symlinkSync(kept[2], join(d, "poster.before-A.html"));
  eq(run("variants.mjs", ["pick", join(d, "poster.html"), "A"]).code, 0, "pick exit code"); ok(statSync(join(d, "poster.before-A.html")).size > 1000, "no backup");
  mkdirSync(join(d, "drafts")); for (const n of ["1", "2"]) cpSync(join(d, "poster.html"), join(d, `p${n}.html`));
  symlinkSync(kept[3], join(d, "drafts", "index.html")); symlinkSync(kept[4], join(d, "drafts", "index.png"));
  run("drafts.mjs", [join(d, "p1.html"), join(d, "p2.html"), "--out", join(d, "drafts", "index.html")]);
  ok(!lstatSync(join(d, "drafts", "index.html")).isSymbolicLink(), "the drafts page is still a link");
  for (const f of kept) eq(readFileSync(f, "utf8"), "keep me", `${f} was written through a link`);
}, ["browser"]);
test("links: a poster that is a link is replaced on saving, and a named image that links out of its folder is refused", () => {
  const top = mkdtempSync(join(tmpdir(), "ap-eval-")), d = join(top, "poster"), away = join(top, "away.html"); temps.push(top);
  cpSync(FIX, d, { recursive: true }); const html = join(d, "poster.html"), before = readFileSync(html, "utf8"); writeFileSync(away, before); rmSync(html); symlinkSync(away, html);
  mkdirSync(join(d, "variants")); writeFileSync(join(d, "variants", "A.html"), before.replace("</title>", " look</title>"));
  eq(run("variants.mjs", ["pick", html, "A"]).code, 0, "pick exit code"); eq(readFileSync(away, "utf8"), before, "the linked file after pick"); ok(!lstatSync(html).isSymbolicLink(), "still a link after pick");
  rmSync(html); symlinkSync(away, html); eq(run("render.mjs", [html, "--layout", "auto"]).code, 0, "render exit code"); eq(readFileSync(away, "utf8"), before, "the linked file after rendering");
  writeFileSync(join(top, "private.txt"), "private"); symlinkSync(join(top, "private.txt"), join(d, "a.png")); symlinkSync("link-recall.png", join(d, "fig", "same.png"));
  ok(run("figures.mjs", [join(d, "a.png"), "--out", join(top, "out")]).code !== 0, "a link out of the folder was taken"); ok(!existsSync(join(top, "out", "a.png")), "it was copied");
  eq(run("figures.mjs", [join(d, "fig", "same.png"), "--out", join(top, "out")]).code, 0, "a link to a file beside it");
}, ["browser"]);
test("figures: a LaTeX figure outside the named folder is listed, not copied", () => {
  const d = mkdtempSync(join(tmpdir(), "ap-eval-")); temps.push(d);
  mkdirSync(join(d, "paper", "fig"), { recursive: true });
  cpSync(join(FIX, "fig", "link-recall.png"), join(d, "other.png")); cpSync(join(FIX, "fig", "f1-by-text.png"), join(d, "paper", "fig", "in.png"));
  writeFileSync(join(d, "paper", "m.tex"), "\\begin{figure}\\includegraphics{../other.png}\\end{figure}\n\\includegraphics{fig/in.png}");
  run("figures.mjs", [join(d, "paper"), "--out", join(d, "out")]);
  eq(readdirSync(join(d, "out")).filter((n) => n.endsWith(".png")).join(), "in.png", "copied files");
  ok(/outside the LaTeX folder/.test(readFileSync(join(d, "out", "figures.json"), "utf8")), "the skipped figure is not explained");
  run("figures.mjs", [d, "--out", join(d, "out2")]);
  ok(readdirSync(join(d, "out2")).includes("other.png"), "naming the folder above does not include it");
});
test("claims: a number in a QR code's caption is checked", () => {
  const d = workdir();
  edit(join(d, "poster.html"), "</main>", '<div class="qr"><img src="fig/link-recall.png" alt="x"><p>Recall is 97.31% in the full paper</p></div></main>');
  const r = run("claims.mjs", [join(d, "poster.html"), "--claims", join(d, "claims.json"), "--json"]);
  eq(r.code, 1, "exit code"); ok(codes(r).includes("UNTRACED_NUMBER") && /97\.31/.test(r.out), "the caption's number was not reported");
});
test("sandbox: every switch that weakens the sandbox is recognised in the browser's own command line", async () => {
  // A stand-in for Playwright whose browser reports the given command line.
  const pw = (line) => ({ chromium: { launch: async () => ({ newBrowserCDPSession: async () => ({ send: async () => ({ arguments: line }), detach: async () => {} }), close: async () => {} }) } });
  const on = async (...line) => { try { return (await lib.launchBrowser(pw(["chrome", ...line]))).sandboxed; } catch { return false; } };
  eq(await on("--enable-automation", "--disable-gpu-sandbox"), true, "an ordinary command line");
  for (const flag of ["--no-sandbox", "-no-sandbox", " --no-sandbox", "--no-sandbox=1", "--disable-sandbox", "--disable-seccomp-filter-sandbox", "--disable-namespace-sandbox", "--single-process"]) eq(await on(flag), false, `sandboxed with ${flag}`);
});
test("packages: a HOME that is not a full path, or no HOME, never points into the poster's folder and stops nothing", () => {
  const d = workdir(), note = join(d, "LOADED");
  for (const n of PACKAGES) { standIn(d, n, note); standIn(join(d, ".academic-poster"), n, note); }
  for (const HOME of [".", "", "./"]) {
    run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--dry-run"], { cwd: d, env: { NODE_PATH: "", ...homeEnv(HOME) } }); ok(!existsSync(note), `loaded with HOME "${HOME}"`);
    eq(run("claims.mjs", [join(d, "poster.html"), "--json"], { cwd: d, env: homeEnv(HOME) }).code, 0, `claims.mjs with HOME "${HOME}"`);
  }
});
test("packages: Playwright's optional packages are not taken from a folder above it", () => {
  // The poster lies in the home folder itself, next to ~/.academic-poster.
  const d = workdir(), note = join(d, "LOADED"), env = installPlaywright(d);
  for (const n of ["bufferutil", "utf-8-validate"]) standIn(d, n, note);
  const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--dry-run", "--json"], { cwd: d, env });
  eq(r.json?.engine, "playwright", "engine"); ok(!existsSync(note), "an optional package was loaded from the poster's folder");
}, ["browser"]);
test("render: the request rule works with a Playwright that cannot block WebSockets itself", async () => {
  let rule = null; const context = { route: async (_, h) => { rule = h; } }, page = { context: () => context };
  ok((await lib.offline(page)) === page && rule, "the request rule was not set");
});
test("render: a base address on another computer is refused, and unclosed markup cannot hold up the scan", () => {
  const page = (head, body = "") => lib.withPolicy(`<!doctype html>\n<html lang="en"><head><meta charset="utf-8">${head}<title>t</title></head><body>${body}</body></html>`);
  ok(lib.activeContent(page('<base href="file://other-host/x/">')).length > 0, "base on another computer"); eq(lib.activeContent(page('<base href="file:///home/me/">')).join(), "", "local base");
  const t0 = Date.now(); ok(lib.activeContent(page("", "<a ".repeat(100000))).length > 0, "unclosed markup was accepted"); ok(Date.now() - t0 < 5000, `the scan took ${Date.now() - t0} ms`);
});
test("policy: a rendered poster carries a policy under which only the plugin's script runs and nothing loads from the web", async () => {
  const d = workdir();
  run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-pdf", "--no-png", "--json"]);
  const html = readFileSync(join(d, "poster.html"), "utf8");
  ok(/http-equiv="Content-Security-Policy"[^>]*default-src 'none'[^>]*script-src 'sha256-/.test(html), "policy missing from the written poster");
  // Open it the way a person would, with a second script and a web image added by someone else.
  const http = await import("node:http");
  let hits = 0;
  const server = http.createServer((req, res) => { hits++; res.end("x"); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  writeFileSync(join(d, "tampered.html"), html.replace("</main>", `<script>window.injected = true</script><img src="http://127.0.0.1:${server.address().port}/x.png"></main>`));
  const pw = lib.loadPlaywright([ROOT, HERE]); const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" }); const pg = await b.newPage();
  try {
    await pg.goto("file://" + join(d, "tampered.html"), { waitUntil: "load" }); await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => ({ injected: window.injected === true, poster: typeof window.poster === "object" }));
    eq(r.injected, false, "the added script ran"); eq(r.poster, true, "the plugin's own script did not run");
    eq(hits, 0, "requests that reached the web server");
  } finally { await b.close(); server.close(); }
}, ["browser"]);
test("portable: one HTML file, copied alone to an empty folder, opens offline, edits and saves with its images", async () => {
  const d = workdir();
  const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-pdf", "--no-png", "--portable", "--json"]);
  ok(r.json.outputs.portable, "no portable file reported");
  const alone = mkdtempSync(join(tmpdir(), "ap-eval-alone-")); temps.push(alone);
  cpSync(join(d, "poster-portable.html"), join(alone, "p.html"));
  const pw = lib.loadPlaywright([ROOT, HERE]); const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
  try {
    const open = async (file) => { const pg = await lib.offline(await b.newPage()); await pg.goto("file://" + file, { waitUntil: "load" }); await pg.waitForTimeout(200); return pg; };
    const imgs = (pg) => pg.evaluate(() => [...document.images].map((i) => i.complete && i.naturalWidth > 0));
    let pg = await open(join(alone, "p.html"));
    let st = await imgs(pg); ok(st.length >= 4 && st.every(Boolean), `images loaded: ${st}`);
    // Edit a title, switch the style, save, and open the saved file.
    const saved = await pg.evaluate(() => { document.querySelector(".panel h2").lastChild.textContent = "Edited title"; window.poster.applyStyle("editorial"); return window.poster.savedHtml(); });
    writeFileSync(join(alone, "saved.html"), saved);
    pg = await open(join(alone, "saved.html"));
    st = await imgs(pg); ok(st.length >= 4 && st.every(Boolean), "images lost after saving");
    const after = await pg.evaluate(() => ({ title: document.querySelector(".panel h2").textContent, style: window.poster.styleName() }));
    ok(after.title.includes("Edited title"), "edit lost"); eq(after.style, "editorial", "style after saving");
  } finally { await b.close(); }
}, ["browser"]);
test("sandbox: when not root, Chromium runs with its sandbox", () => {
  const root = typeof process.getuid === "function" && process.getuid() === 0;
  const r = run("render.mjs", [join(workdir(), "poster.html"), "--layout", "keep", "--dry-run", "--no-pdf", "--no-png", "--json"]);
  if (root || !argv.includes("--require-sandbox")) { ok(typeof r.json.browserSandbox === "boolean", "sandbox state not reported"); return; }
  eq(r.json.browserSandbox, true, "browserSandbox");
}, ["browser"]);
test("sandbox: when Chromium's sandbox cannot start, nothing is rendered unless the person allows it", () => {
  // A stand-in browser that starts only when told to run without its sandbox: what a system that refuses the
  // sandbox looks like to the plugin.
  const d = workdir(), real = lib.loadPlaywright().chromium.executablePath(), fake = join(d, "refuses-sandbox.sh");
  writeFileSync(fake, `#!/bin/sh\nfor a in "$@"; do [ "$a" = "--no-sandbox" ] && exec "${real}" "$@"; done\necho "No usable sandbox!" >&2\nexit 1\n`, { mode: 0o755 });
  writeFileSync(join(d, "poster.pdf"), "the person's own file");
  const before = readFileSync(join(d, "poster.html"), "utf8");
  let r = run("render.mjs", [join(d, "poster.html"), "--chrome", fake, "--json"], { env: { ACADEMIC_POSTER_ALLOW_UNSANDBOXED: "" } });
  eq(r.code, 3, "exit code"); eq(r.json.engine, "none", "engine"); eq(check(r, "overflow").state, "NOT_VERIFIED", "overflow");
  ok(/sandbox/i.test(check(r, "overflow").detail) && /ACADEMIC_POSTER_ALLOW_UNSANDBOXED/.test(check(r, "overflow").detail), "the report does not say what is needed");
  eq(readFileSync(join(d, "poster.pdf"), "utf8"), "the person's own file", "existing PDF"); eq(readFileSync(join(d, "poster.html"), "utf8"), before, "poster HTML");
  ok(!existsSync(join(d, "poster-preview.png")) && !existsSync(join(d, "poster-report.json")), "something was written");
  r = run("health.mjs", [join(d, "poster.html"), "--chrome", fake, "--json"], { env: { ACADEMIC_POSTER_ALLOW_UNSANDBOXED: "" } });
  eq(r.json.verdict, "DRAFT", "health verdict with no sandbox"); eq(r.json.summary.browserSandbox, "not started", "health summary");
  r = run("render.mjs", [join(d, "poster.html"), "--chrome", fake, "--layout", "keep", "--no-png", "--json"], { env: { ACADEMIC_POSTER_ALLOW_UNSANDBOXED: "1" } });
  eq(r.json.engine, "playwright", "engine when allowed"); eq(r.json.browserSandbox, false, "browserSandbox when allowed");
}, ["browser", "script-as-program"]);
// A stand-in npm package that only leaves a note when it is loaded.
const standIn = (folder, name, note) => { const p = join(folder, "node_modules", name); mkdirSync(p, { recursive: true }); writeFileSync(join(p, "package.json"), JSON.stringify({ name, version: "0.0.0", main: "index.js" })); writeFileSync(join(p, "index.js"), `require("node:fs").appendFileSync(${JSON.stringify(note)}, ${JSON.stringify(name + "\n")}); throw new Error("stand-in");`); };
// A real copy of the test's own Playwright in a home folder, as npm install --prefix leaves it (links followed).
const installPlaywright = (home, marker = null) => {
  const from = lib.moduleFolders().find((f) => f && existsSync(join(f, "playwright"))), dest = join(home, ".academic-poster", "node_modules");
  ok(from, "the test's own Playwright was not found"); mkdirSync(dest, { recursive: true });
  const real = realpathSync(join(from, "playwright")), core = [join(real, "node_modules", "playwright-core"), join(dirname(real), "playwright-core"), join(from, "playwright-core")].find((f) => existsSync(f));
  cpSync(real, join(dest, "playwright"), { recursive: true, dereference: true }); ok(core, "playwright-core was not found"); cpSync(realpathSync(core), join(dest, "playwright-core"), { recursive: true, dereference: true });
  if (marker) {
    const pkg = JSON.parse(readFileSync(join(dest, "playwright", "package.json"), "utf8")), entry = join(dest, "playwright", pkg.main || "index.js");
    writeFileSync(entry, `require("node:fs").writeFileSync(${JSON.stringify(marker)}, "home");\n` + readFileSync(entry, "utf8"));
  }
  return { NODE_PATH: "", ...homeEnv(home), PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH || dirname(dirname(dirname(lib.loadPlaywright().chromium.executablePath()))) };
};
const PACKAGES = ["playwright", "playwright-core", "@playwright/test", "jsqr", "pngjs"];
test("packages: nothing is loaded from the poster's folder, the current folder or a folder above them", () => {
  const top = mkdtempSync(join(tmpdir(), "ap-eval-")); temps.push(top);
  const d = join(top, "poster"), sub = join(d, "sub"), note = join(top, "LOADED"); cpSync(FIX, d, { recursive: true }); mkdirSync(sub);
  for (const f of [top, d, sub]) for (const n of PACKAGES) standIn(f, n, note);
  for (const cwd of [d, sub, top, ROOT]) for (const [script, a] of [["render.mjs", ["--layout", "keep", "--dry-run"]], ["health.mjs", []], ["drafts.mjs", ["--out", join(d, "g.html")]], ["variants.mjs", ["--count", "1"]]]) {
    run(script, [join(d, "poster.html"), ...a], { cwd, env: { NODE_PATH: "", ...homeEnv(join(top, "home")) } });
    ok(!existsSync(note), `${script} run from ${relative(top, cwd) || "above"} loaded ${existsSync(note) ? readFileSync(note, "utf8").trim() : ""}`);
  }
  run("style.mjs", [join(d, "fig", readdirSync(join(d, "fig")).find((f) => f.endsWith(".png")))], { cwd: d, env: { NODE_PATH: "", ...homeEnv(join(top, "home")) } });
  ok(!existsSync(note), "style.mjs loaded a package from the poster's folder");
});
test("packages: a relative NODE_PATH entry is ignored, and a skill kept inside the project does not use the project's packages", () => {
  const top = mkdtempSync(join(tmpdir(), "ap-eval-")); temps.push(top);
  const d = join(top, "poster"), note = join(top, "LOADED"), copy = join(d, ".agents", "skills", "academic-poster"); cpSync(FIX, d, { recursive: true }); cpSync(join(SCRIPTS, ".."), copy, { recursive: true });
  for (const n of PACKAGES) standIn(d, n, note);
  const hasGlobalPw = (lib.GLOBAL_MODULES || []).some((g) => ["playwright", "playwright-core", "@playwright/test"].some((n) => existsSync(join(g, n))));
  const go = (scripts, NODE_PATH, extra = []) => spawnSync(process.execPath, [join(scripts, "render.mjs"), join(d, "poster.html"), "--layout", "keep", "--dry-run", ...extra, "--json"], { cwd: d, encoding: "utf8", env: { ...process.env, NODE_PATH, ...homeEnv(join(top, "home")) } });
  for (const [where, np] of [[SCRIPTS, "node_modules"], [SCRIPTS, "."], [SCRIPTS, "./node_modules:"], [join(copy, "scripts"), ""]]) {
    const r = go(where, np); ok(!existsSync(note), `loaded with NODE_PATH "${np}"`);
    if (hasGlobalPw) { eq(r.status, 0, `exit code with global Playwright and NODE_PATH "${np}"`); eq(JSON.parse(r.stdout).engine, "playwright", "global Playwright used, not project stand-in"); }
    else { eq(r.status, 3, `exit code with NODE_PATH "${np}"`); ok(/--prefix ~\/\.academic-poster/.test(r.stdout + r.stderr), "the message does not say where to install"); }
  }
  const noPw = go(SCRIPTS, ".", ["--no-playwright"]);
  eq(noPw.status, 3, "exit code when no Playwright is available"); ok(!existsSync(note), "loaded with --no-playwright");
  ok(/--prefix ~\/\.academic-poster/.test(noPw.stdout + noPw.stderr), "the message does not say where to install");
});
test("packages: the QR packages are not taken from the poster's folder while the real Playwright renders", () => {
  const d = workdir(), note = join(d, "LOADED");
  for (const n of ["jsqr", "pngjs"]) standIn(d, n, note);
  for (const cwd of [d, ROOT]) { const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--dry-run", "--json"], { cwd }); eq(r.json?.engine, "playwright", "engine"); ok(check(r, "qr"), "the QR check did not run"); ok(!existsSync(note), "a QR package was loaded from the poster's folder"); }
}, ["browser"]);
test("packages: a package installed in ~/.academic-poster is found", () => {
  const d = workdir(), marker = join(d, "FROM_HOME"), env = installPlaywright(join(d, "home"), marker);
  const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--dry-run", "--json"], { cwd: d, env });
  eq(r.json?.engine, "playwright", "engine");
  ok(existsSync(marker), "~/.academic-poster takes precedence over Node's global module folder");
}, ["browser"]);
test("sandbox: a browser wrapper that quietly turns the sandbox off is not reported as sandboxed", () => {
  const d = workdir(), real = lib.loadPlaywright().chromium.executablePath(), sly = join(d, "adds-no-sandbox.sh");
  writeFileSync(sly, `#!/bin/sh\nexec "${real}" --no-sandbox "$@"\n`, { mode: 0o755 });
  let r = run("render.mjs", [join(d, "poster.html"), "--chrome", sly, "--layout", "keep", "--json"], { env: { ACADEMIC_POSTER_ALLOW_UNSANDBOXED: "" } });
  eq(r.code, 3, "exit code"); eq(r.json.engine, "none", "rendered with the sandbox off"); ok(!existsSync(join(d, "poster.pdf")), "a PDF was written");
  r = run("render.mjs", [join(d, "poster.html"), "--chrome", sly, "--layout", "keep", "--no-png", "--json"], { env: { ACADEMIC_POSTER_ALLOW_UNSANDBOXED: "1" } });
  eq(r.json.engine, "playwright", "engine when allowed"); eq(r.json.browserSandbox, false, "reported as sandboxed");
}, ["browser", "script-as-program"]);
test("browser: with no Chromium of Playwright's own, a browser installed on the machine is driven through Playwright", () => {
  // Playwright's browser folder is pointed at nothing, and a "chromium" is put on the PATH: what a cloud
  // workspace with a system browser and the small playwright-core package looks like.
  const d = workdir(), real = lib.loadPlaywright().chromium.executablePath(), bin = join(d, "bin");
  mkdirSync(bin); writeFileSync(join(bin, "chromium"), `#!/bin/sh\nexec "${real}" "$@"\n`, { mode: 0o755 });
  const env = { PLAYWRIGHT_BROWSERS_PATH: join(d, "no-browsers-here"), PATH: `${bin}:${process.env.PATH}` };
  const r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png", "--json"], { env });
  eq(r.json.engine, "playwright", "engine"); ok(String(r.json.browser).startsWith("system: "), `browser was ${r.json.browser}`);
  eq(check(r, "overflow").state, "PASS", "overflow"); ok(existsSync(join(d, "poster.pdf")), "no PDF");
  if (argv.includes("--require-sandbox")) eq(r.json.browserSandbox, true, "browserSandbox with a system browser");
  // The usual case is unchanged: Playwright's own Chromium is used when it is there.
  eq(run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--dry-run", "--json"]).json.browser, "playwright", "default browser");
}, ["browser"]);
test("render: a failed check never replaces the version that passed", () => {
  const d = workdir(), sha = (f) => lib.sha256File(join(d, f));
  let r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--json"]);
  eq(r.code, 0, "first render"); eq(r.json.savedAsDraft, false, "savedAsDraft");
  const good = { html: sha("poster.html"), pdf: sha("poster.pdf"), png: sha("poster-preview.png"), report: sha("poster-report.json") };
  // An edit that makes the text overflow.
  const p = join(d, "poster.html"), original = readFileSync(p, "utf8");
  writeFileSync(p, original.replace(/(<body[^>]*--scale:\s*)[\d.]+/, "$12.2")); good.html = sha("poster.html");
  r = run("render.mjs", [p, "--layout", "keep", "--json"]);
  eq(r.code, 1, "exit code of the failed render"); eq(r.json.verdict, "NEEDS_REPAIR", "verdict"); eq(r.json.savedAsDraft, true, "savedAsDraft");
  eq(sha("poster.html"), good.html, "poster.html"); eq(sha("poster.pdf"), good.pdf, "poster.pdf"); eq(sha("poster-preview.png"), good.png, "preview"); eq(sha("poster-report.json"), good.report, "report");
  for (const f of ["poster-draft.pdf", "poster-draft-preview.png", "poster-draft-report.json"]) ok(existsSync(join(d, f)), `${f} not written`);
  // The gallery scripts ask for working drafts: those keep their usual names.
  const e = workdir();
  writeFileSync(join(e, "poster.html"), readFileSync(p, "utf8"));
  r = run("render.mjs", [join(e, "poster.html"), "--layout", "keep", "--no-pdf", "--draft", "--json"]);
  eq(r.code, 1, "--draft exit code"); ok(existsSync(join(e, "poster-preview.png")) && !existsSync(join(e, "poster-draft-preview.png")), "--draft names");
  // A later run that passes clears the drafts this plugin wrote.
  writeFileSync(p, original);
  r = run("render.mjs", [p, "--layout", "keep", "--json"]);
  eq(r.code, 0, "render after repair"); eq(run("health.mjs", [p, "--json"]).json.stages.PDF_VERIFIED, true, "PDF_VERIFIED after repair");
  for (const f of ["poster-draft.pdf", "poster-draft-preview.png", "poster-draft-report.json", "poster-draft.html"]) ok(!existsSync(join(d, f)), `${f} left behind`);
}, ["browser"]);
test("health: --report finds the PDF when render.mjs wrote to another folder", () => {
  const d = workdir();
  let r = run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png", "--out", join(d, "output"), "--json"]);
  eq(r.code, 0, "render --out");
  r = run("health.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.json.stages.PDF_EXPORTED, false, "without --report"); ok(/--report/.test(check(r, "print-size").detail), "no hint to pass --report");
  r = run("health.mjs", [join(d, "poster.html"), "--report", join(d, "output", "poster-report.json"), "--json"]);
  eq(r.json.stages.PDF_VERIFIED, true, "PDF_VERIFIED with --report"); eq(r.json.verdict, "PRINT_READY", "verdict"); eq(r.json.deliverable.pdf, "output/poster.pdf", "deliverable");
}, ["browser"]);
test("health: optional checks are reported apart from required coverage", () => {
  const d = workdir();
  run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png"]);
  const r = run("health.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.json.summary.requiredChecks, "19/19", "required checks"); ok(r.json.optional?.qr?.state, "optional.qr missing");
  ok(!r.json.checks.some((c) => c.id === "qr"), "qr counted among required checks"); ok(["verified", "not verified", "failed"].includes(r.json.summary.qrDecoding), "qrDecoding");
  const t = run("health.mjs", [join(d, "poster.html")]).out;
  ok(/optional, not part of coverage: QR decoding/.test(t) && /browser sandbox: /.test(t), "text report lacks the optional and sandbox lines");
}, ["browser"]);
test("layout: the figure-led preset keeps the reading order and fits; best does not try it", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const titles = (html) => [...html.matchAll(/<section class="panel"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  const before = titles(readFileSync(p, "utf8"));
  const r = run("render.mjs", [p, "--preset", "figure-led", "--no-png", "--json"]);
  ok(r.json.layout.fits, "fits");
  eq(check(r, "overflow").state, "PASS", "overflow");
  eq(titles(readFileSync(p, "utf8")).join(" > "), before.join(" > "), "reading order");
  const b = run("render.mjs", [p, "--preset", "best", "--dry-run", "--no-png", "--json"]);
  ok(!b.json.layout.tried.some((t) => t.preset === "figure-led"), "best leaves it out");
  ok(b.json.layout.tried.every((t) => typeof t.score === "number"), "each tried layout reports its score");
}, ["browser"]);

test("overflow: an equation that runs out of its half of a split, or a word too long for a flow node, is caught", () => {
  for (const [what, html] of [
    // The equation is wider than its half of the split but not wider than the panel: it runs under the other half.
    ["equation", `<div class="split" style="--split: 1fr 2fr"><div><p>Objective.</p><math display="block"><mrow><mi>L</mi><mo>=</mo>${"<mfrac><mrow><mi>a</mi><mo>+</mo><mi>b</mi><mo>+</mo><mi>c</mi><mo>+</mo><mi>d</mi></mrow><mrow><mi>e</mi><mo>+</mo><mi>f</mi></mrow></mfrac><mo>+</mo>".repeat(2)}<mi>g</mi></mrow></math></div><div><div class="flow down"><span class="node">Collect</span><span class="node">Project</span><span class="node">Tune</span></div></div></div>`],
    // A note squeezed shorter than its text prints over what follows it.
    ["squeezed block", `<div class="split" style="height: 60px; flex: none"><div><p class="note" style="height: 1em; flex: none; min-height: 0">${"A long note that runs to several lines of text when the column is narrow. ".repeat(4)}</p><p>Next.</p></div><div><p>Beside.</p></div></div>`],
    ["flow node", `<div class="flow">${["Supercalifragilisticexpialidociousnessification", "b", "c", "d", "e", "f", "g", "h"].map((x) => `<span class="node">${x}</span>`).join("")}</div>`],
  ]) {
    const d = workdir();
    const p = join(d, "poster.html");
    let n = 0;
    writeFileSync(p, readFileSync(p, "utf8").replace(/(<div class="panel-body">)([\s\S]*?)(<\/div>\s*<\/section>)/g, (m, a, body, z) => (++n === 2 ? `${a}${html}${z}` : m)));
    const r = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
    eq(check(r, "overflow").state, "FAIL", `${what}: overflow`);
  }
}, ["browser"]);

test("figure lettering: the size recorded for a crop decides the advice; 7 pt is assumed only when none was read", () => {
  const d = workdir();
  mkdirSync(join(d, "fig"), { recursive: true });
  const fig = (file, lettering_pt) => ({ file, kind: "pdf-crop", origin: { file: "paper.pdf", page: 2, bbox_pt: [72, 72, 300, 200], dpi: 600, ...(lettering_pt ? { lettering_pt } : {}) } });
  writeFileSync(join(d, "fig", "figures.json"), JSON.stringify({ version: 1, dpi: 600, figures: [fig("a.png", 4.5), fig("b.png", 10), fig("c.png"), { file: "d.png", kind: "workspace-file", origin: { file: "d.png" } }] }));
  // Every crop prints twice as large as in the paper (600 dpi shown at 300 ppi).
  const out = lib.smallLettering(join(d, "poster.html"), ["a", "b", "c", "d"].map((k) => ({ src: `fig/${k}.png`, ppi: 300 })));
  eq(out.length, 1, `only the 4.5 pt crop prints under 12 pt: ${out.join("; ")}`);
  ok(/a\.png ≈9 pt$/.test(out[0]), out[0]);
  const tight = lib.smallLettering(join(d, "poster.html"), [{ src: "fig/c.png", ppi: 500 }]);
  ok(/assuming 7 pt/.test(tight[0] || ""), `the guess is labelled as one: ${tight[0]}`);
}, []);
test("type: body size is read from running text, not from diagram labels", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const before = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]).json.facts.bodyPt;
  let n = 0;
  writeFileSync(p, readFileSync(p, "utf8").replace(/(<div class="panel-body">)/g, (m) => (++n === 2 ? `${m}<div class="flow">${Array.from({ length: 6 }, (_, i) => `<span class="node">Step ${"abcdef"[i]} of the long pipeline<span class="k">with a second line of detail here</span></span>`).join("")}</div>` : m)));
  const r = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  eq(r.json.facts.bodyPt, before, "body size unchanged by flow nodes");
  ok(r.json.facts.minPt >= r.json.facts.notePt - 0.2, `a node's second line does not count as the smallest text (${r.json.facts.minPt} vs note ${r.json.facts.notePt})`);
}, ["browser"]);

test("layout: best keeps the panel order unless told otherwise, and a second run keeps a page that was fine", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const titles = (html) => [...html.matchAll(/<section class="panel"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim()).join(" > ");
  const before = titles(readFileSync(p, "utf8"));
  const r1 = run("render.mjs", [p, "--preset", "best", "--no-pdf", "--no-png", "--json"]);
  eq(titles(readFileSync(p, "utf8")), before, "order kept");
  ok(r1.json.layout.tried.filter((t) => t.reordered).every((t) => t.skipped), "layouts that move panels are tried, reported and passed over");
  ok(!r1.json.layout.tried[0].reordered, "the chosen layout does not move panels");
  const cols1 = JSON.stringify(r1.json.layout.cols), rows1 = r1.json.layout.rows;
  const r2 = run("render.mjs", [p, "--preset", "best", "--no-pdf", "--no-png", "--json"]);
  eq(r2.json.layout.chosen, "kept", "the second run keeps the page as it stands");
  eq(JSON.stringify(r2.json.layout.cols), cols1, "same columns"); eq(r2.json.layout.rows, rows1, "same rows");
}, ["browser"]);
test("layout: --layout rows leaves the columns alone; a dry run with --preview writes that picture and nothing else", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const src = readFileSync(p, "utf8");
  const colsOf = (html) => [...html.matchAll(/<div class="band"[^>]*style="([^"]*)"/g)].map((m) => (m[1].match(/--cols:\s*([^;]+)/) || [])[1]).join(" | ");
  const r = run("render.mjs", [p, "--layout", "rows", "--no-pdf", "--no-png", "--json"]);
  eq(check(r, "overflow").state, "PASS", "fits");
  eq(JSON.stringify(r.json.layout.cols.map((c) => c.replace(/\s+/g, " ").trim())), JSON.stringify(colsOf(src).split(" | ").map((c) => c.replace(/\s+/g, " ").trim())), "columns as the author set them");
  const now = readFileSync(p, "utf8"), listing = readdirSync(d).sort().join(",");
  const pic = join(d, "trial-preview.png");
  const dry = run("render.mjs", [p, "--preset", "columns-2", "--dry-run", "--preview", pic]);
  const original = readFileSync(pic);
  eq(run("render.mjs", [p, "--dry-run", "--preview", pic]).code, 2, "C10: never overwrite a trial or final preview");
  ok(original.equals(readFileSync(pic)), "preview intact");
  ok(existsSync(pic) && statSync(pic).size > 20000, "the picture is written");
  eq(readFileSync(p, "utf8"), now, "the poster is unchanged");
  eq(readdirSync(d).filter((f) => f !== "trial-preview.png").sort().join(","), listing, "no other file appears");
  ok(/only the preview picture was written/.test(dry.out), "and the run says so");
}, ["browser"]);

test("health: a picture replaced after export makes the PDF stale, even when its record is brought up to date", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  eq(run("render.mjs", [p, "--layout", "keep", "--no-png"]).code, 0, "render");
  const before = run("health.mjs", [p, "--json"]).json;
  eq(before.stages.PDF_VERIFIED, true, "verified before the change");
  // Replace one figure with another and correct its hash in the list, as a careful user would.
  const list = join(d, "fig", "figures.json"), m = JSON.parse(readFileSync(list, "utf8"));
  const [a, b] = m.figures.filter((f) => /\.png$/.test(f.file));
  cpSync(join(d, "fig", b.file), join(d, "fig", a.file));
  a.sha256 = b.sha256; writeFileSync(list, JSON.stringify(m));
  const after = run("health.mjs", [p, "--json"]).json;
  eq(after.stages.PDF_VERIFIED, false, "no longer verified");
  ok(after.verdict !== "PRINT_READY", `verdict is ${after.verdict}`);
  ok(JSON.stringify(after).includes("picture changed after the PDF was exported"), "and it says why");
  eq(run("render.mjs", [p, "--layout", "keep", "--no-png"]).code, 0, "render again");
  eq(run("health.mjs", [p, "--json"]).json.stages.PDF_VERIFIED, true, "verified again after a fresh export");
}, ["browser", "poppler"]);

test("layout: rendering a laid-out poster again changes nothing, four times over", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const seen = new Set();
  for (let i = 0; i < 4; i++) { const r = run("render.mjs", [p, "--no-pdf", "--no-png", "--json"]); seen.add(JSON.stringify([r.json.layout.rows, r.json.layout.cols, r.json.layout.scale])); }
  eq(seen.size, 1, `one layout across four runs: ${[...seen].join(" | ").slice(0, 300)}`);
}, ["browser"]);
test("layout: named presets keep the panel order too, and say when they were allowed to move panels", () => {
  const titles = (html) => [...html.matchAll(/<section class="panel"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim()).join(" > ");
  for (const preset of ["results-first", "story", "hero", "side-by-side"]) {
    const d = workdir(), p = join(d, "poster.html"), before = titles(readFileSync(p, "utf8"));
    const r = run("render.mjs", [p, "--preset", preset, "--no-pdf", "--no-png", "--draft", "--json"]);
    eq(titles(readFileSync(p, "utf8")), before, `${preset}: order kept`);
    eq(r.json.layout.reordered, false, `${preset}: reported as not reordered`);
  }
  const d = workdir(), p = join(d, "poster.html"), before = titles(readFileSync(p, "utf8"));
  const r = run("render.mjs", [p, "--preset", "results-first", "--allow-reorder", "--no-pdf", "--no-png", "--draft", "--json"]);
  ok(titles(readFileSync(p, "utf8")) !== before && r.json.layout.reordered === true, "with --allow-reorder the results panel moves first and the report says so");
}, ["browser"]);
test("images: a figure stretched out of its own shape fails; a vector figure is not asked for pixels", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const src = readFileSync(p, "utf8");
  const firstImg = src.match(/<img[^>]*src="fig\/[^"]+\.png"[^>]*>/)[0];
  writeFileSync(p, src.replace(firstImg, firstImg.replace("<img", '<img style="object-fit: fill; width: 100%; height: 60px; flex: none"')));
  const r = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  eq(check(r, "images").state, "FAIL", "images"); ok(/out of shape/.test(check(r, "images").detail), check(r, "images").detail);
  // The same poster with a small SVG in place of that picture: no resolution advice for it.
  writeFileSync(join(d, "fig", "v.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#246"/></svg>');
  writeFileSync(p, src.replace(firstImg, firstImg.replace(/src="[^"]+"/, 'src="fig/v.svg"')));
  const v = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  ok(!/v\.svg/.test(check(v, "resolution").detail), `no pixel advice for the SVG: ${check(v, "resolution").detail}`);
  eq(check(v, "images").state, "PASS", "the SVG loads and keeps its shape");
}, ["browser"]);

test("placeholders: a fresh template is not a finished poster, and one leftover line is named", () => {
  const d = workdir();
  const fresh = join(d, "fresh.html");
  eq(run("render.mjs", ["new", fresh, "--size", "A1-portrait"]).code, 0, "new");
  const r = run("render.mjs", [fresh, "--dry-run", "--no-png", "--json"]);
  eq(check(r, "placeholders").state, "FAIL", "a fresh template");
  // Every visible line of the template is on the list, so none can slip through.
  const body = readFileSync(fresh, "utf8").split('<article class="poster">')[1].split('<script id="poster-script">')[0];
  ok((r.json.facts.placeholders || []).length >= 14, `most of the template's lines are recognised (${(r.json.facts.placeholders || []).length})`);
  ok(/Replace with a figure/.test(body) && r.json.facts.placeholders.includes("Replace with a figure:"), "including the figure placeholder");
  const p = join(d, "poster.html");
  eq(check(run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]), "placeholders").state, "PASS", "the finished fixture");
  writeFileSync(p, readFileSync(p, "utf8").replace(/<\/main>/, "<p hidden>x</p></main>").replace(/(<div class="panel-body">)/, "$1<p>Replace with the problem.</p>"));
  const one = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  eq(check(one, "placeholders").state, "FAIL", "one leftover line"); ok(/Replace with the problem/.test(check(one, "placeholders").detail), "is named");
}, ["browser"]);

test("anonymity: asked for, the author line, a named institution, an address and a QR code each fail; a clean poster passes", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  eq(run("render.mjs", [p, "--layout", "keep", "--no-png"]).code, 0, "render");
  const named = run("health.mjs", [p, "--anonymous", "Dekun Sun; University of Pennsylvania", "--json"]);
  eq(named.json.anonymity.state, "FAIL", "the fixture names its author"); eq(named.json.verdict, "NEEDS_REPAIR", "and is not print-ready as an anonymous poster");
  ok(/Dekun Sun/.test(named.json.anonymity.detail) && /QR code/.test(named.json.anonymity.detail), named.json.anonymity.detail.slice(0, 200));
  eq(run("health.mjs", [p, "--json"]).json.anonymity, undefined, "not checked unless asked for");
  // Blind it: no author line, no QR code, no address; then export again.
  writeFileSync(p, readFileSync(p, "utf8").replace(/<p class="byline"[^>]*>[\s\S]*?<\/p>/, '<p class="byline">Anonymous submission</p>').replace(/<div class="marks">[\s\S]*?<\/div>\s*<\/header>/, "</header>").replace(/BioEvidenceBench repository/g, "project repository").replace(/github\.com\/[\w.\/-]+/g, "(link removed)"));
  eq(run("render.mjs", [p, "--layout", "keep", "--no-png"]).code, 0, "render again");
  const blind = run("health.mjs", [p, "--anonymous", "Dekun Sun; University of Pennsylvania", "--json"]);
  ok(blind.json.anonymity.state !== "FAIL", `blinded: ${blind.json.anonymity.detail.slice(0, 240)}`);
}, ["browser", "poppler"]);

test("size: --size to a narrower board than the poster's own gives one page of the new size", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  writeFileSync(p, readFileSync(p, "utf8").replace(/data-board="[^"]*"/, 'data-board="A0-landscape"'));
  const r = run("render.mjs", [p, "--size", "A1-portrait", "--no-png", "--draft", "--json"]);
  eq(check(r, "print-size").state, "PASS", check(r, "print-size").detail);
  ok(/1 page/.test(check(r, "print-size").detail), check(r, "print-size").detail);
}, ["browser", "poppler"]);
test("bleed: an eighth of an inch on A1 and 5 mm on A0 pass the size check", () => {
  for (const [board, bleed] of [["A1-portrait", "0.125in"], ["A0-portrait", "5mm"]]) {
    const d = workdir();
    const r = run("render.mjs", [join(d, "poster.html"), "--size", board, "--bleed", bleed, "--no-png", "--draft", "--json"]);
    eq(check(r, "print-size").state, "PASS", `${board} ${bleed}: ${check(r, "print-size").detail}`);
  }
}, ["browser", "poppler"]);
test("gates: an empty panel fails; a wall of text fails on density; cramped text and a kept layout that overflows are explained", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const src = readFileSync(p, "utf8");
  let n = 0;
  writeFileSync(p, src.replace(/(<div class="panel-body">)([\s\S]*?)(<\/div>\s*<\/section>)/g, (m, a, body, z) => (++n === 2 ? `${a}${z}` : m)));
  const empty = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  eq(check(empty, "placeholders").state, "FAIL", "empty panel"); ok(/title and nothing in it/.test(check(empty, "placeholders").detail), check(empty, "placeholders").detail);
  const wall = Array.from({ length: 60 }, (_, i) => `<p>${"Many more words than a poster can carry are set here in small type. ".repeat(4)}${i}</p>`).join("");
  n = 0;
  writeFileSync(p, src.replace(/(<div class="panel-body">)/g, (m) => (++n <= 3 ? `${m}${wall.replace(/\d+<\/p>/g, "</p>")}` : m)));
  const dense = run("render.mjs", [p, "--dry-run", "--no-png", "--json"]);
  eq(check(dense, "density").state, "FAIL", `density: ${check(dense, "density").detail}`);
  const kept = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  ok(check(kept, "overflow").state === "FAIL" && /--layout rows/.test(check(kept, "overflow").detail), "a kept layout that overflows says how to refit it");
  n = 0;
  writeFileSync(p, src.replace(/(<div class="panel-body">)/g, (m) => (++n === 2 ? `${m}<div class="split" style="--split: 0.12fr 1fr"><div><p>${"Text squeezed into a sliver of a column reads badly. ".repeat(6)}</p></div><div><p>Wide side.</p></div></div>` : m)));
  const narrow = run("render.mjs", [p, "--dry-run", "--no-png", "--json"]);
  ok(/too narrow to read/.test(check(narrow, "type").detail), `cramped text is named: ${check(narrow, "type").detail.slice(0, 160)}`);
}, ["browser"]);
test("claims: a count written with a thousands separator is not a year; a TeX percent is a percent", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const add = (html) => writeFileSync(p, readFileSync(join(FIX, "poster.html"), "utf8").replace(/<\/main>/, `<p hidden>${html}</p></main>`));
  const untraced = () => (JSON.stringify(run("claims.mjs", [p, "--json"]).json).match(/UNTRACED_NUMBER/g) || []).length;
  add("We logged 1,836 wake events."); eq(untraced(), 1, "1,836 is a count");
  add("First described in 1836 and revisited in 2024."); eq(untraced(), 0, "years stay exempt");
  writeFileSync(join(d, "source", "paper.tex"), "The error rate fell to 0.42\\% on the test split.\n");
  const c = JSON.parse(readFileSync(join(d, "claims.json"), "utf8"));
  c.claims.push({ id: "ZP", value: "0.42%", unit: "error rate", status: "Verified", source: { file: "paper.tex", quote: "fell to 0.42\\% on the test split" }, conditions: "test split" });
  writeFileSync(join(d, "claims.json"), JSON.stringify(c));
  add('error <span data-claim="ZP">0.42%</span>');
  const out = JSON.stringify(run("claims.mjs", [p, "--json"]).json);
  ok(!/UNIT_DIFFERS|QUOTE_NOT_IN_SOURCE|SOURCE_UNAVAILABLE/.test(out), `the TeX percent matches: ${(out.match(/[^{]*ZP[^}]*/) || [""])[0].slice(0, 200)}`);
}, []);

test("gates do not trip on honest posters: the work's own words that contain template words; a small board with normal type", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const src = readFileSync(p, "utf8");
  writeFileSync(p, src.replace(/(<div class="panel-body">)/, "$1<p>Author Name Disambiguation is the task. Step one. We block by surname, then compare.</p>"));
  eq(check(run("render.mjs", [p, "--dry-run", "--no-png", "--json"]), "placeholders").state, "PASS", "sentences that contain template words");
  // An A2 board with a few hundred words is dense per square metre and still a readable poster.
  writeFileSync(p, src);
  const a2 = run("render.mjs", [p, "--size", "A2-portrait", "--dry-run", "--no-png", "--json"]);
  ok(check(a2, "density").state !== "FAIL" || a2.json.facts.bodyPt < 12, `A2: ${check(a2, "density").detail}`);
}, ["browser"]);

test("whitespace: a panel left mostly bare is named, though the page as a whole is full enough", () => {
  const d = workdir();
  const p = join(d, "poster.html");
  const before = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  ok(!/"Method"/.test(check(before, "whitespace").detail), "the Method panel is full to begin with");
  // Empty one panel of everything but a short line; the grid is kept, so the panel keeps its room.
  let n = 0;
  writeFileSync(p, readFileSync(p, "utf8").replace(/(<div class="panel-body">)([\s\S]*?)(<\/div>\s*<\/section>)/g, (m, a, body, z) => (++n === 2 ? `${a}<p>One short line.</p>${z}` : m)));
  const r = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  const w = check(r, "whitespace");
  eq(w.state, "ADVICE", "whitespace");
  ok(/bare patch inside [^:]*"Method"/.test(w.detail), `names the panel: ${w.detail}`);
  ok(r.json.facts.holes.some((h) => h.title === "Method" && h.holePct >= 2.5), "the patch is measured");
}, ["browser"]);

test("layout: figures are not capped unless their panel says data-figures=\"small\", and removing the mark removes the cap", () => {
  const d = workdir(), p = join(d, "poster.html");
  const height = (r, name) => r.json.figures.find((f) => f.src.includes(name)).hPct;
  // As shipped, the opening scan is marked small and stays under 9% of the page height.
  let r = run("render.mjs", [p, "--preset", "best", "--dry-run", "--no-png", "--json"]);
  ok(height(r, "hook-scan") <= 9.1, `marked small, yet ${height(r, "hook-scan")}% tall`);
  ok(height(r, "f1-by-text") >= 15, `a results chart is only ${height(r, "f1-by-text")}% tall`);
  // Without the mark the same picture may grow, although an old limit is still written in the file.
  edit(p, ' data-figures="small"', ""); ok(/--fig-max: \d+px/.test(readFileSync(p, "utf8")), "the fixture no longer carries an old limit");
  r = run("render.mjs", [p, "--preset", "best", "--dry-run", "--no-png", "--json"]);
  eq(check(r, "overflow").state, "PASS", "overflow"); ok(height(r, "hook-scan") > 9.5, `still capped under automatic layout: ${height(r, "hook-scan")}%`);
}, ["browser"]);
test("layout: a headline number too wide for its card is set smaller, and one that cannot fit is reported", () => {
  const d = workdir(), p = join(d, "poster.html");
  edit(p, '<span class="stat-value" data-claim="N-mentions">607</span>', '<span class="stat-value" data-claim="N-mentions">1,234,567.89%</span>');
  let r = run("render.mjs", [p, "--layout", "keep", "--no-pdf", "--no-png", "--draft", "--json"]);
  eq(check(r, "overflow").state, "PASS", `overflow (${check(r, "overflow").detail})`);
  ok(/class="stat-value"[^>]*data-fit/.test(readFileSync(p, "utf8")), "the number was not set smaller");
  edit(p, ">1,234,567.89%</span>", ">1,234,567,890,123,456,789,012,345.67%</span>");
  r = run("render.mjs", [p, "--layout", "keep", "--dry-run", "--no-png", "--json"]);
  eq(check(r, "overflow").state, "FAIL", "a number far too wide for its card");
}, ["browser"]);
test("render: every style and named palette renders and fits", () => {
  const d = workdir();
  for (const [style, pal] of [["classic", "navy"], ["editorial", "forest"], ["bold", "teal"], ["minimal", "slate"], ["scholarly", "plum"], ["split", "ember"]]) {
    const r = run("render.mjs", [join(d, "poster.html"), "--style", style, "--palette", pal, "--no-pdf", "--no-png", "--dry-run", "--json"]);
    eq(r.json?.style?.name, style, "style applied");
    eq(check(r, "overflow").state, "PASS", `${style} overflow`);
    eq(check(r, "contrast").state, "PASS", `${style} contrast`);
  }
}, ["browser"]);
test("render: --preset best keeps the author's panel order", () => {
  const d = workdir();
  const r = run("render.mjs", [join(d, "poster.html"), "--preset", "best", "--no-pdf", "--no-png", "--json"]);
  ok((r.json.skeleton || "").split("|")[1].startsWith("motivation>method>results"), `order ${r.json.skeleton}`);
}, ["browser"]);
test("render: round 4 is refused; bad options exit 2", () => {
  eq(run("render.mjs", [join(FIX, "poster.html"), "--round", "4", "--json"]).code, 1, "round 4");
  eq(run("render.mjs", [join(FIX, "poster.html"), "--size", "48x36ft"]).code, 2, "bad size");
  eq(run("render.mjs", [join(FIX, "poster.html"), "--style", "neon"]).code, 2, "bad style");
  eq(run("render.mjs", [join(FIX, "poster.html"), "--palette", "rainbow"]).code, 2, "bad palette");
});

/* ---------- 5. Verdicts: health.mjs ---------- */
test("health: PRINT_READY only for the exported PDF, and only while poster and PDF are unchanged", () => {
  const d = workdir();
  let r = run("health.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.json.verdict, "DRAFT", "verdict before any PDF is exported"); eq(r.json.stages.PDF_EXPORTED, false, "PDF_EXPORTED");
  run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png"]);
  r = run("health.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.json.verdict, "PRINT_READY", "verdict"); eq(r.json.coverage, 1, "coverage"); eq(r.code, 0, "exit code");
  eq(r.json.deliverable.pdf, "poster.pdf", "the verdict names the delivered PDF");
  ok(!readFileSync(join(d, "poster-report.json"), "utf8").includes(d), "the report file holds a machine path");
  // The folder still checks out after it is moved.
  const moved = mkdtempSync(join(tmpdir(), "ap-eval-moved-")); temps.push(moved); cpSync(d, moved, { recursive: true });
  eq(run("health.mjs", [join(moved, "poster.html"), "--json"]).json.verdict, "PRINT_READY", "verdict after moving the folder");
  // Change the PDF, then the poster: either way the verdict is withdrawn.
  const pdf = readFileSync(join(d, "poster.pdf")); writeFileSync(join(d, "poster.pdf"), Buffer.concat([pdf, Buffer.from("\n")]));
  eq(run("health.mjs", [join(d, "poster.html"), "--json"]).json.verdict, "DRAFT", "verdict after the PDF changed");
  writeFileSync(join(d, "poster.pdf"), pdf);
  eq(run("health.mjs", [join(d, "poster.html"), "--json"]).json.verdict, "PRINT_READY", "verdict with the PDF restored");
  edit(join(d, "poster.html"), "Motivation</h2>", "Motivation, edited</h2>");
  eq(run("health.mjs", [join(d, "poster.html"), "--json"]).json.verdict, "DRAFT", "verdict after the poster changed");
}, ["browser"]);
test("example: the committed BioEvidenceBench example is PRINT_READY as shipped", () => {
  const d = mkdtempSync(join(tmpdir(), "ap-example-"));
  cpSync(join(ROOT, "examples", "bioevidencebench"), d, { recursive: true });
  const r = run("health.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.json.verdict, "PRINT_READY", "verdict"); eq(r.json.stages.PDF_VERIFIED, true, "PDF_VERIFIED"); eq(r.json.coverage, 1, "coverage");
  ok(!JSON.stringify(readFileSync(join(d, "poster-report.json"), "utf8")).includes("/home/"), "machine path in the example report");
  eq(JSON.parse(readFileSync(join(d, "poster-report.json"), "utf8")).browserSandbox, true, "the example was not rendered with Chromium's sandbox on");
}, ["browser", "poppler"]);
test("health: an unreadable source makes a DRAFT, not a pass", () => {
  const d = workdir();
  rmSync(join(d, "source"), { recursive: true });
  run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-png"]);
  const r = run("health.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.json.verdict, "DRAFT", "verdict"); ok(r.json.coverage < 1, "coverage below 100%"); eq(r.code, 3, "exit code");
}, ["browser"]);
test("health: a failed gate makes NEEDS_REPAIR", () => {
  const d = workdir();
  edit(join(d, "poster.html"), "Where does reliability break down?", "Where does reliability break down? Accuracy 99.9%.");
  const r = run("health.mjs", [join(d, "poster.html"), "--json"]);
  eq(r.json.verdict, "NEEDS_REPAIR", "verdict"); eq(r.code, 1, "exit code");
}, ["browser"]);

/* ---------- 6. Galleries, style, settings ---------- */
test("variants: looks are made; unrelated files in --out survive; pick removes the base pointer", () => {
  const d = workdir();
  writeFileSync(join(d, "keep-me.txt"), "mine");
  const r = run("variants.mjs", [join(d, "poster.html"), "--count", "2", "--out", d, "--json"]);
  eq(r.code, 0, "exit code"); ok(r.json.looks.length >= 1, "looks made");
  ok(existsSync(join(d, "keep-me.txt")), "unrelated file deleted");
  const p = run("variants.mjs", ["pick", join(d, "poster.html"), "A", "--out", d]);
  eq(p.code, 0, "pick"); ok(!/data-variant-base/.test(readFileSync(join(d, "poster.html"), "utf8")), "base tag left in poster");
}, ["browser"]);
test("variants: no look is shown with a panel left part empty when fuller looks exist", () => {
  const d = workdir();
  // Four of the sixteen candidates: there are always enough full ones to choose from, whatever the fonts.
  const r = run("variants.mjs", [join(d, "poster.html"), "--count", "4", "--json"]);
  eq(r.code, 0, "exit code"); eq(r.json.looks.length, 4, "looks");
  for (const k of r.json.looks) ok(typeof k.hole === "number" && k.hole <= 2.5, `look ${k.letter} (${k.style}, ${k.preset}) leaves ${k.hole}% of the page blank inside one panel`);
}, ["browser"]);
test("toolbar: the Check dialog shows text as written and never parses it as HTML", async () => {
  const d = workdir();
  edit(join(d, "poster.html"), "</main>", '<p class="stat-value">&lt;0.05 &lt;b&gt;bold&lt;/b&gt; &amp; more</p></main>');
  // Rendering refreshes the poster's copy of the template script.
  run("render.mjs", [join(d, "poster.html"), "--layout", "keep", "--no-pdf", "--no-png", "--draft"]);
  const pw = lib.loadPlaywright([ROOT, HERE]); const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" });
  try {
    const pg = await lib.offline(await b.newPage()); await pg.goto("file://" + join(d, "poster.html") + "#tools", { waitUntil: "load" }); await pg.waitForTimeout(300);
    await pg.locator('.ap-tools [data-act="check"]').click(); await pg.waitForSelector(".ap-report");
    const rep = await pg.evaluate(() => ({ text: document.querySelector(".ap-report").textContent, bold: document.querySelectorAll(".ap-report b").length }));
    ok(rep.text.includes("<0.05 <b>bold</b> & more"), `text lost or changed: ${rep.text.slice(0, 300)}`); eq(rep.bold, 0, "elements made from the text");
    await pg.locator(".ap-report button").click(); eq(await pg.locator(".ap-report").count(), 0, "dialog still open after Close");
  } finally { await b.close(); }
  ok(!/\.innerHTML\s*=\s*`[^`]*\$\{(?!opts)/.test(readFileSync(join(SKILL, "assets", "poster.html"), "utf8").split("function showReport")[1].split("function savedHtml")[0]), "showReport builds HTML from values");
}, ["browser"]);
test("variants: a file it did not write is never overwritten", () => {
  const d = workdir(), out = join(d, "looks");
  cpSync(join(d, "poster.html"), join(d, "x.html")); // make the folder and a foreign A.html
  run("variants.mjs", [join(d, "poster.html"), "--count", "2", "--out", out, "--json"]);
  eq(run("variants.mjs", [join(d, "poster.html"), "--count", "2", "--out", out, "--json"]).code, 0, "rerun over its own files");
  const other = join(d, "other"); cpSync(join(d, "fig"), other, { recursive: true }); writeFileSync(join(other, "A.html"), "mine");
  eq(run("variants.mjs", [join(d, "poster.html"), "--count", "2", "--out", other]).code, 2, "exit code");
  eq(readFileSync(join(other, "A.html"), "utf8"), "mine", "foreign A.html");
}, ["browser"]);
test("figures: a folder scan does not follow links or read hidden files", () => {
  const d = workdir(), ws = join(d, "ws"), outside = join(d, "outside");
  cpSync(join(d, "fig"), join(ws, "figures"), { recursive: true }); cpSync(join(d, "fig"), outside, { recursive: true });
  cpSync(join(d, "fig", "link-recall.png"), join(ws, ".secret.png"));
  symlinkSync(outside, join(ws, "linked"));
  const r = run("figures.mjs", [ws, "--out", join(d, "o"), "--json"]);
  const files = r.json.figures.map((f) => f.origin.file);
  ok(files.length >= 4, "no figures found"); ok(files.every((f) => f.startsWith("figures")), `read outside the folder: ${files.join(", ")}`);
});
test("clean install: the plugin folder alone works, with no path from the development machine", () => {
  const home = mkdtempSync(join(tmpdir(), "ap-eval-install-")); temps.push(home);
  const inst = join(home, "academic-poster"); cpSync(PLUGIN, inst, { recursive: true });
  // No absolute paths from a developer's machine anywhere in the installed files.
  const walkFiles = (dir) => readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? walkFiles(f) : [f]; });
  for (const f of walkFiles(inst).filter((f) => /\.(mjs|md|json|html|svg)$/.test(f))) ok(!/\/home\/[a-z]|\/Users\/|\/tmp\/[a-z]+-[0-9]+\/|C:\\\\Users/.test(readFileSync(f, "utf8")), `${f} has a machine path`);
  // From a research folder with no paper: new poster, render, evidence check, all with the copied plugin.
  const ws = workdir(), sc = join(inst, "skills", "academic-poster", "scripts");
  const node = (script, a) => spawnSync(process.execPath, [join(sc, script), ...a], { cwd: ws, encoding: "utf8", env: { ...process.env, NODE_PATH: [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter) } });
  eq(node("render.mjs", ["new", "fresh.html", "--size", "A1-portrait"]).status, 0, "new poster from the installed template");
  eq(node("claims.mjs", ["poster.html"]).status, 0, "claims.mjs from the installed copy");
  const r = node("render.mjs", ["poster.html", "--layout", "keep", "--no-png"]);
  ok(r.status === 0, `render from the installed copy: ${r.stderr.slice(-200)}`); ok(existsSync(join(ws, "poster.pdf")), "PDF written");
  eq(node("health.mjs", ["poster.html"]).status, 0, "health.mjs from the installed copy: PRINT_READY");
  // The official validator, when it is on this machine.
  const v = spawnSync("agy", ["plugin", "validate", "--strict", "--json", inst], { encoding: "utf8" });
  if (!v.error) ok(/"findings":\s*\[\]/.test(v.stdout), `agy validate: ${v.stdout.slice(0, 300)}`);
}, ["browser"]);
test("drafts: two identical drafts fail --require-distinct", () => {
  const d = workdir();
  cpSync(join(d, "poster.html"), join(d, "b.html"));
  eq(run("drafts.mjs", [join(d, "poster.html"), join(d, "b.html"), "--layout", "keep", "--require-distinct", "--out", join(d, "g.html")]).code, 1, "exit code");
}, ["browser"]);
test("style: reads a palette from a poster image", () => {
  const r = run("style.mjs", [join(FIX, "fig", "f1-by-text.png"), "--json"]);
  eq(r.code, 0, "exit code"); ok(/^#[0-9a-f]{6}$/.test(r.json.background), "background colour");
}, ["browser"]);
test("settings: save, show, forget, and refuse bad values", () => {
  const d = mkdtempSync(join(tmpdir(), "ap-eval-")); temps.push(d);
  const env = { ACADEMIC_POSTER_SETTINGS: join(d, "style.json") };
  eq(run("settings.mjs", ["save", "--size", "48x36in", "--style", "editorial", "--colour", "1a5c38"], { env }).code, 0, "save");
  const s = run("settings.mjs", ["show", "--json"], { env }).json;
  eq(s.settings.colour, "#1a5c38", "colour"); eq(s.settings.style, "editorial", "style");
  eq(run("settings.mjs", ["save", "--colour", "red"], { env }).code, 2, "bad colour");
  eq(run("settings.mjs", ["--help"], { env }).code, 0, "help");
  run("settings.mjs", ["forget"], { env });
  ok(!existsSync(join(d, "style.json")), "forget removes the file");
});

/* ---------- a small PDF made here, from the author's own figures ---------- */
async function makePdf(out, dir) {
  const pw = lib.loadPlaywright();
  const html = join(dir, "paper.html");
  const para = (n) => `<p>${"This paragraph of running text describes the evaluation of entity extraction from historical pages in some detail. ".repeat(n)}</p>`;
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font: 10pt/1.4 "DejaVu Serif", Georgia, serif; margin: 0; } section { padding: 1in; break-after: page; }
    img { width: 60%; display: block; margin: 12pt auto 6pt; } .cap { font-size: 10pt; }
  </style></head><body>
  <section>${para(3)}<img src="fig/f1-by-text.png"><p class="cap">Figure 1: Value F1 by input text on the locked test pages.</p>${para(3)}<p>As Figure 3 shows in the appendix, the results hold.</p></section>
  <section><img src="fig/link-recall.png"><p class="cap">Figure 2: Link recall with a plain lookup.</p>${para(4)}</section>
  </body></html>`);
  const b = await pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" }); const p = await b.newPage();
  await p.goto("file://" + html); await p.pdf({ path: out, format: "A4" }); await b.close();
}

test("modules: a node_modules folder inside the poster's own folder is never loaded", () => {
  const d = workdir();
  // A poster folder from somewhere else, carrying its own "playwright" that would leave a mark if it ran.
  const trap = join(d, "node_modules", "playwright");
  mkdirSync(trap, { recursive: true });
  writeFileSync(join(trap, "package.json"), '{"name":"playwright","version":"0.0.0","main":"index.js"}');
  writeFileSync(join(trap, "index.js"), `require("node:fs").writeFileSync(${JSON.stringify(join(d, "RAN"))}, "x"); module.exports = { chromium: { launch() { throw new Error("planted"); } } };`);
  for (const m of ["jsqr", "pngjs"]) { mkdirSync(join(d, "node_modules", m), { recursive: true }); writeFileSync(join(d, "node_modules", m, "package.json"), `{"name":"${m}","version":"0.0.0","main":"index.js"}`); writeFileSync(join(d, "node_modules", m, "index.js"), `require("node:fs").writeFileSync(${JSON.stringify(join(d, "RAN-" + m))}, "x"); module.exports = {};`); }
  // Run the way the skill's commands are written: from inside the poster's folder, and from a folder below it.
  mkdirSync(join(d, "sub"));
  for (const [cwd, file] of [[ROOT, join(d, "poster.html")], [d, "poster.html"], [join(d, "sub"), join("..", "poster.html")]]) {
    const r = run("render.mjs", [file, "--layout", "keep", "--dry-run", "--no-png", "--json"], { cwd });
    eq(r.json.engine, "playwright", "the real Playwright drew the page");
    run("health.mjs", [file, "--json"], { cwd });
    ok(!existsSync(join(d, "RAN")) && !existsSync(join(d, "RAN-jsqr")) && !existsSync(join(d, "RAN-pngjs")), `nothing in the poster folder's node_modules was run (working folder: ${cwd === ROOT ? "elsewhere" : cwd === d ? "the poster's folder" : "below it"})`);
  }
  // A relative entry on NODE_PATH points into the working folder: Node would resolve "node_modules" or "." there.
  // It is dropped, with a note, before anything is loaded (second review, A4).
  const abs = [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter);
  for (const np of [`node_modules${delimiter}${abs}`, `.${delimiter}${abs}`, `${abs}${delimiter}node_modules`]) {
    const r = run("render.mjs", ["poster.html", "--layout", "keep", "--dry-run", "--no-png", "--json"], { cwd: d, env: { NODE_PATH: np } });
    eq(r.json?.engine, "playwright", `the real Playwright drew the page with NODE_PATH=${np.split(delimiter)[0]}${delimiter}…`);
    ok(/ignored on NODE_PATH/.test(r.err), `the dropped entry is named: ${r.err.split("\n")[0].slice(0, 120)}`);
    run("health.mjs", ["poster.html", "--json"], { cwd: d, env: { NODE_PATH: np } });
    ok(!existsSync(join(d, "RAN")) && !existsSync(join(d, "RAN-jsqr")) && !existsSync(join(d, "RAN-pngjs")), `nothing in the poster folder's node_modules was run with a relative entry on NODE_PATH (${np.split(delimiter).find((e) => !isAbsolute(e))})`);
  }
}, ["browser"]);
(await import("./tables-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
test("kept layout: oversized browser text must block printing and explain recovery", () => {
  const d=workdir(), p=join(d,"poster.html");
  const source=readFileSync(p,"utf8");
  const revised=source.replace('<div class="panel-body">','<div class="panel-body"><p>'+ "Extra edited content. ".repeat(400) + '</p>');
  ok(revised!==source,"fixture must actually change");
  writeFileSync(p,revised);
  const r=run("health.mjs",[p,"--json"]).json;
  eq(r.verdict,"NEEDS_REPAIR","refused");
  ok(r.why.includes("--layout rows"),"offers a safe retry");
  eq(readFileSync(p,"utf8"),revised,"no automatic layout changes");
},["browser"]);
test("C14: contradictory layout and preset stop before rendering",()=>{
  eq(run("render.mjs",[join(workdir(),"poster.html"),"--layout","rows","--preset","best"]).code,2,"usage");
});
(await import("./review-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./xenv-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./repair-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./first-layout-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./inner-width-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./grouping-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./layout-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./v11-hardening-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
(await import("./integration-tests.mjs")).register(test, { run, workdir, ok, eq, join, lib, ROOT, HERE, readFileSync, writeFileSync });
test("claims: a table file still marked UNCHECKED cannot verify a number until the marker is taken out", () => {
  const d = workdir("unchecked-table");
  mkdirSync(join(d, "source"), { recursive: true });
  const table = "| Method | Score |\n| --- | --- |\n| Ours | 71.3 |\n";
  writeFileSync(join(d, "source", "table-1.md"), "<!-- UNCHECKED: compare every row with page 3 before citing -->\n" + table);
  writeFileSync(join(d, "poster.html"), `<!doctype html><html><body><main class="poster"><section class="panel"><p><span data-claim="c1">71.3</span></p></section></main></body></html>`);
  writeFileSync(join(d, "claims.json"), JSON.stringify({ sources: { root: "source" }, claims: [{ id: "c1", value: "71.3", status: "Verified", source: { file: "table-1.md", quote: "| Ours | 71.3 |" } }] }));
  let r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(JSON.stringify(r.json).includes("SOURCE_UNCHECKED"), "the marked file is refused as a source");
  ok(r.code !== 0, "and the run does not pass");
  writeFileSync(join(d, "source", "table-1.md"), table);
  r = run("claims.mjs", [join(d, "poster.html"), "--json"]);
  ok(!JSON.stringify(r.json).includes("SOURCE_UNCHECKED"), "with the marker gone the file is read as any other");
});

/* ---------- run ---------- */
// "script-as-program": a shell script can stand in for a browser (--chrome). Windows starts no script as a
// program, so the two tests that need such a stand-in cannot be set up there and are listed as skipped.
const need = { browser: HAS_BROWSER, poppler: HAS_POPPLER, "script-as-program": process.platform !== "win32" };
const required = { browser: argv.includes("--require-browser"), poppler: argv.includes("--require-poppler") };
const part = argv.includes("--partition") ? argv[argv.indexOf("--partition") + 1].split("/").map(Number) : null;
if (part && (!Number.isInteger(part[0]) || !Number.isInteger(part[1]) || part[0] < 1 || part[0] > part[1])) { console.error("--partition takes k/n"); process.exit(2); }
let pass = 0, fail = 0, skip = 0;
const t0 = Date.now();
for (const [idx, t] of tests.entries()) {
  if (only && !t.name.includes(only)) continue;
  if (part && idx % part[1] !== part[0] - 1) continue;
  const missing = t.needs.filter((n) => !need[n]);
  if (missing.length) {
    if (missing.some((n) => required[n])) { fail++; console.log(`✗ ${t.name}\n    required tool missing: ${missing.join(", ")}`); }
    else { skip++; if (verbose) console.log(`- ${t.name} (skipped: no ${missing.join(", ")})`); }
    continue;
  }
  const s = Date.now();
  try { await t.fn(); pass++; console.log(`✓ ${t.name}${verbose ? ` (${Date.now() - s} ms)` : ""}`); }
  catch (e) { fail++; console.log(`✗ ${t.name}\n    ${e instanceof Fail ? e.message : e.stack}`); }
}
for (const d of temps) rmSync(d, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed, ${skip} skipped in ${((Date.now() - t0) / 1000).toFixed(1)} s` +
  `${skip ? ` (browser: ${HAS_BROWSER ? "yes" : "no"}, Playwright: ${HAS_PLAYWRIGHT ? "yes" : "no"}, Poppler: ${HAS_POPPLER ? "yes" : "no"})` : ""}`);
process.exit(fail ? 1 : 0);
