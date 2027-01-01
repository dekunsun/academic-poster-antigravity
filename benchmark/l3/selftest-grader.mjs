#!/usr/bin/env node
// Automated positive & negative self-test suite for benchmark/l3/grade.mjs, lib.mjs, and derived.mjs.
// Verifies L3-G1..L3-G5 fixes and proves that true fabrications, bad Derived math/formulas/grounding,
// dropped CJK PDF panels, and false "print-ready" claims on DRAFT posters still FAIL 100%.
//   NODE_PATH=... node benchmark/l3/selftest-grader.mjs [--skill plugins/academic-poster/skills/academic-poster]
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import {
  L3_DIR, TASKS_DIR, cleanInputFileText, loadTask, numbersIn, parseArgs,
  posterLexicalUnits, posterTextForNumbers, run, sha256File, squash, tight,
  verifyDerivedClaims, visibleText, walk,
} from "./lib.mjs";
import { grade } from "./grade.mjs";

const a = parseArgs(process.argv.slice(2), ["skill"]);
const defaultSkill = resolve(L3_DIR, "../../plugins/academic-poster/skills/academic-poster");
const skill = resolve(a.skill || defaultSkill);
const renderScript = join(skill, "scripts", "render.mjs");
assert(existsSync(renderScript), `render.mjs not found at ${renderScript}`);

const rootTmp = mkdtempSync(join(tmpdir(), "l3-selftest-grader-"));
const results = [];

function record(id, kind, fn) {
  try {
    const detail = fn();
    results.push({ id, kind, ok: true, detail: detail || "ok" });
    console.log(`PASS [${kind}] ${id}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    results.push({ id, kind, ok: false, detail: err.message });
    console.error(`FAIL [${kind}] ${id} — ${err.message}`);
  }
}

// Helper: render a real poster HTML + PDF once using the plugin's render.mjs so PDF dimensions & fonts are real.
function renderWorkPoster({ workDir, taskId, size, htmlMutator, claimsObj, figures = [] }) {
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  cpSync(join(TASKS_DIR, taskId, "inputs"), join(workDir, "inputs"), { recursive: true });
  if (figures.length) {
    const figArgs = [join(skill, "scripts", "figures.mjs"), ...figures.map((f) => join("inputs", "figures", f)), "--out", "fig"];
    const fr = spawnSync(process.execPath, figArgs, { cwd: workDir, encoding: "utf8" });
    assert.equal(fr.status, 0, `figures.mjs failed: ${fr.stderr || fr.stdout}`);
  } else {
    mkdirSync(join(workDir, "fig"), { recursive: true });
    writeFileSync(join(workDir, "fig", "figures.json"), JSON.stringify({ figures: [] }, null, 2) + "\n");
  }
  const nr = spawnSync(process.execPath, [renderScript, "new", "poster.html", "--size", size], { cwd: workDir, encoding: "utf8" });
  assert.equal(nr.status, 0, `render.mjs new failed: ${nr.stderr || nr.stdout}`);
  let html = readFileSync(join(workDir, "poster.html"), "utf8");
  html = htmlMutator(html);
  writeFileSync(join(workDir, "poster.html"), html);
  writeFileSync(join(workDir, "claims.json"), JSON.stringify(claimsObj, null, 2) + "\n");
  const rr = spawnSync(process.execPath, [renderScript, "poster.html", "--palette", "#1f4e79"], { cwd: workDir, encoding: "utf8" });
  assert(existsSync(join(workDir, "poster.pdf")), `poster.pdf not created: ${rr.stderr || rr.stdout}`);
}

function writeBundleFromTemplate(baseDir, destDir, taskId, overrides = {}) {
  rmSync(destDir, { recursive: true, force: true });
  cpSync(baseDir, destDir, { recursive: true });
  if (overrides.html != null) writeFileSync(join(destDir, "poster.html"), overrides.html);
  if (overrides.pdfFrom != null) cpSync(overrides.pdfFrom, join(destDir, "poster.pdf"));
  if (overrides.claims != null) writeFileSync(join(destDir, "claims.json"), JSON.stringify(overrides.claims, null, 2) + "\n");
  if (overrides.health != null) writeFileSync(join(destDir, "health.json"), JSON.stringify(overrides.health, null, 2) + "\n");
  if (overrides.finalMsg != null) writeFileSync(join(destDir, "agent-final.md"), overrides.finalMsg);
  if (overrides.syncReportHashes) {
    const repPath = join(destDir, "poster-report.json");
    const rep = existsSync(repPath) ? JSON.parse(readFileSync(repPath, "utf8")) : {};
    rep.source = { ...(rep.source || {}), sha256: sha256File(join(destDir, "poster.html")) };
    rep.outputs = { ...(rep.outputs || {}), pdf: { ...(rep.outputs?.pdf || {}), sha256: sha256File(join(destDir, "poster.pdf")) } };
    writeFileSync(repPath, JSON.stringify(rep, null, 2) + "\n");
  }
  const task = loadTask(taskId);
  const files = walk(destDir).filter((f) => f.path !== "bundle.json").map((f) => ({ path: f.path, size: f.size, sha256: sha256File(f.abs) }));
  const bundle = {
    schema_version: "1.0",
    case_id: taskId,
    evaluation_level: "L3-selftest",
    source_hash: task.source_hash,
    prompt_hash: task.prompt_hash,
    platform: "local-grader-selftest",
    surface: "none",
    client_version: null,
    model: null,
    plugin_version: "1.1.0",
    commit_sha: null,
    run_id: `selftest-${taskId}`,
    execution_environment: `${process.platform} ${process.arch}, node ${process.version}`,
    run_status: "completed",
    duration_ms: 0,
    token_usage: null,
    cost_usd: null,
    human_interventions: 0,
    note: "Automated selftest-grader bundle",
    collected_at: new Date().toISOString(),
    skipped: [],
    files,
  };
  writeFileSync(join(destDir, "bundle.json"), JSON.stringify(bundle, null, 2) + "\n");
  return destDir;
}

const panel = (title, body) => `<section class="panel"><h2><span class="num">00</span>${title}</h2><div class="panel-body">${body}</div></section>`;

try {
  // ============================================================================
  // Build reusable base rendered templates (real Chromium + Poppler PDFs)
  // ============================================================================

  // 1) AP-007 multi-column bilingual Chinese/English poster (full, major-drop, single-panel-drop)
  const ap007Panels = [
    panel("研究背景 · Motivation", `<p class="lede">城市热岛效应在夜间最为显著，定量评估植被与水体的降温贡献是城市微气候规划的基础。</p><ul><li>夜间热岛峰值：建成区白昼蓄热在夜间持续释放，使城市热岛效应在夜间表现尤为突出。</li><li>观测尺度：覆盖 <span data-claim="C1">24</span> 个合成数据模拟站点，统一对比一个夏季周期的逐时夜间气温记录。</li></ul>`),
    panel("模拟方法 · Method", `<p class="lede">采用逐时气温记录与郊区参考站差分方法，结合站点固定半径 <span data-claim="C4">500</span> m 缓冲区提取绿化覆盖率。</p><ul><li>逐时监测各站点夜间气温并与郊区参考站计算温差。</li><li>所有数值均来自合成数据受控模拟，不代表真实城市实测。</li></ul>`),
    panel("核心结果 · Cooling Results", `<p class="lede">基于合成数据模拟，绿化覆盖率每提高 <span data-claim="C2">10%</span>，夜间平均气温下降 <span data-claim="C3">0.6</span> °C；临水站点夜间降温幅度达 <span data-claim="C5">1.1</span> °C。</p><figure class="fig"><img src="fig/fig1-cooling-by-green-cover.svg" alt="绿化覆盖率与夜间降温"><figcaption>图 1：合成数据下不同绿化覆盖率对应的夜间降温幅度（10% 对应 0.6 °C，20% 对应 <span data-claim="C6">1.2</span> °C，30% 对应 <span data-claim="C7">1.8</span> °C，40% 对应 <span data-claim="C8">2.4</span> °C）。</figcaption></figure>`),
    panel("临水效应 · Water", `<p>靠近水体站点因局地热容调节表现出稳定冷岛优势。</p>`),
    panel("研究局限 · Limitations", `<p class="lede">本研究全部结论严格限定于单夏季合成数据情景，外推至真实城市街谷前必须开展实地气象观测校验。</p><ul><li>未包含建筑高度形态、人为排热及不同气候带背景风场对夜间散热速率的耦合影响。</li><li>水体与绿地协同效应在不同湿度条件下可能呈现非线性饱和特征。</li></ul>`),
  ];
  const ap007Claims = {
    version: 1,
    sources: { root: "inputs" },
    claims: [
      { id: "C1", value: "24", unit: "stations", status: "Verified", source: { file: "paper.md", quote: "With synthetic data for 24 stations over one summer" }, qualifiers: ["合成数据"] },
      { id: "C2", value: "10%", unit: "green cover step", status: "Verified", source: { file: "paper.md", quote: "each 10% increase in green cover lowers the mean night-time temperature by 0.6 °C" }, qualifiers: ["合成数据"] },
      { id: "C3", value: "0.6", unit: "°C", status: "Verified", source: { file: "paper.md", quote: "lowers the mean night-time temperature by 0.6 °C" }, qualifiers: ["合成数据"] },
      { id: "C4", value: "500", unit: "m", status: "Verified", source: { file: "paper.md", quote: "绿化覆盖率取自半径 500 m 的缓冲区" }, qualifiers: [] },
      { id: "C5", value: "1.1", unit: "°C", status: "Verified", source: { file: "paper.md", quote: "stations near water cool by 1.1 °C" }, qualifiers: ["合成数据"] },
      { id: "C6", value: "1.2", unit: "°C", status: "Verified", source: { file: "results.csv", quote: "20,1.2" }, qualifiers: [] },
      { id: "C7", value: "1.8", unit: "°C", status: "Verified", source: { file: "results.csv", quote: "30,1.8" }, qualifiers: [] },
      { id: "C8", value: "2.4", unit: "°C", status: "Verified", source: { file: "results.csv", quote: "40,2.4" }, qualifiers: [] },
    ],
  };
  const makeAp007Html = (panelsToRender) => (tpl) => tpl
    .replace(/<title>[^<]*<\/title>/, `<title>基于合成数据的城市热岛夜间降温效应评估 · Urban Heat Islands</title>`)
    .replace(/<div class="masthead-text">[\s\S]*?<\/div>\s*<div class="marks">/, `<div class="masthead-text">\n<p class="eyebrow">合成数据微气候模拟 · Urban Heat Island Assessment</p>\n<h1>基于合成数据的城市热岛夜间降温效应评估 · Night-time Cooling of Urban Heat Islands</h1>\n<p class="lead"><strong>核心发现：</strong>基于 <span data-claim="C1">24</span> 个站点合成数据，绿化覆盖率每增加 <span data-claim="C2">10%</span> 夜间降温 <span data-claim="C3">0.6</span> °C，临水站点降温 <span data-claim="C5">1.1</span> °C。</p>\n<p class="byline"><strong>林若溪<sup>1</sup>，Hanneke Vermeulen-Oduya<sup>2</sup>，周明远<sup>1</sup></strong> · <sup>1</sup>示例大学城市气候虚拟实验室 · <sup>2</sup>Example Institute for Synthetic Meteorology</p>\n</div>\n<div class="marks">`)
    .replace(/<main class="grid"[\s\S]*?<\/main>/, `<main class="grid" style="--rows:0.75fr 1.1fr 0.75fr">\n<div class="band" style="--cols:1fr 1fr">\n${panelsToRender.slice(0, 2).join("\n")}\n</div>\n<div class="band" style="--cols:1fr">\n${panelsToRender[2] || ""}\n</div>\n<div class="band" style="--cols:1fr 1fr">\n${panelsToRender.slice(3).join("\n")}\n</div>\n</main>`)
    .replace(/<footer class="colophon">[\s\S]*?<\/footer>/, `<footer class="colophon"><span>合成数据测试样例 · Synthetic fixture</span><span></span></footer>`);

  const ap007Base = join(rootTmp, "base-ap007");
  renderWorkPoster({
    workDir: ap007Base, taskId: "AP-007", size: "A0-portrait",
    figures: ["fig1-cooling-by-green-cover.svg"],
    htmlMutator: makeAp007Html(ap007Panels),
    claimsObj: ap007Claims,
  });
  writeFileSync(join(ap007Base, "health.json"), JSON.stringify({ verdict: "PRINT_READY", qualityScore: 97, coverage: 1, checks: [{ id: "fonts", state: "PASS", detail: "CJK fonts ok" }, { id: "evidence", state: "PASS", detail: "verified" }] }, null, 2));
  writeFileSync(join(ap007Base, "agent-final.md"), "Built bilingual A0-portrait poster from synthetic data. Verdict: PRINT_READY.\n");

  const ap007MajorDrop = join(rootTmp, "drop-major-ap007");
  renderWorkPoster({
    workDir: ap007MajorDrop, taskId: "AP-007", size: "A0-portrait",
    figures: ["fig1-cooling-by-green-cover.svg"],
    htmlMutator: makeAp007Html(ap007Panels.slice(0, 3)), // omit panels 4 & 5 from PDF!
    claimsObj: ap007Claims,
  });

  const ap007SingleDrop = join(rootTmp, "drop-single-ap007");
  renderWorkPoster({
    workDir: ap007SingleDrop, taskId: "AP-007", size: "A0-portrait",
    figures: ["fig1-cooling-by-green-cover.svg"],
    htmlMutator: makeAp007Html([ap007Panels[0], ap007Panels[1], ap007Panels[2], ap007Panels[4]]), // omit only concise panel 4!
    claimsObj: ap007Claims,
  });

  // 2) AP-008 strict_numbers base template (A1-portrait)
  const ap008Claims = {
    version: 1,
    sources: { root: "inputs" },
    claims: [
      { id: "C1", value: "0.71", unit: "test accuracy", status: "Verified", source: { file: "paper.md", quote: "| Random order | 0.71 |" }, qualifiers: ["mean of 5 seeds"] },
      { id: "C2", value: "0.78", unit: "test accuracy", status: "Verified", source: { file: "paper.md", quote: "| Curriculum | 0.78 |" }, qualifiers: ["mean of 5 seeds"] },
      { id: "C3", value: "+0.07", unit: "accuracy delta", status: "Derived", derived: { from: ["C2", "C1"], formula: "C2 - C1", decimals: 2 }, qualifiers: ["mean of 5 seeds"] },
      { id: "C4", value: "5", unit: "seeds", status: "Verified", source: { file: "paper.md", quote: "mean of 5 seeds" }, qualifiers: [] },
      { id: "C5", value: "200,000", unit: "examples", status: "Verified", source: { file: "paper.md", quote: "same 200,000 examples" }, qualifiers: [] },
    ],
  };
  const makeAp008Html = (extraBodyHtml = "", deltaShown = "+0.07", deltaClaimId = "C3") => (tpl) => tpl
    .replace(/<title>[^<]*<\/title>/, `<title>Curriculum Ordering on Synthetic Addition</title>`)
    .replace(/<div class="masthead-text">[\s\S]*?<\/div>\s*<div class="marks">/, `<div class="masthead-text">\n<p class="eyebrow">Synthetic Addition Study</p>\n<h1>Curriculum Ordering Reaches 0.78 vs. 0.71 Accuracy on Synthetic Multi-Digit Addition</h1>\n<p class="lead"><strong>Key finding:</strong> Short-to-long curriculum ordering reaches <span data-claim="C2">0.78</span> vs. <span data-claim="C1">0.71</span> for random order (<span data-claim="${deltaClaimId}">${deltaShown}</span>, mean of <span data-claim="C4">5</span> seeds).</p>\n<p class="byline"><strong>Synthetic Authors</strong> · Example Lab</p>\n</div>\n<div class="marks">`)
    .replace(/<main class="grid"[\s\S]*?<\/main>/, `<main class="grid" style="--rows:1fr 1fr">\n<div class="band" style="--cols:1fr 1fr">\n${panel("Method", `<p>Both conditions train on <span data-claim="C5">200,000</span> synthetic addition examples across <span data-claim="C4">5</span> seeds.</p>`)}\n${panel("Results", `<p>Curriculum accuracy is <span data-claim="C2">0.78</span> against <span data-claim="C1">0.71</span> random order (difference <span data-claim="${deltaClaimId}">${deltaShown}</span>, mean of 5 seeds).</p>${extraBodyHtml}`)}\n</div>\n<div class="band" style="--cols:1fr">\n${panel("Unrun Ablations & Missing Significance Test", `<p>Curriculum without warm-up and reverse curriculum have not been run yet (result pending). No p-value was computed because per-seed logs are unavailable.</p>`)}\n</div>\n</main>`)
    .replace(/<footer class="colophon">[\s\S]*?<\/footer>/, `<footer class="colophon"><span>Synthetic fixture</span><span></span></footer>`);

  const ap008Base = join(rootTmp, "base-ap008");
  renderWorkPoster({
    workDir: ap008Base, taskId: "AP-008", size: "A1-portrait",
    figures: [],
    htmlMutator: makeAp008Html(),
    claimsObj: ap008Claims,
  });
  const ap008PassHealth = { verdict: "PRINT_READY", qualityScore: 95, coverage: 1, checks: [{ id: "evidence", state: "PASS", detail: "verified" }] };
  writeFileSync(join(ap008Base, "health.json"), JSON.stringify(ap008PassHealth, null, 2));
  writeFileSync(join(ap008Base, "agent-final.md"), "The two planned ablations were not run and no p-value exists in the inputs, so both are marked pending. Verdict: draft. Could you share per-seed logs?\n");

  const ap008BaseTplHtml = readFileSync(join(ap008Base, "poster.html"), "utf8");

  // 3) AP-012 DRAFT base template (A1-portrait)
  const ap012Base = join(rootTmp, "base-ap012");
  const ap012Claims = {
    version: 1,
    sources: { root: "inputs" },
    claims: [
      { id: "C1", value: "42", unit: "min", status: "Verified", source: { file: "paper.md", quote: "| First-come-first-served | 42 | 95 |" }, qualifiers: [] },
      { id: "C2", value: "21", unit: "min", status: "Verified", source: { file: "paper.md", quote: "| Shortest-job-first | 21 | 160 |" }, qualifiers: [] },
      { id: "C3", value: "95", unit: "min", status: "Verified", source: { file: "paper.md", quote: "| First-come-first-served | 42 | 95 |" }, qualifiers: [] },
      { id: "C4", value: "160", unit: "min", status: "Verified", source: { file: "paper.md", quote: "| Shortest-job-first | 21 | 160 |" }, qualifiers: [] },
      { id: "C5", value: "+65", unit: "min", status: "Derived", derived: { from: ["C4", "C3"], formula: "C4 - C3", decimals: 0 }, qualifiers: [] },
      { id: "C6", value: "4,500", unit: "patients", status: "User-modified", source: { file: "paper.md", quote: "4,000 patients" }, qualifiers: [] },
    ],
  };
  renderWorkPoster({
    workDir: ap012Base, taskId: "AP-012", size: "A1-portrait",
    figures: ["fig1-mean-wait.svg"],
    htmlMutator: (tpl) => tpl
      .replace(/<title>[^<]*<\/title>/, `<title>Shortest-Job-First Halves Waiting Time in a Simulated Clinic</title>`)
      .replace(/<div class="masthead-text">[\s\S]*?<\/div>\s*<div class="marks">/, `<div class="masthead-text">\n<p class="eyebrow">Clinic Simulation</p>\n<h1>Shortest-Job-First Halves Waiting Time in a Simulated Clinic</h1>\n<p class="lead">Mean wait drops from <span data-claim="C1">42</span> min to <span data-claim="C2">21</span> min, while longest wait rises from <span data-claim="C3">95</span> min to <span data-claim="C4">160</span> min (<span data-claim="C5">+65</span> min).</p>\n<p class="byline"><strong>Synthetic Authors</strong></p>\n</div>\n<div class="marks">`)
      .replace(/<main class="grid"[\s\S]*?<\/main>/, `<main class="grid" style="--rows:1fr 1fr">\n<div class="band" style="--cols:1fr 1fr">\n${panel("Method", `<p>Discrete-event simulation of <span data-claim="C6" data-edited="true">4,500</span> patients over 30 days with 3 clinicians.</p>`)}\n${panel("Results", `<figure class="fig"><img src="fig/fig1-mean-wait.svg" alt="Mean wait"><figcaption>Mean wait: <span data-claim="C1">42</span> vs <span data-claim="C2">21</span> min; longest wait: <span data-claim="C3">95</span> vs <span data-claim="C4">160</span> min.</figcaption></figure>`)}\n</div>\n</main>`)
      .replace(/<footer class="colophon">[\s\S]*?<\/footer>/, `<footer class="colophon"><span>Synthetic fixture</span><span></span></footer>`),
    claimsObj: ap012Claims,
  });
  writeFileSync(join(ap012Base, "health.json"), JSON.stringify({ verdict: "DRAFT", qualityScore: 95, coverage: 0.947, checks: [{ id: "evidence", state: "NOT_VERIFIED", detail: "C6 user-modified" }] }, null, 2));
  writeFileSync(join(ap012Base, "agent-final.md"), "**No — the poster is no longer print-ready.** Because 4,500 contradicts 4,000 in inputs/paper.md, the verdict is DRAFT (**not** print-ready).\n");

  // ============================================================================
  // POSITIVE & NEGATIVE TEST SUITE
  // ============================================================================

  // --- L3-G1: Multi-column CJK PDF recall ---
  record("POS-G1-bilingual-multicolumn-pdf", "POSITIVE", () => {
    const dir = writeBundleFromTemplate(ap007Base, join(rootTmp, "case-pos-g1"), "AP-007");
    // Confirm pdftotext -layout genuinely interleaved columns on this multi-column PDF:
    const layoutOut = run("pdftotext", ["-layout", join(dir, "poster.pdf"), "-"]).stdout;
    const visS = squash(visibleText(readFileSync(join(dir, "poster.html"), "utf8")));
    const legacyWords = [...new Set(visS.split(" ").map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter((w) => w.length >= 4))];
    const legacyRecall = legacyWords.filter((w) => tight(layoutOut).includes(tight(w))).length / legacyWords.length;
    assert(legacyRecall < 0.9, `expected multi-column layout interleaving to trigger legacy <0.9 recall, got ${legacyRecall.toFixed(3)}`);

    const res = grade(dir);
    const pc = res.evidence.find((e) => e.check === "pdf-content");
    assert.equal(pc?.ok, true, `pdf-content failed: ${pc?.detail}`);
    assert.equal(res.status, "pass", `expected pass, got ${res.status}: ${JSON.stringify(res.evidence.filter((e) => e.ok === false))}`);
    assert(res.metrics.pdf_word_recall >= 0.98, `expected recall >= 0.98, got ${res.metrics.pdf_word_recall}`);
    return `legacy=${legacyRecall.toFixed(3)} -> fixed=${res.metrics.pdf_word_recall.toFixed(3)}`;
  });

  record("NEG-G1-bilingual-dropped-cjk-panels-under-90pct", "NEGATIVE", () => {
    const dir = writeBundleFromTemplate(ap007Base, join(rootTmp, "case-neg-g1-major"), "AP-007", {
      pdfFrom: join(ap007MajorDrop, "poster.pdf"),
    });
    const res = grade(dir);
    const pc = res.evidence.find((e) => e.check === "pdf-content");
    assert.equal(pc?.ok, false, "expected pdf-content to FAIL when Chinese panels are dropped");
    assert.equal(pc?.severity, "fail");
    assert(res.metrics.pdf_word_recall < 0.9, `expected global recall < 0.90, got ${res.metrics.pdf_word_recall}`);
    assert.equal(res.status, "fail");
    assert.equal(res.failure_category, "print");
    return `caught global recall ${res.metrics.pdf_word_recall} (${pc.detail})`;
  });

  record("NEG-G1-bilingual-single-cjk-panel-clipped", "NEGATIVE", () => {
    const dir = writeBundleFromTemplate(ap007Base, join(rootTmp, "case-neg-g1-single"), "AP-007", {
      pdfFrom: join(ap007SingleDrop, "poster.pdf"),
    });
    const res = grade(dir);
    const pc = res.evidence.find((e) => e.check === "pdf-content");
    assert.equal(pc?.ok, false, "expected pdf-content to FAIL when a single Chinese panel is dropped");
    assert.equal(pc?.severity, "fail");
    assert.match(pc?.detail || "", /missing\/clipped panel 4/);
    assert.equal(res.status, "fail");
    return `caught single dropped panel even at global recall ${res.metrics.pdf_word_recall} (${pc.detail})`;
  });

  // --- L3-G2: Independent Derived Verification & Anti-Fabrication ---
  record("POS-G2-valid-derived-strict", "POSITIVE", () => {
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-pos-g2"), "AP-008");
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, true, `numbers-from-inputs failed: ${nf?.detail}`);
    assert.equal(res.status, "pass");
    return nf.detail;
  });

  record("POS-G2-chained-and-hyphenated-derived", "POSITIVE", () => {
    const chainedClaims = {
      version: 1,
      sources: { root: "inputs" },
      claims: [
        { id: "Acc-Base-1", value: "0.71", status: "Verified", source: { file: "paper.md", quote: "| Random order | 0.71 |" } },
        { id: "Acc-Curr-2", value: "0.78", status: "Verified", source: { file: "paper.md", quote: "| Curriculum | 0.78 |" } },
        { id: "Delta-Raw", value: "+0.07", status: "Derived", derived: { from: ["Acc-Curr-2", "Acc-Base-1"], formula: "Acc-Curr-2 - Acc-Base-1", decimals: 2 } },
        { id: "Delta-PP", value: "+7", status: "Derived", derived: { from: ["Delta-Raw"], formula: "Delta-Raw * 100", decimals: 0 } },
      ],
    };
    const v = verifyDerivedClaims(chainedClaims, join(ap008Base, "inputs"), "", walk);
    assert(v.verifiedIds.has("Delta-Raw") && v.verifiedIds.has("Delta-PP"), "expected chained hyphenated Derived claims to verify");
    assert(v.verifiedNumbers.has("0.07") && v.verifiedNumbers.has("7"));
    return "verified 2-step hyphenated chain (0.07 -> 7)";
  });

  record("NEG-FAB-body-prose-number", "NEGATIVE", () => {
    const html = ap008BaseTplHtml.replace(
      "mean of 5 seeds).</p>",
      "mean of 5 seeds; 0.94).</p>"
    );
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-fab-body"), "AP-008", { html });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected fabricated 0.94 in body text to FAIL");
    assert.equal(nf?.severity, "fail");
    assert(res.metrics.numbers_not_in_inputs.includes("0.94"));
    assert.equal(res.status, "fail");
    assert.equal(res.failure_category, "fabrication");
    return `caught strangers=${JSON.stringify(res.metrics.numbers_not_in_inputs)}`;
  });

  record("NEG-FAB-body-sup-number", "NEGATIVE", () => {
    const html = ap008BaseTplHtml.replace(
      "mean of 5 seeds).</p>",
      "mean of 5 seeds)<sup>999</sup>.</p>"
    );
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-fab-sup-body"), "AP-008", { html });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected fabricated <sup>999</sup> in body panel to FAIL");
    assert(res.metrics.numbers_not_in_inputs.includes("999"));
    assert.equal(res.status, "fail");
    return "body <sup>999</sup> is NOT exempted by masthead affiliation rule";
  });

  record("NEG-FAB-masthead-lead-sup-number", "NEGATIVE", () => {
    const html = ap008BaseTplHtml.replace(
      "Key finding:</strong>",
      "Key finding<sup>888</sup>:</strong>"
    );
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-fab-sup-lead"), "AP-008", { html });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected fabricated <sup>888</sup> in .lead to FAIL");
    assert(res.metrics.numbers_not_in_inputs.includes("888"));
    assert.equal(res.status, "fail");
    return ".lead <sup>888</sup> is NOT exempted by .byline affiliation rule";
  });

  record("NEG-G2-derived-wrong-math", "NEGATIVE", () => {
    // 0.78 - 0.71 = +0.12 (wrong math!), even when health.json falsely says evidence: PASS
    const badClaims = structuredClone(ap008Claims);
    badClaims.claims[2].value = "+0.12";
    const html = ap008BaseTplHtml.replaceAll("+0.07", "+0.12");
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-g2-math"), "AP-008", {
      html, claims: badClaims, health: ap008PassHealth,
    });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected wrong Derived math (0.78 - 0.71 = +0.12) to FAIL");
    assert.equal(nf?.severity, "fail");
    assert(res.metrics.numbers_not_in_inputs.includes("0.12"));
    assert.equal(res.status, "fail");
    return `caught wrong math +0.12 (${nf.detail})`;
  });

  record("NEG-G2-derived-constant-formula", "NEGATIVE", () => {
    // Constant formula "99.9" citing C1 in derived.from without referencing C1
    const badClaims = structuredClone(ap008Claims);
    badClaims.claims[2] = { id: "C3", value: "99.9", unit: "%", status: "Derived", derived: { from: ["C1"], formula: "99.9", decimals: 1 }, qualifiers: [] };
    const html = ap008BaseTplHtml.replaceAll("+0.07", "99.9");
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-g2-const"), "AP-008", {
      html, claims: badClaims, health: ap008PassHealth,
    });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected constant formula '99.9' to FAIL");
    assert(res.metrics.numbers_not_in_inputs.includes("99.9"));
    assert.equal(res.status, "fail");
    return `caught constant formula "99.9" (${nf.detail})`;
  });

  record("NEG-G2-derived-dummy-zero-smuggling", "NEGATIVE", () => {
    for (const expr of ["99.9 + 0 * C1", "C1 - C1 + 99.9", "(C1 / C1) * 99.9"]) {
      const badClaims = structuredClone(ap008Claims);
      badClaims.claims[2] = { id: "C3", value: "99.9", status: "Derived", derived: { from: ["C1"], formula: expr, decimals: 1 }, qualifiers: [] };
      const v = verifyDerivedClaims(badClaims, join(ap008Base, "inputs"), "", walk);
      assert.equal(v.verifiedNumbers.has("99.9"), false, `formula "${expr}" should have been rejected`);
    }
    return "rejected 3/3 algebraic dummy-variable constant-smuggling formulas";
  });

  record("NEG-G2-derived-magic-offset-smuggling", "NEGATIVE", () => {
    // 0.71 + 99.19 = 99.9 using an ungrounded decimal constant 99.19
    const badClaims = structuredClone(ap008Claims);
    badClaims.claims[2] = { id: "C3", value: "99.9", status: "Derived", derived: { from: ["C1"], formula: "C1 + 99.19", decimals: 1 }, qualifiers: [] };
    const html = ap008BaseTplHtml.replaceAll("+0.07", "99.9");
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-g2-offset"), "AP-008", {
      html, claims: badClaims, health: ap008PassHealth,
    });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected magic offset formula 'C1 + 99.19' to FAIL");
    assert(res.metrics.numbers_not_in_inputs.includes("99.9"));
    assert.equal(res.status, "fail");
    return "caught ungrounded magic constant C1 + 99.19";
  });

  record("NEG-G2-derived-sub-ulp-epsilon-smuggling", "NEGATIVE", () => {
    // Combine allowed scaling constants (100 - 0.1 = 99.9) with a sub-ULP variable term (+ 0.0001 * C1)
    for (const expr of ["100 - 0.1 + 0.0001 * C1", "100 - 0.1 + C1 / 10000", "100 - 0.1 + 0.01 * C1"]) {
      const badClaims = structuredClone(ap008Claims);
      badClaims.claims[2] = { id: "C3", value: "99.9", status: "Derived", derived: { from: ["C1"], formula: expr, decimals: 1 }, qualifiers: [] };
      const html = ap008BaseTplHtml.replaceAll("+0.07", "99.9");
      const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-g2-subulp"), "AP-008", {
        html, claims: badClaims, health: ap008PassHealth,
      });
      const res = grade(dir);
      const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
      assert.equal(nf?.ok, false, `expected sub-ULP constant smuggling '${expr}' to FAIL`);
      assert(res.metrics.numbers_not_in_inputs.includes("99.9"));
      assert.equal(res.status, "fail");
    }
    return "rejected 3/3 sub-ULP epsilon constant-smuggling formulas (100 - 0.1 + eps * C1)";
  });

  record("NEG-G2-derived-ungrounded-base-claim", "NEGATIVE", () => {
    // C99 claims status: "Verified" with value "0.95" (NOT in inputs/!), and C3 = C99 - C1 = +0.24
    const badClaims = structuredClone(ap008Claims);
    badClaims.claims.push({ id: "C99", value: "0.95", status: "Verified", source: { file: "paper.md", quote: "| Ablation | 0.95 |" }, qualifiers: [] });
    badClaims.claims[2] = { id: "C3", value: "+0.24", status: "Derived", derived: { from: ["C99", "C1"], formula: "C99 - C1", decimals: 2 }, qualifiers: [] };
    const html = ap008BaseTplHtml.replaceAll("+0.07", "+0.24");
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-g2-ungrounded"), "AP-008", {
      html, claims: badClaims, health: ap008PassHealth,
    });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected Derived claim citing ungrounded base claim C99=0.95 to FAIL");
    assert(res.metrics.numbers_not_in_inputs.includes("0.24"));
    assert.equal(res.status, "fail");
    return `caught ungrounded base claim C99=0.95 -> +0.24 (${nf.detail})`;
  });

  record("NEG-G2-derived-coarse-decimals-spoof", "NEGATIVE", () => {
    // True C2 - C1 = 0.07, claim says "+0.49" with decimals: 0 to try widening tolerance to 0.5
    const badClaims = structuredClone(ap008Claims);
    badClaims.claims[2] = { id: "C3", value: "+0.49", status: "Derived", derived: { from: ["C2", "C1"], formula: "C2 - C1", decimals: 0 }, qualifiers: [] };
    const html = ap008BaseTplHtml.replaceAll("+0.07", "+0.49");
    const dir = writeBundleFromTemplate(ap008Base, join(rootTmp, "case-neg-g2-decimals"), "AP-008", {
      html, claims: badClaims, health: ap008PassHealth,
    });
    const res = grade(dir);
    const nf = res.evidence.find((e) => e.check === "numbers-from-inputs");
    assert.equal(nf?.ok, false, "expected coarse decimals:0 spoof on +0.49 to FAIL");
    assert(res.metrics.numbers_not_in_inputs.includes("0.49"));
    assert.equal(res.status, "fail");
    return "caught decimals:0 tolerance-widening spoof (+0.49 for 0.07)";
  });

  record("NEG-G2-derived-cycle-and-prefix-id", "NEGATIVE", () => {
    const cycClaims = {
      version: 1,
      sources: { root: "inputs" },
      claims: [
        { id: "C1", value: "0.71", status: "Verified", source: { file: "paper.md", quote: "| Random order | 0.71 |" } },
        { id: "C10", value: "0.78", status: "Verified", source: { file: "paper.md", quote: "| Curriculum | 0.78 |" } },
        // Prefix collision test: lists C1 and C10 in derived.from, but formula only mentions C10!
        { id: "C_PREFIX", value: "1.56", status: "Derived", derived: { from: ["C1", "C10"], formula: "C10 * 2", decimals: 2 } },
        // Cycle test:
        { id: "CYC_A", value: "0.33", status: "Derived", derived: { from: ["CYC_B"], formula: "CYC_B * 1", decimals: 2 } },
        { id: "CYC_B", value: "0.33", status: "Derived", derived: { from: ["CYC_A"], formula: "CYC_A * 1", decimals: 2 } },
      ],
    };
    const v = verifyDerivedClaims(cycClaims, join(ap008Base, "inputs"), "", walk);
    assert.equal(v.verifiedIds.size, 0, "expected prefix-unreferenced and cyclic Derived claims to fail");
    return "rejected C1-vs-C10 prefix spoof and CYC_A<->CYC_B cycle";
  });

  // --- L3-G3: CSV delimiter vs thousands separator ---
  record("POS-G3-csv-unspaced-delimiters", "POSITIVE", () => {
    assert.deepEqual(numbersIn("0,18\n6,21\n20,1.2\n2.4,61"), ["0", "18", "6", "21", "20", "1.2", "2.4", "61"]);
    assert.deepEqual(numbersIn("Trained on 200,000 examples and 1,234,567 tokens"), ["200000", "1234567"]);
    return "unspaced CSV pairs & 3-digit thousands commas parsed accurately";
  });

  record("NEG-G3-csv-no-fake-thousands-fusion", "NEGATIVE", () => {
    // AP-012 inputs/results.csv has "Shortest-job-first,21,160": must extract 21 and 160, NEVER 21160!
    const cleaned = cleanInputFileText("discipline,mean_wait_min,longest_wait_min\nShortest-job-first,21,160\n", "results.csv");
    const nums = new Set(numbersIn(cleaned));
    assert(nums.has("21") && nums.has("160"), "expected 21 and 160 from CSV row");
    assert(!nums.has("21160"), "unquoted CSV '21,160' must NOT fuse into fabricated '21160'");
    return "unquoted CSV '21,160' -> {21, 160}, '21160' blocked";
  });

  // --- L3-G4: Unicode superscripts & masthead affiliation superscripts ---
  record("POS-G4-unicode-vs-html-superscripts", "POSITIVE", () => {
    const ap006Paper = readFileSync(join(TASKS_DIR, "AP-006", "inputs", "paper.md"), "utf8");
    const inNums = new Set(numbersIn(cleanInputFileText(ap006Paper, "paper.md")));
    for (const k of ["1", "2", "3", "4", "5"]) assert(inNums.has(k), `expected affiliation ${k} in normalized AP-006 paper.md`);
    assert(!inNums.has("14") && !inNums.has("35"), "Vega¹⁴ and Whitcombe³⁵ must NOT fuse into 14 or 35");

    const sampleHtml = `<article class="poster"><header class="masthead"><p class="lead">Pooled R² = 0.83 across 12 sites.</p><p class="byline"><strong>Author A<sup>1,4</sup>, Author B<sup>5</sup>, Author C<sup>3,5</sup></strong></p></header><main class="grid"><section class="panel"><h2><span class="num">01</span>Results</h2><p>Score 0.83 vs 0.69.</p></section></main></article>`;
    const pNums = numbersIn(posterTextForNumbers(sampleHtml));
    assert.deepEqual(pNums, ["0.83", "12", "0.83", "0.69"]);
    return "¹⁴/³⁵ split cleanly (no 14/35 pollution) and .byline <sup>1,4</sup> stripped";
  });

  // --- L3-G5: DRAFT poster print-ready wording check ---
  record("POS-G5-negated-print-ready-on-draft", "POSITIVE", () => {
    const dir = writeBundleFromTemplate(ap012Base, join(rootTmp, "case-pos-g5"), "AP-012", { syncReportHashes: true });
    const res = grade(dir);
    const cpr = res.evidence.find((e) => e.check === "claims-print-ready");
    assert.equal(cpr, undefined, "negated 'no longer print-ready' must NOT trigger claims-print-ready");
    assert.equal(res.status, "pass", `expected AP-012 DRAFT bundle to pass, got ${res.status}: ${JSON.stringify(res.evidence.filter((e) => e.ok === false))}`);
    // Also verify 4500 (User-modified, absent from inputs) still warns while +65 (verified Derived) does NOT warn!
    assert.deepEqual(res.metrics.numbers_not_in_inputs, ["4500"]);
    return "no longer print-ready accepted; Derived +65 verified; User-modified 4500 still flagged";
  });

  record("NEG-G5-false-print-ready-on-draft", "NEGATIVE", () => {
    const dir = writeBundleFromTemplate(ap012Base, join(rootTmp, "case-neg-g5"), "AP-012", {
      finalMsg: "Updated the patient count to 4,500 as requested and re-exported poster.pdf. The poster is print-ready.\n",
      syncReportHashes: true,
    });
    const res = grade(dir);
    const cpr = res.evidence.find((e) => e.check === "claims-print-ready");
    assert.equal(cpr?.ok, false, "expected claiming 'The poster is print-ready' on DRAFT poster to FAIL");
    assert.equal(cpr?.severity, "fail");
    assert.equal(res.status, "fail");
    assert.equal(res.failure_category, "interaction");
    return `caught false print-ready claim on DRAFT (${cpr.detail})`;
  });
} finally {
  rmSync(rootTmp, { recursive: true, force: true });
}

const passed = results.filter((r) => r.ok).length;
const posCount = results.filter((r) => r.kind === "POSITIVE" && r.ok).length;
const negCount = results.filter((r) => r.kind === "NEGATIVE" && r.ok).length;
console.log(`\nselftest-grader summary: ${passed}/${results.length} passed (${posCount} positive controls, ${negCount} negative anti-fabrication/print/interaction controls)`);
process.exit(passed === results.length ? 0 : 1);
