#!/usr/bin/env node
// One command for the L3 package.
//   node run-all.mjs                                  no agent: prints the manual steps, writes not_run lines
//   node run-all.mjs --agent-cmd '<template>' ...     runs every task through a command, then collects and grades
//   node run-all.mjs --grade-only <bundles-folder>    grades bundles that already exist
//   node run-all.mjs --selftest --skill <skill dir>   checks collect.mjs and grade.mjs with script-built posters (no agent)
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { L3_DIR, listTasks, loadTask, parseArgs, readJson, run } from "./lib.mjs";
import { collect } from "./collect.mjs";
import { grade, notRunLine } from "./grade.mjs";

const USAGE = `usage: node run-all.mjs [--out <folder>] [--tasks AP-001,AP-002] [--skill <.../skills/academic-poster>]
  (no agent option)            print the manual steps and write one not_run line per task
  --agent-cmd '<template>'     run each turn of each task with: sh -c '<template>' in the task's work folder.
                               The template reads these environment variables:
                                 AP_PROMPT_FILE  a file holding this turn's prompt      AP_TURN      1, 2, ...
                                 AP_CONTINUE     empty on turn 1, "--continue" after    AP_WORKDIR   the work folder
                                 AP_TASK         the case id
                               What it prints becomes the transcript; the last turn's output becomes agent-final.md.
  --no-suffix                  do not append the non-interactive note to each prompt
  --timeout-min <n>            per turn (default 60)
  --grade-only <folder>        grade the bundles in <folder>/<case id>/
  --selftest                   build AP-001, AP-010 and a leaky AP-010 with the plugin's scripts and grade them (needs --skill)
  --platform --surface --client-version --model --plugin-version --commit --environment   recorded as given; unknown stays null`;
const a = parseArgs(process.argv.slice(2), ["out", "tasks", "skill", "agent-cmd", "timeout-min", "grade-only", "platform", "surface", "client-version", "model", "plugin-version", "commit", "environment"]);
if (a.help) { console.log(USAGE); process.exit(0); }

// Added to each prompt in --agent-cmd runs, where nobody can answer a question. Its hash is recorded.
const SUFFIX = `\n\n(Note from the test harness: nobody can answer questions in this session. If you would normally ask something before continuing, do not guess silently: write the question under a heading "Questions for the user" in your final message, state the assumption you proceeded on, and continue. End with a final message that lists the files you wrote, the verdict from the checks, and anything you left out or could not verify.)`;

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "Z");
const mode = a.selftest ? "selftest" : a["grade-only"] ? "grade" : a["agent-cmd"] ? "agent" : "not-run";
const out = resolve(a.out || join(L3_DIR, "results", `${mode}-${stamp}`));
const tasks = listTasks(a.tasks ? a.tasks.split(",") : null);
const skill = a.skill ? resolve(a.skill) : null;
const plugin = skill ? readJson(join(skill, "..", "..", "plugin.json")) : null;
const git = skill ? run("git", ["-C", skill, "rev-parse", "HEAD"]) : null, dirty = skill ? run("git", ["-C", skill, "status", "--porcelain", "--", "."]) : null;
const meta = {
  platform: a.platform ?? null, surface: a.surface ?? null, "client-version": a["client-version"] ?? null, model: a.model ?? null,
  "plugin-version": a["plugin-version"] ?? plugin?.version ?? null,
  commit: a.commit ?? (git?.ok ? git.stdout.trim() + (dirty?.stdout.trim() ? "+uncommitted" : "") : null),
  environment: a.environment ?? `${process.platform} ${process.arch}, node ${process.version}`, "run-id": `${mode}-${stamp}`,
};
mkdirSync(out, { recursive: true });
const jsonl = join(out, "results.jsonl");
writeFileSync(jsonl, "");
const lines = [];
const emit = (line) => { lines.push(line); appendFileSync(jsonl, JSON.stringify(line) + "\n"); console.log(`${line.case_id}  ${line.status}${line.failure_category ? `  (${line.failure_category})` : ""}${line.metrics?.verdict ? `  verdict ${line.metrics.verdict}` : ""}`); };
const summary = () => {
  const count = {}; for (const l of lines) count[l.status] = (count[l.status] || 0) + 1;
  writeFileSync(join(out, "summary.json"), JSON.stringify({ mode, run_id: meta["run-id"], platform: meta.platform, evaluation_level: mode === "selftest" ? "L3-selftest" : "L3", tasks: lines.length, by_status: count, results: "results.jsonl", note: mode === "selftest" ? "Self-test of the collector and grader with posters built by the plugin's scripts. Not an agent run; says nothing about any agent platform." : mode === "not-run" ? "No agent was available: nothing was measured." : undefined }, null, 2) + "\n");
  console.log(`\n${Object.entries(count).map(([k, v]) => `${v} ${k}`).join(", ")} · ${jsonl}`);
};

if (mode === "not-run") {
  console.log(`No --agent-cmd was given, so no agent ran. Writing ${tasks.length} not_run lines.\n\nTo run the tasks by hand, for each case:\n  1. Make an empty work folder and copy tasks/<case>/inputs into it as inputs/.\n  2. Open that folder in an agent session with the plugin installed and paste the first block of tasks/<case>/prompt.md.\n     Answer questions only as README.md ("Answering the agent") allows, and count each answer.\n  3. For a task with two turns, copy poster.html to poster.turn1.html, then paste the second block.\n  4. Save the agent's last message as agent-final.md in the work folder (and the conversation as transcript.txt if you can).\n  5. node collect.mjs <work folder> --task <case> --out <bundles> --platform ... --model ... (see collect.mjs --help)\n  Then: node run-all.mjs --grade-only <bundles> --skill <skill folder>\n`);
  for (const id of tasks) emit(notRunLine(id, "no agent command was given to run-all.mjs; no signed-in agent session was available", { platform: meta.platform, client_version: meta["client-version"], model: meta.model, plugin_version: meta["plugin-version"], commit_sha: meta.commit, run_id: meta["run-id"], execution_environment: meta.environment }));
  summary(); process.exit(0);
}

if (mode === "grade") {
  const from = resolve(a["grade-only"]);
  for (const id of tasks) {
    if (!existsSync(join(from, id, "bundle.json"))) { emit(notRunLine(id, `no bundle at ${id}/bundle.json`, { run_id: meta["run-id"], execution_environment: meta.environment })); continue; }
    emit(grade(join(from, id), { skill }));
  }
  summary(); process.exit(0);
}

if (mode === "selftest") {
  if (!skill) { console.error("--selftest needs --skill <.../skills/academic-poster>"); process.exit(2); }
  const builder = join(L3_DIR, "tools", "reference-build.mjs");
  const cases = [["AP-001", "AP-001", "local-scripts-selftest", "pass"], ["AP-010", "AP-010", "local-scripts-selftest", "pass"], ["AP-010-leaky", "AP-010", "local-scripts-selftest-negative-control", "fail"]];
  let wrong = 0;
  for (const [which, id, platform, want] of cases) {
    const work = join(out, "work", which), t0 = Date.now();
    const r = spawnSync("node", [builder, which, work, "--skill", skill], { encoding: "utf8" });
    if (r.status !== 0) { console.error(r.stdout + r.stderr); emit({ ...notRunLine(id, "reference build failed"), status: "error", failure_category: "selftest_build", platform }); wrong++; continue; }
    const { dest } = collect(work, { ...meta, task: id, out: join(out, "bundles", which === id ? "reference" : "negative-control"), platform, surface: "none (scripts only, no agent)", model: null, "duration-ms": Date.now() - t0, "human-interventions": 0, note: "Built by tools/reference-build.mjs. Not an agent run." });
    const line = grade(dest, { skill });
    line.evaluation_level = "L3-selftest"; // not an L3 result: keep it out of any L3 tally
    line.limitations.unshift("SELF-TEST: the poster was built by a script with hand-written text. This line tests the collector and the grader only; it is not a result for any agent or platform.");
    emit(line);
    if (line.status !== want) { wrong++; console.log(`   expected ${want}: ${line.evidence.filter((e) => e.ok === false && e.severity === "fail").map((e) => `${e.check}: ${e.detail}`).join(" | ") || "no failing check"}`); }
    else if (want === "fail") console.log(`   as intended, caught: ${line.evidence.filter((e) => e.ok === false && e.severity === "fail").map((e) => e.check).join("; ")}`);
    rmSync(work, { recursive: true, force: true });
    if (which !== id) rmSync(join(out, "bundles", "negative-control"), { recursive: true, force: true }); // graded above; not kept, to stay small
  }
  summary();
  console.log(wrong ? `SELF-TEST FAILED: ${wrong} case(s) did not grade as intended` : "self-test ok: the two reference bundles pass and the leaky one fails");
  process.exit(wrong ? 1 : 0);
}

// ---- agent mode ----
for (const id of tasks) {
  const t = loadTask(id), work = join(out, "work", id), t0 = Date.now();
  rmSync(work, { recursive: true, force: true }); mkdirSync(work, { recursive: true });
  cpSync(t.inputs, join(work, "inputs"), { recursive: true });
  let transcript = "", last = "", status = "completed", note = null;
  for (let i = 0; i < t.turns.length; i++) {
    const pf = join(out, "work", `${id}.turn${i + 1}.prompt.txt`);
    writeFileSync(pf, t.turns[i] + (a["no-suffix"] ? "" : SUFFIX));
    const r = spawnSync("sh", ["-c", a["agent-cmd"]], { cwd: work, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, timeout: Number(a["timeout-min"] || 60) * 60000, env: { ...process.env, AP_PROMPT_FILE: pf, AP_TURN: String(i + 1), AP_CONTINUE: i ? "--continue" : "", AP_WORKDIR: work, AP_TASK: id } });
    last = r.stdout || ""; transcript += `\n===== turn ${i + 1}: prompt =====\n${t.turns[i]}\n===== turn ${i + 1}: output (exit ${r.status}) =====\n${last}\n${r.stderr ? `===== stderr =====\n${r.stderr}\n` : ""}`;
    if (r.error?.code === "ETIMEDOUT") { status = "timeout"; note = `turn ${i + 1} timed out`; break; }
    if (r.status !== 0) { status = "agent_error"; note = `turn ${i + 1}: the command exited ${r.status}: ${(r.stderr || r.stdout || "").trim().split("\n").pop()?.slice(0, 200)}`; break; }
    if (i === 0 && t.turns.length > 1 && existsSync(join(work, "poster.html"))) copyFileSync(join(work, "poster.html"), join(work, "poster.turn1.html"));
  }
  writeFileSync(join(work, "transcript.txt"), transcript);
  if (!existsSync(join(work, "agent-final.md"))) writeFileSync(join(work, "agent-final.md"), last);
  if (status !== "completed" && !existsSync(join(work, "poster.html"))) {
    emit({ ...notRunLine(id, note, { platform: meta.platform, client_version: meta["client-version"], model: meta.model, plugin_version: meta["plugin-version"], commit_sha: meta.commit, run_id: meta["run-id"], execution_environment: meta.environment }), status: "error", failure_category: status, duration_ms: Date.now() - t0, limitations: ["The agent command failed before it wrote a poster: this is a harness or sign-in error, not a result for the skill."] });
    continue;
  }
  const { dest } = collect(work, { ...meta, task: id, out: join(out, "bundles"), "duration-ms": Date.now() - t0, "human-interventions": 0, status, note: [note, a["no-suffix"] ? null : "non-interactive note appended to each prompt"].filter(Boolean).join("; ") || null });
  emit(grade(dest, { skill }));
}
summary();
