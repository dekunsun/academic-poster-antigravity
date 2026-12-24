#!/usr/bin/env node
// Academic Poster Cross-Platform Benchmark: the offline runner (levels L0, L1 and L2).
//
//   node benchmark/run.mjs [--level L0,L1,L2] [--only <text or /regex/>] [--limit <n>] [--out <dir>]
//                          [--workers 3] [--plugin <dir> --commit <sha>] [--run-id <id>] [--keep-tmp] [--keep-previews]
//                          [--require-sandbox]
//
// It runs the plugin's real scripts on the fixtures in benchmark/fixtures, each scenario in its own temporary copy,
// and writes one JSON line per scenario to <out>/results.jsonl (default benchmark/results/<run_id>/), then a summary.
// No network, no API keys, no cost. Needs Node 18+, Playwright (through NODE_PATH or node_modules) and Poppler.
// Exit: 0 every scenario passed or was skipped · 1 a scenario failed or errored · 2 usage or setup error.
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, platform, release, tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { BENCH, BENCHMARK_NAME, FIXTURES, ROOT, SCHEMA_VERSION, gitInfo, hasTool, hashTree, loadPlaywright, pluginPaths, readJson, runScript, sha256 } from "./lib/common.mjs";
import { claimsCase, functionCase, mutationCase, provenanceCase, renderNew, staticFixture, staticPlugin } from "./lib/l01.mjs";
import { runEdit, runExport, runRender, runStability, LIMITS } from "./lib/l2.mjs";
import { decodePng, encodePng, shrink } from "./lib/png.mjs";

const argv = process.argv.slice(2);
const opt = (k, d = null) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const flag = (k) => argv.includes(k);
if (flag("--help")) { console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 12).map((l) => l.replace(/^\/\/ ?/, "")).join("\n")); process.exit(0); }

const P = pluginPaths(opt("--plugin"));
if (!existsSync(join(P.plugin, "plugin.json"))) { console.error(`no plugin at ${P.plugin}`); process.exit(2); }
const manifest = readJson(join(BENCH, "scenarios.json"));
const levels = (opt("--level", "L0,L1,L2")).split(",").map((s) => s.trim().toUpperCase());
const only = opt("--only");
const onlyRe = only ? (only.startsWith("/") ? new RegExp(only.slice(1, only.lastIndexOf("/"))) : null) : null;
let scenarios = manifest.scenarios.filter((s) => levels.includes(s.level) && (!only || (onlyRe ? onlyRe.test(s.id) : s.id.includes(only))));
if (opt("--partition")) { const [k,n]=opt("--partition").split("/").map(Number); if (!Number.isInteger(k)||!Number.isInteger(n)||k<1||k>n) throw Error("partition k/n"); scenarios=scenarios.filter((_,i)=>i%n===k-1); }
if (opt("--limit")) scenarios = scenarios.slice(0, parseInt(opt("--limit"), 10));
const workers = Math.max(1, parseInt(opt("--workers", "3"), 10));

// Chromium's sandbox cannot start for root. The plugin then renders nothing unless the person running it says the
// environment is already isolated; a root run of this benchmark (a disposable container) says so, and records it.
const asRoot = typeof process.getuid === "function" && process.getuid() === 0;
if (asRoot && !flag("--require-sandbox")) { process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED = "1"; console.log("! running as root: the plugin's browser runs without Chromium's sandbox (ACADEMIC_POSTER_ALLOW_UNSANDBOXED=1); every result records it"); }
else delete process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED;

const pw = loadPlaywright();
const poppler = hasTool("pdfinfo") && hasTool("pdftotext") && hasTool("pdftoppm") && hasTool("pdffonts") && hasTool("pdfimages");
if (levels.includes("L2") && (!pw || !poppler)) { console.error(`L2 needs Playwright (${pw ? "found" : "missing: set NODE_PATH"}) and Poppler (${poppler ? "found" : "missing"})`); process.exit(2); }

const started = new Date();
const runId = opt("--run-id") || `${started.toISOString().replace(/[-:]/g, "").replace(/\..*/, "Z")}-${((pluginPaths(opt("--plugin")).plugin.startsWith(ROOT) ? gitInfo().commit : opt("--commit")) || "nocommit").slice(0, 7)}`;
const outDir = resolve(opt("--out") || join(BENCH, "results", runId));
mkdirSync(join(outDir, "artifacts"), { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "apb-"));
mkdirSync(join(tmp, "shots"));

// The commit under test: the repository's HEAD, unless --plugin points at a snapshot, whose commit is given with
// --commit (unknown otherwise: a snapshot's files do not say where they came from).
const git = gitInfo();
const insideRepoEarly = !relative(ROOT, P.plugin).startsWith("..");
if (!insideRepoEarly) git.commit = opt("--commit");
const pluginManifest = readJson(join(P.plugin, "plugin.json"));
const insideRepo = !relative(ROOT, P.plugin).startsWith("..");
const pwVersion = (() => { try { return readJson(join(process.env.NODE_PATH?.split(":")[0] || "", "playwright-core", "package.json")).version; } catch { return null; } })();
const environment = {
  os: `${platform()} ${release()}`, node: process.version, cpus: cpus().length, workers,
  playwright: pwVersion, chromium: null, poppler: (spawnSync("pdfinfo", ["-v"], { encoding: "utf8" }).stderr || "").split("\n")[0].replace(/^pdfinfo version /, "") || null,
  chromium_sandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED === "1" ? "off (root container)" : "on",
  plugin_dir: insideRepo ? relative(ROOT, P.plugin) : "snapshot outside the repository", plugin_tree_sha256: hashTree(P.plugin), plugin_worktree_dirty: insideRepo ? git.dirty : false,
  fixtures_sha256: hashTree(FIXTURES),
};

let browserPromise = null;
const ctx = {
  P, tmp, fixtures: FIXTURES,
  cases: new Map(readJson(join(FIXTURES, "index.json")).cases.map((c) => [c.id, readJson(join(FIXTURES, c.id, "case.json"))])),
  script: (script, args, o = {}) => runScript(P.scripts, script, args, { ...o, env: { ...(o.env || {}) } }),
  browser: () => (browserPromise ||= pw.chromium.launch({ chromiumSandbox: process.env.ACADEMIC_POSTER_ALLOW_UNSANDBOXED !== "1" }).then((b) => { environment.chromium = b.version(); return b; })),
};
const HANDLERS = { "static-plugin": staticPlugin, "static-fixture": staticFixture, claims: claimsCase, provenance: provenanceCase, "claims-mutation": mutationCase, "render-new": renderNew, function: functionCase, render: runRender, stability: runStability, edit: runEdit, export: runExport };

const promptHash = (s) => sha256(JSON.stringify({ kind: s.kind, args: s.args || null, board: s.board || null, layout: s.layout || null, variant: s.variant || null, edit: s.edit || null, what: s.what || null, via: s.via || null }));
const partial = join(outDir, "results.partial.jsonl");
writeFileSync(partial, "");
const results = [];
let doneCount = 0;
async function runOne(s) {
  const t0 = Date.now(), c = s.case_id ? ctx.cases.get(s.case_id) : null;
  let res;
  try { res = await HANDLERS[s.kind](ctx, s); }
  catch (e) { res = { status: "error", failure_category: "harness-error", evidence: [String(e.stack || e).split("\n").slice(0, 4).join(" | ")], metrics: {}, commands: [] }; }
  const shotFile = res.shot ? join(tmp, "shots", `${s.id}.png`) : null;
  if (shotFile) writeFileSync(shotFile, res.shot);
  const line = {
    schema_version: SCHEMA_VERSION, benchmark: BENCHMARK_NAME, scenario_id: s.id, case_id: s.case_id || null, task_category: c ? c.category_id : null, task_category_name: c ? c.category : null,
    source_hash: c ? c.source_hash : null,
    // For script runs the "prompt" is the scenario's definition (kind, board, layout arguments): its hash identifies the request.
    prompt_hash: promptHash(s),
    platform: "local-scripts", client_version: null, model: null,
    plugin_version: pluginManifest.version, commit_sha: git.commit, evaluation_level: s.level, run_id: runId, execution_environment: environment,
    status: res.status, failure_category: res.failure_category || null, duration_ms: Date.now() - t0, token_usage: null, cost_usd: 0, human_interventions: 0,
    scenario: { kind: s.kind, board: s.board || null, layout: s.layout || null, variant: s.variant || s.edit || s.what || null, native_board: s.native ?? null, board_set_by: s.via || null },
    expected: c ? c.expected : null,
    metrics: res.metrics || {}, artifact_paths: [], evidence: res.evidence || [], limitations: res.limitations || [], commands: res.commands || [],
  };
  line._shot = shotFile; line._keep = !!s.evidence;
  results.push(line);
  appendFileSync(partial, JSON.stringify({ ...line, _shot: undefined, _keep: undefined }) + "\n");
  doneCount++;
  const mark = { pass: "✓", fail: "✗", error: "!", skipped: "-", not_run: "·" }[res.status] || "?";
  console.log(`${mark} [${doneCount}/${scenarios.length}] ${s.id} ${res.status}${res.failure_category ? ` (${res.failure_category})` : ""} ${((Date.now() - t0) / 1000).toFixed(1)}s${res.status !== "pass" && res.evidence?.[0] ? `\n    ${res.evidence[0].slice(0, 300)}` : ""}`);
}

console.log(`${BENCHMARK_NAME} ${SCHEMA_VERSION} · run ${runId} · ${scenarios.length} scenarios · ${workers} workers · plugin ${pluginManifest.version} at ${environment.plugin_dir}`);
const queue = [...scenarios];
await Promise.all(Array.from({ length: workers }, async () => { while (queue.length) await runOne(queue.shift()); }));
if (browserPromise) await (await browserPromise).close().catch(() => {});

/* ---------- evidence pictures: a few, small ---------- */
const order = new Map(manifest.scenarios.map((s, i) => [s.id, i]));
results.sort((a, b) => order.get(a.scenario_id) - order.get(b.scenario_id));
const kept = new Set(), perCat = {};
// --keep-previews keeps one for every scenario of a (small) run, for collecting evidence of a named scenario.
for (const r of results) if ((r._keep || flag("--keep-previews") || (flag("--study") && r.scenario.kind === "render" && r.metrics.plugin?.verdict === "PRINT_READY")) && r._shot && kept.size < (flag("--study") ? 638 : 40)) kept.add(r);
for (const r of results) {
  // Besides the named scenarios: the first failure of each category that has a picture, up to 20 pictures in all.
  if (!r._shot || r.status === "pass" || kept.has(r) || kept.size >= 20) continue;
  perCat[r.failure_category] = (perCat[r.failure_category] || 0) + 1;
  if (perCat[r.failure_category] <= 1) kept.add(r);
}
for (const r of kept) {
  try { const small = shrink(decodePng(readFileSync(r._shot)), flag("--study") ? 1700 : 900); const name = `${r.scenario_id}.png`; writeFileSync(join(outDir, "artifacts", name), encodePng(small)); r.artifact_paths.push(`artifacts/${name}`); } catch (e) { r.limitations.push(`preview not saved: ${e.message}`); }
}
for (const r of results) { delete r._shot; delete r._keep; r.execution_environment = environment; }
writeFileSync(join(outDir, "results.jsonl"), results.map((r) => JSON.stringify(r)).join("\n") + "\n");
rmSync(partial, { force: true });
const wallMs = Date.now() - started.getTime();
writeFileSync(join(outDir, "run.json"), JSON.stringify({ benchmark: BENCHMARK_NAME, schema_version: SCHEMA_VERSION, run_id: runId, started: started.toISOString(), wall_ms: wallMs, command: `node benchmark/run.mjs ${argv.map((a) => (a.startsWith("/") ? (a.startsWith(ROOT + "/") ? relative(ROOT, a) : `<${a === resolve(opt("--plugin") || "") ? "plugin snapshot" : a === resolve(opt("--out") || "") ? "output folder" : "path"}>`) : a)).join(" ")}`.trim(), levels, filter: only, scenarios: results.length, environment, limits: LIMITS, git }, null, 2) + "\n");
if (!flag("--keep-tmp")) rmSync(tmp, { recursive: true, force: true }); else console.log(`temporary files kept in ${tmp}`);

const s = spawnSync(process.execPath, [join(BENCH, "summarize.mjs"), join(outDir, "results.jsonl")], { encoding: "utf8" });
process.stdout.write(s.stdout || ""); process.stderr.write(s.stderr || "");
const bad = results.filter((r) => r.status === "fail" || r.status === "error").length;
console.log(`\n${results.length} scenarios in ${(wallMs / 1000).toFixed(0)} s: ${results.filter((r) => r.status === "pass").length} pass, ${results.filter((r) => r.status === "fail").length} fail, ${results.filter((r) => r.status === "error").length} error, ${results.filter((r) => r.status === "skipped").length} skipped → ${relative(process.cwd(), outDir)}`);
process.exit(bad ? 1 : 0);
