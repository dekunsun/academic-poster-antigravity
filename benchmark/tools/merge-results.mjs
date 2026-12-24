#!/usr/bin/env node
// Replace lines of a results file with newer lines for the same scenarios, then write the summary again.
// For re-running a few scenarios after a fix (of the plugin or of the benchmark) without repeating the whole run.
//
//   node benchmark/run.mjs --only <scenarios> --out /tmp/patch --run-id <same run id> [--plugin ... --commit ...]
//   node benchmark/tools/merge-results.mjs benchmark/results/<run_id> /tmp/patch --note "why"
//
// Lines are matched by scenario_id. Previews in the patch's artifacts folder are copied over. run.json records
// which scenarios were replaced, when, and why, so a merged run can always be told from a single one.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [base, patch] = process.argv.slice(2);
const note = process.argv.includes("--note") ? process.argv[process.argv.indexOf("--note") + 1] : "";
if (!base || !patch || !existsSync(join(base, "results.jsonl")) || !existsSync(join(patch, "results.jsonl"))) { console.error("usage: node merge-results.mjs <run folder> <patch folder> [--note text]"); process.exit(2); }
const read = (d) => readFileSync(join(d, "results.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const a = read(base), b = new Map(read(patch).map((r) => [r.scenario_id, r]));
const runId = a[0]?.run_id, replaced = [];
const out = a.map((r) => { const n = b.get(r.scenario_id); if (!n) return r; b.delete(r.scenario_id); replaced.push({ scenario: r.scenario_id, was: r.status, now: n.status }); return { ...n, run_id: runId, limitations: [...(n.limitations || []), `re-run and merged into run ${runId}${note ? `: ${note}` : ""}`] }; });
for (const n of b.values()) { out.push({ ...n, run_id: runId }); replaced.push({ scenario: n.scenario_id, was: null, now: n.status }); }
writeFileSync(join(base, "results.jsonl"), out.map((r) => JSON.stringify(r)).join("\n") + "\n");
if (existsSync(join(patch, "artifacts"))) { mkdirSync(join(base, "artifacts"), { recursive: true }); for (const f of readdirSync(join(patch, "artifacts"))) copyFileSync(join(patch, "artifacts", f), join(base, "artifacts", f)); }
// Previews no line refers to any more are removed.
const wanted = new Set(out.flatMap((r) => r.artifact_paths || []).map((x) => x.replace(/^artifacts\//, "")));
if (existsSync(join(base, "artifacts"))) for (const f of readdirSync(join(base, "artifacts"))) if (!wanted.has(f)) rmSync(join(base, "artifacts", f));
const runFile = join(base, "run.json"), run = JSON.parse(readFileSync(runFile, "utf8")), patchRun = JSON.parse(readFileSync(join(patch, "run.json"), "utf8"));
run.merged = [...(run.merged || []), { at: new Date().toISOString(), note, command: patchRun.command, plugin_tree_sha256: patchRun.environment?.plugin_tree_sha256, fixtures_sha256: patchRun.environment?.fixtures_sha256, wall_ms: patchRun.wall_ms, replaced }];
writeFileSync(runFile, JSON.stringify(run, null, 2) + "\n");
const s = spawnSync(process.execPath, [join(fileURLToPath(new URL("..", import.meta.url)), "summarize.mjs"), join(base, "results.jsonl")], { encoding: "utf8" });
process.stdout.write(s.stdout || ""); process.stderr.write(s.stderr || "");
console.log(`${replaced.length} line(s) replaced or added in ${base}: ${replaced.filter((x) => x.was !== x.now).map((x) => `${x.scenario} ${x.was} -> ${x.now}`).join("; ") || "no status changed"}`);
