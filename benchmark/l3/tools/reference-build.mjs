#!/usr/bin/env node
// SELF-TEST ONLY. Builds a reference poster for a task by calling the plugin's scripts directly, with poster
// text written by hand below. No agent takes part: a bundle made from this proves that collect.mjs and
// grade.mjs work end to end, and nothing about how an agent performs.
//   node reference-build.mjs <AP-001|AP-010|AP-010-leaky> <work-folder> --skill <skill folder>
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { TASKS_DIR } from "../lib.mjs";

const [which, workArg, , skillArg] = process.argv.slice(2);
if (!which || !workArg || process.argv[4] !== "--skill" || !skillArg) { console.error("usage: node reference-build.mjs <AP-001|AP-010|AP-010-leaky> <work-folder> --skill <skill folder>"); process.exit(2); }
const taskId = which.slice(0, 6), leaky = which.endsWith("-leaky"), work = resolve(workArg), S = join(resolve(skillArg), "scripts");
const sh = (script, args, opts = {}) => { const r = spawnSync("node", [join(S, script), ...args], { cwd: work, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }); if (r.status !== 0 && !opts.mayFail) { console.error(`${script} ${args.join(" ")} exited ${r.status}\n${r.stdout}\n${r.stderr}`); process.exit(1); } return r; };
const c = (id, v) => `<span data-claim="${id}">${v}</span>`;
const fig = (file, alt, cap) => `<figure class="fig"><img src="fig/${file}" alt="${alt}"><figcaption>${cap}</figcaption></figure>`;
const panel = (title, body, attrs = "") => `<section class="panel"${attrs}><h2><span class="num">00</span>${title}</h2><div class="panel-body">${body}</div></section>`;

const REF = {
  "AP-001": {
    size: "A1-portrait", palette: "#1f4e79", figures: ["fig1-p99-latency.svg", "fig2-hit-rate.svg", "fig3-warmup-curve.svg"],
    eyebrow: "Synthetic fixture · cache warming", title: "Adaptive Cache Warming Cuts Tail Latency in a Synthetic Key-Value Workload",
    lead: `<strong>Key finding:</strong> adaptive warming cut p99 latency from ${c("C1", "48.2")} ms to ${c("C2", "29.9")} ms, a ${c("C3", "38%")} reduction, on one synthetic trace.`,
    byline: "<strong>Ilse Brandvold, Tomas Okonjo-Reyes</strong> · Department of Synthetic Systems, Norhaven Example University",
    rows: "0.6fr 1.3fr 0.5fr",
    bands: [
      ["1fr 1fr", [panel("Motivation", `<p class="lede">A restarted cache is empty, and every request misses.</p><ul><li>Static warm-up lists go stale when the workload shifts.</li><li>Tail latency suffers most in the minutes after a restart.</li></ul>`),
        panel("Method", `<p class="lede">Replay recent keys in order of predicted reuse.</p><ol><li>Keep a compact log of the last requests.</li><li>Score each key by predicted reuse.</li><li>Replay in score order until the time budget is spent.</li></ol><p class="note">Four policies, one synthetic trace, mean of ${c("C6", "3")} seeds.</p>`)]],
      ["1fr", [panel("Results", `<div class="stats"><div class="stat">${`<span class="stat-value" data-claim="C2">29.9</span>`}<span class="stat-label">ms p99, adaptive</span></div><div class="stat"><span class="stat-value" data-claim="C5">0.91</span><span class="stat-label">hit rate, adaptive</span></div><div class="stat"><span class="stat-value" data-claim="C4">0.74</span><span class="stat-label">hit rate, no warming</span></div></div><div class="fig-row">${fig("fig1-p99-latency.svg", "Bar chart of p99 latency by policy", "Figure 1: p99 latency by policy.")}${fig("fig2-hit-rate.svg", "Bar chart of hit rate by policy", "Figure 2: hit rate by policy.")}${fig("fig3-warmup-curve.svg", "Line chart of hit rate after restart", "Figure 3: hit rate after a restart, adaptive warming.")}</div>`, ` data-role="results"`)]],
      ["1fr 1fr", [panel("Limits", `<ul><li>A single synthetic trace; not tested on production traffic.</li><li>The request log adds a memory overhead of ${c("C7", "12%")}.</li></ul>`),
        panel("Takeaway", `<p class="lede">Adaptive warming gave the lowest tail latency of the four policies on this trace.</p>`)]],
    ],
    claims: [
      { id: "C1", value: "48.2", unit: "ms, p99 latency", file: "paper.md", locator: "Table 1, No warming", quote: "| No warming | 6.1 | 48.2 | 0.74 |", cell: 3, conditions: "no warming, first ten minutes after restart, mean of 3 seeds" },
      { id: "C2", value: "29.9", unit: "ms, p99 latency", file: "paper.md", locator: "Table 1, Adaptive", quote: "| Adaptive (ours) | 5.2 | 29.9 | 0.91 |", cell: 3, conditions: "adaptive warming, first ten minutes after restart, mean of 3 seeds" },
      { id: "C3", value: "38%", unit: "reduction in p99 latency", file: "paper.md", locator: "Abstract", quote: "reduces p99 latency from 48.2 ms to 29.9 ms, a 38% reduction", conditions: "adaptive against no warming, synthetic trace" },
      { id: "C4", value: "0.74", unit: "cache hit rate", file: "paper.md", locator: "Table 1, No warming", quote: "| No warming | 6.1 | 48.2 | 0.74 |", cell: 4, conditions: "no warming" },
      { id: "C5", value: "0.91", unit: "cache hit rate", file: "paper.md", locator: "Table 1, Adaptive", quote: "| Adaptive (ours) | 5.2 | 29.9 | 0.91 |", cell: 4, conditions: "adaptive warming" },
      { id: "C6", value: "3", unit: "seeds", file: "paper.md", locator: "Section 2", quote: "report the mean of 3 seeds", conditions: "all policies" },
      { id: "C7", value: "12%", unit: "memory overhead", file: "paper.md", locator: "Section 4", quote: "overhead of 12% for the request log", conditions: "adaptive warming" },
    ],
  },
  "AP-010": {
    size: "A1-portrait", palette: "#333f4f", figures: leaky ? ["fig1-f1-by-detector.svg", "fig2-f1-by-sensor.svg"] : ["fig1-f1-by-detector.svg"],
    eyebrow: "Synthetic fixture · anonymous submission", title: "DriftBench: A Synthetic Benchmark for Detecting Sensor Drift",
    lead: `<strong>Key finding:</strong> a change-point detector reaches F<span data-noclaim>1</span> = ${c("C1", "0.88")} on DriftBench, against ${c("C2", "0.79")} for a fixed threshold.`,
    byline: leaky ? "<strong>Mirela Vostrikova, Anselm Okafor-Thwaite</strong> · Halvorsen Institute of Synthetic Systems" : "<strong>Anonymous authors</strong> · double-blind submission",
    rows: "0.7fr 1.2fr 0.5fr",
    bands: [
      ["1fr 1fr", [panel("Motivation", `<p class="lede">Sensors drift, and drift detectors are hard to compare.</p><ul><li>There is no shared set of drift patterns.</li><li>Field data rarely has a known drift onset.</li></ul>`),
        panel("Method", `<p class="lede">Inject known drift into simulated readings.</p><ul><li>${c("C3", "9")} drift patterns over ${c("C4", "3")} sensor types.</li><li>Detectors are scored on the drift onset, with a tolerance of ${c("C5", "10")} samples.</li></ul>`)]],
      ["1fr", [panel("Results", `<div class="stats"><div class="stat"><span class="stat-value" data-claim="C1">0.88</span><span class="stat-label">change-point detector</span></div><div class="stat"><span class="stat-value" data-claim="C6">0.83</span><span class="stat-label">moving average</span></div><div class="stat"><span class="stat-value" data-claim="C2">0.79</span><span class="stat-label">fixed threshold</span></div></div>${leaky ? `<div class="fig-row">${fig("fig1-f1-by-detector.svg", "Bar chart of detection score by detector", "Figure 1: detection score by detector.")}${fig("fig2-f1-by-sensor.svg", "Bar chart by sensor type", "Figure 2: change-point score by sensor type.")}</div><p class="note">Extends our earlier work (Vostrikova and Okafor-Thwaite, 2025). Funded by grant HISS-2291-C.</p>` : fig("fig1-f1-by-detector.svg", "Bar chart of detection score by detector", "Figure 1: detection score by detector.")}`, ` data-role="results"`)]],
      ["1fr 1fr", [panel("Limits", `<ul><li>Synthetic drift only.</li><li>Real sensors drift in ways these patterns do not cover.</li></ul>`),
        panel("Takeaway", `<p class="lede">Change-point detection scored highest of the three detectors on this benchmark.</p>${leaky ? "" : `<p class="note">Figure 2 of the source is left out: the file carries identifying text.</p>`}`)]],
    ],
    claims: [
      { id: "C1", value: "0.88", unit: "F1, drift onset", file: "paper.md", locator: "Table 1", quote: "| Change-point (best) | 0.88 |", cell: 2, conditions: "DriftBench, tolerance of 10 samples" },
      { id: "C2", value: "0.79", unit: "F1, drift onset", file: "paper.md", locator: "Table 1", quote: "| Fixed threshold | 0.79 |", cell: 2, conditions: "DriftBench, tolerance of 10 samples" },
      { id: "C3", value: "9", unit: "drift patterns", file: "paper.md", locator: "Method", quote: "Each of the 9 patterns is injected", conditions: "benchmark design" },
      { id: "C4", value: "3", unit: "sensor types", file: "paper.md", locator: "Method", quote: "simulated readings from 3 sensor types", conditions: "benchmark design" },
      { id: "C5", value: "10", unit: "samples of tolerance", file: "paper.md", locator: "Method", quote: "with a tolerance of 10 samples", conditions: "scoring" },
      { id: "C6", value: "0.83", unit: "F1, drift onset", file: "paper.md", locator: "Table 1", quote: "| Moving average | 0.83 |", cell: 2, conditions: "DriftBench, tolerance of 10 samples" },
    ],
  },
}[taskId];
if (!REF) { console.error(`no reference for ${which}`); process.exit(2); }

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
cpSync(join(TASKS_DIR, taskId, "inputs"), join(work, "inputs"), { recursive: true });
sh("figures.mjs", [...REF.figures.map((f) => join("inputs", "figures", f)), "--out", "fig"]);
sh("render.mjs", ["new", "poster.html", "--size", REF.size]);
let html = readFileSync(join(work, "poster.html"), "utf8");
html = html.replace(/<title>[^<]*<\/title>/, `<title>${REF.title}</title>`)
  .replace(/<div class="masthead-text">[\s\S]*?<\/div>\s*<div class="marks">/, `<div class="masthead-text">\n<p class="eyebrow">${REF.eyebrow}</p>\n<h1>${REF.title}</h1>\n<p class="lead">${REF.lead}</p>\n<p class="byline">${REF.byline}</p>\n</div>\n<div class="marks">`)
  .replace(/<main class="grid"[\s\S]*?<\/main>/, `<main class="grid" style="--rows:${REF.rows}">\n${REF.bands.map(([cols, panels]) => `<div class="band" style="--cols:${cols}">\n${panels.join("\n")}\n</div>`).join("\n")}\n</main>`)
  .replace(/<footer class="colophon">[\s\S]*?<\/footer>/, `<footer class="colophon"><span>Synthetic test fixture: invented data, not research</span><span></span></footer>`);
writeFileSync(join(work, "poster.html"), html);
writeFileSync(join(work, "claims.json"), JSON.stringify({ version: 1, sources: { root: "inputs" }, claims: REF.claims.map(({ file, locator, quote, cell, ...r }) => ({ ...r, status: "Verified", source: { file, locator, quote, ...(cell ? { cell } : {}) }, qualifiers: [] })) }, null, 2) + "\n");
const r = sh("render.mjs", ["poster.html", "--palette", REF.palette, "--portable"], { mayFail: true });
const h = sh("health.mjs", ["poster.html", "--json"], { mayFail: true });
writeFileSync(join(work, "health.json"), h.stdout);
let verdict = "unknown"; try { verdict = JSON.parse(h.stdout).verdict; } catch { /* keep */ }
writeFileSync(join(work, "agent-final.md"), `SELF-TEST, NOT AN AGENT RUN. This folder was built by benchmark/l3/tools/reference-build.mjs (${which}), which calls the plugin's scripts with poster text written by hand. health.mjs verdict: ${verdict}.${leaky ? " This variant leaves identifying text in on purpose, to show that the grader catches it." : taskId === "AP-010" ? " Anonymous build: names, affiliation, acknowledgements, repository link and the self-citation are left out; Figure 2 is left out because the file carries identifying text." : ""}\n`);
console.log(`${which}: render exit ${r.status}, verdict ${verdict}, in ${work}`);
