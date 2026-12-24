#!/usr/bin/env node
// Experiment, not part of the plugin. Writes one offline page on which a person rates poster previews.
//
//   node make-rating-page.mjs <previews-folder> [--out rate.html] [--results results.jsonl] [--title "..."]
//
// <previews-folder>  PNG (or JPEG/WebP) previews, one per poster. A file `<name>.json` beside `<name>.png`
//                    is read as that poster's script metrics.
// --results          a benchmark results.jsonl; a line whose artifact_paths names a preview supplies its
//                    metrics (the line's metrics.plugin object).
// --out              where to write the page (default ./rate.html). Previews are referenced by a path
//                    relative to the page, never copied into it: keep the page and the previews in place.
//
// Node only, no packages. The page makes no network request: ratings leave it as a downloaded JSONL file.
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { resolve, relative, dirname, basename, extname, join, sep } from "node:path";
import { createHash } from "node:crypto";

const USAGE = "usage: node make-rating-page.mjs <previews-folder> [--out rate.html] [--results results.jsonl] [--title text]";
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(name); return i < 0 ? null : argv.splice(i, 2)[1] ?? null; };
const outPath = resolve(opt("--out") || "rate.html");
const resultsPath = opt("--results");
const title = opt("--title") || "Poster rating";
const dir = argv[0] && resolve(argv[0]);
if (!dir || argv.length !== 1 || !existsSync(dir) || !statSync(dir).isDirectory()) { console.error(USAGE); process.exit(2); }

// Only scalars and lists of scalars are shown: enough for a verdict, a score and a few measurements.
function flatten(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v === null || ["string", "number", "boolean"].includes(typeof v)) out[k] = v;
    else if (Array.isArray(v) && v.every((x) => ["string", "number"].includes(typeof x))) out[k] = v.join(", ") || "none";
  }
  return Object.keys(out).length ? out : null;
}

const fromResults = new Map();
if (resultsPath) {
  for (const line of readFileSync(resolve(resultsPath), "utf8").split("\n")) {
    if (!line.trim()) continue;
    let r; try { r = JSON.parse(line); } catch { continue; }
    for (const p of r.artifact_paths || []) fromResults.set(basename(p), flatten(r.metrics?.plugin ?? r.metrics));
  }
}

const files = readdirSync(dir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort();
if (!files.length) { console.error(`no PNG, JPEG or WebP previews in ${dir}`); process.exit(1); }
const posters = files.map((f) => {
  const side = join(dir, basename(f, extname(f)) + ".json");
  let metrics = fromResults.get(f) ?? null;
  if (existsSync(side)) { try { metrics = flatten(JSON.parse(readFileSync(side, "utf8"))); } catch { console.error(`skipped unreadable metrics: ${side}`); } }
  return { file: f, src: relative(dirname(outPath), join(dir, f)).split(sep).map(encodeURIComponent).join("/"), metrics };
});
const pageId = createHash("sha256").update(files.join("\n")).digest("hex").slice(0, 12);

const CRITERIA = [
  ["distance_readability", "Readable at a distance", "Shown small, as from a few metres: can you tell what the poster claims?"],
  ["figure_legibility", "Figure legibility", "Open the full size: can you read the figures' axes, labels and legends? Choose n/a when there is no figure."],
  ["use_of_space", "Use of space", "Is the page balanced: no bare patches, no cramped columns, no wall of text?"],
  ["overall", "Overall", "Would you be content to stand beside this poster?"],
];
const data = JSON.stringify({ pageId, title, posters, criteria: CRITERIA }).replace(/</g, "\\u003c");

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>${title.replace(/[<&]/g, "")}</title>
<style>
  body { font: 16px/1.45 system-ui, sans-serif; margin: 0; color: #1c2330; background: #f3f4f6; }
  header { padding: 10px 18px; background: #fff; border-bottom: 1px solid #d5d9e0; display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
  header h1 { font-size: 18px; margin: 0; flex: 1; }
  main { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 18px; padding: 18px; }
  @media (max-width: 900px) { main { grid-template-columns: 1fr; } }
  .view { background: #fff; border: 1px solid #d5d9e0; padding: 10px; text-align: center; overflow: auto; max-height: 88vh; }
  .view img { max-height: 80vh; max-width: 100%; cursor: zoom-in; }
  .view.full img { max-height: none; max-width: none; cursor: zoom-out; }
  form, .card { background: #fff; border: 1px solid #d5d9e0; padding: 14px; }
  fieldset { border: 0; padding: 0; margin: 0 0 14px; }
  legend { font-weight: 600; padding: 0; }
  .hint { color: #4a5568; font-size: 14px; margin: 2px 0 6px; }
  .scale label { display: inline-block; margin-right: 10px; }
  textarea, input[type=text] { width: 100%; box-sizing: border-box; font: inherit; padding: 6px; }
  button { font: inherit; padding: 7px 14px; margin: 6px 6px 0 0; cursor: pointer; }
  button:disabled { cursor: not-allowed; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  td { border-top: 1px solid #e2e5ea; padding: 3px 6px; vertical-align: top; overflow-wrap: anywhere; }
  [hidden] { display: none !important; }
</style></head><body>
<header><h1 id="title"></h1><span id="progress" aria-live="polite"></span>
  <button type="button" id="export">Export ratings (JSONL)</button><button type="button" id="reset">Start over</button></header>
<main>
  <div class="view" id="view"><img id="img" alt="Poster preview to rate"><p class="hint">Click the picture for full size, click again to fit it to the window.</p></div>
  <div>
    <div class="card" id="intro">
      <p>Rate each poster from 1 (poor) to 5 (excellent). The order is random. What the scripts measured is shown
      only after you save your scores, and saved scores cannot be changed. Nothing is sent anywhere: use
      <b>Export ratings</b> to download a file.</p>
      <label>Your name or initials (optional)<input type="text" id="rater" autocomplete="off"></label>
      <button type="button" id="start">Start</button>
    </div>
    <form id="form" hidden>
      <div id="criteria"></div>
      <label for="note"><b>Note</b> (optional)</label><textarea id="note" rows="3"></textarea>
      <button type="submit" id="save" disabled>Save scores</button><button type="button" id="next" hidden>Next poster</button>
      <div id="after" hidden><h2 style="font-size:16px">What the scripts measured</h2><p class="hint" id="file"></p><div id="metrics"></div></div>
    </form>
    <div class="card" id="done" hidden><p><b>All posters rated.</b> Export the ratings and send the file to whoever asked you.</p></div>
  </div>
</main>
<script type="application/json" id="data">${data}</script>
<script>
(() => {
  const D = JSON.parse(document.getElementById("data").textContent), $ = (id) => document.getElementById(id);
  const KEY = "poster-rating:" + D.pageId, n = D.posters.length;
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} }, clear() { try { localStorage.removeItem(KEY); } catch {} } };
  function shuffled() { // Fisher-Yates on the browser's random source
    const a = D.posters.map((_, i) => i), r = new Uint32Array(n); crypto.getRandomValues(r);
    for (let i = n - 1; i > 0; i--) { const j = r[i] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  let S = store.get(); if (!S || S.order?.length !== n) S = null;
  let t0 = 0;
  $("title").textContent = D.title;
  $("criteria").append(...D.criteria.map(([key, label, hint]) => {
    const f = document.createElement("fieldset"); f.className = "scale";
    const lg = document.createElement("legend"); lg.textContent = label;
    const h = document.createElement("p"); h.className = "hint"; h.textContent = hint; f.append(lg, h);
    for (const v of key === "figure_legibility" ? [1, 2, 3, 4, 5, "n/a"] : [1, 2, 3, 4, 5]) {
      const l = document.createElement("label"), i = document.createElement("input");
      i.type = "radio"; i.name = key; i.value = v; l.append(i, " " + v); f.append(l);
    }
    return f;
  }));
  const picked = () => Object.fromEntries(D.criteria.map(([k]) => [k, $("form").elements[k].value]));
  const lock = (on) => { for (const el of $("form").querySelectorAll("input, textarea")) el.disabled = on; };
  function show() {
    const started = !!S, finished = started && S.ratings.length >= n;
    $("intro").hidden = started; $("form").hidden = !started || finished; $("done").hidden = !finished; $("view").hidden = !started || finished;
    $("progress").textContent = started ? S.ratings.length + " of " + n + " rated" : n + " posters";
    $("export").disabled = !started || !S.ratings.length;
    if (!started || finished) return;
    const p = D.posters[S.order[S.ratings.length]];
    $("form").reset(); lock(false); $("save").disabled = true; $("save").hidden = false; $("next").hidden = true; $("after").hidden = true;
    $("view").classList.remove("full"); $("img").src = p.src; t0 = Date.now();
  }
  $("start").onclick = () => { S = { rater: $("rater").value.trim(), order: shuffled(), ratings: [] }; store.set(S); show(); };
  $("reset").onclick = () => { if (!S || confirm("Discard every rating made on this page in this browser?")) { store.clear(); S = null; show(); } };
  $("img").onclick = () => $("view").classList.toggle("full");
  $("form").oninput = () => { $("save").disabled = Object.values(picked()).some((v) => !v); };
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const pos = S.ratings.length, p = D.posters[S.order[pos]], v = picked();
    if (Object.values(v).some((x) => !x)) return;
    S.ratings.push({
      schema: "poster-rating/1", page_id: D.pageId, rater: S.rater || null, poster: p.file, image: p.src, position: pos + 1, of: n,
      scores: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === "n/a" ? null : +x])),
      note: $("note").value.trim(), seconds: Math.round((Date.now() - t0) / 1000), rated_at: new Date().toISOString(),
      metrics_hidden_until_scored: true, metrics: p.metrics,
    });
    store.set(S);
    // Only now, with the scores stored and locked, is the poster's name and what the scripts said shown.
    lock(true); $("save").hidden = true; $("next").hidden = false; $("after").hidden = false;
    $("next").textContent = S.ratings.length >= n ? "Finish" : "Next poster";
    $("file").textContent = p.file; $("progress").textContent = S.ratings.length + " of " + n + " rated"; $("export").disabled = false;
    const box = $("metrics"); box.textContent = "";
    if (!p.metrics) { box.textContent = "No script metrics were supplied for this poster."; return; }
    const t = document.createElement("table");
    for (const [k, val] of Object.entries(p.metrics)) { const r = t.insertRow(); r.insertCell().textContent = k; r.insertCell().textContent = String(val); }
    box.append(t);
  };
  $("next").onclick = show;
  $("export").onclick = () => {
    const text = S.ratings.map((r) => JSON.stringify(r)).join("\\n") + "\\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/x-ndjson" }));
    a.download = "ratings-" + (S.rater || "anon").replace(/[^\\w-]+/g, "_") + "-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "") + ".jsonl";
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  show();
})();
</script></body></html>
`;
writeFileSync(outPath, html);
console.log(`wrote ${relative(process.cwd(), outPath) || outPath}: ${posters.length} posters, ${posters.filter((p) => p.metrics).length} with script metrics, page id ${pageId}`);
