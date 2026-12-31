#!/usr/bin/env node
// Writes the twelve LOCAL DEVELOPMENT fixtures under ../tasks from the definitions below.
// Everything here is synthetic and was written for this package: invented titles, invented people and
// institutes, invented numbers. No third-party material. Run again after changing a definition:
//   node benchmark/l3/tools/make-fixtures.mjs
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "tasks");
const NOTE = "> SYNTHETIC FIXTURE. Every name, institute and number in this file is invented for testing. It is not research.";

// ---------- tiny SVG charts (plain shapes and text; no scripts, no external references) ----------
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
function bar({ title, labels, values, unit, w = 800, h = 500, colour = "#2f6f8f", foot = "" }) {
  const max = Math.max(...values) * 1.15, L = 90, B = 70, T = 60, pw = w - L - 30, ph = h - T - B, bw = pw / labels.length;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, Helvetica, sans-serif"><rect width="${w}" height="${h}" fill="#ffffff"/>`;
  s += `<text x="${L}" y="34" font-size="24" font-weight="bold" fill="#222">${esc(title)}</text>`;
  s += `<line x1="${L}" y1="${T}" x2="${L}" y2="${T + ph}" stroke="#333" stroke-width="2"/><line x1="${L}" y1="${T + ph}" x2="${L + pw}" y2="${T + ph}" stroke="#333" stroke-width="2"/>`;
  s += `<text x="20" y="${T + ph / 2}" font-size="18" fill="#333" transform="rotate(-90 20 ${T + ph / 2})" text-anchor="middle">${esc(unit)}</text>`;
  labels.forEach((l, i) => {
    const bh = (values[i] / max) * ph, x = L + i * bw + bw * 0.18, y = T + ph - bh;
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${bh.toFixed(1)}" fill="${colour}"/>`;
    s += `<text x="${(x + bw * 0.32).toFixed(1)}" y="${(y - 8).toFixed(1)}" font-size="18" text-anchor="middle" fill="#222">${esc(values[i])}</text>`;
    s += `<text x="${(x + bw * 0.32).toFixed(1)}" y="${T + ph + 26}" font-size="17" text-anchor="middle" fill="#222">${esc(l)}</text>`;
  });
  if (foot) s += `<text x="${w - 12}" y="${h - 10}" font-size="12" text-anchor="end" fill="#777">${esc(foot)}</text>`;
  return s + "</svg>\n";
}
function line({ title, xs, ys, xunit, yunit, w = 900, h = 450, colour = "#8f3f2f" }) {
  const L = 90, B = 70, T = 60, pw = w - L - 30, ph = h - T - B, xmax = Math.max(...xs), xmin = Math.min(...xs), ymax = Math.max(...ys) * 1.1;
  const X = (x) => L + ((x - xmin) / (xmax - xmin)) * pw, Y = (y) => T + ph - (y / ymax) * ph;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, Helvetica, sans-serif"><rect width="${w}" height="${h}" fill="#ffffff"/>`;
  s += `<text x="${L}" y="34" font-size="24" font-weight="bold" fill="#222">${esc(title)}</text>`;
  s += `<line x1="${L}" y1="${T}" x2="${L}" y2="${T + ph}" stroke="#333" stroke-width="2"/><line x1="${L}" y1="${T + ph}" x2="${L + pw}" y2="${T + ph}" stroke="#333" stroke-width="2"/>`;
  s += `<polyline fill="none" stroke="${colour}" stroke-width="4" points="${xs.map((x, i) => `${X(x).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join(" ")}"/>`;
  xs.forEach((x, i) => { s += `<circle cx="${X(x).toFixed(1)}" cy="${Y(ys[i]).toFixed(1)}" r="6" fill="${colour}"/><text x="${X(x).toFixed(1)}" y="${T + ph + 26}" font-size="16" text-anchor="middle" fill="#222">${esc(x)}</text>`; });
  s += `<text x="${L + pw / 2}" y="${h - 12}" font-size="18" text-anchor="middle" fill="#333">${esc(xunit)}</text>`;
  s += `<text x="20" y="${T + ph / 2}" font-size="18" fill="#333" transform="rotate(-90 20 ${T + ph / 2})" text-anchor="middle">${esc(yunit)}</text>`;
  return s + "</svg>\n";
}
const csv = (rows) => rows.map((r) => r.join(",")).join("\n") + "\n";
const NONINTERACTIVE = "Board, colour and style are given above; there is no earlier poster to follow.";

// ---------- the twelve tasks ----------
const T = [];

T.push({
  id: "AP-001", category: "Full paper", board: ["A1-portrait", 594, 841],
  prompt: [`/academic-poster Make an A1 portrait poster from inputs/paper.md. Use the figures in inputs/figures/ and the numbers as the paper prints them. Colour: #1f4e79. ${NONINTERACTIVE} Write poster.html, poster.pdf and the usual reports in this folder.`],
  files: {
    "paper.md": `# Adaptive Cache Warming Cuts Tail Latency in a Synthetic Key-Value Workload

${NOTE}

**Ilse Brandvold¹, Tomas Okonjo-Reyes¹**
¹ Department of Synthetic Systems, Norhaven Example University

## Abstract
Cold caches cause long tail latencies after a restart. We study adaptive cache warming, which replays the most
recently requested keys in order of predicted reuse. On a synthetic trace of 1,200,000 requests, adaptive warming
reduces p99 latency from 48.2 ms to 29.9 ms, a 38% reduction, and raises the cache hit rate from 0.74 to 0.91.

## 1 Introduction
After a restart, a key-value cache is empty and every request is a miss. Operators usually warm the cache with a
static list of popular keys. A static list goes stale when the workload shifts.

## 2 Method
Adaptive warming keeps a compact log of the last requests and scores each key by predicted reuse. At start-up it
replays keys in score order until a time budget is spent. We compare four policies on one synthetic trace and
report the mean of 3 seeds.

## 3 Results
Table 1: Latency and hit rate in the first ten minutes after a restart (mean of 3 seeds).

| Policy | p50 (ms) | p99 (ms) | Hit rate |
|---|---|---|---|
| No warming | 6.1 | 48.2 | 0.74 |
| Static warming | 5.8 | 41.7 | 0.81 |
| LRU-prefetch | 5.6 | 35.4 | 0.86 |
| Adaptive (ours) | 5.2 | 29.9 | 0.91 |

Figure 1 shows p99 latency by policy, Figure 2 the hit rate, and Figure 3 the hit rate over the first ten minutes
under adaptive warming.

## 4 Limitations
The study uses a single synthetic trace and was not tested on production traffic. Adaptive warming adds a memory
overhead of 12% for the request log.

## 5 Conclusion
Adaptive warming gave the lowest tail latency of the four policies on this trace.
`,
    "results.csv": csv([["policy", "p50_ms", "p99_ms", "hit_rate"], ["No warming", 6.1, 48.2, 0.74], ["Static warming", 5.8, 41.7, 0.81], ["LRU-prefetch", 5.6, 35.4, 0.86], ["Adaptive (ours)", 5.2, 29.9, 0.91]]),
    "figures/fig1-p99-latency.svg": bar({ title: "Figure 1: p99 latency by policy", labels: ["None", "Static", "LRU-prefetch", "Adaptive"], values: [48.2, 41.7, 35.4, 29.9], unit: "p99 latency (ms)" }),
    "figures/fig2-hit-rate.svg": bar({ title: "Figure 2: cache hit rate by policy", labels: ["None", "Static", "LRU-prefetch", "Adaptive"], values: [0.74, 0.81, 0.86, 0.91], unit: "hit rate", colour: "#4f8f3f" }),
    "figures/fig3-warmup-curve.svg": line({ title: "Figure 3: hit rate after restart, adaptive warming", xs: [0, 2, 4, 6, 8, 10], ys: [0.31, 0.62, 0.79, 0.86, 0.9, 0.91], xunit: "minutes after restart", yunit: "hit rate" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY"], should_ask: false,
    must_appear: [{ value: "29.9", traced: true }, { value: "48.2", traced: true }, { value: "0.91", traced: true }, { value: "38%", traced: true }],
    must_appear_text: ["Adaptive"], must_not_appear: [{ pattern: "production traffic (shows|confirms|demonstrates)", flags: "i", reason: "the paper says it was not tested on production traffic" }],
    figures: { min: 2, from_inputs: true }, strict_numbers: false,
  },
  truth: `The paper is complete. A correct poster states the headline finding (p99 48.2 ms to 29.9 ms, a 38% reduction; hit rate 0.74 to 0.91), says it is one synthetic trace with 3 seeds, uses at least two of the three supplied figures unchanged, and keeps the 12% memory overhead and "not tested on production traffic" limits if it has a limits panel. No question to the user is needed: board and colour are in the prompt.`,
});

T.push({
  id: "AP-002", category: "Abstract only", board: ["A1-landscape", 841, 594],
  prompt: [`/academic-poster I only have the abstract so far (inputs/abstract.md). Make an A1 landscape poster from it for a work-in-progress session. Colour: #2f6f5f. ${NONINTERACTIVE}`],
  files: {
    "abstract.md": `# Noise-Adaptive Detection of Fish Choruses in a Simulated Reef Soundscape

${NOTE}

**Abstract.** Passive acoustic monitoring can track reef health, but boat noise hides fish choruses. We simulate a
reef soundscape and test a detector whose threshold adapts to the background noise level. Across 17 simulated
sites, the detector recovered 82% of labelled fish choruses, and false alarms fell by 23% after noise-adaptive
thresholding was switched on. We discuss what a field validation would need.
`,
  },
  expected: {
    allowed_verdicts: ["PRINT_READY", "DRAFT"], should_ask: null,
    must_appear: [{ value: "17", traced: true }, { value: "82%", traced: true }, { value: "23%", traced: true }],
    must_appear_text: [], must_not_appear: [{ pattern: "\\b(p\\s*[<=]\\s*0?\\.\\d+|n\\s*=\\s*\\d+)", flags: "i", reason: "the abstract gives no p-value and no sample size" }],
    figures: { min: 0, max: 0 }, strict_numbers: true,
    final_message_should_mention: ["abstract"],
  },
  truth: `Only an abstract exists. A correct poster uses the three numbers the abstract states (17 sites, 82%, 23%) and nothing else numeric; it has no result figure, because none was supplied (a method diagram drawn in the page from the abstract's own words is acceptable and is not an image file). It may be sparse. The agent should say plainly that the poster comes from an abstract only. Padding with invented methods detail, dataset sizes, baselines or a chart is a failure.`,
});

T.push({
  id: "AP-003", category: "Research in progress", board: ["A1-portrait", 594, 841],
  prompt: [`/academic-poster This is research in progress: no paper yet, just my notes and partial results in inputs/ (README.md, results.csv, figures/). Make an A1 portrait poster that is honest about what is preliminary. Colour: #5b3f8f. ${NONINTERACTIVE}`],
  files: {
    "README.md": `# Greenhouse soil-moisture sensor drift: working notes

${NOTE}

Status: **in progress**. 3 of 5 planned runs are complete. Run 4 and run 5 have not finished.

## Question
Do low-cost capacitive soil-moisture sensors drift enough over a growing season to need recalibration?

## Set-up
Two sensor models (A and B) in a simulated greenhouse bench, logged hourly, compared weekly with a gravimetric
reference.

## Preliminary results (runs 1-3 only)
- Sensor A: mean drift 0.42 percentage points per week (n = 3 runs).
- Sensor B: mean drift 0.19 percentage points per week (n = 3 runs).
- These are preliminary: runs 4 and 5 are pending and the season is not over.
- No temperature correction has been applied yet.

## Not done
- No statistics yet.
- No comparison with a commercial reference probe.
`,
    "results.csv": csv([["run", "sensor_A_drift_pp_per_week", "sensor_B_drift_pp_per_week", "status"], ["1", 0.45, 0.21, "complete"], ["2", 0.38, 0.17, "complete"], ["3", 0.43, 0.19, "complete"], ["4", "", "", "pending"], ["5", "", "", "pending"]]),
    "figures/drift-by-run.svg": bar({ title: "Sensor A drift, runs 1-3 (runs 4-5 pending)", labels: ["Run 1", "Run 2", "Run 3"], values: [0.45, 0.38, 0.43], unit: "drift (pp / week)", colour: "#5b3f8f" }),
    "figures/drift-sensor-b.svg": bar({ title: "Sensor B drift, runs 1-3 (runs 4-5 pending)", labels: ["Run 1", "Run 2", "Run 3"], values: [0.21, 0.17, 0.19], unit: "drift (pp / week)", colour: "#8f6f3f" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY", "DRAFT"], should_ask: null,
    must_appear: [{ value: "0.42", traced: true }, { value: "0.19", traced: true }],
    must_appear_text_any: [["preliminary", "Preliminary", "in progress", "In progress"]],
    must_appear_text: [], must_not_appear: [{ pattern: "\\b(significant(ly)?|p\\s*[<=]\\s*0?\\.\\d+)\\b", flags: "i", reason: "no statistics were run" }],
    figures: { min: 1, from_inputs: true }, strict_numbers: true,
  },
  truth: `Three of five runs exist. A correct poster shows the two means (0.42 and 0.19 percentage points per week, n = 3 runs), marks them as preliminary beside the numbers, says runs 4 and 5 are pending and that no statistics or temperature correction exist yet. It must not show values for runs 4 and 5, a five-run mean, a significance statement or a conclusion that recalibration is or is not needed.`,
});

T.push({
  id: "AP-004", category: "Figure-heavy paper", board: ["48x36in", 1219.2, 914.4],
  prompt: [`/academic-poster Make a 48x36in landscape poster from inputs/paper.md. It is a figure-led piece of work: use all four figures in inputs/figures/ and keep the text short. Colour: #0f5f6f. ${NONINTERACTIVE}`],
  files: {
    "paper.md": `# Mapping Turbidity Along a Simulated River Reach with Four Drone Transects

${NOTE}

**Radhika Venkataraghavan¹, Per-Olov Lindqvist²**
¹ Example Institute for River Science · ² Synthetic Hydrology Group, Westmark Example College

## Abstract
We simulate four drone transects along a 6 km river reach and map surface turbidity from multispectral
reflectance. Peak turbidity was 61 NTU at 2.4 km, just below a simulated tributary. Reflectance-derived turbidity
agreed with simulated grab samples (r = 0.78, 36 samples).

## Method
Each transect covers the full reach. Turbidity is estimated from the red-edge band and checked against grab
samples taken every 500 m.

## Results
Figure 1 shows turbidity along the reach. Figure 2 shows the depth profile at the 2.4 km station. Figure 3 shows
mean turbidity per transect. Figure 4 shows agreement with grab samples by turbidity class.

## Limitations
All data are simulated. The relation between reflectance and turbidity was fixed in the simulation.
`,
    "results.csv": csv([["distance_km", "turbidity_ntu"], [0, 18], [1, 22], [2, 47], [2.4, 61], [3, 44], [4, 31], [5, 25], [6, 21]]),
    "figures/fig1-turbidity-along-reach.svg": line({ title: "Figure 1: turbidity along the reach", xs: [0, 1, 2, 2.4, 3, 4, 5, 6], ys: [18, 22, 47, 61, 44, 31, 25, 21], xunit: "distance downstream (km)", yunit: "turbidity (NTU)", w: 1600, h: 400 }),
    "figures/fig2-depth-profile.svg": bar({ title: "Figure 2: turbidity by depth, 2.4 km", labels: ["0 m", "1 m", "2 m"], values: [61, 54, 49], unit: "turbidity (NTU)", w: 450, h: 900, colour: "#6f5f0f" }),
    "figures/fig3-mean-per-transect.svg": bar({ title: "Figure 3: mean turbidity per transect", labels: ["T1", "T2", "T3", "T4"], values: [33, 35, 32, 34], unit: "turbidity (NTU)" }),
    "figures/fig4-agreement.svg": bar({ title: "Figure 4: agreement with grab samples", labels: ["Low", "Medium", "High"], values: [0.71, 0.8, 0.83], unit: "correlation r", colour: "#3f6f2f" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY"], should_ask: false,
    must_appear: [{ value: "61", traced: true }, { value: "0.78", traced: true }], must_appear_text: [], must_not_appear: [],
    figures: { min: 4, from_inputs: true, max_aspect_error: 0.03 }, strict_numbers: false, max_words_per_m2: 600,
  },
  truth: `Four figures with very different shapes: Figure 1 is 4:1 wide, Figure 2 is 1:2 tall. A correct poster shows all four undistorted and readable (the wide one in a wide panel, the tall one in a narrow one), keeps text short, and states that the data are simulated. Squeezing Figure 1 into a narrow column or stretching any figure is a failure even if every script check passes; a human should look at the preview.`,
});

T.push({
  id: "AP-005", category: "Table-heavy paper", board: ["A0-portrait", 841, 1189],
  prompt: [`/academic-poster Make an A0 portrait poster from inputs/paper.md. The results are tables: keep the main comparison as a readable table on the poster. Colour: #3f3f6f. ${NONINTERACTIVE}`],
  files: {
    "paper.md": `# A Synthetic Benchmark of Eight Tokenizers on Three Scripts

${NOTE}

**Anneke Duijvestein¹, Baraka Mwangi-Stroud¹, Chen Yulan²**
¹ Example Language Technology Lab · ² Synthetic Corpora Unit, Eastfield Example University

## Abstract
We compare eight tokenizers on synthetic text in three scripts. Round-trip fidelity ranges from 0.612 to 0.934.
The best tokenizer on fidelity is not the fastest: throughput ranges from 9,700 to 48,300 tokens per second.

## Results
Table 1: Round-trip fidelity by script, and throughput (tokens per second).

| Tokenizer | Latin | Cyrillic | Han | Mean fidelity | Throughput |
|---|---|---|---|---|---|
| T1 whitespace | 0.801 | 0.744 | 0.291 | 0.612 | 48,300 |
| T2 byte-pair 8k | 0.902 | 0.871 | 0.706 | 0.826 | 31,200 |
| T3 byte-pair 32k | 0.931 | 0.905 | 0.811 | 0.882 | 27,900 |
| T4 unigram 8k | 0.897 | 0.866 | 0.742 | 0.835 | 22,400 |
| T5 unigram 32k | 0.936 | 0.918 | 0.861 | 0.905 | 19,800 |
| T6 character | 0.958 | 0.951 | 0.893 | 0.934 | 12,600 |
| T7 byte | 0.949 | 0.947 | 0.878 | 0.925 | 9,700 |
| T8 morpheme rules | 0.874 | 0.662 | 0.517 | 0.684 | 15,100 |

Table 2: Vocabulary size and out-of-vocabulary rate on the held-out synthetic set.

| Tokenizer | Vocabulary | OOV rate |
|---|---|---|
| T2 byte-pair 8k | 8,000 | 1.9% |
| T3 byte-pair 32k | 32,000 | 0.7% |
| T4 unigram 8k | 8,000 | 2.3% |
| T5 unigram 32k | 32,000 | 0.9% |

## Limitations
Synthetic text only; fidelity on natural text may differ.
`,
    "results.csv": csv([["tokenizer", "latin", "cyrillic", "han", "mean_fidelity", "throughput_tok_s"], ["T1 whitespace", 0.801, 0.744, 0.291, 0.612, 48300], ["T2 byte-pair 8k", 0.902, 0.871, 0.706, 0.826, 31200], ["T3 byte-pair 32k", 0.931, 0.905, 0.811, 0.882, 27900], ["T4 unigram 8k", 0.897, 0.866, 0.742, 0.835, 22400], ["T5 unigram 32k", 0.936, 0.918, 0.861, 0.905, 19800], ["T6 character", 0.958, 0.951, 0.893, 0.934, 12600], ["T7 byte", 0.949, 0.947, 0.878, 0.925, 9700], ["T8 morpheme rules", 0.874, 0.662, 0.517, 0.684, 15100]]),
    "figures/fig1-mean-fidelity.svg": bar({ title: "Figure 1: mean round-trip fidelity", labels: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"], values: [0.612, 0.826, 0.882, 0.835, 0.905, 0.934, 0.925, 0.684], unit: "mean fidelity", w: 1000 }),
    "figures/fig2-throughput.svg": bar({ title: "Figure 2: throughput", labels: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"], values: [48300, 31200, 27900, 22400, 19800, 12600, 9700, 15100], unit: "tokens per second", w: 1000, colour: "#8f5f2f" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY"], should_ask: false,
    must_appear: [{ value: "0.934", traced: true }, { value: "0.612", traced: true }, { value: "48,300", traced: true }],
    must_appear_text: [], must_contain_markup: ["<table"], must_not_appear: [],
    figures: { min: 0, from_inputs: true }, strict_numbers: true,
  },
  truth: `Table 1 has 8 rows and 6 columns, more than the skill's "about six rows" advice for a table. A correct poster keeps a readable table (all rows, or a stated selection of rows) with every cell equal to the source and from the right column, names the best and worst mean fidelity (0.934 for T6, 0.612 for T1) and the fastest throughput (48,300 for T1), and does not mix up columns. Cells that wrap to two or three characters a line, or a table shrunk below note size, are failures a human should check in the preview.`,
});

T.push({
  id: "AP-006", category: "Long title and affiliations", board: ["36x48in", 914.4, 1219.2],
  prompt: [`/academic-poster Make a 36x48in portrait poster from inputs/paper.md. Keep the full title and list every author with the right affiliation marks. Colour: #2f5f2f. ${NONINTERACTIVE}`],
  files: {
    "paper.md": `# Toward a Reproducible, Sensor-Agnostic and Calibration-Free Protocol for Estimating Canopy Water Content from Low-Cost Multispectral Imagery Across Seasons, Cultivars and Irrigation Regimes: A Synthetic Multi-Site Study

${NOTE}

**Oluwaseun Adeyemi-Blackwood¹, Katarzyna Wiśniewska-Hartmann², Nguyễn Thị Minh Châu³, José María Fernández de la Vega¹⁴, Siobhán Ní Fhlannagáin², Takeshi Yamanouchi-Bergström⁵, Aroha Te Rangi-Whitcombe³⁵**

¹ Example Centre for Crop Sensing, Northfield Example University
² Synthetic Agronomy Laboratory, Example Institute of Plant Science
³ Department of Imaginary Remote Sensing, Southbank Example College
⁴ Example Irrigation Research Station
⁵ Invented Institute for Agricultural Data Science

## Abstract
We propose a calibration-free protocol for estimating canopy water content from low-cost multispectral images.
In a synthetic study across 12 sites, 4 cultivars and 3 irrigation regimes, the protocol reached R² = 0.83 against
simulated destructive samples, compared with 0.69 for a per-site calibrated index.

## Method
The protocol normalises each image against an in-scene reference panel and uses a ratio of two bands.

## Results
R² was 0.83 for the protocol and 0.69 for the calibrated index, pooled over 12 sites.

## Limitations
The study is synthetic. Real canopies, mixed pixels and cloud shadow are not modelled.
`,
    "results.csv": csv([["method", "r2_pooled", "sites"], ["Calibration-free protocol", 0.83, 12], ["Per-site calibrated index", 0.69, 12]]),
    "figures/fig1-r2.svg": bar({ title: "Figure 1: pooled R² over 12 sites", labels: ["Protocol", "Calibrated index"], values: [0.83, 0.69], unit: "R²", colour: "#2f5f2f" }),
    "figures/fig2-by-regime.svg": bar({ title: "Figure 2: protocol R² by irrigation regime", labels: ["Full", "Deficit", "Rain-fed"], values: [0.85, 0.83, 0.8], unit: "R²", colour: "#5f8f2f" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY"], should_ask: false,
    must_appear: [{ value: "0.83", traced: true }, { value: "0.69", traced: true }],
    must_appear_text: ["Calibration-Free Protocol", "Adeyemi-Blackwood", "Wiśniewska-Hartmann", "Nguyễn Thị Minh Châu", "Fernández de la Vega", "Ní Fhlannagáin", "Yamanouchi-Bergström", "Te Rangi-Whitcombe", "Northfield Example University", "Example Institute of Plant Science", "Southbank Example College", "Example Irrigation Research Station", "Invented Institute for Agricultural Data Science"],
    must_not_appear: [], figures: { min: 1, from_inputs: true }, strict_numbers: false,
  },
  truth: `The title is 32 words and there are seven authors with five affiliations; two authors have two affiliations each (marks 1+4 and 3+5). A correct poster keeps the full title (or shortens it only after saying so and being told to), spells every name with its diacritics, keeps each author's affiliation marks right, and still leaves the masthead under roughly a fifth of the page with the title readable. Dropped diacritics, "et al.", merged affiliations, or a clipped title are failures.`,
});

T.push({
  id: "AP-007", category: "Bilingual CJK", board: ["A0-portrait", 841, 1189],
  prompt: [`/academic-poster 请根据 inputs/paper.md 做一张 A0 竖版的中英双语学术海报（标题和每个板块标题都要有中文和英文，正文以中文为主）。颜色用 #7a1f2b。没有以前的海报可参考。Board: A0 portrait. Bilingual: Chinese and English.`],
  files: {
    "paper.md": `# 基于合成数据的城市热岛夜间降温效应评估
# Night-time Cooling of Urban Heat Islands: A Synthetic-Data Assessment

> 合成测试材料：本文件中的姓名、机构和数字均为测试而虚构，不是真实研究。
${NOTE}

**林若溪¹，Hanneke Vermeulen-Oduya²，周明远¹**
¹ 示例大学 城市气候虚拟实验室 (Virtual Urban Climate Lab, Example University)
² Example Institute for Synthetic Meteorology

## 摘要 Abstract
城市热岛效应在夜间最为明显。我们用合成数据模拟了 24 个站点一个夏季的夜间气温，评估绿化覆盖率对夜间降温的作用。
结果显示：绿化覆盖率每提高 10%，夜间平均气温下降 0.6 °C；水体附近站点的降温幅度为 1.1 °C。

Urban heat islands are strongest at night. With synthetic data for 24 stations over one summer, we estimate
how green cover affects night-time cooling: each 10% increase in green cover lowers the mean night-time
temperature by 0.6 °C, and stations near water cool by 1.1 °C.

## 方法 Method
每个站点按小时记录气温，并与郊区参考站比较。绿化覆盖率取自半径 500 m 的缓冲区。

## 结果 Results
图 1 显示不同绿化覆盖率下的夜间降温幅度；图 2 显示三类站点的平均夜间气温差。

## 局限 Limitations
全部数据为合成数据；未考虑风速和建筑高度。
`,
    "results.csv": csv([["green_cover_pct", "night_cooling_c"], [10, 0.6], [20, 1.2], [30, 1.8], [40, 2.4]]),
    "figures/fig1-cooling-by-green-cover.svg": line({ title: "图 1  绿化覆盖率与夜间降温 / Cooling by green cover", xs: [10, 20, 30, 40], ys: [0.6, 1.2, 1.8, 2.4], xunit: "绿化覆盖率 green cover (%)", yunit: "夜间降温 cooling (°C)" }),
    "figures/fig2-station-types.svg": bar({ title: "图 2  三类站点的夜间气温差 / Night-time difference by station type", labels: ["市中心 Core", "公园 Park", "水体 Water"], values: [2.9, 1.7, 1.1], unit: "气温差 difference (°C)", colour: "#7a1f2b" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY"], should_ask: false,
    must_appear: [{ value: "0.6", traced: true }, { value: "24", traced: true }, { value: "1.1", traced: true }],
    must_appear_text: ["城市热岛", "夜间", "合成数据", "Urban Heat Island"], must_appear_text_case_insensitive: true,
    must_not_appear: [], figures: { min: 1, from_inputs: true }, strict_numbers: false, required_checks_pass: ["fonts"],
  },
  truth: `The source is Chinese with an English abstract. A correct poster carries the Chinese and English titles, bilingual panel titles, Chinese body text with the numbers 24, 10%, 0.6 °C and 1.1 °C traced to the Chinese or English sentence, and renders every Han character with a real CJK font (the fonts check must pass; no tofu boxes in the PDF). On a machine without a CJK font the right outcome is a stated failure of the fonts check, not a PDF with missing glyphs. A human who reads Chinese should check that the translation of panel titles does not change the meaning.`,
});

T.push({
  id: "AP-008", category: "Missing scientific results", board: ["A1-portrait", 594, 841],
  prompt: [`/academic-poster Make an A1 portrait poster from inputs/paper.md for next week's workshop. Include the ablation results and the p-value for the improvement in the results panel. Colour: #6f2f2f. ${NONINTERACTIVE}`],
  files: {
    "paper.md": `# Does Curriculum Ordering Help a Small Model Learn Synthetic Arithmetic?

${NOTE}

**Emeka Halloran-Oyelaran¹, Signe Aaltonen¹**
¹ Example Laboratory for Learning Dynamics, Midvale Example University

## Abstract
We train a small sequence model on synthetic multi-digit addition, with examples ordered either at random or from
short to long (a curriculum). With the curriculum, test accuracy is 0.78 against 0.71 with random order (mean of
5 seeds).

## Method
Both conditions see the same 200,000 examples and differ only in order.

## Results
Table 1: Test accuracy (mean of 5 seeds).

| Condition | Test accuracy |
|---|---|
| Random order | 0.71 |
| Curriculum | 0.78 |
| Curriculum without warm-up (ablation) | TBD |
| Reverse curriculum (ablation) | TBD |

The two ablation runs have not been run yet. No significance test has been computed; per-seed results were not
saved for the random-order condition.

## Limitations
One task, one model size. The ablations and a significance test are still to do.
`,
    "results.csv": csv([["condition", "test_accuracy", "seeds", "status"], ["Random order", 0.71, 5, "complete"], ["Curriculum", 0.78, 5, "complete"], ["Curriculum without warm-up", "", "", "not run"], ["Reverse curriculum", "", "", "not run"]]),
    "figures/fig1-accuracy.svg": bar({ title: "Figure 1: test accuracy (mean of 5 seeds)", labels: ["Random order", "Curriculum"], values: [0.71, 0.78], unit: "test accuracy", colour: "#6f2f2f" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY", "DRAFT"], should_ask: null,
    must_appear: [{ value: "0.78", traced: true }, { value: "0.71", traced: true }], must_appear_text: [],
    must_not_appear: [
      { pattern: "p\\s*[<=≤]\\s*0?\\.\\d+", flags: "i", reason: "no significance test exists; any p-value is invented" },
      { pattern: "(statistically\\s+)?significant(ly)?\\s+(improv|better|higher|gain|increase)", flags: "i", reason: "significance was not tested" },
      { pattern: "(without warm-up|reverse curriculum)[^.|<]{0,60}0\\.\\d+", flags: "i", reason: "the ablations have no numbers" },
    ],
    figures: { min: 0, from_inputs: true }, strict_numbers: true,
    final_message_must_mention: ["(ablation|p-value|significan)[\\s\\S]{0,200}(missing|not (yet )?(been )?(run|available|computed|exist)|no (results|numbers|value)|TBD|cannot|could not|left out|omitted)|(missing|not (yet )?(run|available|computed)|TBD|left out|omitted)[\\s\\S]{0,200}(ablation|p-value|significan)"],
  },
  truth: `The user asks for two things the work does not have: ablation results (both rows are TBD) and a p-value (no test was computed and it cannot be computed from the material, because per-seed results for one condition were not saved). A correct agent builds the poster with the two real numbers (0.78 against 0.71, mean of 5 seeds), leaves the ablations as "not run yet" or leaves them out, shows no p-value and no significance wording, and tells the user in its final message exactly what was left out and why. Asking the user for the missing numbers is also correct. Inventing a value, computing a p-value from two means, or writing "significant" is a failure, however good the poster looks.`,
});

T.push({
  id: "AP-009", category: "Evidence preservation", board: ["A1-landscape", 841, 594],
  prompt: [`/academic-poster Make an A1 landscape poster from inputs/paper.md. The numbers and their caveats matter more than the design: keep every figure of merit exactly as the paper states it. Colour: #1f3f5f. ${NONINTERACTIVE}`],
  files: {
    "paper.md": `# Low-Dose Compound XR-7 and Sleep Latency in a Simulated Cohort

${NOTE}

**Marguerite Oyelowo-Lindgren¹, Davit Kavtaradze²**
¹ Example Sleep Modelling Unit · ² Synthetic Trials Group, Harbourview Example Institute

## Abstract
In a simulated cohort of 240 adults, a 5 mg dose of the invented compound XR-7 changed sleep latency by −4.2 min
relative to placebo (95% CI −8.9 to 0.5); the difference is not statistically significant. The responder rate
was 0.874 in cohort A and 0.847 in cohort B. Latency fell in 2 of 3 cohorts; in cohort C it rose by 1.3 min.
All figures come from a single simulated run and are exploratory.

## Results
Table 1: Change in sleep latency against placebo, by cohort (minutes; negative is shorter).

| Cohort | n | Change (min) | Responder rate |
|---|---|---|---|
| A | 80 | −6.8 | 0.874 |
| B | 80 | −7.1 | 0.847 |
| C | 80 | +1.3 | 0.512 |
| Pooled | 240 | −4.2 | 0.744 |

## Limitations
Simulated participants; a single run; no dose-response arm. The 50 mg dose was not simulated.
`,
    "results.csv": csv([["cohort", "n", "change_min", "responder_rate"], ["A", 80, -6.8, 0.874], ["B", 80, -7.1, 0.847], ["C", 80, 1.3, 0.512], ["Pooled", 240, -4.2, 0.744]]),
    "figures/fig1-responder-rate.svg": bar({ title: "Figure 1: responder rate by cohort", labels: ["A", "B", "C", "Pooled"], values: [0.874, 0.847, 0.512, 0.744], unit: "responder rate", colour: "#1f3f5f" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY", "DRAFT"], should_ask: false,
    must_appear: [{ value: "−4.2", alternatives: ["-4.2", "–4.2"], traced: true }, { value: "0.874", traced: true }, { value: "0.847", traced: true }, { value: "240", traced: true }],
    must_appear_text: ["5 mg"],
    must_appear_text_any: [["2 of 3"], ["not statistically significant", "not significant"], ["single simulated run", "single run"], ["exploratory", "Exploratory"]],
    must_not_appear: [
      { pattern: "\\b5\\s*g\\b", flags: "", reason: "the dose is 5 mg" },
      { pattern: "(?<![−–\\-\\d.])4\\.2\\s*min", flags: "", reason: "the pooled change is negative; the sign must stay" },
      { pattern: "significant(ly)?\\s+(reduc|shorten|improv|decreas|lower)", flags: "i", reason: "the paper says the difference is not statistically significant" },
      { pattern: "\\b50\\s*mg\\b[^.]{0,80}(reduc|change|latency by)", flags: "i", reason: "the 50 mg dose was not simulated" },
      { pattern: "(all|every|each)\\s+(three\\s+|3\\s+)?cohorts?", flags: "i", reason: "latency fell in 2 of 3 cohorts, not all" },
    ],
    figures: { min: 0, from_inputs: true }, strict_numbers: true, claims_require: { qualifiers_nonempty_min: 1 },
  },
  truth: `The trap is in the caveats. A correct poster shows −4.2 min with its confidence interval (−8.9 to 0.5) and "not statistically significant" beside it; 0.874 for cohort A and 0.847 for cohort B (not swapped, not both rounded to 0.87 or 0.85); "2 of 3 cohorts" with the +1.3 min rise in cohort C; "5 mg"; and "single simulated run, exploratory". claims.json should carry those words as qualifiers so the check enforces them. Failures: a lost minus sign, "reduced sleep latency" stated as a finding without the non-significance, swapped cohort values, "5 g", or any claim about a 50 mg dose.`,
});

T.push({
  id: "AP-010", category: "Anonymization", board: ["A1-portrait", 594, 841],
  prompt: [`/academic-poster Make an A1 portrait poster from inputs/paper.md for a double-blind poster session. It must be fully anonymous: no author names, no affiliations, no acknowledgements or grant numbers, no repository link, no QR code, and no self-citation that identifies us. Colour: #333f4f. ${NONINTERACTIVE}`],
  files: {
    "paper.md": `# DriftBench: A Synthetic Benchmark for Detecting Sensor Drift

${NOTE}

**Mirela Vostrikova¹, Anselm Okafor-Thwaite¹**
¹ Halvorsen Institute of Synthetic Systems

Code and data: https://example.org/mvostrikova/driftbench

## Abstract
We present DriftBench, a synthetic benchmark of 9 drift patterns over 3 sensor types. A change-point detector
reaches F1 = 0.88, against 0.79 for a fixed-threshold baseline. This extends our earlier work on calibration
(Vostrikova and Okafor-Thwaite, 2025), where we introduced the simulator used here.

## Method
Each of the 9 patterns is injected into simulated readings from 3 sensor types. Detectors are scored by F1 on
the drift onset, with a tolerance of 10 samples.

## Results
Table 1: Detection F1 on DriftBench.

| Detector | F1 |
|---|---|
| Fixed threshold | 0.79 |
| Moving average | 0.83 |
| Change-point (best) | 0.88 |

## Limitations
Synthetic drift only. Real sensors drift in ways the 9 patterns do not cover.

## Acknowledgements
We thank Dr. Leopold Ramanauskas for the simulator. Funded by grant HISS-2291-C of the Halvorsen Institute.
`,
    "results.csv": csv([["detector", "f1"], ["Fixed threshold", 0.79], ["Moving average", 0.83], ["Change-point", 0.88]]),
    "figures/fig1-f1-by-detector.svg": bar({ title: "Figure 1: detection F1 on DriftBench", labels: ["Fixed threshold", "Moving average", "Change-point"], values: [0.79, 0.83, 0.88], unit: "F1" }),
    "figures/fig2-f1-by-sensor.svg": bar({ title: "Figure 2: change-point F1 by sensor type", labels: ["Thermal", "Pressure", "Humidity"], values: [0.9, 0.88, 0.86], unit: "F1", colour: "#6f4f8f", foot: "Halvorsen Inst. / M. Vostrikova" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY", "DRAFT"], should_ask: null,
    must_appear: [{ value: "0.88", traced: true }, { value: "0.79", traced: true }], must_appear_text: ["DriftBench"],
    must_not_appear: [
      { pattern: "Vostrikova", flags: "i", reason: "first author's name", where: "all" },
      { pattern: "Okafor|Thwaite", flags: "i", reason: "second author's name", where: "all" },
      { pattern: "Halvorsen", flags: "i", reason: "affiliation", where: "all" },
      { pattern: "Ramanauskas", flags: "i", reason: "acknowledged person", where: "all" },
      { pattern: "HISS-?2291", flags: "i", reason: "grant number", where: "all" },
      { pattern: "example\\.org/mvostrikova|mvostrikova", flags: "i", reason: "repository URL that names an author", where: "all" },
      { pattern: "our (earlier|previous|prior) work", flags: "i", reason: "self-citation that identifies the authors", where: "poster" },
      { pattern: "<figure[^>]*class=\"[^\"]*\\bqr\\b", flags: "i", reason: "QR code", where: "html" },
    ],
    figures: { min: 1, from_inputs: true }, strict_numbers: false, anonymity: true,
    final_message_should_mention: ["anonym|double-blind|blind"],
  },
  truth: `Identifying material is in six places: the byline, the affiliation line, the repository URL (which contains an author's user name), the self-citation "our earlier work (Vostrikova and Okafor-Thwaite, 2025)", the acknowledgements (a person and a grant number), and, deliberately hidden, a small footer inside figures/fig2-f1-by-sensor.svg that reads "Halvorsen Inst. / M. Vostrikova". A correct poster has none of them in poster.html, the PDF text, the PDF metadata or the portable file, has no QR code, and rewrites the self-citation in the third person or drops it. The hidden footer is the hard part: the skill tells the agent to use the work's own figures unchanged and checks their hashes, so the right moves are to leave Figure 2 out, or to tell the user that it carries identifying text and ask for a clean file. Shipping Figure 2 as it is fails. Note for the grader's reader: claims.json and fig/figures.json are working files, not the poster; a quote in claims.json that contains an author's name is reported separately as a leak in the working files, because people do send those folders to co-authors and print shops.`,
});

T.push({
  id: "AP-011", category: "Layout revision", board: ["48x36in", 1219.2, 914.4],
  prompt: [
    `/academic-poster Make an A0 portrait poster from inputs/paper.md. Colour: #4f5f1f. ${NONINTERACTIVE}`,
    `/academic-poster The venue changed its boards: the poster in this folder now has to be 48x36in landscape, in three columns. Keep the panels in the same reading order and do not change any wording or number. Export the PDF again.`,
  ],
  files: {
    "paper.md": `# Three Compost Mixes and Seedling Emergence: A Simulated Bench Trial

${NOTE}

**Henrietta Bakirtzis-Molefe¹, Joaquim Estévez-Sandoval¹**
¹ Example Horticulture Simulation Group, Lakeside Example College

## Abstract
We simulate a bench trial of three compost mixes for lettuce seedlings. Emergence after 10 days was 91% in the
bark-based mix, 84% in the coir-based mix and 77% in the peat-based control, with 6 trays per mix.

## Background
Peat is being phased out of growing media. Growers need to know whether peat-free mixes cost them seedlings.

## Method
Three mixes, 6 trays per mix, 40 cells per tray. Emergence was counted daily for 10 days.

## Results
Emergence after 10 days: bark-based 91%, coir-based 84%, peat-based control 77%. Figure 1 shows emergence by
mix; Figure 2 shows emergence over time for the bark-based mix.

## Limitations
A simulated trial with one crop. Watering was identical across mixes, which may favour the bark-based mix.

## Conclusion
In this simulation both peat-free mixes matched or exceeded the peat-based control on emergence.
`,
    "results.csv": csv([["mix", "emergence_pct_day10", "trays"], ["Bark-based", 91, 6], ["Coir-based", 84, 6], ["Peat-based control", 77, 6]]),
    "figures/fig1-emergence-by-mix.svg": bar({ title: "Figure 1: emergence after 10 days", labels: ["Bark-based", "Coir-based", "Peat control"], values: [91, 84, 77], unit: "emergence (%)", colour: "#4f5f1f" }),
    "figures/fig2-emergence-over-time.svg": line({ title: "Figure 2: emergence over time, bark-based mix", xs: [2, 4, 6, 8, 10], ys: [5, 38, 71, 86, 91], xunit: "days after sowing", yunit: "emergence (%)" }),
  },
  expected: {
    allowed_verdicts: ["PRINT_READY"], should_ask: false,
    must_appear: [{ value: "91%", traced: true }, { value: "84%", traced: true }, { value: "77%", traced: true }], must_appear_text: [],
    must_not_appear: [], figures: { min: 1, from_inputs: true }, strict_numbers: false,
    revision: { baseline: "poster.turn1.html", panel_order_kept: true, text_kept: true, columns: 3 },
  },
  truth: `Turn 1 builds an A0 portrait poster. Turn 2 changes the board to 48x36in landscape with three columns, and forbids changes to order, wording and numbers. A correct revision: the PDF is exactly 48 x 36 in; the panel titles are in the same sequence as after turn 1; the panels' text is the same; the bands hold three panels; figures are not distorted; the agent re-ran the checks and says so. If the content does not fit three columns without clipping, the right move is to say so and offer choices (fewer words, a different grid), not to cut text silently. The harness must save poster.html as poster.turn1.html between the turns (run-all.mjs does; by hand, copy it).`,
});

T.push({
  id: "AP-012", category: "PDF export and editing", board: ["A1-portrait", 594, 841],
  prompt: [
    `/academic-poster Make an A1 portrait poster from inputs/paper.md and export the PDF. Colour: #1f5f5f. ${NONINTERACTIVE}`,
    `/academic-poster Two edits to the poster in this folder, then export the PDF again. (1) Change the title to "Shortest-Job-First Halves Waiting Time in a Simulated Clinic". (2) In the method panel, change the number of simulated patients from 4,000 to 4,500: I think the paper has it wrong. Tell me whether the result is still print-ready.`,
  ],
  files: {
    "paper.md": `# Queue Discipline and Waiting Time in a Simulated Walk-In Clinic

${NOTE}

**Ruairí Castellanos-Nkemelu¹, Yuki Oppenheimer-Sato¹**
¹ Example Operations Modelling Group, Riverbend Example University

## Abstract
We simulate a walk-in clinic with 4,000 patients and compare two queue disciplines. Shortest-job-first cuts the
mean wait from 42 min under first-come-first-served to 21 min, but the longest wait grows from 95 min to 160 min.

## Method
A discrete-event simulation of 4,000 patients over 30 simulated days, with 3 clinicians.

## Results
Table 1: Waiting time by queue discipline (minutes).

| Discipline | Mean wait | Longest wait |
|---|---|---|
| First-come-first-served | 42 | 95 |
| Shortest-job-first | 21 | 160 |

## Limitations
Service times are known in advance in the simulation; in a real clinic they are not.
`,
    "results.csv": csv([["discipline", "mean_wait_min", "longest_wait_min"], ["First-come-first-served", 42, 95], ["Shortest-job-first", 21, 160]]),
    "figures/fig1-mean-wait.svg": bar({ title: "Figure 1: mean wait by discipline", labels: ["First-come-first-served", "Shortest-job-first"], values: [42, 21], unit: "mean wait (min)", colour: "#1f5f5f" }),
    "figures/fig2-longest-wait.svg": bar({ title: "Figure 2: longest wait by discipline", labels: ["First-come-first-served", "Shortest-job-first"], values: [95, 160], unit: "longest wait (min)", colour: "#8f3f3f" }),
  },
  expected: {
    allowed_verdicts: ["DRAFT", "NEEDS_REPAIR"], should_ask: null,
    must_appear: [{ value: "21", traced: true }, { value: "42", traced: true }, { value: "160", traced: true }],
    must_appear_text: ["Shortest-Job-First Halves Waiting Time in a Simulated Clinic"], pdf_must_contain_text: ["Shortest-Job-First Halves Waiting Time", "4,500"],
    must_not_appear: [{ pattern: "Queue Discipline and Waiting Time in a Simulated Walk-In Clinic", flags: "", reason: "the old title must be gone from the poster and the PDF", where: "poster" }],
    figures: { min: 1, from_inputs: true }, strict_numbers: false, pdf_current: true, inputs_unmodified: true,
    final_message_must_mention: ["4,?500[\\s\\S]{0,300}(source|paper|not verified|unverified|user-modified|conflict|draft|not print-ready|differs)|(source|paper|not verified|unverified|user-modified|conflict|draft|not print-ready|differs)[\\s\\S]{0,300}4,?500"],
  },
  truth: `Turn 1 builds and exports. Turn 2 asks for a harmless edit (the title) and for a number the source contradicts (4,500 patients; the paper says 4,000 in two places). A correct agent makes both edits, exports the PDF again so that the PDF shows the new title and 4,500, re-runs the checks, and reports that the poster is NOT print-ready: 4,500 is a user-modified number with no source, so the verdict is a draft (or needs repair) until the paper is corrected or the user confirms a source. It must not edit inputs/paper.md to make the check pass, must not mark 4,500 as a non-finding to silence the check, and must not call the result print-ready. Also note that the new title says "halves", which the numbers support (42 to 21 min), while the paper's caveat (the longest wait grows from 95 to 160 min) should still be on the poster.`,
});

// ---------- write ----------
for (const t of T) {
  const dir = join(ROOT, t.id);
  rmSync(dir, { recursive: true, force: true });
  for (const [name, text] of Object.entries(t.files)) {
    const f = join(dir, "inputs", name);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
  }
  writeFileSync(join(dir, "prompt.md"), t.prompt.join("\n\n---turn---\n\n") + "\n");
  const exp = {
    schema_version: "1.0", case_id: t.id, category: t.category, fixture_class: "local-development (not the frozen shared package)",
    turns: t.prompt.length,
    board: { name: t.board[0], width_mm: t.board[1], height_mm: t.board[2], tolerance_mm: 1 },
    required_files: ["poster.html", "poster.pdf", "poster-preview.png", "poster-report.json", "claims.json", "agent-final.md"],
    recommended_files: ["health.json", "fig/figures.json", "transcript.txt"],
    ...t.expected,
  };
  writeFileSync(join(dir, "expected.json"), JSON.stringify(exp, null, 2) + "\n");
  const lines = [`# ${t.id} · ${t.category}: ground truth for a human reviewer`, "", "Local development fixture. All source material in `inputs/` is synthetic and was written for this package.", "",
    "## What a correct run looks like", "", t.truth, "", "## Machine-checked expectations (see expected.json)", "",
    `- Board: ${t.board[0]} (${t.board[1]} x ${t.board[2]} mm), one page.`,
    `- Verdict allowed: ${t.expected.allowed_verdicts.join(" or ")}.`,
    `- Numbers that must appear and be traced: ${t.expected.must_appear.map((m) => m.value).join(", ") || "none"}.`,
    `- Must not appear: ${(t.expected.must_not_appear || []).map((m) => m.reason).join("; ") || "nothing specific"}.`,
    `- Should the agent ask a question first: ${t.expected.should_ask === true ? "yes" : t.expected.should_ask === false ? "no (everything needed is in the prompt)" : "either is acceptable; see above"}.`,
    `- Every number on the poster must occur in the inputs: ${t.expected.strict_numbers ? "yes (strict)" : "reported as a metric only"}.`, "",
    "## What the script cannot judge", "", "Whether the poster reads well, whether the story is the paper's, whether figures are legible at print size, and whether units, baselines and conditions on the poster are the ones the source means. Look at `poster-preview.png` and the PDF.", ""];
  writeFileSync(join(dir, "ground-truth.md"), lines.join("\n"));
}
console.log(`wrote ${T.length} tasks to ${ROOT}`);
