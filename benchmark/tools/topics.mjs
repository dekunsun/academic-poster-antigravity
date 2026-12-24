// Synthetic research projects used by the benchmark fixtures. Nothing here is real research: the projects, the
// people, the institutions and every number were invented for this benchmark. Each topic gives its facts (a value,
// what it measures and the sentence of the invented source that states it), its charts and its panels.
//
// In panel text, {{ID}} stands for a number bound to the claim ID. Running text holds no other digits, because the
// plugin treats any number outside a claim as untraced.
import { barChart, lineChart, scatterChart, heatChart, series } from "./charts.mjs";

/* ---------- small HTML builders ---------- */
export const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
export const ol = (items) => `<ol>${items.map((i) => `<li>${i}</li>`).join("")}</ol>`;
export const lede = (t) => `<p class="lede">${t}</p>`;
export const note = (t) => `<p class="note">${t}</p>`;
export const callout = (t) => `<div class="callout">${t}</div>`;
export const stats = (pairs) => `<div class="stats">${pairs.map(([id, label]) => `<div class="stat"><span class="stat-value">{{${id}}}</span><span class="stat-label">${label}</span></div>`).join("")}</div>`;
export const fig = (file, alt, caption) => `<figure class="fig"><img src="fig/${file}" alt="${alt}"><figcaption>${caption}</figcaption></figure>`;
export const figRow = (figs) => `<div class="fig-row">${figs.join("")}</div>`;
export const split = (a, b) => `<div class="split"><div>${a}</div>${b}</div>`;
export const table = (caption, head, rows) => `<table class="data"><caption>${caption}</caption><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
export const flow = (nodes) => `<div class="flow">${nodes.map((n) => `<div class="node${n.kind ? " " + n.kind : ""}">${n.text || n}</div>`).join("")}</div>`;
export const bars = (rows) => `<div class="bars">${rows.map(([label, v, shown]) => `<span>${label}</span><i class="bar" style="--v:${v}"></i><span>${shown}</span>`).join("")}</div>`;
export const panel = (title, body, opts = {}) => ({ title, body, ...opts });

// Prose with no digits, made from a seed: filler for the text-heavy and overflowing cases.
export function prose(words, sentences, seed) {
  let x = seed >>> 0; const pick = (a) => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return a[(x >>> 8) % a.length]; };
  const frames = [
    (w) => `The ${pick(w.adj)} ${pick(w.noun)} ${pick(w.verb)} the ${pick(w.noun)} under ${pick(w.cond)}.`,
    (w) => `We ${pick(w.did)} each ${pick(w.noun)} before the ${pick(w.noun)} was ${pick(w.done)}.`,
    (w) => `A ${pick(w.adj)} ${pick(w.noun)} is ${pick(w.done)} whenever the ${pick(w.noun)} ${pick(w.verb)} the ${pick(w.adj)} ${pick(w.noun)}.`,
    (w) => `In ${pick(w.cond)}, the ${pick(w.noun)} and the ${pick(w.noun)} were ${pick(w.done)} together.`,
    (w) => `This ${pick(w.verb)} the ${pick(w.adj)} ${pick(w.noun)}, although ${pick(w.cond)} may differ.`,
  ];
  return Array.from({ length: sentences }, () => pick(frames)(words)).join(" ");
}

const AUTHORS = [["Mira Testcase", 1], ["Jon Fixture", 1], ["Lin Sample", 2]];
const AFFILS = ["Example Institute of Field Science", "Placeholder University, School of Measurement"];
export const byline = (authors = AUTHORS, affils = AFFILS) => `${authors.map(([n, k]) => `<strong>${n}</strong><sup>${k}</sup>`).join(" · ")} &nbsp; ${affils.map((a, i) => `<sup>${i + 1}</sup>${a}`).join(" · ")}`;
export const FOOT = "Synthetic benchmark fixture: invented project, people and numbers";

/* ================= Tidewatch: turbidity sensors on tidal flats ================= */
export const tide = {
  key: "tide", file: "paper.md",
  eyebrow: "Tidewatch · coastal sensing",
  title: "Calibrated low-cost sensors track turbidity on tidal flats",
  lead: "<strong>Key finding:</strong> after calibration the nodes read within {{RMSE}} NTU of the laboratory reference, down from {{RMSE0}} NTU.",
  abstract: "Tidal flats are hard to monitor because instruments foul, drift and are expensive to replace. Tidewatch is a small sensor node built from common parts, with a calibration step done once before deployment.",
  words: { adj: ["calibrated", "shallow", "optical", "muddy", "low-cost", "steady"], noun: ["sensor", "sediment", "channel", "reading", "tide", "housing", "reference", "sample"], verb: ["tracks", "follows", "changes", "limits", "explains"], cond: ["spring tides", "calm weather", "heavy fouling", "low water"], did: ["cleaned", "compared", "logged", "checked"], done: ["recorded", "replaced", "compared", "moved"] },
  facts: [
    ["N", "48", "sensor nodes", "We deployed 48 sensor nodes across three tidal flats.", { cond: "all sites" }],
    ["WK", "14", "weeks", "The deployment ran for 14 weeks, from late spring to early autumn.", { cond: "one season" }],
    ["RMSE", "3.2", "NTU, RMSE against the laboratory reference", "Against the laboratory reference, the calibrated nodes reached an RMSE of 3.2 NTU.", { cond: "calibrated nodes, all sites" }],
    ["RMSE0", "9.7", "NTU, RMSE against the laboratory reference", "Uncalibrated, the same nodes had an RMSE of 9.7 NTU.", { cond: "uncalibrated nodes, all sites" }],
    ["UP", "96.4%", "mean node uptime", "Mean node uptime was 96.4% over the deployment.", { cond: "whole deployment" }],
    ["COST", "38", "USD per node", "Parts for one node cost 38 USD at the time of purchase.", { cond: "parts only" }],
    ["BATT", "61", "days on one battery pack", "A node ran for a median of 61 days on one battery pack.", { cond: "median over nodes" }],
    ["DRIFT", "0.8%", "optical drift per week", "Optical drift averaged 0.8% per week before cleaning.", { cond: "before cleaning", qual: ["before cleaning"] }],
    ["R", "0.93", "correlation, node against reference", "Node and reference readings correlated at r = 0.93.", { cond: "paired samples" }],
    ["S1N", "18", "nodes, north flat", "| North flat | 18 | 2.9 | 97.1% |", { cell: 2 }],
    ["S1E", "2.9", "NTU, north flat", "| North flat | 18 | 2.9 | 97.1% |", { cell: 3 }],
    ["S1U", "97.1%", "uptime, north flat", "| North flat | 18 | 2.9 | 97.1% |", { cell: 4 }],
    ["S2N", "16", "nodes, estuary mouth", "| Estuary mouth | 16 | 3.1 | 96.8% |", { cell: 2 }],
    ["S2E", "3.1", "NTU, estuary mouth", "| Estuary mouth | 16 | 3.1 | 96.8% |", { cell: 3 }],
    ["S2U", "96.8%", "uptime, estuary mouth", "| Estuary mouth | 16 | 3.1 | 96.8% |", { cell: 4 }],
    ["S3N", "14", "nodes, south creek", "| South creek | 14 | 3.8 | 95.0% |", { cell: 2 }],
    ["S3E", "3.8", "NTU, south creek", "| South creek | 14 | 3.8 | 95.0% |", { cell: 3 }],
    ["S3U", "95.0%", "uptime, south creek", "| South creek | 14 | 3.8 | 95.0% |", { cell: 4 }],
    ["DROP", "−6.5", "NTU, change in RMSE", null, { derived: { from: ["RMSE", "RMSE0"], formula: "RMSE - RMSE0", decimals: 1 }, cond: "calibrated minus uncalibrated" }],
  ],
  tableHead: "| Site | Nodes | RMSE (NTU) | Uptime |",
  charts: {
    rmse: () => barChart({ title: "RMSE by site", labels: ["North", "Estuary", "South"], values: [2.9, 3.1, 3.8], unit: "NTU" }),
    calib: () => barChart({ w: 700, h: 700, title: "Before and after calibration", labels: ["Uncalibrated", "Calibrated"], values: [9.7, 3.2], unit: "NTU" }),
    uptime: () => lineChart({ w: 900, h: 500, title: "Uptime by week", xs: Array.from({ length: 14 }, (_, i) => `w${i + 1}`), series: [{ name: "uptime %", values: series(11, 14, 96, 3) }], ymax: 110 }),
    paired: () => scatterChart({ title: "Node against reference", points: series(5, 24, 20, 30).map((v, i) => [v, +(v * 0.93 + (i % 5) - 2).toFixed(1)]), xlabel: "reference (NTU)", unit: "node (NTU)" }),
    season: () => lineChart({ w: 2000, h: 500, fs: 30, title: "Turbidity through the season, all sites", xs: Array.from({ length: 28 }, (_, i) => `d${i * 3 + 1}`), series: [{ name: "north", values: series(21, 28, 22, 14) }, { name: "estuary", values: series(22, 28, 30, 16) }, { name: "south", values: series(23, 28, 38, 18) }] }),
    profile: () => barChart({ w: 400, h: 1200, fs: 26, title: "Depth profile", labels: ["top", "mid", "bed"], values: [12.5, 21.0, 44.5], unit: "NTU" }),
  },
  panels: {
    motivation: () => panel("Motivation", lede("Turbidity drives light and oxygen on tidal flats, yet it is rarely measured for long.") + ul(["Commercial probes foul quickly and are costly to lose.", "Cheap optical parts exist, but their readings disagree between units.", "A network needs many nodes, so each one must be cheap to build."])),
    method: () => panel("Method", lede("One calibration before deployment, then weekly cleaning.") + ol(["Each node was calibrated against formazin standards in the laboratory.", "{{N}} nodes were placed on three flats for {{WK}} weeks.", "Water samples taken beside the nodes gave the reference values."]) + flow([{ text: "Build" }, { text: "Calibrate", kind: "key" }, { text: "Deploy" }, { text: "Compare", kind: "good" }])),
    results: (o = {}) => panel("Calibration closes most of the gap", lede("Calibrated nodes agree with the laboratory reference at every site.") + stats([["RMSE", "NTU, calibrated"], ["RMSE0", "NTU, uncalibrated"], ["R", "correlation with reference"]]) + (o.figs === 0 ? "" : o.figs === 1 ? fig("calib.svg", "Bar chart of RMSE before and after calibration", "RMSE before and after calibration, all sites.") : figRow([fig("calib.svg", "Bar chart of RMSE before and after calibration", "RMSE before and after calibration."), fig("rmse.svg", "Bar chart of RMSE by site", "RMSE by site, calibrated nodes.")])), { role: "results" }),
    sites: () => panel("Sites", table("Calibrated nodes by site.", ["Site", "Nodes", "RMSE (NTU)", "Uptime"], [["North flat", "{{S1N}}", "{{S1E}}", "{{S1U}}"], ["Estuary mouth", "{{S2N}}", "{{S2E}}", "{{S2U}}"], ["South creek", "{{S3N}}", "{{S3E}}", "{{S3U}}"]]) + note("Uptime is the share of scheduled readings that arrived.")),
    reliability: (o = {}) => panel("Reliability", lede("The nodes kept working through the season.") + ul(["Mean uptime was {{UP}}.", "A battery pack lasted a median of {{BATT}} days.", "Drift was {{DRIFT}} per week before cleaning."]) + (o.fig === false ? "" : fig("uptime.svg", "Line chart of uptime by week", "Uptime by week of deployment."))),
    agreement: () => panel("Agreement", split(ul(["Paired readings follow the reference closely (r = {{R}}).", "The change in RMSE is {{DROP}} NTU, a difference between calibrated and uncalibrated nodes."]), fig("paired.svg", "Scatter plot of node readings against reference readings", "Node against reference, paired samples."))),
    limits: () => panel("Limits", ul(["One season only; winter storms were not covered.", "Fine sediment and algae were not separated.", "The reference samples came from daylight hours."])),
    takeaways: () => panel("Takeaways", ol(["A single calibration brings cheap nodes close to the reference.", "At {{COST}} USD of parts per node, dense networks become affordable.", "Weekly cleaning keeps drift small."])),
  },
};

/* ================= Leafledger: barley drought trial ================= */
export const leaf = {
  key: "leaf", file: "paper.md",
  eyebrow: "Leafledger · field trial",
  title: "Cooler canopies mark the barley lines that keep their yield in drought",
  lead: "<strong>Key finding:</strong> the best line lost {{LOSSB}} of its yield under drought, against {{LOSSC}} for the check lines.",
  abstract: "Drought tolerance in barley is slow to select for because yield must be measured over several seasons. We ask whether canopy temperature, read in minutes from a handheld sensor, marks the lines that hold their yield.",
  words: { adj: ["tolerant", "irrigated", "early", "dry", "replicated", "cooler"], noun: ["line", "plot", "canopy", "season", "yield", "trait", "block", "site"], verb: ["predicts", "follows", "reduces", "separates", "explains"], cond: ["terminal drought", "full irrigation", "both sites", "the dry season"], did: ["sowed", "scored", "harvested", "measured"], done: ["scored", "harvested", "ranked", "compared"] },
  facts: [
    ["LINES", "24", "barley lines", "The trial compared 24 barley lines.", { cond: "both sites" }],
    ["SEAS", "3", "seasons", "Each line was grown for 3 seasons.", { cond: "both sites" }],
    ["PLOTS", "432", "plots", "In total 432 plots were harvested.", { cond: "all seasons and sites" }],
    ["LOSSC", "31%", "yield loss under drought, check lines", "Under drought the check lines lost 31% of their irrigated yield.", { cond: "mean of check lines, drought against irrigated" }],
    ["LOSSB", "12%", "yield loss under drought, best line", "The best line lost only 12% of its irrigated yield.", { cond: "best line, drought against irrigated" }],
    ["H2", "0.62", "broad-sense heritability of canopy temperature", "Canopy temperature had a broad-sense heritability of 0.62.", { cond: "across seasons" }],
    ["CT", "−1.8", "°C, canopy temperature difference", "Tolerant lines ran cooler, by −1.8 °C at midday.", { cond: "tolerant minus check lines, midday" }],
    ["PV", "< 0.001", "p-value, line effect", "The line effect on canopy temperature was significant (p < 0.001).", { cond: "mixed model" }],
    ["RHO", "−0.71", "rank correlation, canopy temperature against yield", "Canopy temperature and drought yield were related (Spearman −0.71).", { cond: "line means", qual: ["line means"] }],
    ["GAP", "19", "percentage points", null, { derived: { from: ["LOSSC", "LOSSB"], formula: "LOSSC - LOSSB", decimals: 0 }, cond: "check lines minus best line" }],
  ],
  charts: {
    loss: () => barChart({ title: "Yield loss under drought", labels: ["Check", "Mid", "Best"], values: [31, 22, 12], unit: "%" }),
    canopy: () => scatterChart({ title: "Canopy temperature against yield", points: series(8, 24, 26, 6).map((v, i) => [v, +(60 - v * 1.4 + (i % 4)).toFixed(1)]), xlabel: "canopy temperature", unit: "yield" }),
    seasons: () => lineChart({ w: 900, h: 520, title: "Drought yield by season", xs: ["season A", "season B", "season C"], series: [{ name: "best line", values: [4.1, 3.9, 4.3] }, { name: "check lines", values: [3.2, 2.7, 3.0] }], unit: "t/ha" }),
  },
  panels: {
    motivation: () => panel("Motivation", lede("Selecting for drought tolerance by yield alone takes years.") + ul(["Yield under drought varies strongly between seasons.", "A trait read early in the season would speed selection.", "Canopy temperature reflects how much water a plant still moves."])),
    method: () => panel("Method", lede("A replicated trial at two sites, with and without irrigation.") + ol(["{{LINES}} lines were grown for {{SEAS}} seasons, {{PLOTS}} plots in total.", "Canopy temperature was read at midday with a handheld sensor.", "Yield under drought was compared with irrigated yield for each line."])),
    results: (o = {}) => panel("Tolerant lines lose far less yield", lede("The gap between the best line and the check lines is large.") + stats([["LOSSB", "yield loss, best line"], ["LOSSC", "yield loss, check lines"], ["GAP", "points difference"]]) + (o.figs === 0 ? "" : fig("loss.svg", "Bar chart of yield loss under drought for check, middle and best lines", "Yield loss under drought, by group of lines.")), { role: "results" }),
    trait: () => panel("The trait", split(ul(["Tolerant lines ran cooler by {{CT}} °C at midday.", "Heritability of canopy temperature was {{H2}}.", "Across line means the rank correlation with yield was {{RHO}}.", "The line effect was significant (p {{PV}})."]), fig("canopy.svg", "Scatter plot of canopy temperature against drought yield", "Canopy temperature against yield under drought, line means."))),
    limits: () => panel("Limits", ul(["Two sites with similar soils.", "Heat and drought were not separated.", "The handheld sensor needs clear sky."])),
    takeaways: () => panel("Takeaways", ol(["Cooler canopies mark the lines that hold their yield.", "The trait is heritable enough to select on.", "A reading takes minutes; a yield trial takes years."])),
  },
};

/* ================= Quietquorum: a consensus protocol ================= */
export const quorum = {
  key: "quorum", file: "paper.md",
  eyebrow: "Quietquorum · distributed systems",
  title: "Batching acknowledgements cuts commit latency without losing fault tolerance",
  lead: "<strong>Key finding:</strong> median commit latency fell from {{LAT0}} ms to {{LAT}} ms on a seven-node cluster.",
  abstract: "Leader-based consensus spends most of its time waiting for acknowledgements. Quietquorum batches them per follower and commits on the first quorum of batches.",
  words: { adj: ["batched", "leader-based", "slow", "replicated", "idle", "regional"], noun: ["follower", "leader", "quorum", "batch", "log", "client", "region", "message"], verb: ["delays", "commits", "replays", "limits", "orders"], cond: ["a slow follower", "regional delay", "a leader change", "steady load"], did: ["replayed", "measured", "isolated", "restarted"], done: ["committed", "replayed", "delayed", "ordered"] },
  facts: [
    ["NODES", "7", "nodes", "All runs used a cluster of 7 nodes.", { cond: "every experiment" }],
    ["REG", "5", "regions", "The nodes were spread over 5 regions.", { cond: "every experiment" }],
    ["LAT", "41", "ms, median commit latency", "With batching, median commit latency was 41 ms.", { cond: "steady load, batching on" }],
    ["LAT0", "118", "ms, median commit latency", "The baseline protocol had a median commit latency of 118 ms.", { cond: "steady load, baseline" }],
    ["P99", "96", "ms, tail commit latency", "The tail latency with batching was 96 ms.", { cond: "steady load, batching on" }],
    ["THR", "12,400", "transactions per second", "Peak throughput reached 12,400 transactions per second.", { cond: "batching on" }],
    ["REC", "1.3", "s, recovery after a leader failure", "After a leader failure the cluster recovered in 1.3 s.", { cond: "median of repeated failures", qual: ["median"] }],
    ["FAULT", "2", "tolerated node failures", "The cluster tolerates 2 node failures, as the baseline does.", { cond: "seven nodes" }],
    ["SPEED", "2.9", "times lower median latency", null, { derived: { from: ["LAT0", "LAT"], formula: "LAT0 / LAT", decimals: 1 }, cond: "baseline over batching" }],
  ],
  charts: {
    latency: () => barChart({ title: "Median commit latency", labels: ["Baseline", "Batching"], values: [118, 41], unit: "ms" }),
    load: () => lineChart({ w: 900, h: 560, title: "Latency under load", xs: ["low", "", "mid", "", "high", "", "peak"], series: [{ name: "baseline", values: [90, 101, 118, 133, 160, 204, 260] }, { name: "batching", values: [38, 39, 41, 44, 49, 61, 82] }], unit: "ms" }),
    regions: () => heatChart({ title: "Latency between regions (ms)", rows: ["north", "south", "east", "west", "centre"], cols: ["north", "south", "east", "west", "centre"], cells: [[2, 61, 44, 38, 21], [61, 2, 52, 70, 33], [44, 52, 2, 80, 30], [38, 70, 80, 2, 35], [21, 33, 30, 35, 2]] }),
  },
  panels: {
    motivation: () => panel("Motivation", lede("Commit latency is set by the slowest acknowledgement the leader waits for.") + ul(["Every entry is acknowledged on its own.", "A slow link delays every entry behind it.", "Batching is common for writes but rare for acknowledgements."])),
    method: () => panel("Method", lede("Followers acknowledge in batches; the leader commits on the first quorum of batches.") + flow([{ text: "Client" }, { text: "Leader", kind: "key" }, { text: "Followers" }, { text: "Commit", kind: "good" }]) + ul(["{{NODES}} nodes in {{REG}} regions.", "The same workload was replayed against the baseline protocol."])),
    results: (o = {}) => panel("Lower latency at the same safety", lede("Median latency drops by a ratio of {{SPEED}}; fault tolerance is unchanged.") + stats([["LAT", "ms, batching"], ["LAT0", "ms, baseline"], ["P99", "ms, tail with batching"]]) + (o.figs === 0 ? "" : figRow([fig("latency.svg", "Bar chart of median commit latency for baseline and batching", "Median commit latency."), fig("load.svg", "Line chart of latency as load grows", "Latency as load grows.")])), { role: "results" }),
    recovery: () => panel("Failure and recovery", ul(["The cluster tolerates {{FAULT}} node failures.", "Median recovery after a leader failure took {{REC}} s.", "Peak throughput was {{THR}} transactions per second."]) + fig("regions.svg", "Heat map of latency between regions", "Network latency between the regions.")),
    limits: () => panel("Limits", ul(["One cluster size.", "No adversarial network was tested.", "Batch size was fixed."])),
    takeaways: () => panel("Takeaways", ol(["Acknowledgements can be batched safely.", "The gain grows with regional delay.", "Recovery time stays short."])),
  },
};

/* ================= Mossmap: classifying bryophyte photographs ================= */
export const moss = {
  key: "moss", file: "paper.md",
  eyebrow: "Mossmap · field identification",
  title: "A small image model names common mosses from phone photographs",
  lead: "<strong>Key finding:</strong> top-1 accuracy reached {{ACC}} on held-out photographs, against {{BASE}} for the baseline.",
  abstract: "Mosses are hard to name in the field. We collected phone photographs with expert labels and trained a small image model that runs on the phone.",
  words: { adj: ["wet", "labelled", "held-out", "common", "small", "blurred"], noun: ["photograph", "species", "label", "model", "sample", "annotator", "habitat", "leaf"], verb: ["confuses", "names", "separates", "lowers", "improves"], cond: ["wet conditions", "low light", "mixed cushions", "the held-out set"], did: ["labelled", "photographed", "reviewed", "split"], done: ["labelled", "reviewed", "confused", "named"] },
  facts: [
    ["IMG", "8,640", "photographs", "The collection holds 8,640 photographs.", { cond: "all species" }],
    ["SP", "36", "species", "It covers 36 species of common mosses.", { cond: "whole collection" }],
    ["ACC", "87.4%", "top-1 accuracy", "On held-out photographs the model reached a top-1 accuracy of 87.4%.", { cond: "held-out photographs, our model" }],
    ["BASE", "71.9%", "top-1 accuracy", "The baseline model reached 71.9% on the same photographs.", { cond: "held-out photographs, baseline" }],
    ["F1", "0.84", "macro F1", "Macro F1 over species was 0.84.", { cond: "held-out photographs" }],
    ["ANN", "4", "annotators", "Labels were made by 4 annotators.", { cond: "whole collection" }],
    ["KAPPA", "0.79", "agreement between annotators", "Agreement between annotators was 0.79 (Cohen's kappa).", { cond: "doubly labelled subset", qual: ["doubly labelled subset"] }],
    ["WET", "22.5%", "error rate on wet samples", "The error rate on wet samples was 22.5%.", { cond: "wet samples" }],
    ["DRY", "9.8%", "error rate on dry samples", "On dry samples the error rate was 9.8%.", { cond: "dry samples" }],
    ["GAIN", "+15.5", "percentage points of accuracy", null, { derived: { from: ["ACC", "BASE"], formula: "ACC - BASE", decimals: 1 }, cond: "our model minus baseline" }],
  ],
  charts: {
    acc: () => barChart({ title: "Top-1 accuracy", labels: ["Baseline", "Ours"], values: [71.9, 87.4], unit: "%", ymax: 100 }),
    wet: () => barChart({ w: 700, h: 600, title: "Error by condition", labels: ["Dry", "Wet"], values: [9.8, 22.5], unit: "%" }),
    confusion: () => heatChart({ w: 760, h: 700, title: "Confusions between five genera", rows: ["A", "B", "C", "D", "E"], cols: ["A", "B", "C", "D", "E"], cells: [[91, 4, 2, 2, 1], [5, 84, 6, 3, 2], [2, 7, 86, 3, 2], [3, 2, 4, 88, 3], [1, 3, 2, 5, 89]] }),
    curve: () => lineChart({ w: 900, h: 520, title: "Accuracy as labels grow", xs: ["10%", "25%", "50%", "75%", "100%"], series: [{ name: "ours", values: [61, 74, 81, 85, 87.4] }, { name: "baseline", values: [48, 59, 66, 70, 71.9] }], unit: "%", ymax: 100 }),
    tiny: () => barChart({ w: 1600, h: 1200, fs: 13, title: "Accuracy for every species (small lettering on purpose)", labels: Array.from({ length: 36 }, (_, i) => `s${i + 1}`), values: series(3, 36, 85, 20), unit: "%", ymax: 110 }),
  },
  panels: {
    motivation: () => panel("Motivation", lede("Few people can name a moss in the field.") + ul(["Guides rely on features seen under a lens.", "Phone photographs are easy to take but hard to judge.", "A model on the phone could give a first answer on the spot."])),
    method: () => panel("Data and model", lede("Expert labels on phone photographs.") + ol(["{{IMG}} photographs of {{SP}} species.", "{{ANN}} annotators; agreement on the doubly labelled subset was {{KAPPA}}.", "A small image model, trained once and run on the phone."])),
    results: (o = {}) => panel("Results", lede("The model is well ahead of the baseline on photographs it has not seen.") + stats([["ACC", "top-1 accuracy, ours"], ["BASE", "top-1 accuracy, baseline"], ["F1", "macro F1"]]) + (o.figs === 0 ? "" : figRow([fig("acc.svg", "Bar chart of top-1 accuracy for baseline and our model", "Top-1 accuracy on held-out photographs."), fig("curve.svg", "Line chart of accuracy as the share of labels grows", "Accuracy as the share of labels grows.")])), { role: "results" }),
    errors: () => panel("Where it fails", split(ul(["Wet samples are the main source of error: {{WET}} against {{DRY}} on dry samples.", "The gain over the baseline is {{GAIN}} points, a difference in top-1 accuracy."]), fig("wet.svg", "Bar chart of error rate for dry and wet samples", "Error rate by condition."))),
    confusion: () => panel("Confusions", fig("confusion.svg", "Heat map of confusions between five genera", "Confusions between five genera, in per cent of each row.")),
    limits: () => panel("Limits", ul(["Common species only.", "One region and one season.", "Photographs came from a few phone models."])),
    takeaways: () => panel("Takeaways", ol(["A small model gives a useful first name.", "Wet samples need more data.", "Expert review is still required for records."])),
  },
};

/* ================= Kilnsim: a surrogate for sintering shrinkage (LaTeX source, mathematics) ================= */
const m = (inner, block) => `<math${block ? ' display="block"' : ""}>${inner}</math>`;
export const MATH = {
  shrink: m("<mrow><mi>s</mi><mo>(</mo><mi>T</mi><mo>,</mo><mi>t</mi><mo>)</mo><mo>=</mo><msub><mi>s</mi><mi>∞</mi></msub><mrow><mo>(</mo><mn>1</mn><mo>−</mo><msup><mi>e</mi><mrow><mo>−</mo><mi>k</mi><mo>(</mo><mi>T</mi><mo>)</mo><mi>t</mi></mrow></msup><mo>)</mo></mrow></mrow>", true),
  rate: m("<mrow><mi>k</mi><mo>(</mo><mi>T</mi><mo>)</mo><mo>=</mo><msub><mi>k</mi><mn>0</mn></msub><mi>exp</mi><mrow><mo>(</mo><mo>−</mo><mfrac><msub><mi>E</mi><mi>a</mi></msub><mrow><mi>R</mi><mi>T</mi></mrow></mfrac><mo>)</mo></mrow></mrow>", true),
  loss: m("<mrow><mi mathvariant=\"script\">L</mi><mo>=</mo><mfrac><mn>1</mn><mi>N</mi></mfrac><munderover><mo>∑</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mi>N</mi></munderover><msup><mrow><mo>(</mo><msub><mover><mi>s</mi><mo>^</mo></mover><mi>i</mi></msub><mo>−</mo><msub><mi>s</mi><mi>i</mi></msub><mo>)</mo></mrow><mn>2</mn></msup><mo>+</mo><mi>λ</mi><msubsup><mrow><mo>‖</mo><mi>θ</mi><mo>‖</mo></mrow><mn>2</mn><mn>2</mn></msubsup></mrow>", true),
  inline: m("<msub><mi>E</mi><mi>a</mi></msub>"),
  long: m("<mrow><mi>s</mi><mo>=</mo>" + Array.from({ length: 14 }, (_, i) => `<msub><mi>α</mi><mi>${"abcdefghijklmn"[i]}</mi></msub><msup><mi>T</mi><mi>${"abcdefghijklmn"[i]}</mi></msup><mo>+</mo>`).join("") + "<mi>ε</mi></mrow>", true),
};
export const kiln = {
  key: "kiln", file: "paper.tex",
  eyebrow: "Kilnsim · ceramic processing",
  title: "A learned surrogate predicts sintering shrinkage in under a second",
  lead: "<strong>Key finding:</strong> the surrogate predicts final shrinkage with a mean absolute error of {{MAE}} and answers in {{RT}} s.",
  abstract: "Finite-element models of sintering are accurate but slow, which rules out searching over firing schedules. We train a surrogate on simulated firings and test it on compositions it has not seen.",
  words: { adj: ["sintered", "simulated", "dense", "held-out", "slow", "fine"], noun: ["schedule", "composition", "surrogate", "firing", "grain", "shrinkage", "furnace", "sample"], verb: ["predicts", "densifies", "limits", "follows", "replaces"], cond: ["high temperature", "a slow ramp", "a held-out composition", "a long dwell"], did: ["simulated", "fired", "fitted", "held out"], done: ["simulated", "fitted", "measured", "fired"] },
  facts: [
    ["SIMS", "1,200", "simulated firings", "The training set holds 1,200 simulated firings.", { cond: "all compositions" }],
    ["COMP", "6", "compositions", "They cover 6 compositions.", { cond: "training and test" }],
    ["MAE", "0.42%", "mean absolute error in final shrinkage", "\\newcommand{\\maeShrink}{0.42\\%} % mean absolute error in final shrinkage, held-out compositions", { cond: "held-out compositions", locator: "macro \\maeShrink" }],
    ["R2", "0.97", "coefficient of determination", "\\newcommand{\\rsq}{0.97} % coefficient of determination on held-out firings", { cond: "held-out firings", locator: "macro \\rsq" }],
    ["RT", "0.8", "s per prediction", "One prediction takes 0.8 s on a laptop.", { cond: "surrogate, laptop" }],
    ["RT0", "248", "s per simulation", "One finite-element simulation takes 248 s on the same laptop.", { cond: "finite-element model, laptop" }],
    ["TR", "900–1250", "°C, range of peak temperature", "Peak temperatures range between 900 and 1250 degrees Celsius.", { cond: "training set" }],
    ["FAST", "310", "times faster", null, { derived: { from: ["RT0", "RT"], formula: "RT0 / RT", decimals: 0 }, cond: "simulation time over prediction time" }],
  ],
  charts: {
    parity: () => scatterChart({ title: "Predicted against simulated shrinkage", points: series(9, 30, 12, 8).map((v, i) => [v, +(v + ((i % 3) - 1) * 0.4).toFixed(1)]), xlabel: "simulated (%)", unit: "predicted (%)" }),
    speed: () => barChart({ w: 700, h: 600, title: "Time per answer", labels: ["Simulation", "Surrogate"], values: [248, 0.8], unit: "s" }),
    ramp: () => lineChart({ w: 900, h: 540, title: "Shrinkage along one firing", xs: ["start", "", "ramp", "", "dwell", "", "cool"], series: [{ name: "simulated", values: [0, 0.6, 3.1, 8.2, 12.4, 13.6, 13.8] }, { name: "surrogate", values: [0, 0.7, 3.4, 8.0, 12.1, 13.5, 13.9] }], unit: "%" }),
  },
  panels: {
    motivation: () => panel("Motivation", lede("Searching over firing schedules needs thousands of model runs.") + ul(["A finite-element run takes {{RT0}} s.", "Schedules are therefore tuned by hand.", "A fast surrogate would allow a real search."])),
    model: () => panel("Model", lede("Shrinkage follows first-order densification with an Arrhenius rate.") + MATH.shrink + MATH.rate + note(`The surrogate learns the activation energy ${MATH.inline} for each composition.`)),
    training: () => panel("Training", ol(["{{SIMS}} simulated firings over {{COMP}} compositions.", "Peak temperatures of {{TR}} °C.", "One composition is held out in turn."]) + MATH.loss),
    results: (o = {}) => panel("Accurate and fast", lede("On held-out compositions the surrogate stays close to the simulation.") + stats(o.noMae ? [["R2", "R squared, held-out"], ["FAST", "times faster, a ratio of run times"], ["RT", "s per prediction"]] : [["MAE", "mean absolute error"], ["R2", "R squared, held-out"], ["FAST", "times faster, a ratio of run times"]]) + (o.figs === 0 ? "" : figRow([fig("parity.svg", "Scatter plot of predicted against simulated shrinkage", "Predicted against simulated shrinkage."), fig("ramp.svg", "Line chart of shrinkage along one firing", "Shrinkage along one firing.")])), { role: "results" }),
    limits: () => panel("Limits", ul(["Trained on simulations, not on furnace data.", "Warping is not predicted.", "Compositions outside the training range are untested."])),
    takeaways: () => panel("Takeaways", ol(["A surrogate answers in {{RT}} s.", "Accuracy holds on unseen compositions.", "Schedule search becomes practical."])),
  },
};

/* ================= Nightshift: a negative result ================= */
export const night = {
  key: "night", file: "paper.md",
  eyebrow: "Nightshift · preregistered trial",
  title: "Blue-light filtering glasses did not change sleep onset in shift workers",
  lead: "<strong>Key finding:</strong> sleep onset differed by {{DIFF}} minutes between glasses and placebo, with an interval that includes zero ({{CI}}).",
  abstract: "Blue-light filtering glasses are sold to shift workers as a sleep aid. In a preregistered crossover trial we compared them with clear placebo lenses.",
  words: { adj: ["preregistered", "blinded", "clear", "filtered", "habitual", "small"], noun: ["participant", "lens", "night", "period", "diary", "sensor", "shift", "onset"], verb: ["changes", "delays", "shortens", "masks", "predicts"], cond: ["night shifts", "the washout week", "both periods", "habitual caffeine use"], did: ["randomised", "blinded", "recorded", "excluded"], done: ["recorded", "randomised", "worn", "analysed"] },
  facts: [
    ["PART", "64", "participants", "We enrolled 64 participants working rotating night shifts.", { cond: "randomised" }],
    ["WKS", "2", "weeks per period", "Each period lasted 2 weeks, separated by a washout week.", { cond: "both periods" }],
    ["DIFF", "−0.4", "minutes, difference in sleep onset", "The difference in sleep onset was −0.4 minutes (glasses minus placebo).", { cond: "glasses minus placebo, wrist sensor" }],
    ["CI", "−3.1 to 2.3", "minutes, interval for the difference", "The confidence interval for the difference ran from −3.1 to 2.3 minutes.", { cond: "glasses minus placebo" }],
    ["PVAL", "0.77", "p-value", "The preregistered test gave p = 0.77.", { cond: "preregistered primary test" }],
    ["ADH", "91%", "adherence", "Adherence, from the diary, was 91% of nights.", { cond: "both periods" }],
    ["BF", "0.21", "Bayes factor for an effect", "An exploratory Bayes factor for an effect was 0.21.", { cond: "exploratory analysis", qual: ["exploratory"] }],
    ["DROPO", "5", "participants who withdrew", "5 participants withdrew before the second period.", { cond: "before the second period" }],
  ],
  charts: {
    onset: () => barChart({ title: "Sleep onset by lens", labels: ["Placebo", "Glasses"], values: [23.6, 23.2], unit: "min" }),
    forest: () => lineChart({ w: 900, h: 480, title: "Difference by week (glasses minus placebo)", xs: ["week A", "week B", "week C", "week D"], series: [{ name: "difference + 5", values: [4.4, 5.1, 4.6, 4.3] }], ymax: 10 }),
  },
  panels: {
    motivation: () => panel("Motivation", lede("The glasses are widely sold; the evidence behind them is thin.") + ul(["Earlier studies were small and unblinded.", "Shift workers are the main buyers.", "A null result matters as much as a positive one."])),
    method: () => panel("Design", lede("A preregistered, blinded crossover trial.") + ol(["{{PART}} participants on rotating night shifts.", "Two periods of {{WKS}} weeks, glasses or clear placebo lenses.", "Sleep onset from a wrist sensor; adherence from a diary."])),
    results: (o = {}) => panel("No detectable effect", lede("The difference is close to zero and its interval includes zero.") + stats([["DIFF", "minutes, glasses minus placebo"], ["PVAL", "p-value, primary test"], ["ADH", "adherence"]]) + (o.figs === 0 ? "" : fig("onset.svg", "Bar chart of sleep onset for placebo and glasses", "Sleep onset by lens, in minutes.")) + note("Interval for the difference: {{CI}} minutes."), { role: "results" }),
    robustness: () => panel("Robustness", ul(["An exploratory Bayes factor of {{BF}} favours no effect.", "{{DROPO}} participants withdrew before the second period.", "Results were the same with and without them."]) + fig("forest.svg", "Line chart of the difference by week", "Difference by week, shifted up for plotting.")),
    limits: () => panel("Limits", ul(["One brand of lens.", "Sleep quality was not measured.", "Participants could sometimes tell the lenses apart."])),
    takeaways: () => panel("Takeaways", ol(["No effect on sleep onset was found.", "The interval rules out large effects.", "Advice to shift workers should not rely on these glasses."])),
  },
};

/* ================= Ferrywake: research in progress, from a workspace ================= */
export const ferry = {
  key: "ferry", file: "README.md",
  eyebrow: "Ferrywake · research in progress",
  title: "Do ferry wakes speed up the retreat of a salt-marsh edge? First transects",
  lead: "<strong>Preliminary:</strong> on the pilot transects the marsh edge retreated {{RET}} m in one season; the comparison site is not yet surveyed.",
  abstract: "This is work in progress. A new ferry route passes a salt marsh. We survey the marsh edge along fixed transects and log wakes with a pressure sensor.",
  words: { adj: ["pilot", "surveyed", "exposed", "sheltered", "seasonal", "preliminary"], noun: ["transect", "wake", "marsh", "edge", "survey", "sensor", "ferry", "season"], verb: ["erodes", "reaches", "precedes", "moves", "limits"], cond: ["the pilot season", "calm days", "the ferry timetable", "spring tides"], did: ["surveyed", "logged", "marked", "repeated"], done: ["surveyed", "logged", "marked", "eroded"] },
  facts: [
    ["TRN", "5", "pilot transects", "Pilot survey: 5 transects along the exposed edge.", { cond: "exposed site only", qual: ["pilot"] }],
    ["RET", "0.31", "m, mean retreat of the marsh edge", "  \"mean_retreat_m\": 0.31,", { file: "results/summary.json", locator: "mean_retreat_m", cond: "pilot transects, one season", qual: ["pilot"] }],
    ["WAKES", "1,836", "wake events logged", "  \"wake_events\": 1836,", { file: "results/summary.json", locator: "wake_events", cond: "one season" }],
    ["HMAX", "0.42", "m, largest wake height", "  \"max_wake_height_m\": 0.42,", { file: "results/summary.json", locator: "max_wake_height_m", cond: "one season" }],
    ["T1", "0.27", "m, retreat on transect one", "T1,exposed,0.27", { file: "results/transects.csv", locator: "row T1", cond: "one season" }],
    ["T4", "0.39", "m, retreat on transect four", "T4,exposed,0.39", { file: "results/transects.csv", locator: "row T4", cond: "one season" }],
    ["PASS", "22", "ferry passages per day", "The timetable gives 22 passages per day.", { cond: "summer timetable", status: "Unverified", note: "from a photographed timetable" }],
  ],
  charts: {
    retreat: () => barChart({ title: "Retreat by transect (pilot)", labels: ["one", "two", "three", "four", "five"], values: [0.27, 0.33, 0.25, 0.39, 0.31], unit: "m" }),
    wakes: () => lineChart({ w: 900, h: 500, title: "Wake events by week", xs: ["w1", "w3", "w5", "w7", "w9", "w11"], series: [{ name: "events", values: [120, 141, 160, 149, 171, 158] }] }),
  },
  panels: {
    question: () => panel("Question", lede("A ferry route opened beside the marsh; does its wake erode the edge?") + ul(["Wakes reach the marsh edge at high water.", "The edge is known to retreat slowly without boats.", "A sheltered comparison site lies behind the island."])),
    method: () => panel("What we do", ol(["Fixed transects across the marsh edge, surveyed each season.", "A pressure sensor logs every wake.", "The same survey at a sheltered site, still to come."])),
    first: (o = {}) => panel("First results", lede("Pilot data only: one season, exposed site.") + stats([["RET", "m mean retreat, pilot"], ["TRN", "pilot transects"]]) + ul(["Retreat ranged from {{T1}} m to {{T4}} m between pilot transects.", "{{WAKES}} wake events were logged; the largest was {{HMAX}} m."]) + (o.figs === 0 ? "" : fig("retreat.svg", "Bar chart of marsh-edge retreat on each pilot transect", "Retreat on each pilot transect, one season.")), { role: "results" }),
    pending: () => panel("Not yet measured", ul(["Retreat at the sheltered comparison site: survey pending.", "Wake energy per passage: analysis pending.", "A second season: not yet collected."]) + callout("No comparison can be made until the sheltered site is surveyed.")),
    next: () => panel("Next steps", ol(["Survey the sheltered site.", "Repeat the transects next season.", "Relate retreat to wake energy."])),
  },
};

/* ================= Chinese versions ================= */
export const mossZh = {
  key: "mossZh", file: "paper.md", lang: "zh",
  eyebrow: "苔藓识别 · 野外鉴定",
  title: "小型图像模型可根据手机照片识别常见苔藓",
  lead: "<strong>主要结论：</strong>在未见过的照片上，模型的首位准确率达到 {{ACC}}，基线模型为 {{BASE}}。",
  abstract: "苔藓在野外很难鉴定。我们收集了带有专家标注的手机照片，并训练了一个可以在手机上运行的小型图像模型。",
  facts: [
    ["IMG", "8,640", "张照片", "数据集共包含 8,640 张照片。", { cond: "全部物种" }],
    ["SP", "36", "个物种", "涵盖 36 个常见苔藓物种。", { cond: "整个数据集" }],
    ["ACC", "87.4%", "首位准确率", "在未见过的照片上，模型的首位准确率为 87.4%。", { cond: "测试照片，本文模型" }],
    ["BASE", "71.9%", "首位准确率", "基线模型在同一批照片上的准确率为 71.9%。", { cond: "测试照片，基线模型" }],
    ["F1", "0.84", "宏平均 F1", "各物种的宏平均 F1 为 0.84。", { cond: "测试照片" }],
    ["ANN", "4", "名标注者", "标注工作由 4 名标注者完成。", { cond: "整个数据集" }],
    ["KAPPA", "0.79", "标注者一致性", "标注者之间的一致性为 0.79。", { cond: "双重标注子集", qual: ["双重标注子集"] }],
    ["WET", "22.5%", "潮湿样本错误率", "潮湿样本的错误率为 22.5%。", { cond: "潮湿样本" }],
    ["DRY", "9.8%", "干燥样本错误率", "干燥样本的错误率为 9.8%。", { cond: "干燥样本" }],
  ],
  charts: { acc: moss.charts.acc, wet: moss.charts.wet, curve: moss.charts.curve, confusion: moss.charts.confusion },
  panels: {
    motivation: () => panel("研究动机", lede("能在野外鉴定苔藓的人很少。") + ul(["传统图鉴依赖放大镜下才能看清的特征。", "手机照片容易拍摄，却难以判断。", "手机上的模型可以当场给出初步答案。"])),
    method: () => panel("数据与模型", lede("带专家标注的手机照片。") + ol(["共 {{IMG}} 张照片，涵盖 {{SP}} 个物种。", "由 {{ANN}} 名标注者完成；双重标注子集上的一致性为 {{KAPPA}}。", "小型图像模型，训练一次，在手机上运行。"])),
    results: (o = {}) => panel("主要结果", lede("在未见过的照片上，模型明显优于基线。") + stats([["ACC", "首位准确率（本文）"], ["BASE", "首位准确率（基线）"], ["F1", "宏平均 F1"]]) + (o.figs === 0 ? "" : figRow([fig("acc.svg", "基线模型与本文模型的首位准确率柱状图", "测试照片上的首位准确率。"), fig("curve.svg", "准确率随标注比例变化的折线图", "准确率随标注数据比例的变化。")])), { role: "results" }),
    errors: () => panel("错误分析", split(ul(["潮湿样本是主要的错误来源：错误率为 {{WET}}，干燥样本为 {{DRY}}。", "叶片吸水后颜色和形态都会改变。"]), fig("wet.svg", "干燥与潮湿样本错误率柱状图", "不同条件下的错误率。"))),
    limits: () => panel("局限", ul(["仅包含常见物种。", "数据来自同一地区、同一季节。", "照片只来自少数几种手机。"])),
    takeaways: () => panel("结论", ol(["小型模型可以给出有用的初步鉴定。", "潮湿样本需要更多数据。", "正式记录仍需专家复核。"])),
  },
};

// Bilingual panels: each line in English and in Chinese.
export const mossBi = {
  ...moss, key: "mossBi", lang: "bi",
  eyebrow: "Mossmap · 苔藓识别",
  title: "A small image model names common mosses from phone photographs<br>小型图像模型可根据手机照片识别常见苔藓",
  lead: "<strong>Key finding · 主要结论:</strong> top-1 accuracy reached {{ACC}} on held-out photographs, against {{BASE}} for the baseline. 首位准确率达到 {{ACC}}，基线为 {{BASE}}。",
  panels: {
    motivation: () => panel("Motivation · 研究动机", lede("Few people can name a moss in the field. 能在野外鉴定苔藓的人很少。") + ul(["Guides rely on features seen under a lens. 传统图鉴依赖放大镜下的特征。", "Phone photographs are easy to take but hard to judge. 手机照片容易拍摄，却难以判断。"])),
    method: () => panel("Data · 数据", ol(["{{IMG}} photographs of {{SP}} species. 共 {{IMG}} 张照片，{{SP}} 个物种。", "{{ANN}} annotators; agreement on the doubly labelled subset was {{KAPPA}}. 共 {{ANN}} 名标注者。"])),
    results: (o = {}) => panel("Results · 主要结果", lede("The model is well ahead of the baseline. 模型明显优于基线。") + stats([["ACC", "top-1 accuracy · 首位准确率"], ["BASE", "baseline · 基线"], ["F1", "macro F1 · 宏平均"]]) + (o.figs === 0 ? "" : figRow([fig("acc.svg", "Bar chart of top-1 accuracy · 首位准确率柱状图", "Top-1 accuracy on held-out photographs. 测试照片上的首位准确率。"), fig("curve.svg", "Line chart of accuracy as labels grow · 准确率折线图", "Accuracy as the share of labels grows. 准确率随标注比例的变化。")])), { role: "results" }),
    errors: () => panel("Errors · 错误分析", split(ul(["Wet samples: {{WET}} error, against {{DRY}} on dry samples. 潮湿样本错误率 {{WET}}，干燥样本 {{DRY}}。"]), fig("wet.svg", "Bar chart of error by condition · 错误率柱状图", "Error rate by condition. 不同条件下的错误率。"))),
    limits: () => panel("Limits · 局限", ul(["Common species only. 仅包含常见物种。", "One region and one season. 同一地区、同一季节。"])),
    takeaways: () => panel("Takeaways · 结论", ol(["A small model gives a useful first name. 小型模型可给出初步鉴定。", "Expert review is still required. 正式记录仍需专家复核。"])),
  },
};

export const tideZh = {
  key: "tideZh", file: "paper.md", lang: "zh",
  eyebrow: "潮滩监测 · 低成本传感器",
  title: "经过标定的低成本传感器可以长期监测潮滩浊度",
  lead: "<strong>主要结论：</strong>标定后，节点读数与实验室参考值的均方根误差为 {{RMSE}} NTU，标定前为 {{RMSE0}} NTU。",
  abstract: "潮滩环境中的仪器容易被生物附着、发生漂移，而且更换成本高，因此长期监测十分困难。我们用常见元件制作了小型传感器节点，并在布放前做一次标定。",
  facts: [
    ["N", "48", "个传感器节点", "我们在三处潮滩共布放了 48 个传感器节点。", { cond: "全部站位" }],
    ["WK", "14", "周", "布放时间为 14 周。", { cond: "一个季节" }],
    ["RMSE", "3.2", "NTU，相对实验室参考值的均方根误差", "标定后，节点相对实验室参考值的均方根误差为 3.2 NTU。", { cond: "标定后，全部站位" }],
    ["RMSE0", "9.7", "NTU，相对实验室参考值的均方根误差", "未标定时，同一批节点的均方根误差为 9.7 NTU。", { cond: "未标定，全部站位" }],
    ["UP", "96.4%", "平均在线率", "布放期间节点的平均在线率为 96.4%。", { cond: "整个布放期" }],
    ["COST", "38", "美元（单个节点的元件成本）", "单个节点的元件成本为 38 美元。", { cond: "仅元件" }],
    ["BATT", "61", "天（一组电池的续航）", "一组电池可使节点运行 61 天（中位数）。", { cond: "各节点的中位数" }],
  ],
  charts: { calib: tide.charts.calib, rmse: tide.charts.rmse, uptime: tide.charts.uptime },
  panels: {
    motivation: () => panel("研究背景", lede("浊度决定潮滩上的光照和溶解氧，却很少被长期测量。") + ul(["商用探头很快被生物附着，丢失后损失大。", "廉价的光学元件虽然易得，但不同个体的读数并不一致。", "组网需要大量节点，因此单个节点必须便宜。"])),
    method: () => panel("方法", lede("布放前标定一次，之后每周清洁。") + ol(["每个节点先在实验室用标准液标定。", "在三处潮滩布放 {{N}} 个节点，持续 {{WK}} 周。", "在节点旁采集水样，作为参考值。"])),
    results: (o = {}) => panel("标定消除了大部分误差", lede("标定后的节点在各站位都与实验室参考值一致。") + stats([["RMSE", "NTU（标定后）"], ["RMSE0", "NTU（未标定）"], ["UP", "平均在线率"]]) + (o.figs === 0 ? "" : figRow([fig("calib.svg", "标定前后均方根误差柱状图", "标定前后的均方根误差。"), fig("rmse.svg", "各站位均方根误差柱状图", "各站位标定后的均方根误差。")])), { role: "results" }),
    reliability: () => panel("可靠性", ul(["布放期间平均在线率为 {{UP}}。", "一组电池可运行 {{BATT}} 天（中位数）。"]) + fig("uptime.svg", "每周在线率折线图", "布放期间每周的在线率。")),
    limits: () => panel("局限", ul(["只覆盖一个季节，没有包含冬季风暴。", "没有区分细颗粒泥沙和藻类。", "参考水样只在白天采集。"])),
    takeaways: () => panel("结论", ol(["一次标定就能让廉价节点接近参考值。", "单个节点的元件成本仅 {{COST}} 美元，密集组网成为可能。", "每周清洁可以控制漂移。"])),
  },
};
