#!/usr/bin/env node
// Gathers a finished task folder into a result bundle with hashes. It runs nothing and judges nothing.
//   node collect.mjs <work-folder> --task AP-001 --out <bundles-folder> [meta options]
// The work folder is where the agent built the poster (it holds inputs/ and, after the run, poster.html ...).
// Save the agent's last message as agent-final.md in that folder first (or pass --final <file>).
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SCHEMA_VERSION, loadTask, num, parseArgs, sha256File, walk } from "./lib.mjs";

const USAGE = `usage: node collect.mjs <work-folder> --task AP-0NN --out <bundles-folder>
  [--final <file>] [--transcript <file>]         the agent's last message / the whole conversation, if not already in the folder
  [--platform <name>] [--surface local-desktop|cli|remote|other] [--client-version <v>] [--model <name>]
  [--plugin-version <v>] [--commit <sha>] [--run-id <id>] [--environment "<os, node, browser>"]
  [--duration-ms <n>] [--tokens-in <n>] [--tokens-out <n>] [--cost-usd <n>] [--human-interventions <n>]
  [--status completed|agent_error|timeout|not_run] [--note "<text>"]
Unknown values stay null. Never guess a model name, a token count or a cost.`;
const VALUED = ["task", "out", "final", "transcript", "platform", "surface", "client-version", "model", "plugin-version", "commit", "run-id", "environment", "duration-ms", "tokens-in", "tokens-out", "cost-usd", "human-interventions", "status", "note"];
const MAX_FILE = 8 * 1024 * 1024;
// What belongs in a bundle. Drafts are kept: a failed run is a result too.
const KEEP = [/^poster(-draft|-portable)?\.html$/, /^poster\.turn\d+\.html$/, /^poster(-draft)?\.pdf$/, /^poster(-draft)?-preview\.png$/, /^poster(-draft)?-report\.json$/, /^health\.json$/, /^claims\.json$/, /^fig\/.+/, /^inputs\/.+/, /^agent-final\.md$/, /^transcript\.(txt|md|json|jsonl)$/, /^trial-preview\.png$/];

export function collect(work, opts) {
  const task = loadTask(opts.task), dest = join(resolve(opts.out), opts.task);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const put = (from, rel) => { const to = join(dest, rel); mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); };
  const skipped = [];
  if (work && existsSync(work)) for (const f of walk(work)) {
    if (!KEEP.some((re) => re.test(f.path))) continue;
    if (f.size > MAX_FILE) { skipped.push({ path: f.path, size: f.size, why: "over 8 MB" }); continue; }
    put(f.abs, f.path);
  }
  if (opts.final && existsSync(opts.final)) put(resolve(opts.final), "agent-final.md");
  if (opts.transcript && existsSync(opts.transcript)) put(resolve(opts.transcript), "transcript.txt");
  const files = walk(dest).map((f) => ({ path: f.path, size: f.size, sha256: sha256File(f.abs) }));
  const tin = num(opts["tokens-in"]), tout = num(opts["tokens-out"]);
  const bundle = {
    schema_version: SCHEMA_VERSION, case_id: opts.task, evaluation_level: "L3",
    source_hash: task.source_hash, prompt_hash: task.prompt_hash,
    platform: opts.platform ?? null, surface: opts.surface ?? null, client_version: opts["client-version"] ?? null, model: opts.model ?? null,
    plugin_version: opts["plugin-version"] ?? null, commit_sha: opts.commit ?? null,
    run_id: opts["run-id"] ?? null, execution_environment: opts.environment ?? null,
    run_status: opts.status ?? (files.some((f) => f.path === "poster.html") ? "completed" : "not_run"),
    duration_ms: num(opts["duration-ms"]), token_usage: tin == null && tout == null ? null : { input: tin, output: tout },
    cost_usd: num(opts["cost-usd"]), human_interventions: num(opts["human-interventions"]),
    note: opts.note ?? null, collected_at: new Date().toISOString(), skipped, files,
  };
  writeFileSync(join(dest, "bundle.json"), JSON.stringify(bundle, null, 2) + "\n");
  return { dest, bundle };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), VALUED);
  if (a.help || !a._[0] || !a.task || !a.out) { console.log(USAGE); process.exit(a.help ? 0 : 2); }
  const { dest, bundle } = collect(resolve(a._[0]), a);
  console.log(`bundle: ${dest} (${bundle.files.length} files, run_status ${bundle.run_status})`);
  for (const s of bundle.skipped) console.log(`  left out ${s.path} (${s.why})`);
  for (const need of ["poster.html", "poster.pdf", "claims.json", "agent-final.md"]) if (!bundle.files.some((f) => f.path === need)) console.log(`  missing ${need}`);
}
