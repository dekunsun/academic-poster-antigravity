#!/usr/bin/env node
// Many looks for one finished poster, side by side, so the person can pick one. The content never changes:
// only the style, the palette and the grid. Numbers checked once stay checked.
//
//   node variants.mjs <poster.html> [--count 12] [--out variants] [--keep-grid] [--colour "#hex"] [--json]
//   node variants.mjs pick <poster.html> <letter> [--out variants]
//
// Writes <out>/<letter>.html for each look, <out>/index.html and <out>/index.png (a gallery). Looks that fail a
// hard layout gate (clipped text, a squeezed figure) are dropped, not shown. "pick" copies the chosen look back
// onto poster.html (the old file is kept as poster.before-<letter>.html).
// Exit: 0 ok · 1 no look passed · 2 usage error · 3 no browser
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { SCRIPT_DIR, boardFromHtml, loadPlaywright, parseArgs, parseBoard } from "./lib.mjs";

const USAGE = `usage:
  node variants.mjs <poster.html> [--count 12] [--out variants] [--keep-grid] [--colour "#hex"] [--json]
  node variants.mjs pick <poster.html> <letter> [--out variants]`;
const args = parseArgs(process.argv.slice(2), ["count", "out", "colour", "color", "chrome"]);
if (args.has("help")) { console.log(USAGE); process.exit(0); }
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const BASE_TAG = '<base href="../" data-variant-base>';

/* ---------- pick ---------- */
if (args.positional[0] === "pick") {
  const [, posterArg, letterArg] = args.positional;
  if (!posterArg || !letterArg || !existsSync(posterArg)) { console.error(USAGE); process.exit(2); }
  const poster = resolve(posterArg), letter = letterArg.trim().toUpperCase();
  const outDir = resolve(args.get("out") || join(dirname(poster), "variants"));
  const src = join(outDir, `${letter}.html`);
  if (!existsSync(src)) { console.error(`no look ${letter} in ${relative(process.cwd(), outDir) || "."}/`); process.exit(2); }
  const stem = basename(poster, extname(poster));
  const backup = join(dirname(poster), `${stem}.before-${letter}.html`);
  copyFileSync(poster, backup);
  // The look's file points its images one folder up; the poster sits there, so the pointer goes.
  writeFileSync(poster, readFileSync(src, "utf8").replace(/\s*<base\b[^>]*\bdata-variant-base\b[^>]*>/gi, ""));
  console.log(`Look ${letter} applied to ${basename(poster)} (the previous file is ${basename(backup)}).`);
  console.log(`Next: node render.mjs ${basename(poster)} --layout keep, then health.mjs.`);
  process.exit(0);
}

/* ---------- make looks ---------- */
const posterArg = args.positional[0];
if (!posterArg || !existsSync(posterArg)) { console.error(USAGE); process.exit(2); }
const poster = resolve(posterArg);
const source = readFileSync(poster, "utf8");
if (!/id="poster-script"/.test(source)) { console.error(`${basename(poster)} was not made from the Academic Poster template`); process.exit(2); }
const count = Math.max(2, Math.min(24, parseInt(args.get("count") || "12", 10) || 12));
const outDir = resolve(args.get("out") || join(dirname(poster), "variants"));
const own = args.get("colour") || args.get("color");
if (own && !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(own)) { console.error('--colour takes a hex colour such as "#1a5c38"'); process.exit(2); }

const board = parseBoard(boardFromHtml(source) || "A1-portrait");
const landscape = board && board.mm[0] > board.mm[1];
const STYLES = ["classic", "editorial", "bold", "minimal", "scholarly", "split"];
const PALETTES = ["navy", "teal", "plum", "forest", "ember", "slate", "ochre", "ink"];
const PRESETS = args.has("keep-grid") ? [null]
  : landscape ? [null, "columns-3", "story", "hero", "results-first", "side-by-side"]
    : [null, "columns-2", "story", "hero", "results-first", "rows"];

// Spread the combinations: every style before any repeats, palettes and grids rotating at other rates, so no
// two neighbours share more than one of the three. The person's own colour comes first, if given.
const palettes = own ? [own, ...PALETTES] : PALETTES;
// Twice as many candidates as wanted: some will not fit, and the cleanest are shown.
const want = Math.min(36, count * 2);
const plan = [];
for (let i = 0; plan.length < want && i < want * 4; i++) {
  const look = { style: STYLES[i % STYLES.length], palette: palettes[(i * 3) % palettes.length], preset: PRESETS[(i * 5 + Math.floor(i / STYLES.length)) % PRESETS.length] };
  if (!plan.some((p) => p.style === look.style && p.palette === look.palette && p.preset === look.preset)) plan.push(look);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
// Each look is a copy one folder down; a <base> tag keeps the poster's relative image paths working.
const withBase = source.replace(/<head>/i, (h) => `${h}\n${BASE_TAG}`);

const runRender = (file, look) => new Promise((done) => {
  const a = [join(SCRIPT_DIR, "render.mjs"), file, "--style", look.style, "--palette", look.palette, "--no-pdf", "--json", "--out", outDir];
  if (look.preset) a.push("--preset", look.preset);
  if (args.get("chrome")) a.push("--chrome", args.get("chrome"));
  const child = spawn(process.execPath, a, { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.on("close", (code) => { try { done({ code, rep: JSON.parse(out) }); } catch { done({ code, rep: null }); } });
});

// Four at a time: each render runs its own browser.
const tmpNames = plan.map((_, i) => join(outDir, `look-${i + 1}.html`));
plan.forEach((_, i) => writeFileSync(tmpNames[i], withBase));
const results = new Array(plan.length);
let next = 0;
await Promise.all(Array.from({ length: Math.min(4, plan.length) }, async () => {
  while (next < plan.length) { const i = next++; results[i] = await runRender(tmpNames[i], plan[i]); }
}));
if (results.every((r) => r.code === 3 || r.rep?.engine === "none")) { console.error("variants.mjs needs a browser: install Playwright (npm i playwright) or Chrome."); process.exit(3); }

// Drop looks that fail a hard layout gate. Rank the rest: small figures and empty space count most against a
// look. Then take them round-robin by style, so every style that fits is shown before any style twice.
const HARD = ["overflow", "images", "figure-size", "fonts"];
const PENALTY = { "figure-size": 4, whitespace: 3, alignment: 1, density: 1, type: 2, contrast: 2 };
const kept = [], dropped = [], ok = [];
results.forEach((r, i) => {
  const fails = r.rep ? r.rep.checks.filter((c) => HARD.includes(c.id) && c.state === "FAIL") : [{ id: "render", detail: "render failed" }];
  if (fails.length) { dropped.push({ ...plan[i], why: fails.map((f) => f.id).join(", ") }); rmSync(tmpNames[i], { force: true }); return; }
  const advice = r.rep.checks.filter((c) => c.state === "ADVICE").map((c) => c.id);
  ok.push({ i, r, advice, score: advice.reduce((t, a) => t + (PENALTY[a] || 0), 0) + (r.rep.layout?.wastePct?.after || 0) / 10 });
});
ok.sort((a, b) => a.score - b.score);
const chosen = [], byStyle = new Map();
for (const o of ok) { const k = plan[o.i].style; if (!byStyle.has(k)) byStyle.set(k, []); byStyle.get(k).push(o); }
while (chosen.length < count && [...byStyle.values()].some((l) => l.length)) for (const l of byStyle.values()) if (l.length && chosen.length < count) chosen.push(l.shift());
const unused = ok.filter((o) => !chosen.includes(o));
for (const o of unused) { rmSync(tmpNames[o.i], { force: true }); rmSync(join(outDir, `look-${o.i + 1}-preview.png`), { force: true }); }
for (const { i, r, advice } of chosen) {
  const letter = LETTERS[kept.length];
  const file = join(outDir, `${letter}.html`);
  copyFileSync(tmpNames[i], file); rmSync(tmpNames[i], { force: true });
  const prevSrc = r.rep.files.preview, prev = join(outDir, `${letter}.png`);
  if (prevSrc && existsSync(prevSrc)) { copyFileSync(prevSrc, prev); rmSync(prevSrc, { force: true }); }
  rmSync(join(outDir, `look-${i + 1}-report.json`), { force: true });
  kept.push({ letter, ...plan[i], file, preview: existsSync(prev) ? prev : null, emptyPct: r.rep.layout?.wastePct?.after ?? null, advice });
}
for (const f of readdirSync(outDir)) if (/^look-\d+/.test(f)) rmSync(join(outDir, f), { force: true });

/* ---------- gallery ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cols = landscape ? 3 : 4;
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Poster looks</title>
<style>
  :root { --ink: #1b2233; --muted: #5d6679; --line: #d9dde6; --bg: #f4f5f8; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; background: var(--bg); color: var(--ink); font: 15px/1.45 system-ui, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  p.lead { margin: 0 0 20px; color: var(--muted); }
  .grid { display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: 18px; }
  .card { margin: 0; background: #fff; border: 1px solid var(--line); border-radius: 8px; padding: 10px; position: relative; }
  .card img { width: 100%; height: auto; display: block; border: 1px solid var(--line); }
  .letter { position: absolute; top: -10px; left: -10px; width: 36px; height: 36px; border-radius: 50%; background: var(--ink); color: #fff; font-weight: 700; font-size: 19px; display: grid; place-items: center; }
  figcaption { margin-top: 8px; font-size: 13px; color: var(--muted); }
  figcaption b { color: var(--ink); text-transform: capitalize; }
  @media (max-width: 760px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style></head><body>
<h1>Poster looks</h1>
<p class="lead">${kept.length} looks of the same poster: same text, same checked numbers, same figures. Reply with a letter to pick one.${dropped.length || unused.length ? ` ${dropped.length + unused.length} more were tried and left out (did not fit, or less clean).` : ""}</p>
<div class="grid">${kept.map((k) => `
  <figure class="card"><div class="letter">${k.letter}</div>
    ${k.preview ? `<img src="${esc(basename(k.preview))}" alt="Look ${k.letter}">` : ""}
    <figcaption><b>${esc(k.style)}</b> · ${esc(k.palette)} · ${esc(k.preset || "current grid")}</figcaption>
  </figure>`).join("")}
</div>
</body></html>
`;
const indexHtml = join(outDir, "index.html"), indexPng = join(outDir, "index.png");
writeFileSync(indexHtml, html);
const pw = loadPlaywright([dirname(poster)]);
if (pw && kept.length) {
  const browser = await pw.chromium.launch(args.get("chrome") ? { executablePath: args.get("chrome") } : {});
  const page = await browser.newPage({ viewport: { width: cols * 460, height: 900 }, deviceScaleFactor: 1 });
  await page.goto("file://" + indexHtml, { waitUntil: "load" });
  await page.screenshot({ path: indexPng, fullPage: true });
  await browser.close();
}

const result = { gallery: indexHtml, image: existsSync(indexPng) ? indexPng : null, looks: kept.map(({ file, preview, ...k }) => ({ ...k, file: relative(dirname(poster), file), preview: preview && relative(dirname(poster), preview) })), dropped };
if (args.has("json")) console.log(JSON.stringify(result, null, 2));
else {
  for (const k of kept) console.log(`${k.letter}  ${k.style.padEnd(9)} ${String(k.palette).padEnd(8)} ${k.preset || "current grid"}${k.advice.length ? `   advice: ${k.advice.join(", ")}` : ""}`);
  for (const d of dropped) console.log(`-  ${d.style.padEnd(9)} ${String(d.palette).padEnd(8)} ${d.preset || "current grid"}   dropped: ${d.why}`);
  console.log(`→ ${indexHtml}${result.image ? `\n→ ${result.image}` : ""}`);
  console.log(`Pick one: node variants.mjs pick ${basename(poster)} <letter>`);
}
process.exit(kept.length ? 0 : 1);
