#!/usr/bin/env node
// Offline tests for the Academic Poster plugin. No API keys and no network.
//
//   node evals/run.mjs [--only <text>] [--require-browser] [--require-poppler] [--verbose]
//
// Fixtures are the author's own work (BioEvidenceBench, MIT) and one CC BY 3.0 scan; see evals/fixtures/README.md.
// Tests that need a browser or Poppler are skipped when those are missing, unless --require-* says otherwise.
// Exit: 0 all ran tests passed · 1 a test failed, or a required tool is missing.
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const PLUGIN = join(ROOT, "plugins", "academic-poster");
const SKILL = join(PLUGIN, "skills", "academic-poster");
const SCRIPTS = join(SKILL, "scripts");
const FIX = join(HERE, "fixtures", "bio");
const argv = process.argv.slice(2);
const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null;
const verbose = argv.includes("--verbose");

const lib = await import(join(SCRIPTS, "lib.mjs"));
const HAS_BROWSER = !!lib.loadPlaywright([ROOT, HERE]) || !!lib.findChrome();
const HAS_PLAYWRIGHT = !!lib.loadPlaywright([ROOT, HERE]);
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
  const r = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { cwd, encoding: "utf8", maxBuffer: 1 << 26, env: { ...process.env, NODE_PATH: [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(":"), ...env } });
  let json = null; try { json = JSON.parse(r.stdout); } catch {}
  return { code: r.status, out: r.stdout, err: r.stderr, json };
}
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
    ok(!/node:(https?|net|tls|dgram)["']|require\(["'](https?|net|tls|dgram)["']\)|\bfetch\(|XMLHttpRequest|WebSocket/.test(s), `${f} uses the network`);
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
test("claims: model names with digits are not numbers", () => {
  const d = workdir();
  edit(join(d, "poster.html"), "Where does reliability break down?", "Where does reliability break down? Unlike GPT-4, Llama-3 70B or hit@50 lookups.");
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
test("claims: a value rounded from its quote passes", () => {
  const d = workdir();
  writeFileSync(join(d, "source", "extra.md"), "The score was 0.9512 on the held-out pages.\n");
  editClaims(d, (x) => { x.claims.push({ id: "R", value: "0.95", unit: "score", status: "Verified", source: { file: "extra.md", locator: "l1", quote: "The score was 0.9512" }, conditions: "", qualifiers: [] }); });
  eq(run("claims.mjs", [join(d, "poster.html"), "--json"]).code, 0, "exit code");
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
      const c = spawn(process.execPath, [join(SCRIPTS, "render.mjs"), join(d, "poster.html"), "--layout", "keep", "--dry-run", "--no-png", "--json"], { env: { ...process.env, NODE_PATH: [join(ROOT, "node_modules"), join(HERE, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(":") } });
      let out = ""; c.stdout.on("data", (x) => (out += x)); c.on("close", () => { try { done({ json: JSON.parse(out) }); } catch { done({ json: null }); } });
    });
    eq(hits, 0, "requests that reached the web server");
    eq(check(r, "images").state, "FAIL", "images");
  } finally { server.close(); }
}, ["browser"]);
test("render: --dry-run leaves the poster unchanged", () => {
  const d = workdir();
  const p = join(d, "poster.html"), before = readFileSync(p, "utf8");
  run("render.mjs", [p, "--preset", "columns-2", "--dry-run", "--no-png", "--no-pdf", "--json"]);
  ok(readFileSync(p, "utf8") === before, "file changed");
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
test("health: the fixture is PRINT_READY with full coverage", () => {
  const r = run("health.mjs", [join(FIX, "poster.html"), "--json"]);
  eq(r.json.verdict, "PRINT_READY", "verdict"); eq(r.json.coverage, 1, "coverage"); eq(r.code, 0, "exit code");
}, ["browser"]);
test("health: an unreadable source makes a DRAFT, not a pass", () => {
  const d = workdir();
  rmSync(join(d, "source"), { recursive: true });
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
  const pw = lib.loadPlaywright([ROOT, HERE]);
  const html = join(dir, "paper.html");
  const para = (n) => `<p>${"This paragraph of running text describes the evaluation of entity extraction from historical pages in some detail. ".repeat(n)}</p>`;
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font: 10pt/1.4 "DejaVu Serif", Georgia, serif; margin: 0; } section { padding: 1in; break-after: page; }
    img { width: 60%; display: block; margin: 12pt auto 6pt; } .cap { font-size: 10pt; }
  </style></head><body>
  <section>${para(3)}<img src="fig/f1-by-text.png"><p class="cap">Figure 1: Value F1 by input text on the locked test pages.</p>${para(3)}<p>As Figure 3 shows in the appendix, the results hold.</p></section>
  <section><img src="fig/link-recall.png"><p class="cap">Figure 2: Link recall with a plain lookup.</p>${para(4)}</section>
  </body></html>`);
  if (pw) {
    const b = await pw.chromium.launch(); const p = await b.newPage();
    await p.goto("file://" + html); await p.pdf({ path: out, format: "A4" }); await b.close();
  } else {
    execFileSync(lib.findChrome(), ["--headless", "--no-sandbox", "--disable-gpu", `--print-to-pdf=${out}`, "--no-pdf-header-footer", "file://" + html], { stdio: "ignore" });
  }
}

/* ---------- run ---------- */
const need = { browser: HAS_BROWSER, poppler: HAS_POPPLER };
const required = { browser: argv.includes("--require-browser"), poppler: argv.includes("--require-poppler") };
let pass = 0, fail = 0, skip = 0;
const t0 = Date.now();
for (const t of tests) {
  if (only && !t.name.includes(only)) continue;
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
